import * as THREE from 'three';

function makeSparkTexture() {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
  g.addColorStop(0.0, 'rgba(255,255,255,1)');
  g.addColorStop(0.32, 'rgba(255,220,120,0.95)');
  g.addColorStop(0.7, 'rgba(255,105,20,0.45)');
  g.addColorStop(1.0, 'rgba(255,60,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

/**
 * Ultra-lightweight 2-draw-call FX system for 60 FPS:
 *  1) Persistent twin tire skidmark quads (ring buffer — zero per-frame allocations!)
 *     with realistic smoked rubber (or subtle neon-tinted glow while boosting/drifting).
 *  2) Pooled glowing metallic collision sparks with gravity bounce off the asphalt.
 */
export class DriftSparksFX {
  constructor(scene) {
    this.scene = scene;

    // ─── 1. Ring-buffered Twin Skidmark Mesh (1 draw call!) ───
    this.maxSkids = 360;
    this.skidHead = 0;
    this.skidPos = new Float32Array(this.maxSkids * 4 * 3);
    this.skidCol = new Float32Array(this.maxSkids * 4 * 3);
    this.skidIdx = new Uint16Array(this.maxSkids * 6);
    for (let i = 0; i < this.maxSkids; i++) {
      const v = i * 4;
      const idx = i * 6;
      this.skidIdx[idx] = v;
      this.skidIdx[idx + 1] = v + 1;
      this.skidIdx[idx + 2] = v + 2;
      this.skidIdx[idx + 3] = v;
      this.skidIdx[idx + 4] = v + 2;
      this.skidIdx[idx + 5] = v + 3;
    }

    this.skidGeo = new THREE.BufferGeometry();
    this.skidGeo.setAttribute('position', new THREE.BufferAttribute(this.skidPos, 3));
    this.skidGeo.setAttribute('color', new THREE.BufferAttribute(this.skidCol, 3));
    this.skidGeo.setIndex(new THREE.BufferAttribute(this.skidIdx, 1));

    this.skidMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.skidMesh = new THREE.Mesh(this.skidGeo, this.skidMat);
    this.skidMesh.frustumCulled = false;
    this.scene.add(this.skidMesh);

    this.prevRearL = null;
    this.prevRearR = null;

    // ─── 2. Pooled Metallic Collision Sparks (1 draw call!) ───
    this.maxSparks = 140;
    this.sparkPos = new Float32Array(this.maxSparks * 3);
    this.sparkCol = new Float32Array(this.maxSparks * 3);
    this.sparks = Array.from({ length: this.maxSparks }, () => ({
      active: false,
      x: 0,
      y: -999,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.4,
      r: 1,
      g: 0.72,
      b: 0.2
    }));

    for (let i = 0; i < this.maxSparks; i++) {
      this.sparkPos[i * 3 + 1] = -999;
    }

    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3));
    this.sparkGeo.setAttribute('color', new THREE.BufferAttribute(this.sparkCol, 3));

    this.sparkMat = new THREE.PointsMaterial({
      size: 0.85,
      map: makeSparkTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.sparkPoints = new THREE.Points(this.sparkGeo, this.sparkMat);
    this.sparkPoints.frustumCulled = false;
    this.scene.add(this.sparkPoints);
  }

  writeQuad(p0x, p0z, p1x, p1z, rightX, rightZ, halfW, r, g, b, y = 0.085) {
    const baseV = this.skidHead * 4 * 3;
    // Quad vertices: prev-left, prev-right, cur-right, cur-left
    this.skidPos[baseV] = p0x - rightX * halfW;
    this.skidPos[baseV + 1] = y;
    this.skidPos[baseV + 2] = p0z - rightZ * halfW;

    this.skidPos[baseV + 3] = p0x + rightX * halfW;
    this.skidPos[baseV + 4] = y;
    this.skidPos[baseV + 5] = p0z + rightZ * halfW;

    this.skidPos[baseV + 6] = p1x + rightX * halfW;
    this.skidPos[baseV + 7] = y;
    this.skidPos[baseV + 8] = p1z + rightZ * halfW;

    this.skidPos[baseV + 9] = p1x - rightX * halfW;
    this.skidPos[baseV + 10] = y;
    this.skidPos[baseV + 11] = p1z - rightZ * halfW;

    for (let k = 0; k < 4; k++) {
      this.skidCol[baseV + k * 3] = r;
      this.skidCol[baseV + k * 3 + 1] = g;
      this.skidCol[baseV + k * 3 + 2] = b;
    }

    this.skidHead = (this.skidHead + 1) % this.maxSkids;
    this.skidGeo.attributes.position.needsUpdate = true;
    this.skidGeo.attributes.color.needsUpdate = true;
  }

  recordTireMarks(x, z, yaw, active, tintHex = null, y = 0) {
    if (!active) {
      this.prevRearL = null;
      this.prevRearR = null;
      return;
    }

    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);

    // Exact rear tire world positions
    const lx = x - fwdX * 1.32 - rightX * 0.96;
    const lz = z - fwdZ * 1.32 - rightZ * 0.96;
    const rx = x - fwdX * 1.32 + rightX * 0.96;
    const rz = z - fwdZ * 1.32 + rightZ * 0.96;

    if (this.prevRearL && this.prevRearR) {
      const dist = Math.hypot(lx - this.prevRearL.x, lz - this.prevRearL.z);
      if (dist > 0.35 && dist < 8.0) {
        let r = 0.06;
        let g = 0.06;
        let b = 0.08;
        if (tintHex !== null && tintHex !== undefined) {
          // Subtle glowing neon-tinted rubber blend when underglow is equipped!
          const tc = new THREE.Color(tintHex);
          r = tc.r * 0.52;
          g = tc.g * 0.52;
          b = tc.b * 0.52;
        }
        this.writeQuad(this.prevRearL.x, this.prevRearL.z, lx, lz, rightX, rightZ, 0.2, r, g, b, y + 0.085);
        this.writeQuad(this.prevRearR.x, this.prevRearR.z, rx, rz, rightX, rightZ, 0.2, r, g, b, y + 0.085);
        this.prevRearL.x = lx;
        this.prevRearL.z = lz;
        this.prevRearR.x = rx;
        this.prevRearR.z = rz;
      } else if (dist >= 8.0) {
        this.prevRearL = { x: lx, z: lz };
        this.prevRearR = { x: rx, z: rz };
      }
    } else {
      this.prevRearL = { x: lx, z: lz };
      this.prevRearR = { x: rx, z: rz };
    }
  }

  emitSparks(x, z, nx = 0, nz = 1, count = 16, y = 0.55) {
    let spawned = 0;
    for (let i = 0; i < this.maxSparks && spawned < count; i++) {
      const sp = this.sparks[i];
      if (sp.active) continue;
      sp.active = true;
      sp.x = x + (Math.random() - 0.5) * 0.6;
      sp.y = y + Math.random() * 0.25;
      sp.z = z + (Math.random() - 0.5) * 0.6;
      const spread = (Math.random() - 0.5) * 14;
      const speed = 6 + Math.random() * 14;
      sp.vx = nx * speed - nz * spread;
      sp.vy = 2.8 + Math.random() * 6.5;
      sp.vz = nz * speed + nx * spread;
      sp.maxLife = 0.28 + Math.random() * 0.26;
      sp.life = sp.maxLife;
      sp.floorY = Math.max(0.08, y - 0.45);
      const hot = Math.random();
      sp.r = 1.0;
      sp.g = 0.48 + hot * 0.48;
      sp.b = 0.08 + hot * 0.35;
      spawned++;
    }
  }

  clearSkidmarks() {
    this.skidPos.fill(0);
    this.skidCol.fill(0);
    this.skidGeo.attributes.position.needsUpdate = true;
    this.skidGeo.attributes.color.needsUpdate = true;
    this.prevRearL = null;
    this.prevRearR = null;
  }

  update(dt) {
    let dirty = false;
    for (let i = 0; i < this.maxSparks; i++) {
      const sp = this.sparks[i];
      if (!sp.active) continue;
      dirty = true;
      sp.life -= dt;
      if (sp.life <= 0) {
        sp.active = false;
        this.sparkPos[i * 3 + 1] = -999;
        continue;
      }
      sp.vy -= 18 * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.z += sp.vz * dt;
      const fy = sp.floorY || 0.08;
      if (sp.y < fy) {
        sp.y = fy;
        sp.vy *= -0.45;
        sp.vx *= 0.78;
        sp.vz *= 0.78;
      }
      const a = sp.life / sp.maxLife;
      this.sparkPos[i * 3] = sp.x;
      this.sparkPos[i * 3 + 1] = sp.y;
      this.sparkPos[i * 3 + 2] = sp.z;
      this.sparkCol[i * 3] = sp.r * a;
      this.sparkCol[i * 3 + 1] = sp.g * a;
      this.sparkCol[i * 3 + 2] = sp.b * a;
    }
    if (dirty) {
      this.sparkGeo.attributes.position.needsUpdate = true;
      this.sparkGeo.attributes.color.needsUpdate = true;
    }
  }
}
