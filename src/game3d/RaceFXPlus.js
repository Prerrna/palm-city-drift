import * as THREE from 'three';
import { getBridgeWaypoints, sampleBridgeStation } from './CityBridge.js';

function makeSoftDotTex() {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
  g.addColorStop(0.0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.6)');
  g.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

/**
 * Lightweight 2-draw-call pooled FX for:
 *  1) Finish-line neon fireworks (cyan, pink, gold, emerald bursts!)
 *  2) Wet-road rooster-tail water mist spray in Night/Rain mode
 *  3) Subtle atmospheric distant lightning timer
 */
export class RaceFXPlus {
  constructor(scene) {
    this.scene = scene;
    const dotTex = makeSoftDotTex();

    // ─── 1. Fireworks Pool (1 draw call!) ───
    this.maxFw = 220;
    this.fwPos = new Float32Array(this.maxFw * 3);
    this.fwCol = new Float32Array(this.maxFw * 3);
    this.fw = Array.from({ length: this.maxFw }, () => ({
      active: false, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, r: 1, g: 1, b: 1
    }));
    for (let i = 0; i < this.maxFw; i++) this.fwPos[i * 3 + 1] = -999;
    this.fwGeo = new THREE.BufferGeometry();
    this.fwGeo.setAttribute('position', new THREE.BufferAttribute(this.fwPos, 3));
    this.fwGeo.setAttribute('color', new THREE.BufferAttribute(this.fwCol, 3));
    this.fwPoints = new THREE.Points(this.fwGeo, new THREE.PointsMaterial({
      size: 1.85,
      map: dotTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }));
    this.fwPoints.frustumCulled = false;
    this.scene.add(this.fwPoints);

    // ─── 2. Wet-Road Rooster-Tail Mist Pool (1 draw call!) ───
    this.maxSpray = 110;
    this.sprayPos = new Float32Array(this.maxSpray * 3);
    this.sprayCol = new Float32Array(this.maxSpray * 3);
    this.spray = Array.from({ length: this.maxSpray }, () => ({
      active: false, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.5
    }));
    for (let i = 0; i < this.maxSpray; i++) this.sprayPos[i * 3 + 1] = -999;
    this.sprayGeo = new THREE.BufferGeometry();
    this.sprayGeo.setAttribute('position', new THREE.BufferAttribute(this.sprayPos, 3));
    this.sprayGeo.setAttribute('color', new THREE.BufferAttribute(this.sprayCol, 3));
    this.sprayPoints = new THREE.Points(this.sprayGeo, new THREE.PointsMaterial({
      size: 2.1,
      map: dotTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.36,
      depthWrite: false
    }));
    this.sprayPoints.frustumCulled = false;
    this.scene.add(this.sprayPoints);

    this.lightningTimer = 7.5;
    this.lightningFlash = 0;
  }

  burstFireworks(cx, cy, cz, count = 48) {
    const palette = [
      [0.0, 0.95, 1.0],
      [1.0, 0.18, 0.65],
      [1.0, 0.85, 0.25],
      [0.22, 1.0, 0.3]
    ];
    const pick = palette[Math.floor(Math.random() * palette.length)];
    let spawned = 0;
    for (let i = 0; i < this.maxFw && spawned < count; i++) {
      const f = this.fw[i];
      if (f.active) continue;
      f.active = true;
      f.x = cx;
      f.y = cy;
      f.z = cz;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      const spd = 8 + Math.random() * 16;
      f.vx = Math.sin(phi) * Math.cos(theta) * spd;
      f.vy = Math.cos(phi) * spd + 6;
      f.vz = Math.sin(phi) * Math.sin(theta) * spd;
      f.maxLife = 0.85 + Math.random() * 0.65;
      f.life = f.maxLife;
      f.r = pick[0];
      f.g = pick[1];
      f.b = pick[2];
      spawned++;
    }
  }

  emitWaterSpray(x, z, yaw, speed, y = 0) {
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    let spawned = 0;
    for (const side of [-1, 1]) {
      for (let i = 0; i < this.maxSpray && spawned < 2; i++) {
        const s = this.spray[i];
        if (s.active) continue;
        s.active = true;
        s.x = x - fwdX * 1.9 + rightX * side * 0.95;
        s.y = y + 0.25 + Math.random() * 0.25;
        s.z = z - fwdZ * 1.9 + rightZ * side * 0.95;
        s.vx = -fwdX * (6 + speed * 0.14) + (Math.random() - 0.5) * 2.5;
        s.vy = 2.0 + Math.random() * 3.0;
        s.vz = -fwdZ * (6 + speed * 0.14) + (Math.random() - 0.5) * 2.5;
        s.maxLife = 0.34 + Math.random() * 0.22;
        s.life = s.maxLife;
        s.floorY = y + 0.1;
        spawned++;
      }
      spawned = 0;
    }
  }

  update(dt, rainActive = false) {
    let fwDirty = false;
    for (let i = 0; i < this.maxFw; i++) {
      const f = this.fw[i];
      if (!f.active) continue;
      fwDirty = true;
      f.life -= dt;
      if (f.life <= 0) {
        f.active = false;
        this.fwPos[i * 3 + 1] = -999;
        continue;
      }
      f.vy -= 12 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.z += f.vz * dt;
      const a = f.life / f.maxLife;
      this.fwPos[i * 3] = f.x;
      this.fwPos[i * 3 + 1] = f.y;
      this.fwPos[i * 3 + 2] = f.z;
      this.fwCol[i * 3] = f.r * a;
      this.fwCol[i * 3 + 1] = f.g * a;
      this.fwCol[i * 3 + 2] = f.b * a;
    }
    if (fwDirty) {
      this.fwGeo.attributes.position.needsUpdate = true;
      this.fwGeo.attributes.color.needsUpdate = true;
    }

    let spDirty = false;
    for (let i = 0; i < this.maxSpray; i++) {
      const s = this.spray[i];
      if (!s.active) continue;
      spDirty = true;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        this.sprayPos[i * 3 + 1] = -999;
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.vy -= 5.5 * dt;
      const a = s.life / s.maxLife;
      this.sprayPos[i * 3] = s.x;
      const fy = s.floorY !== undefined ? s.floorY : 0.1;
      this.sprayPos[i * 3 + 1] = Math.max(fy, s.y);
      this.sprayPos[i * 3 + 2] = s.z;
      this.sprayCol[i * 3] = 0.72 * a;
      this.sprayCol[i * 3 + 1] = 0.88 * a;
      this.sprayCol[i * 3 + 2] = 1.0 * a;
    }
    if (spDirty) {
      this.sprayGeo.attributes.position.needsUpdate = true;
      this.sprayGeo.attributes.color.needsUpdate = true;
    }

    // Subtle distant lightning pulse in rain mode
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.8);
    }
    if (rainActive) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 7 + Math.random() * 8;
        this.lightningFlash = 0.42;
      }
    }
    return this.lightningFlash;
  }
}

