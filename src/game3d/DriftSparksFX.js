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
      size: 0.92,
      map: makeSparkTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.sparkPoints = new THREE.Points(this.sparkGeo, this.sparkMat);
    this.sparkPoints.frustumCulled = false;
    this.scene.add(this.sparkPoints);

    // ─── 3. Pooled 3D Tumbling Metallic/Paint Debris Shards (1 draw call!) ───
    this.maxDebris = 48;
    this.debrisDummy = new THREE.Object3D();
    this.debrisCol = new THREE.Color();
    this.debris = Array.from({ length: this.maxDebris }, () => ({
      active: false, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0, vr: 0, life: 0, maxLife: 0.85, floorY: 0.08, sc: 0.14
    }));
    const dGeo = new THREE.BoxGeometry(1, 0.28, 0.72);
    const dMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.65 });
    this.debrisInst = new THREE.InstancedMesh(dGeo, dMat, this.maxDebris);
    this.debrisInst.frustumCulled = false;
    for (let i = 0; i < this.maxDebris; i++) {
      this.debrisDummy.position.set(0, -999, 0);
      this.debrisDummy.scale.setScalar(0.001);
      this.debrisDummy.updateMatrix();
      this.debrisInst.setMatrixAt(i, this.debrisDummy.matrix);
      this.debrisCol.setHex(0x22262e);
      this.debrisInst.setColorAt(i, this.debrisCol);
    }
    this.debrisInst.instanceMatrix.needsUpdate = true;
    if (this.debrisInst.instanceColor) this.debrisInst.instanceColor.needsUpdate = true;
    this.scene.add(this.debrisInst);

    // ─── 4. Pooled Impact Dust / Concrete Puff (1 draw call!) ───
    this.maxPuffs = 28;
    this.puffPos = new Float32Array(this.maxPuffs * 3);
    this.puffCol = new Float32Array(this.maxPuffs * 3);
    this.puffs = Array.from({ length: this.maxPuffs }, () => ({
      active: false, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.55
    }));
    for (let i = 0; i < this.maxPuffs; i++) this.puffPos[i * 3 + 1] = -999;
    this.puffGeo = new THREE.BufferGeometry();
    this.puffGeo.setAttribute('position', new THREE.BufferAttribute(this.puffPos, 3));
    this.puffGeo.setAttribute('color', new THREE.BufferAttribute(this.puffCol, 3));
    this.puffMat = new THREE.PointsMaterial({
      size: 2.35,
      map: makeSparkTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });
    this.puffPoints = new THREE.Points(this.puffGeo, this.puffMat);
    this.puffPoints.frustumCulled = false;
    this.scene.add(this.puffPoints);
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

  /**
   * Combined realistic car impact burst: white-hot metallic sparks + tumbling debris shards
   * + billowing concrete/dust puff scaled by impact intensity (0..1).
   */
  emitImpact(x, z, nx = 0, nz = 1, intensity = 0.65, y = 0.55) {
    const k = Math.max(0.25, Math.min(1.2, intensity));
    this.emitSparks(x, z, nx, nz, Math.round(14 + k * 24), y);

    // Tumbling metallic / bumper / glass debris shards
    const shardPalette = [0x1c2028, 0x3a404a, 0xcbd5e1, 0x99a4b2, 0xd83640];
    const shardTarget = Math.round(4 + k * 10);
    let ds = 0;
    for (let i = 0; i < this.maxDebris && ds < shardTarget; i++) {
      const db = this.debris[i];
      if (db.active) continue;
      db.active = true;
      db.x = x + (Math.random() - 0.5) * 0.7;
      db.y = y + 0.1 + Math.random() * 0.3;
      db.z = z + (Math.random() - 0.5) * 0.7;
      const spread = (Math.random() - 0.5) * (10 + k * 10);
      const spd = (4 + Math.random() * 11) * (0.65 + k * 0.55);
      db.vx = nx * spd - nz * spread;
      db.vy = 3.2 + Math.random() * (5.5 + k * 4.5);
      db.vz = nz * spd + nx * spread;
      db.rx = Math.random() * 6;
      db.ry = Math.random() * 6;
      db.rz = Math.random() * 6;
      db.vr = 6 + Math.random() * 14;
      db.maxLife = 0.55 + Math.random() * 0.55;
      db.life = db.maxLife;
      db.floorY = Math.max(0.08, y - 0.45);
      db.sc = 0.10 + Math.random() * 0.18;
      this.debrisCol.setHex(shardPalette[(i + ds) % shardPalette.length]);
      this.debrisInst.setColorAt(i, this.debrisCol);
      ds++;
    }
    if (ds > 0 && this.debrisInst.instanceColor) this.debrisInst.instanceColor.needsUpdate = true;

    // Impact dust / smoke puff
    const puffTarget = Math.round(3 + k * 6);
    let ps = 0;
    for (let i = 0; i < this.maxPuffs && ps < puffTarget; i++) {
      const pf = this.puffs[i];
      if (pf.active) continue;
      pf.active = true;
      pf.x = x + (Math.random() - 0.5) * 0.9;
      pf.y = y + Math.random() * 0.3;
      pf.z = z + (Math.random() - 0.5) * 0.9;
      const spread = (Math.random() - 0.5) * 6;
      pf.vx = nx * (2 + Math.random() * 4.5) - nz * spread;
      pf.vy = 1.2 + Math.random() * 2.8;
      pf.vz = nz * (2 + Math.random() * 4.5) + nx * spread;
      pf.maxLife = 0.42 + Math.random() * 0.28;
      pf.life = pf.maxLife;
      ps++;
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

    // Update tumbling 3D debris shards
    let dDirty = false;
    for (let i = 0; i < this.maxDebris; i++) {
      const db = this.debris[i];
      if (!db.active) continue;
      dDirty = true;
      db.life -= dt;
      if (db.life <= 0) {
        db.active = false;
        this.debrisDummy.position.set(0, -999, 0);
        this.debrisDummy.scale.setScalar(0.001);
        this.debrisDummy.updateMatrix();
        this.debrisInst.setMatrixAt(i, this.debrisDummy.matrix);
        continue;
      }
      db.vy -= 21 * dt;
      db.x += db.vx * dt;
      db.y += db.vy * dt;
      db.z += db.vz * dt;
      if (db.y < db.floorY) {
        db.y = db.floorY;
        db.vy *= -0.38;
        db.vx *= 0.72;
        db.vz *= 0.72;
        db.vr *= 0.65;
      }
      db.rx += db.vr * dt;
      db.ry += db.vr * 0.7 * dt;
      db.rz += db.vr * 0.5 * dt;
      const sc = db.sc * Math.min(1, (db.life / db.maxLife) * 2.2);
      this.debrisDummy.position.set(db.x, db.y, db.z);
      this.debrisDummy.rotation.set(db.rx, db.ry, db.rz);
      this.debrisDummy.scale.setScalar(sc);
      this.debrisDummy.updateMatrix();
      this.debrisInst.setMatrixAt(i, this.debrisDummy.matrix);
    }
    if (dDirty) this.debrisInst.instanceMatrix.needsUpdate = true;

    // Update impact dust / smoke puffs
    let pDirty = false;
    for (let i = 0; i < this.maxPuffs; i++) {
      const pf = this.puffs[i];
      if (!pf.active) continue;
      pDirty = true;
      pf.life -= dt;
      if (pf.life <= 0) {
        pf.active = false;
        this.puffPos[i * 3 + 1] = -999;
        continue;
      }
      pf.vx *= 0.92;
      pf.vz *= 0.92;
      pf.x += pf.vx * dt;
      pf.y += pf.vy * dt;
      pf.z += pf.vz * dt;
      const a = (pf.life / pf.maxLife) * 0.72;
      this.puffPos[i * 3] = pf.x;
      this.puffPos[i * 3 + 1] = pf.y;
      this.puffPos[i * 3 + 2] = pf.z;
      this.puffCol[i * 3] = 0.72 * a;
      this.puffCol[i * 3 + 1] = 0.68 * a;
      this.puffCol[i * 3 + 2] = 0.64 * a;
    }
    if (pDirty) {
      this.puffGeo.attributes.position.needsUpdate = true;
      this.puffGeo.attributes.color.needsUpdate = true;
    }
  }
}