export const FLAT_CITY_WAYPOINTS = [
  [208, -280], [208, 0], [208, 312], [0, 312], [-208, 312],
  [-208, 0], [-208, -312], [0, -312], [208, -312]
];

const sBridge0 = sampleBridgeStation(0);
const sCityStart = sampleBridgeStation(Math.floor(540 * 0.77));
const sIndStart = sampleBridgeStation(Math.floor(540 * 0.56));
export const BRIDGE_CITY_WAYPOINTS = getBridgeWaypoints(16);

function rotateWps(wps, shift) {
  const n = wps.length;
  return wps.map((_, i) => wps[(i + shift) % n]);
}

export const CIRCUITS = [
  {
    id: 'ocean',
    label: 'SEA LINK ↔ CITY',
    timeKey: 'sunset',
    rain: false,
    fullBridge: true,
    startX: sBridge0.x,
    startZ: sBridge0.z,
    startY: sBridge0.y,
    startYaw: sBridge0.yaw,
    waypoints: BRIDGE_CITY_WAYPOINTS
  },
  {
    id: 'express',
    label: 'CITY → SEA LINK',
    timeKey: 'night',
    rain: true,
    fullBridge: true,
    startX: sCityStart.x,
    startZ: sCityStart.z,
    startY: sCityStart.y,
    startYaw: sCityStart.yaw,
    waypoints: rotateWps(BRIDGE_CITY_WAYPOINTS, 12)
  },
  {
    id: 'marina',
    label: 'INDUSTRIAL RUN',
    timeKey: 'day',
    rain: false,
    fullBridge: true,
    startX: sIndStart.x,
    startZ: sIndStart.z,
    startY: sIndStart.y,
    startYaw: sIndStart.yaw,
    waypoints: rotateWps(BRIDGE_CITY_WAYPOINTS, 9)
  }
];
