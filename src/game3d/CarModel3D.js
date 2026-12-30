import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ACCESSORY_OPTIONS, DEFAULT_CUSTOM } from '../data/catalog.js';

const STYLE_TO_GLB = {
  porsche: './models/car_gt3rs.glb',
  lambo: './models/car_huracan.glb',
  f40: './models/car_488gtb.glb',
  mclaren: './models/car_720s.glb',
  gtr: './models/car_gtr35.glb',
  amg: './models/car_amggt.glb',
  cyber: './models/car_cyber.glb',
  redwing: './models/car_redwing.glb'
};

const glbCache = new Map();
const glbWaiters = new Map();
const glbLoading = new Set();
const sharedGLTFLoader = new GLTFLoader();

function requestBlenderCarGLB(style, cb) {
  const url = STYLE_TO_GLB[style] || './models/supercar_hero.glb';
  const cached = glbCache.get(url);
  if (cached) {
    cb(cached, Boolean(STYLE_TO_GLB[style]));
    return;
  }
  if (!glbWaiters.has(url)) glbWaiters.set(url, []);
  glbWaiters.get(url).push({ cb, isDedicated: Boolean(STYLE_TO_GLB[style]) });
  if (glbLoading.has(url)) return;
  glbLoading.add(url);
  sharedGLTFLoader.load(url, (gltf) => {
    glbCache.set(url, gltf.scene);
    glbLoading.delete(url);
    const waiters = glbWaiters.get(url) || [];
    glbWaiters.set(url, []);
    while (waiters.length) {
      const w = waiters.shift();
      try { w.cb(gltf.scene, w.isDedicated); } catch { /* ignore */ }
    }
  }, undefined, () => {
    glbLoading.delete(url);
    glbWaiters.set(url, []);
  });
}

function findOpt(list, id) {
  return list.find((item) => item.id === id) || list[0];
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Smooth Catmull-Rom interpolation across control points [t, val]
function evalCurve(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  if (t >= keys[keys.length - 1][0]) return keys[keys.length - 1][1];
  let idx = 0;
  for (let i = 0; i < keys.length - 1; i++) {
    if (t >= keys[i][0] && t <= keys[i + 1][0]) {
      idx = i;
      break;
    }
  }
  const p0 = keys[Math.max(0, idx - 1)];
  const p1 = keys[idx];
  const p2 = keys[idx + 1];
  const p3 = keys[Math.min(keys.length - 1, idx + 2)];
  const u = (t - p1[0]) / Math.max(1e-5, p2[0] - p1[0]);
  const u2 = u * u;
  const u3 = u2 * u;
  return 0.5 * (
    (2 * p1[1]) +
    (-p0[1] + p2[1]) * u +
    (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * u2 +
    (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * u3
  );
}

// ─── Shared Procedural Automotive PBR Textures ───

let cachedGlowTex = null;
function getGlowTexture() {
  if (cachedGlowTex) return cachedGlowTex;
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(48, 48, 2, 48, 48, 46);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.72)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 96, 96);
  cachedGlowTex = new THREE.CanvasTexture(c);
  return cachedGlowTex;
}

// Bright glossy diagonal carbon-fiber weave (so clearcoat reflects sky instead of turning pitch black!)
let cachedCarbonTex = null;
function getCarbonTexture() {
  if (cachedCarbonTex) return cachedCarbonTex;
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4a5264';
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = '#758199';
  for (let y = 0; y < 32; y += 8) {
    for (let x = 0; x < 32; x += 8) {
      ctx.fillRect(x, y, 4, 4);
      ctx.fillRect(x + 4, y + 4, 4, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  cachedCarbonTex = tex;
  return cachedCarbonTex;
}

let cachedRotorTex = null;
function getRotorTexture() {
  if (cachedRotorTex) return cachedRotorTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a8b2c0';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  for (let r = 24; r < 62; r += 4) {
    ctx.beginPath();
    ctx.arc(64, 64, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#252a33';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    for (const r of [34, 44, 54]) {
      const ang = a + (r - 34) * 0.015;
      ctx.beginPath();
      ctx.arc(64 + Math.cos(ang) * r, 64 + Math.sin(ang) * r, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  cachedRotorTex = new THREE.CanvasTexture(c);
  return cachedRotorTex;
}

// Cached shared contact shadow, plate & underglow textures (zero per-spawn leaks!)
let cachedShadowTex = null;
function getContactShadowTexture() {
  if (cachedShadowTex) return cachedShadowTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 64, 12, 32, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.88)');
  g.addColorStop(0.62, 'rgba(0,0,0,0.44)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 128);
  cachedShadowTex = new THREE.CanvasTexture(c);
  return cachedShadowTex;
}

let cachedPlateTex = null;
function getPlateTexture() {
  if (cachedPlateTex) return cachedPlateTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 40;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff5dc';
  ctx.fillRect(0, 0, 128, 40);
  ctx.strokeStyle = '#ff2ea6';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 36);
  ctx.fillStyle = '#18142b';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PALM 305', 64, 21);
  cachedPlateTex = new THREE.CanvasTexture(c);
  return cachedPlateTex;
}

const underglowTexCache = new Map();
function getUnderglowTexture(colorHex) {
  if (underglowTexCache.has(colorHex)) return underglowTexCache.get(colorHex);
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  const hex = `#${colorHex.toString(16).padStart(6, '0')}`;
  const g = ctx.createRadialGradient(32, 64, 10, 32, 64, 60);
  g.addColorStop(0, hex + 'ff');
  g.addColorStop(0.55, hex + '77');
  g.addColorStop(1, hex + '00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 128);
  const tex = new THREE.CanvasTexture(c);
  underglowTexCache.set(colorHex, tex);
  return tex;
}

let cachedFlakeTex = null;
function getMetallicFlakeRoughness() {
  if (cachedFlakeTex) return cachedFlakeTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  // Base near 0.85 so roughnessMap adds subtle flake texture without collapsing roughness to 0!
  ctx.fillStyle = '#d4d4d4';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const x = (i * 53) % 128;
    const y = (i * 97) % 128;
    const v = 192 + ((i * 29) % 44);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  cachedFlakeTex = tex;
  return cachedFlakeTex;
}

/**
 * Watertight compound-curved BufferGeometry lofted along +Z
 * with guaranteed outward vertex normals and closed front/rear caps.
 */
function buildLoftedSurface(zStops, stationFn) {
  const rings = [];
  for (let i = 0; i < zStops.length; i++) {
    const z = zStops[i];
    const rightPts = stationFn(z);
    const ring = [];
    for (let j = 0; j < rightPts.length; j++) {
      ring.push([rightPts[j][0], rightPts[j][1], z]);
    }
    for (let j = rightPts.length - 2; j >= 1; j--) {
      ring.push([-rightPts[j][0], rightPts[j][1], z]);
    }
    rings.push(ring);
  }

  const nStations = rings.length;
  const nRing = rings[0].length;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < nStations; i++) {
    const v = i / Math.max(1, nStations - 1);
    for (let j = 0; j < nRing; j++) {
      const p = rings[i][j];
      positions.push(p[0], p[1], p[2]);
      uvs.push(j / nRing, v);
    }
  }

  for (let i = 0; i < nStations - 1; i++) {
    const rowA = i * nRing;
    const rowB = (i + 1) * nRing;
    for (let j = 0; j < nRing; j++) {
      const jNext = (j + 1) % nRing;
      const a = rowA + j;
      const b = rowA + jNext;
      const c = rowB + jNext;
      const d = rowB + j;
      indices.push(a, b, c, a, c, d);
    }
  }

  // Rear cap (normal -Z)
  let rCy = 0;
  for (let j = 0; j < nRing; j++) rCy += rings[0][j][1];
  rCy /= nRing;
  const rearCenterIdx = positions.length / 3;
  positions.push(0, rCy, zStops[0]);
  uvs.push(0.5, 0);
  for (let j = 0; j < nRing; j++) {
    const jNext = (j + 1) % nRing;
    indices.push(rearCenterIdx, jNext, j);
  }

  // Front cap (normal +Z)
  let fCy = 0;
  const lastRing = rings[nStations - 1];
  for (let j = 0; j < nRing; j++) fCy += lastRing[j][1];
  fCy /= nRing;
  const frontCenterIdx = positions.length / 3;
  positions.push(0, fCy, zStops[nStations - 1]);
  uvs.push(0.5, 1);
  const fRow = (nStations - 1) * nRing;
  for (let j = 0; j < nRing; j++) {
    const jNext = (j + 1) % nRing;
    indices.push(frontCenterIdx, fRow + j, fRow + jNext);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Real rounded-shoulder LatheGeometry tire + deep-dish concave multi-spoke forged rim
 * (properly radial split Y-spokes!) + cross-drilled rotor + sleek painted caliper.
 */
function createWheel(radius, width, rimColor = 0xe2e9f2, side = 1, caliperColor = 0xff2238) {
  const pivot = new THREE.Group();
  const spin = new THREE.Group();
  pivot.add(spin);

  // Smooth rounded low-profile tire via LatheGeometry
  const hw = width * 0.5;
  const rRim = radius * 0.72;
  const tirePts = [
    new THREE.Vector2(rRim - 0.015, -hw * 0.94),
    new THREE.Vector2(rRim + 0.02, -hw * 0.98),
    new THREE.Vector2(radius * 0.87, -hw),
    new THREE.Vector2(radius * 0.97, -hw * 0.88),
    new THREE.Vector2(radius, -hw * 0.72),
    new THREE.Vector2(radius, hw * 0.72),
    new THREE.Vector2(radius * 0.97, hw * 0.88),
    new THREE.Vector2(radius * 0.87, hw),
    new THREE.Vector2(rRim + 0.02, hw * 0.98),
    new THREE.Vector2(rRim - 0.015, hw * 0.94)
  ];
  const tireGeom = new THREE.LatheGeometry(tirePts, 20);
  tireGeom.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x0f1218,
    roughness: 0.78,
    metalness: 0.1
  });
  const tire = new THREE.Mesh(tireGeom, tireMat);
  spin.add(tire);

  // Deep-dish stepped forged alloy barrel via LatheGeometry
  const barrelMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    metalness: 0.88,
    roughness: rimColor === 0xffffff ? 0.16 : 0.24,
    envMapIntensity: 0.72,
    side: THREE.DoubleSide
  });
  const barrelPts = [
    new THREE.Vector2(rRim * 0.84, -hw * 0.7),
    new THREE.Vector2(rRim * 0.89, hw * 0.42),
    new THREE.Vector2(rRim * 0.96, hw * 0.82),
    new THREE.Vector2(rRim + 0.01, hw * 0.96),
    new THREE.Vector2(rRim - 0.02, hw * 0.98),
    new THREE.Vector2(rRim * 0.91, hw * 0.78),
    new THREE.Vector2(rRim * 0.86, hw * 0.3)
  ];
  const barrelGeom = new THREE.LatheGeometry(barrelPts, 20);
  barrelGeom.rotateZ(side > 0 ? -Math.PI / 2 : Math.PI / 2);
  spin.add(new THREE.Mesh(barrelGeom, barrelMat));

  // Cross-drilled metallic brake rotor disc inside wheel (heats cherry-red on hard braking!)
  const rotorMat = new THREE.MeshStandardMaterial({
    map: getRotorTexture(),
    metalness: 0.92,
    roughness: 0.3,
    emissive: 0xff2b00,
    emissiveIntensity: 0
  });
  const rotor = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, 0.036, 26),
    rotorMat
  );
  rotor.rotation.z = Math.PI / 2;
  rotor.position.x = side * (width * 0.1);
  spin.add(rotor);

  // Inner dark rotor hat
  const hat = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.25, radius * 0.25, 0.06, 20),
    new THREE.MeshStandardMaterial({ color: 0x1d222c, metalness: 0.88, roughness: 0.26 })
  );
  hat.rotation.z = Math.PI / 2;
  hat.position.x = side * (width * 0.16);
  spin.add(hat);

  // Concave center hub + forged red anodized center-lock nut
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.15, radius * 0.19, 0.12, 18),
    new THREE.MeshStandardMaterial({ color: 0x262b38, metalness: 0.92, roughness: 0.2 })
  );
  hub.rotation.z = Math.PI / 2;
  hub.position.x = side * (width * 0.28);
  spin.add(hub);

  const lockNut = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.075, radius * 0.085, 0.16, 6),
    new THREE.MeshPhysicalMaterial({ color: 0xff2240, metalness: 0.88, roughness: 0.16, clearcoat: 1.0 })
  );
  lockNut.rotation.z = Math.PI / 2;
  lockNut.position.x = side * (width * 0.31);
  spin.add(lockNut);

  // 10 crisp RADIAL forged split Y-spokes (rotation.x = a points outward from hub!)
  const spokeMat = new THREE.MeshPhysicalMaterial({
    color: rimColor,
    metalness: 0.88,
    roughness: 0.22,
    clearcoat: 0.45,
    envMapIntensity: 0.72
  });
  const spokeLen = rRim * 0.8;
  const spokeMidR = radius * 0.4;
  for (let i = 0; i < 5; i++) {
    const baseAng = (i / 5) * Math.PI * 2;
    for (const sOff of [-0.14, 0.14]) {
      const a = baseAng + sOff;
      const spokeGroup = new THREE.Group();
      spokeGroup.rotation.x = a;
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.032, spokeLen, 0.028), spokeMat);
      sp.position.set(side * (width * 0.34), spokeMidR, sOff * radius * 0.18);
      sp.rotation.z = side * -0.18; // true concave dish taper toward hub!
      sp.rotation.x = sOff * 0.48; // clean V/Y split outward!
      spokeGroup.add(sp);
      spin.add(spokeGroup);
    }
  }

  // Sleek painted 6-piston Brembo caliper (live customizable color!)
  const caliper = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, radius * 0.36, 0.14),
    new THREE.MeshPhysicalMaterial({ color: caliperColor, metalness: 0.55, roughness: 0.14, clearcoat: 1.0 })
  );
  caliper.position.set(side * (width * 0.16), radius * 0.08, -radius * 0.39);
  pivot.add(caliper);

  return { pivot, spin, rotorMat };
}

/**
 * Distinct real-world supercar parametric curves for all 10 original-IP cars.
 * Front fender beltlines stay >= 0.80 so painted curved haunches cleanly wrap
 * OVER the front and rear tires with zero clipping!
 */
function getCarSpec(style) {
  switch (style) {
    case 'porsche':
      return {
        len: 4.58, halfW: 1.03, wR: 0.36, frontZ: 1.32, rearZ: -1.3,
        widthKeys: [[-1.0, 0.78], [-0.86, 0.96], [-0.56, 1.07], [-0.1, 0.95], [0.3, 0.98], [0.6, 1.04], [0.88, 0.91], [1.0, 0.66]],
        botKeys: [[-1.0, 0.31], [-0.85, 0.21], [0.0, 0.17], [0.86, 0.2], [1.0, 0.24]],
        beltKeys: [[-1.0, 0.68], [-0.82, 0.91], [-0.52, 0.96], [0.0, 0.9], [0.56, 0.88], [0.78, 0.81], [0.94, 0.58], [1.0, 0.42]],
        centerCrown: [[-1.0, 0.72], [-0.82, 0.95], [-0.5, 1.0], [0.0, 0.91], [0.54, 0.8], [0.78, 0.66], [0.95, 0.48], [1.0, 0.38]],
        fenderPeaks: true,
        cabStart: -0.72, cabEnd: 0.42,
        cabRoofKeys: [[-0.72, 0.94], [-0.46, 1.24], [-0.14, 1.35], [0.1, 1.31], [0.42, 0.86]],
        cabBaseW: 0.8, cabTopW: 0.58,
        tailStyle: 'bar', headStyle: 'round', defaultWing: 'swan', carbonRoof: false, rearHaunch: 0.08
      };
    case 'lambo':
      return {
        len: 4.82, halfW: 1.08, wR: 0.365, frontZ: 1.42, rearZ: -1.4,
        widthKeys: [[-1.0, 0.8], [-0.86, 0.98], [-0.58, 1.06], [-0.08, 0.95], [0.32, 0.98], [0.6, 1.04], [0.88, 0.9], [1.0, 0.64]],
        botKeys: [[-1.0, 0.29], [-0.85, 0.19], [0.0, 0.15], [0.86, 0.17], [1.0, 0.21]],
        beltKeys: [[-1.0, 0.66], [-0.84, 0.89], [-0.48, 0.94], [0.05, 0.89], [0.58, 0.86], [0.78, 0.77], [0.94, 0.52], [1.0, 0.34]],
        centerCrown: [[-1.0, 0.7], [-0.82, 0.93], [-0.46, 0.97], [0.05, 0.9], [0.56, 0.78], [0.78, 0.65], [0.94, 0.45], [1.0, 0.32]],
        fenderPeaks: true,
        cabStart: -0.58, cabEnd: 0.5,
        cabRoofKeys: [[-0.58, 0.92], [-0.26, 1.16], [0.06, 1.17], [0.26, 1.1], [0.5, 0.78]],
        cabBaseW: 0.82, cabTopW: 0.62,
        tailStyle: 'yblade', headStyle: 'sharp', defaultWing: 'gt', carbonRoof: true, rearHaunch: 0.08
      };
    case 'jesko':
      return {
        len: 4.86, halfW: 1.07, wR: 0.365, frontZ: 1.44, rearZ: -1.4,
        widthKeys: [[-1.0, 0.78], [-0.86, 0.97], [-0.56, 1.05], [-0.08, 0.92], [0.32, 0.97], [0.6, 1.04], [0.88, 0.89], [1.0, 0.62]],
        botKeys: [[-1.0, 0.28], [-0.85, 0.18], [0.0, 0.15], [0.86, 0.16], [1.0, 0.2]],
        beltKeys: [[-1.0, 0.66], [-0.82, 0.89], [-0.48, 0.95], [0.06, 0.9], [0.58, 0.87], [0.78, 0.77], [0.94, 0.51], [1.0, 0.34]],
        centerCrown: [[-1.0, 0.72], [-0.82, 0.94], [-0.46, 0.99], [0.06, 0.92], [0.56, 0.78], [0.78, 0.63], [0.94, 0.44], [1.0, 0.31]],
        fenderPeaks: true,
        cabStart: -0.52, cabEnd: 0.48,
        cabRoofKeys: [[-0.52, 0.93], [-0.22, 1.24], [0.06, 1.24], [0.24, 1.15], [0.48, 0.8]],
        cabBaseW: 0.76, cabTopW: 0.54,
        tailStyle: 'bar', headStyle: 'sharp', defaultWing: 'swan', carbonRoof: true, rearHaunch: 0.08
      };
    case 'bugatti':
      return {
        len: 4.68, halfW: 1.08, wR: 0.365, frontZ: 1.36, rearZ: -1.34,
        widthKeys: [[-1.0, 0.8], [-0.86, 0.98], [-0.56, 1.07], [-0.08, 0.96], [0.32, 0.98], [0.6, 1.04], [0.88, 0.91], [1.0, 0.64]],
        botKeys: [[-1.0, 0.29], [-0.85, 0.2], [0.0, 0.16], [0.86, 0.18], [1.0, 0.22]],
        beltKeys: [[-1.0, 0.69], [-0.84, 0.92], [-0.48, 0.96], [0.04, 0.92], [0.56, 0.89], [0.78, 0.8], [0.94, 0.56], [1.0, 0.38]],
        centerCrown: [[-1.0, 0.73], [-0.82, 0.96], [-0.46, 1.0], [0.04, 0.95], [0.54, 0.88], [0.78, 0.76], [0.94, 0.55], [1.0, 0.38]],
        fenderPeaks: false,
        cabStart: -0.58, cabEnd: 0.46,
        cabRoofKeys: [[-0.58, 0.94], [-0.26, 1.24], [0.05, 1.26], [0.22, 1.19], [0.46, 0.84]],
        cabBaseW: 0.82, cabTopW: 0.6,
        tailStyle: 'bar', headStyle: 'quad', defaultWing: 'none', carbonRoof: false, rearHaunch: 0.08
      };
    case 'f40':
      return {
        len: 4.58, halfW: 1.05, wR: 0.355, frontZ: 1.3, rearZ: -1.28,
        widthKeys: [[-1.0, 0.82], [-0.86, 0.99], [-0.56, 1.05], [-0.08, 0.96], [0.32, 0.98], [0.6, 1.03], [0.88, 0.91], [1.0, 0.65]],
        botKeys: [[-1.0, 0.28], [-0.85, 0.19], [0.0, 0.16], [0.86, 0.17], [1.0, 0.22]],
        beltKeys: [[-1.0, 0.66], [-0.86, 0.86], [-0.48, 0.9], [0.05, 0.86], [0.56, 0.84], [0.78, 0.75], [0.94, 0.51], [1.0, 0.35]],
        centerCrown: [[-1.0, 0.69], [-0.84, 0.89], [-0.46, 0.93], [0.05, 0.88], [0.54, 0.78], [0.78, 0.65], [0.94, 0.45], [1.0, 0.32]],
        fenderPeaks: true,
        cabStart: -0.5, cabEnd: 0.42,
        cabRoofKeys: [[-0.5, 0.88], [-0.2, 1.16], [0.04, 1.17], [0.2, 1.1], [0.42, 0.78]],
        cabBaseW: 0.8, cabTopW: 0.6,
        tailStyle: 'quadround', headStyle: 'wide', defaultWing: 'f40', carbonRoof: false, rearHaunch: 0.07
      };
    case 'mustang':
      return {
        len: 4.86, halfW: 1.04, wR: 0.37, frontZ: 1.38, rearZ: -1.36,
        widthKeys: [[-1.0, 0.82], [-0.86, 0.97], [-0.56, 1.04], [-0.08, 0.95], [0.34, 0.98], [0.62, 1.03], [0.88, 0.92], [1.0, 0.7]],
        botKeys: [[-1.0, 0.32], [-0.85, 0.22], [0.0, 0.18], [0.86, 0.2], [1.0, 0.24]],
        beltKeys: [[-1.0, 0.76], [-0.86, 0.97], [-0.5, 1.0], [0.04, 0.96], [0.58, 0.92], [0.82, 0.85], [0.96, 0.68], [1.0, 0.45]],
        centerCrown: [[-1.0, 0.78], [-0.84, 1.0], [-0.48, 1.03], [0.04, 0.99], [0.56, 0.96], [0.82, 0.89], [0.96, 0.72], [1.0, 0.47]],
        fenderPeaks: false,
        cabStart: -0.7, cabEnd: 0.28,
        cabRoofKeys: [[-0.7, 0.97], [-0.42, 1.32], [-0.14, 1.38], [0.04, 1.34], [0.28, 0.93]],
        cabBaseW: 0.82, cabTopW: 0.62,
        tailStyle: 'bars3', headStyle: 'wide', defaultWing: 'ducktail', carbonRoof: false, rearHaunch: 0.07
      };
    case 'supra':
      return {
        len: 4.58, halfW: 1.03, wR: 0.355, frontZ: 1.3, rearZ: -1.3,
        widthKeys: [[-1.0, 0.8], [-0.86, 0.97], [-0.56, 1.05], [-0.08, 0.94], [0.32, 0.98], [0.6, 1.03], [0.88, 0.9], [1.0, 0.65]],
        botKeys: [[-1.0, 0.29], [-0.85, 0.2], [0.0, 0.16], [0.86, 0.18], [1.0, 0.22]],
        beltKeys: [[-1.0, 0.7], [-0.84, 0.91], [-0.48, 0.95], [0.05, 0.9], [0.56, 0.87], [0.8, 0.78], [0.95, 0.56], [1.0, 0.38]],
        centerCrown: [[-1.0, 0.74], [-0.82, 0.95], [-0.46, 0.98], [0.05, 0.94], [0.54, 0.88], [0.8, 0.77], [0.95, 0.57], [1.0, 0.39]],
        fenderPeaks: false,
        cabStart: -0.7, cabEnd: 0.32,
        cabRoofKeys: [[-0.7, 0.92], [-0.4, 1.24], [-0.12, 1.3], [0.06, 1.26], [0.32, 0.86]],
        cabBaseW: 0.8, cabTopW: 0.6,
        tailStyle: 'twin', headStyle: 'wide', defaultWing: 'supra', carbonRoof: false, rearHaunch: 0.08
      };
    case 'amg':
      return {
        len: 4.7, halfW: 1.05, wR: 0.36, frontZ: 1.36, rearZ: -1.34,
        widthKeys: [[-1.0, 0.8], [-0.86, 0.97], [-0.56, 1.05], [-0.08, 0.95], [0.34, 0.98], [0.6, 1.03], [0.88, 0.91], [1.0, 0.66]],
        botKeys: [[-1.0, 0.29], [-0.85, 0.2], [0.0, 0.16], [0.86, 0.18], [1.0, 0.22]],
        beltKeys: [[-1.0, 0.68], [-0.84, 0.9], [-0.48, 0.94], [0.04, 0.91], [0.56, 0.89], [0.8, 0.82], [0.95, 0.58], [1.0, 0.39]],
        centerCrown: [[-1.0, 0.72], [-0.82, 0.94], [-0.46, 0.97], [0.04, 0.95], [0.54, 0.92], [0.8, 0.84], [0.95, 0.61], [1.0, 0.4]],
        fenderPeaks: false,
        cabStart: -0.74, cabEnd: 0.18,
        cabRoofKeys: [[-0.74, 0.9], [-0.48, 1.23], [-0.22, 1.3], [-0.04, 1.26], [0.18, 0.9]],
        cabBaseW: 0.79, cabTopW: 0.58,
        tailStyle: 'twin', headStyle: 'sharp', defaultWing: 'gt', carbonRoof: true, rearHaunch: 0.07
      };
    case 'mclaren':
      return {
        len: 4.64, halfW: 1.06, wR: 0.36, frontZ: 1.34, rearZ: -1.32,
        widthKeys: [[-1.0, 0.78], [-0.86, 0.96], [-0.56, 1.06], [-0.08, 0.91], [0.32, 0.97], [0.6, 1.04], [0.88, 0.89], [1.0, 0.62]],
        botKeys: [[-1.0, 0.28], [-0.85, 0.18], [0.0, 0.15], [0.86, 0.17], [1.0, 0.2]],
        beltKeys: [[-1.0, 0.65], [-0.84, 0.87], [-0.48, 0.93], [0.05, 0.89], [0.56, 0.86], [0.78, 0.77], [0.94, 0.52], [1.0, 0.34]],
        centerCrown: [[-1.0, 0.69], [-0.82, 0.91], [-0.46, 0.96], [0.05, 0.91], [0.54, 0.78], [0.78, 0.64], [0.94, 0.45], [1.0, 0.32]],
        fenderPeaks: true,
        cabStart: -0.54, cabEnd: 0.46,
        cabRoofKeys: [[-0.54, 0.91], [-0.24, 1.2], [0.06, 1.22], [0.24, 1.14], [0.46, 0.79]],
        cabBaseW: 0.77, cabTopW: 0.54,
        tailStyle: 'bar', headStyle: 'sharp', defaultWing: 'gt', carbonRoof: true, rearHaunch: 0.08
      };
    case 'gtr':
    default:
      return {
        len: 4.68, halfW: 1.04, wR: 0.365, frontZ: 1.36, rearZ: -1.34,
        widthKeys: [[-1.0, 0.82], [-0.86, 0.98], [-0.56, 1.05], [-0.08, 0.96], [0.34, 0.98], [0.6, 1.03], [0.88, 0.92], [1.0, 0.68]],
        botKeys: [[-1.0, 0.31], [-0.85, 0.22], [0.0, 0.17], [0.86, 0.2], [1.0, 0.24]],
        beltKeys: [[-1.0, 0.75], [-0.86, 0.93], [-0.5, 0.96], [0.05, 0.94], [0.58, 0.9], [0.82, 0.81], [0.96, 0.62], [1.0, 0.42]],
        centerCrown: [[-1.0, 0.78], [-0.84, 0.97], [-0.48, 0.99], [0.05, 0.96], [0.56, 0.92], [0.82, 0.83], [0.96, 0.64], [1.0, 0.44]],
        fenderPeaks: false,
        cabStart: -0.68, cabEnd: 0.3,
        cabRoofKeys: [[-0.68, 0.95], [-0.4, 1.33], [-0.1, 1.37], [0.08, 1.33], [0.3, 0.91]],
        cabBaseW: 0.81, cabTopW: 0.61,
        tailStyle: 'quadround', headStyle: 'wide', defaultWing: 'gt', carbonRoof: false, rearHaunch: 0.07
      };
  }
}

/**
 * Generates the sculpted compound-curved automotive main body shell
 * with true carved semicircular wheel-arch cutouts so ALL FOUR WHEELS,
 * tires, rims, and brake calipers are 100% visible, flush, and unobstructed!
 */
function buildSculptedBodyGeometry(spec, wideAdd) {
  const halfLen = spec.len * 0.5;
  const baseHW = spec.halfW + wideAdd * 0.5;
  const wR = spec.wR;
  const archR = wR + 0.075;

  // Smooth transition right through the wheel arch (prevents diagonal facet folds!)
  const zStops = [];
  const nSeg = 38;
  for (let i = 0; i <= nSeg; i++) {
    zStops.push(-halfLen + (i / nSeg) * spec.len);
  }

  return buildLoftedSurface(zStops, (z) => {
    const zNorm = clamp(z / halfLen, -1, 1);

    const wScale = evalCurve(spec.widthKeys, zNorm);
    const yBotBase = evalCurve(spec.botKeys, zNorm);
    const yBelt = evalCurve(spec.beltKeys, zNorm);
    const yCenter = evalCurve(spec.centerCrown, zNorm);

    // Muscular flare & true circular wheel-arch recess cutout at both axles!
    const dFront = Math.abs(z - spec.frontZ);
    const dRear = Math.abs(z - spec.rearZ);
    let archFlare = 0;
    let archCutH = 0;
    let inArch = 0;
    if (dFront < archR) {
      const s = smoothstep(archR, 0, dFront);
      const circle = Math.sqrt(Math.max(0, archR * archR - dFront * dFront));
      archFlare = Math.max(archFlare, s * (0.07 + wideAdd * 0.35));
      archCutH = Math.max(archCutH, wR + circle * 0.92);
      inArch = Math.max(inArch, s);
    }
    if (dRear < archR + 0.025) {
      const ar = archR + 0.025;
      const s = smoothstep(ar, 0, dRear);
      const circle = Math.sqrt(Math.max(0, ar * ar - dRear * dRear));
      archFlare = Math.max(archFlare, s * (spec.rearHaunch + wideAdd * 0.4));
      archCutH = Math.max(archCutH, wR + 0.015 + circle * 0.92);
      inArch = Math.max(inArch, s);
    }

    const hwOuter = baseHW * wScale + archFlare;
    const hwRock = hwOuter * 0.91;
    // Softly recess arch pocket inward (eliminates diagonal Z-fold triangles!)
    const tuckFactor = smoothstep(0.0, 0.72, inArch);
    const archWallX = hwOuter * (1 - tuckFactor) + 0.68 * tuckFactor;

    const ySill = yBotBase + (archCutH > 0 ? Math.min(0.4, archCutH * 0.56) : 0);
    const yMidLo = Math.max(ySill + 0.05, archCutH > 0 ? Math.min(yBelt - 0.14, archCutH * 0.92) : ySill + (yBelt - ySill) * 0.35);
    const yMidHi = Math.max(yMidLo + 0.05, ySill + (yBelt - ySill) * 0.78);

    const inDoor = smoothstep(-1.05, -0.45, z) * (1 - smoothstep(0.45, 1.05, z));
    const doorScallop = inDoor * 0.055;

    const fPeak = (spec.fenderPeaks && zNorm > 0.35 && zNorm < 0.88)
      ? 0.052 * Math.sin(((zNorm - 0.35) / 0.53) * Math.PI)
      : 0;
    const yShoulder = Math.max(yBelt + fPeak, archCutH > 0 ? Math.min(yBelt + 0.06, archCutH + 0.04) : yBelt);
    const yCrownMid = Math.max(yCenter, yShoulder) * 0.42 + Math.min(yCenter, yShoulder) * 0.58 + fPeak * 0.32;

    const tipPinch = 1 - 0.1 * Math.pow(Math.abs(zNorm), 10);

    return [
      [0, yBotBase],
      [Math.min(hwRock * 0.62, archWallX) * tipPinch, yBotBase + 0.01],
      [Math.min(hwRock, archWallX) * tipPinch, ySill],
      [Math.min(hwOuter - doorScallop * 0.75, archWallX) * tipPinch, yMidLo],
      [(hwOuter - doorScallop * 0.2) * tipPinch, yMidHi],
      [hwOuter * 0.97 * tipPinch, Math.max(yMidHi + 0.02, yBelt - 0.015)],
      [hwOuter * 0.88 * tipPinch, yShoulder],
      [hwOuter * 0.52 * tipPinch, yCrownMid],
      [0, yCenter]
    ];
  });
}

/**
 * Smooth compound-curved teardrop greenhouse (cabin glass).
 */
function buildSculptedGlassGeometry(spec, wideAdd) {
  const halfLen = spec.len * 0.5;
  const baseHW = (spec.halfW + wideAdd * 0.35) * spec.cabBaseW;
  const topHW = (spec.halfW + wideAdd * 0.35) * spec.cabTopW;
  const z0 = spec.cabStart * halfLen;
  const z1 = spec.cabEnd * halfLen;
  const span = z1 - z0;

  const zStops = [];
  const nSeg = 14;
  for (let i = 0; i <= nSeg; i++) {
    zStops.push(z0 + (i / nSeg) * span);
  }

  return buildLoftedSurface(zStops, (z) => {
    const zNorm = z / halfLen;
    const u = clamp((z - z0) / span, 0, 1);
    const yBase = evalCurve(spec.beltKeys, zNorm) - 0.03;
    const yRoof = evalCurve(spec.cabRoofKeys, zNorm);
    const h = Math.max(0.06, yRoof - yBase);

    const endCurve = Math.sin(clamp(u, 0.001, 0.999) * Math.PI);
    const planScale = 0.78 + 0.22 * Math.pow(endCurve, 0.45);
    const wBot = baseHW * planScale;
    const wTop = topHW * (0.8 + 0.2 * Math.pow(endCurve, 0.5));
    const tumble = Math.max(0.05, h * 0.55);

    return [
      [0, yBase],
      [wBot * 0.7, yBase],
      [wBot, yBase + 0.02],
      [wBot * 0.65 + wTop * 0.35, yBase + tumble],
      [wTop, yRoof - 0.035],
      [wTop * 0.58, yRoof],
      [0, yRoof + 0.025]
    ];
  });
}

function addSpoiler(parent, mode, defaultWing, wid, len, baseY, paintMat, carbonMat, secMat) {
  if (mode === 'none') return null;
  const effective = mode === 'stock' ? defaultWing : mode;
  if (effective === 'none') return null;

  const wingZ = -len * 0.5 + 0.32;
  let activeBlade = null;

  if (effective === 'swan') {
    const wingW = wid + 0.14;
    const wingH = 0.46;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.045, 0.38), carbonMat);
    blade.position.set(0, baseY + wingH, wingZ);
    blade.rotation.x = 0.09;
    blade.castShadow = true;
    parent.add(blade);
    activeBlade = blade;
    for (const px of [-0.42, 0.42]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.048, wingH + 0.04, 0.18), carbonMat);
      pylon.position.set(px, baseY + wingH * 0.5, wingZ + 0.09);
      pylon.rotation.x = -0.22;
      parent.add(pylon);
    }
    for (const ex of [-wingW / 2, wingW / 2]) {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.18, 0.44), paintMat);
      ep.position.set(ex, baseY + wingH - 0.02, wingZ);
      ep.rotation.x = 0.09;
      parent.add(ep);
    }
  } else if (effective === 'gt') {
    const wingW = wid + 0.04;
    const wingH = 0.34;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.045, 0.32), carbonMat);
    blade.position.set(0, baseY + wingH, wingZ);
    blade.rotation.x = 0.08;
    blade.castShadow = true;
    parent.add(blade);
    activeBlade = blade;
    for (const px of [-0.44, 0.44]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.045, wingH, 0.14), carbonMat);
      strut.position.set(px, baseY + wingH * 0.5, wingZ + 0.04);
      strut.rotation.x = -0.18;
      parent.add(strut);
    }
    for (const ex of [-wingW / 2, wingW / 2]) {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.15, 0.36), carbonMat);
      ep.position.set(ex, baseY + wingH - 0.015, wingZ);
      ep.rotation.x = 0.08;
      parent.add(ep);
    }
  } else if (effective === 'f40') {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.92, 0.075, 0.3), paintMat);
    blade.position.set(0, baseY + 0.38, wingZ);
    blade.castShadow = true;
    parent.add(blade);
    activeBlade = blade;
    for (const px of [-wid * 0.41, wid * 0.41]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.4, 0.36), paintMat);
      side.position.set(px, baseY + 0.2, wingZ);
      parent.add(side);
    }
  } else if (effective === 'supra') {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(wid * 0.36, 0.064, 14, 30, Math.PI), paintMat);
    arch.position.set(0, baseY - 0.04, wingZ + 0.08);
    arch.scale.set(1, 0.78, 1.35);
    arch.castShadow = true;
    parent.add(arch);
  } else if (effective === 'ducktail') {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.8, 0.12, 0.22), secMat);
    lip.position.set(0, baseY + 0.05, wingZ + 0.06);
    lip.rotation.x = 0.45;
    parent.add(lip);
  }
  return activeBlade;
}

/**
 * Builds a sleek, compound-curved, mirror-clearcoat NFS-grade 3D supercar (+Z forward).
 */
export function buildCarModel3D(carDef, options = {}) {
  const custom = { ...DEFAULT_CUSTOM, ...(options.custom || {}) };
  const finishOpt = findOpt(ACCESSORY_OPTIONS.paintFinish, custom.paintFinish);
  const caliperOpt = findOpt(ACCESSORY_OPTIONS.calipers, custom.calipers);
  const rimOpt = findOpt(ACCESSORY_OPTIONS.rims, custom.rims);
  const glowOpt = findOpt(ACCESSORY_OPTIONS.underglow, custom.underglow);
  const tintOpt = findOpt(ACCESSORY_OPTIONS.tint, custom.tint);
  const headOpt = findOpt(ACCESSORY_OPTIONS.headlights, custom.headlights);
  const flameOpt = findOpt(ACCESSORY_OPTIONS.flames, custom.flames);

  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const style = carDef.style || 'porsche';
  const spec = getCarSpec(style);
  const wideAdd = custom.widebody ? 0.18 : 0;
  const len = spec.len;
  const halfLen = len * 0.5;
  const wid = (spec.halfW + wideAdd * 0.5) * 2;
  const wR = spec.wR;
  const isLight = (style === 'mustang' || style === 'jesko') && carDef.paintId === 'factory';

  // Full PBR clearcoat on player car; fast high-gloss StandardMaterial on AI rivals!
  const isMatte = finishOpt.id === 'matte';
  const paintMat = options.isPlayer
    ? new THREE.MeshPhysicalMaterial({
      color: carDef.primaryColor,
      metalness: isLight && finishOpt.id === 'metallic' ? 0.28 : finishOpt.metalness,
      roughness: finishOpt.roughness,
      roughnessMap: isMatte ? null : getMetallicFlakeRoughness(),
      clearcoat: finishOpt.clearcoat,
      clearcoatRoughness: finishOpt.ccRough,
      reflectivity: isMatte ? 0.15 : 0.55,
      envMapIntensity: finishOpt.env,
      side: THREE.DoubleSide
    })
    : new THREE.MeshStandardMaterial({
      color: carDef.primaryColor,
      metalness: isLight ? 0.28 : 0.55,
      roughness: 0.30,
      envMapIntensity: 0.62,
      side: THREE.DoubleSide
    });
  const secMat = new THREE.MeshStandardMaterial({
    color: carDef.secondaryColor,
    metalness: 0.58,
    roughness: 0.32,
    envMapIntensity: 0.60
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    map: getCarbonTexture(),
    color: 0x677287,
    roughness: 0.36,
    metalness: 0.52,
    envMapIntensity: 0.62
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: tintOpt.color,
    metalness: 0.72,
    roughness: 0.14,
    transparent: true,
    opacity: Math.max(0.62, Math.min(0.84, tintOpt.opacity)),
    envMapIntensity: 0.68
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.85, metalness: 0.25 });

  // Grounded cached ambient occlusion contact shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(wid + 1.35, len + 1.25),
    new THREE.MeshBasicMaterial({ map: getContactShadowTexture(), transparent: true, depthWrite: false })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.04;
  root.add(shadowPlane);

  // 1. Compound-curved lofted automotive main body shell!
  const bodyMesh = new THREE.Mesh(buildSculptedBodyGeometry(spec, wideAdd), paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyMesh.frustumCulled = false;
  bodyTilt.add(bodyMesh);

  // 2. Subtle dark wheel well backing discs tucked strictly behind the carved arches
  for (const side of [-1, 1]) {
    for (const wz of [spec.frontZ, spec.rearZ]) {
      const liner = new THREE.Mesh(
        new THREE.CylinderGeometry(wR + 0.04, wR + 0.04, 0.26, 24),
        darkMat
      );
      liner.rotation.z = Math.PI / 2;
      liner.position.set(side * 0.68, wR + 0.01, wz);
      bodyTilt.add(liner);
    }
  }

  // 3. Minimal interior cockpit kept 100% cleanly INSIDE the sloped curved glasshouse
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.78 });
  const bolsterMat = new THREE.MeshStandardMaterial({ color: 0xc22038, roughness: 0.62 });
  const cabCenterZ = (spec.cabStart + spec.cabEnd) * 0.25 * len;
  for (const sx of [-0.34, 0.34]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.3, 0.32), seatMat);
    seat.position.set(sx, 0.79, cabCenterZ - 0.14);
    seat.rotation.x = -0.24;
    bodyTilt.add(seat);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.33), bolsterMat);
    stripe.position.set(sx, 0.8, cabCenterZ - 0.13);
    stripe.rotation.x = -0.24;
    bodyTilt.add(stripe);
  }
  const dash = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.46, 0.14, 0.26), seatMat);
  dash.position.set(0, 0.76, spec.cabEnd * halfLen - 0.62);
  bodyTilt.add(dash);

  // 4. Compound-curved wrap-around tinted glasshouse canopy
  const glassMesh = new THREE.Mesh(buildSculptedGlassGeometry(spec, wideAdd), glassMat);
  glassMesh.castShadow = true;
  glassMesh.frustumCulled = false;
  bodyTilt.add(glassMesh);

  // Curved painted (or glossy carbon-fiber) roof cap sitting cleanly over glass crown
  const roofMaxY = Math.max(...spec.cabRoofKeys.map((p) => p[1]));
  const roofPeakPts = spec.cabRoofKeys.filter((p) => p[1] >= roofMaxY - 0.08);
  const roofZ0 = Math.min(...roofPeakPts.map((p) => p[0])) * halfLen;
  const roofZ1 = Math.max(...roofPeakPts.map((p) => p[0])) * halfLen;
  const roofW = (spec.halfW + wideAdd * 0.35) * spec.cabTopW * 1.88;
  const roofMat = spec.carbonRoof ? carbonMat : paintMat;
  const roofCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
    roofMat
  );
  roofCap.scale.set(roofW, 0.14, Math.max(0.75, (roofZ1 - roofZ0) * 1.38));
  roofCap.position.set(0, roofMaxY - 0.018, (roofZ0 + roofZ1) * 0.5);
  bodyTilt.add(roofCap);

  // Optional Carbon Roof Intake Scoop accessory
  if (custom.roofScoop) {
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.64), carbonMat);
    scoop.position.set(0, roofMaxY + 0.08, (roofZ0 + roofZ1) * 0.5 + 0.02);
    scoop.castShadow = true;
    bodyTilt.add(scoop);
    const inlet = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.06), darkMat);
    inlet.position.set(0, roofMaxY + 0.08, (roofZ0 + roofZ1) * 0.5 + 0.33);
    bodyTilt.add(inlet);
  }

  // 5. Aggressive track-weapon carbon aero + gleaming PBR chrome front & rear bumper trim!
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd8e0ea,
    metalness: 0.90,
    roughness: 0.20,
    envMapIntensity: 0.68
  });
  const frontChrome = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.68, 0.045, 0.08), chromeMat);
  frontChrome.position.set(0, 0.25, halfLen + 0.01);
  bodyTilt.add(frontChrome);
  const rearChrome = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.7, 0.042, 0.07), chromeMat);
  rearChrome.position.set(0, 0.39, -halfLen - 0.02);
  bodyTilt.add(rearChrome);

  const splitter = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.78, 0.055, 0.46), carbonMat);
  splitter.position.set(0, 0.19, halfLen - 0.18);
  bodyTilt.add(splitter);

  for (const side of [-1, 1]) {
    const sx = side * (spec.halfW * 0.94 + wideAdd * 0.48);
    // Front splitter vertical dive-plane endplates
    const sEnd = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.34), carbonMat);
    sEnd.position.set(side * (wid * 0.4), 0.25, halfLen - 0.16);
    bodyTilt.add(sEnd);

    // Side skirt blade + upturned rear aero winglet
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.075, 1.88), carbonMat);
    skirt.position.set(sx, 0.19, 0.0);
    bodyTilt.add(skirt);
    const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.2, 0.3), carbonMat);
    winglet.position.set(sx + side * 0.05, 0.26, -0.82);
    bodyTilt.add(winglet);

    // Sleek aero side mirror connected cleanly into door shoulder
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.032, 0.065), carbonMat);
    stalk.position.set(side * (spec.halfW * 0.8 + wideAdd * 0.38), 0.89, spec.cabEnd * halfLen - 0.42);
    bodyTilt.add(stalk);
    const housing = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 10), paintMat);
    housing.scale.set(1.25, 0.52, 0.86);
    housing.position.set(side * (spec.halfW * 0.92 + wideAdd * 0.38), 0.92, spec.cabEnd * halfLen - 0.44);
    bodyTilt.add(housing);
  }

  // Sleek shark-fin roof antenna
  const sharkFin = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.24), carbonMat);
  sharkFin.position.set(0, roofMaxY + 0.06, roofZ0 - 0.05);
  sharkFin.rotation.x = -0.32;
  bodyTilt.add(sharkFin);

  // Aggressive wide 5-fin rear carbon track diffuser + F1-style center red rain light!
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.72, 0.22, 0.24), carbonMat);
  diffuser.position.set(0, 0.29, -halfLen + 0.04);
  bodyTilt.add(diffuser);
  for (let fx = -0.58; fx <= 0.58; fx += 0.29) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.22, 0.28), carbonMat);
    fin.position.set(fx, 0.29, -halfLen - 0.04);
    bodyTilt.add(fin);
  }
  const f1Light = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.09, 0.06),
    new THREE.MeshBasicMaterial({ color: 0xff1e3c })
  );
  f1Light.position.set(0, 0.28, -halfLen - 0.09);
  bodyTilt.add(f1Light);

  // Rear side bumper heat-extractor aero vents (clearly proud of tail curve — zero clipping!)
  for (const side of [-1, 1]) {
    const rVent = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.06), darkMat);
    rVent.position.set(side * (wid * 0.33), 0.44, -halfLen - 0.035);
    bodyTilt.add(rVent);
  }

  // 5b. Clean proud exterior trims — ZERO overlapping duplicate doorPanel (fixes Z-fighting completely!)
  const doorPivot = new THREE.Group();
  bodyTilt.add(doorPivot);

  for (const side of [-1, 1]) {
    // Flush metallic aero door handle clearly proud of the curved waist (zero Z-fighting!)
    const handleX = side * (spec.halfW * 0.99 + wideAdd * 0.48);
    const doorHandle = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.038, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x161b24, metalness: 0.92, roughness: 0.2 })
    );
    doorHandle.position.set(handleX, 0.73, spec.cabEnd * halfLen - 1.18);
    bodyTilt.add(doorHandle);

    // Side fender aero louver vents behind both front wheels (mounted cleanly proud!)
    const ventX = side * (spec.halfW * 0.99 + wideAdd * 0.49);
    const ventFrame = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.42), darkMat);
    ventFrame.position.set(ventX, 0.54, spec.frontZ - 0.58);
    bodyTilt.add(ventFrame);
    for (let vy = -0.06; vy <= 0.06; vy += 0.06) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.018, 0.38), carbonMat);
      fin.position.set(ventX + side * 0.01, 0.54 + vy, spec.frontZ - 0.58);
      bodyTilt.add(fin);
    }
  }

  // 6. Aggressive wide front bumper mouth + twin brake-cooling side air ducts!
  const frontIntake = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.46, 0.19, 0.1), darkMat);
  frontIntake.position.set(0, 0.29, halfLen - 0.02);
  bodyTilt.add(frontIntake);
  for (const side of [-1, 1]) {
    const sideDuct = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.15, 0.1), darkMat);
    sideDuct.position.set(side * (wid * 0.31), 0.29, halfLen - 0.09);
    sideDuct.rotation.y = side * -0.35;
    bodyTilt.add(sideDuct);
  }

  if (style === 'mustang') {
    for (const sx of [-0.24, 0.24]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.024, 1.38), secMat);
      stripe.position.set(sx, 0.96, 1.32);
      stripe.rotation.x = 0.095;
      bodyTilt.add(stripe);
    }
  } else if (style === 'amg') {
    for (let gx = -0.36; gx <= 0.36; gx += 0.12) {
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(0.02, 0.14, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xe6eef8, metalness: 0.96, roughness: 0.1 })
      );
      slat.position.set(gx, 0.31, halfLen - 0.05);
      bodyTilt.add(slat);
    }
  } else if (style === 'bugatti') {
    const horseshoe = new THREE.Mesh(
      new THREE.TorusGeometry(0.26, 0.04, 10, 24, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xeef4ff, metalness: 0.96, roughness: 0.12 })
    );
    horseshoe.position.set(0, 0.31, halfLen - 0.04);
    bodyTilt.add(horseshoe);
  } else if (style === 'gtr') {
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(wid * 0.36, 0.11, 0.09),
      new THREE.MeshStandardMaterial({ color: 0xbac6d4, metalness: 0.92, roughness: 0.28 })
    );
    core.position.set(0, 0.29, halfLen - 0.06);
    bodyTilt.add(core);
  } else if (style === 'jesko' || style === 'lambo' || style === 'f40') {
    for (let z = -1.72; z <= -1.06; z += 0.22) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.46, 0.028, 0.055), carbonMat);
      slat.position.set(0, 0.91, z);
      bodyTilt.add(slat);
    }
    if (style === 'jesko') {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.24, 0.88), carbonMat);
      fin.position.set(0, 1.05, -1.38);
      bodyTilt.add(fin);
    }
  }

  // Rear Spoiler / Wing (returns active DRS airfoil blade when equipped!)
  const wingBaseY = evalCurve(spec.centerCrown, -0.84) - 0.02;
  const wingBlade = addSpoiler(bodyTilt, custom.spoiler, spec.defaultWing, wid, len, wingBaseY, paintMat, carbonMat, secMat);

  // 7. Aggressive Recessed Dual-Projector LED Headlights + DRL Boomerang Blades!
  const glowTex = getGlowTexture();
  const headColor = headOpt.color;
  const headMat = new THREE.MeshBasicMaterial({ color: headColor });
  const headGlowMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: headColor,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const headY = evalCurve(spec.beltKeys, 0.89) - 0.04;
  const headZ = halfLen - 0.16;
  for (const side of [-1, 1]) {
    const hx = side * (wid * 0.28);
    // Deep smoked inner headlight housing flush with nose corner
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.12), darkMat);
    housing.position.set(hx, headY, headZ);
    housing.rotation.y = side * -0.34;
    bodyTilt.add(housing);

    // Twin glowing projector lenses
    for (const off of [-0.1, 0.1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.013, 8, 16), headMat);
      ring.position.set(hx + off * 0.9, headY, headZ + 0.05);
      ring.rotation.y = side * -0.34;
      bodyTilt.add(ring);
    }

    // Sharp glowing LED DRL blade eyebrow
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.024, 0.05), headMat);
    drl.position.set(hx, headY + 0.046, headZ + 0.06);
    drl.rotation.y = side * -0.34;
    bodyTilt.add(drl);

    const hSprite = new THREE.Sprite(headGlowMat);
    hSprite.scale.set(0.95, 0.56, 1);
    hSprite.position.set(hx, headY + 0.01, headZ + 0.14);
    bodyTilt.add(hSprite);
  }

  // 8. Smoked Rear Fascia Panel + Bold Unobstructed Signature LED Taillights!
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2248 });
  const tailGlowMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xff1e42,
    transparent: true,
    opacity: 0.68,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const tailY = evalCurve(spec.centerCrown, -0.94) - 0.06;
  const tailZ = -halfLen - 0.03;
  // Smoked black full-width rear light fascia panel so glowing LEDs POP crisply!
  const rearFascia = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.72, 0.18, 0.08), darkMat);
  rearFascia.position.set(0, tailY, tailZ + 0.025);
  bodyTilt.add(rearFascia);

  const addTailGlow = (tx, sx = 1.05, sy = 0.54) => {
    const sp = new THREE.Sprite(tailGlowMat);
    sp.scale.set(sx, sy, 1);
    sp.position.set(tx, tailY, tailZ - 0.1);
    bodyTilt.add(sp);
  };

  if (spec.tailStyle === 'bar') {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.66, 0.065, 0.07), tailMat);
    bar.position.set(0, tailY, tailZ - 0.01);
    bodyTilt.add(bar);
    addTailGlow(0, wid * 0.85, 0.54);
  } else if (spec.tailStyle === 'quadround') {
    for (const tx of [-0.54, -0.31, 0.31, 0.54]) {
      const lamp = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.026, 10, 22), tailMat);
      lamp.position.set(tx, tailY, tailZ - 0.01);
      bodyTilt.add(lamp);
    }
    addTailGlow(-0.42, 0.88, 0.56);
    addTailGlow(0.42, 0.88, 0.56);
  } else if (spec.tailStyle === 'bars3') {
    for (const side of [-1, 1]) {
      for (const off of [-0.11, 0, 0.11]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.17, 0.07), tailMat);
        b.position.set(side * (wid * 0.27) + off, tailY, tailZ - 0.01);
        bodyTilt.add(b);
      }
      addTailGlow(side * (wid * 0.27), 0.88, 0.58);
    }
  } else {
    for (const side of [-1, 1]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.078, 0.07), tailMat);
      lamp.position.set(side * (wid * 0.24), tailY, tailZ - 0.01);
      if (spec.tailStyle === 'yblade') lamp.rotation.z = side * 0.14;
      bodyTilt.add(lamp);
      addTailGlow(side * (wid * 0.24), 0.9, 0.54);
    }
  }

  // 9. Quad Burnt-Titanium Exhaust Tips (with inner dark/blue hot-metal bore!)
  const flames = [];
  const exhaustMat = new THREE.MeshStandardMaterial({ color: 0xd8e2f0, metalness: 0.98, roughness: 0.1 });
  const exhaustRimMat = new THREE.MeshBasicMaterial({ color: 0x389cff });
  const boreMat = new THREE.MeshBasicMaterial({ color: 0x05060a });
  const flameMat = new THREE.MeshBasicMaterial({
    color: flameOpt.color,
    transparent: true,
    opacity: 0.94
  });
  for (const ex of [-0.42, -0.25, 0.25, 0.42]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.068, 0.28, 16), exhaustMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, 0.27, -halfLen - 0.04);
    bodyTilt.add(pipe);
    const tipRing = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.009, 6, 14), exhaustRimMat);
    tipRing.position.set(ex, 0.27, -halfLen - 0.18);
    bodyTilt.add(tipRing);
    const bore = new THREE.Mesh(new THREE.CircleGeometry(0.052, 12), boreMat);
    bore.rotation.y = Math.PI;
    bore.position.set(ex, 0.27, -halfLen - 0.175);
    bodyTilt.add(bore);
  }
  for (const fx of [-0.34, 0.34]) {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.45, 12), flameMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(fx, 0.27, -halfLen - 0.88);
    flame.visible = false;
    bodyTilt.add(flame);
    flames.push(flame);
  }

  // Rear license plate (cached texture!)
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.52, 0.165),
    new THREE.MeshBasicMaterial({ map: getPlateTexture() })
  );
  plate.rotation.y = Math.PI;
  plate.position.set(0, 0.44, -halfLen - 0.045);
  bodyTilt.add(plate);

  // 10. Real LatheGeometry tires + deep-dish concave forged rims pushed FLUSH with carved arches!
  const trackHalf = spec.halfW + wideAdd * 0.5 - 0.01;
  const fl = createWheel(wR + 0.015, 0.28, rimOpt.color, -1, caliperOpt.color);
  const fr = createWheel(wR + 0.015, 0.28, rimOpt.color, 1, caliperOpt.color);
  const rl = createWheel(wR + 0.03, 0.34, rimOpt.color, -1, caliperOpt.color);
  const rr = createWheel(wR + 0.03, 0.34, rimOpt.color, 1, caliperOpt.color);
  fl.pivot.position.set(-trackHalf, wR + 0.015, spec.frontZ);
  fr.pivot.position.set(trackHalf, wR + 0.015, spec.frontZ);
  rl.pivot.position.set(-trackHalf - 0.03, wR + 0.03, spec.rearZ);
  rr.pivot.position.set(trackHalf + 0.03, wR + 0.03, spec.rearZ);
  root.add(fl.pivot, fr.pivot, rl.pivot, rr.pivot);

  // 11. Neon Underglow Kit (cached texture!)
  if (glowOpt.color !== null) {
    const glowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(wid + 1.8, len + 1.5),
      new THREE.MeshBasicMaterial({
        map: getUnderglowTexture(glowOpt.color),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    glowPlane.rotation.x = -Math.PI / 2;
    glowPlane.position.y = 0.06;
    root.add(glowPlane);

    if (options.isPlayer) {
      const underLight = new THREE.PointLight(glowOpt.color, 3.8, 10.5);
      underLight.position.set(0, 0.35, 0);
      root.add(underLight);
    }
  }

  // Player dynamic headlight SpotLight
  let headLight = null;
  if (options.isPlayer) {
    headLight = new THREE.SpotLight(headColor, 8.5, 110, Math.PI / 5.2, 0.55, 1.05);
    headLight.position.set(0, 0.85, halfLen);
    headLight.target.position.set(0, 0.2, halfLen + 36);
    root.add(headLight);
    root.add(headLight.target);
  }

  const carObj = {
    root,
    bodyTilt,
    doorPivot,
    wingBlade,
    rotors: [fl.rotorMat, fr.rotorMat, rl.rotorMat, rr.rotorMat],
    wheels: { fl, fr, rl, rr },
    tailMat,
    tailGlowMat,
    flames,
    headLight,
    radius: wid * 0.6
  };

  // Seamlessly upgrade player & rival visuals to our 6 distinct Blender-sculpted sports car GLBs!
  requestBlenderCarGLB(style, (template, isDedicated) => {
    const inst = template.clone(true);
    const keepSet = new Set([...flames, ...(headLight ? [headLight, headLight.target] : [])]);
    bodyTilt.children.forEach((ch) => {
      if (!keepSet.has(ch) && ch !== doorPivot && ch !== wingBlade) ch.visible = false;
    });
    if (doorPivot) doorPivot.visible = false;
    if (wingBlade) wingBlade.visible = false;
    [fl.pivot, fr.pivot, rl.pivot, rr.pivot].forEach((wp) => { wp.visible = false; });

    const keepFactoryLivery = isDedicated && (!options.isPlayer || !carDef.paintId || carDef.paintId === 'factory');
    const keepFactoryRim = isDedicated && (!options.isPlayer || custom.rims === DEFAULT_CUSTOM.rims);
    const keepFactoryCaliper = isDedicated && (!options.isPlayer || custom.calipers === DEFAULT_CUSTOM.calipers);

    // Apply live Garage customizations (paint, finish, rim, caliper, tint, spoiler, lights!)
    // while preserving authentic showcase liveries on dedicated sports car GLBs!
    const isExactScan = style === 'redwing';
    inst.traverse((node) => {
      if (!isExactScan && node.name === 'SpoilerWing' && options.isPlayer && custom.spoiler === 'none') {
        node.visible = false;
      }
      if (node.isMesh && node.material) {
        if (isExactScan) {
          const mats = Array.isArray(node.material) ? node.material.map((m) => m.clone()) : [node.material.clone()];
          mats.forEach((m) => {
            const mName = (m.name || '').replace(/\.\d+$/, '');
            if (mName === 'paint_red') {
              if (carDef.id !== 'red-wing-rs' || (options.isPlayer && carDef.paintId && carDef.paintId !== 'factory')) {
                m.color.setHex(carDef.primaryColor);
              }
              if (options.isPlayer && finishOpt.id !== DEFAULT_CUSTOM.paintFinish) {
                m.metalness = finishOpt.metalness;
                m.roughness = finishOpt.roughness;
                m.envMapIntensity = finishOpt.env;
              } else {
                m.envMapIntensity = 0.72;
              }
            } else if (mName === 'rim_gold') {
              if (options.isPlayer && custom.rims !== DEFAULT_CUSTOM.rims) {
                m.color.setHex(rimOpt.color);
              } else if (carDef.factoryRim) {
                m.color.setHex(carDef.factoryRim);
              }
              m.envMapIntensity = 0.78;
            } else if (mName === 'caliper') {
              if (options.isPlayer && custom.calipers !== DEFAULT_CUSTOM.calipers) {
                m.color.setHex(caliperOpt.color);
              } else if (carDef.factoryCaliper) {
                m.color.setHex(carDef.factoryCaliper);
              }
            } else if (mName === 'glass_clear' || mName === 'glass_tint') {
              m.envMapIntensity = 0.85;
            } else if (mName === 'emit_red') {
              carObj.tailMat = m;
            } else if (mName === 'brake_disc') {
              carObj.rotors.push(m);
            }
          });
          node.material = Array.isArray(node.material) ? mats : mats[0];
          node.castShadow = true;
          node.receiveShadow = true;
          return;
        }
        const mats = Array.isArray(node.material) ? node.material.map((m) => m.clone()) : [node.material.clone()];
        mats.forEach((m) => {
          const mName = (m.name || '').replace(/\.\d+$/, '');
          if (mName === 'CarPaint') {
            if (!keepFactoryLivery) m.color.setHex(carDef.primaryColor);
            if (!isDedicated || (options.isPlayer && finishOpt.id !== DEFAULT_CUSTOM.paintFinish)) {
              m.metalness = isLight && finishOpt.id === 'metallic' ? 0.28 : finishOpt.metalness;
              m.roughness = finishOpt.roughness;
              m.envMapIntensity = finishOpt.env;
            } else {
              m.roughness = Math.min(0.28, Math.max(0.14, m.roughness ?? 0.20));
              m.envMapIntensity = 0.72;
            }
          } else if (mName === 'CarGlass') {
            m.color.setHex(options.isPlayer ? tintOpt.color : 0x162436);
            m.transparent = true;
            m.opacity = options.isPlayer
              ? Math.min(0.95, Math.max(0.32, tintOpt.opacity))
              : 0.38;
            m.depthWrite = false;
            m.roughness = 0.08;
            m.metalness = 0.14;
            m.envMapIntensity = 0.92;
          } else if (mName === 'CarRim') {
            if (!keepFactoryRim) m.color.setHex(rimOpt.color);
            m.roughness = rimOpt.id === 'chrome' ? 0.16 : 0.24;
            m.envMapIntensity = 0.78;
          } else if (mName === 'CarCaliper') {
            if (!keepFactoryCaliper) m.color.setHex(caliperOpt.color);
          } else if (mName === 'CarTaillight') {
            carObj.tailMat = m;
          } else if (mName === 'CarHeadlight') {
            if (options.isPlayer && headOpt.id !== DEFAULT_CUSTOM.headlights) {
              m.color.setHex(headOpt.color);
              if (m.emissive) m.emissive.setHex(headOpt.color);
            }
          } else if (mName === 'CarRotor') {
            carObj.rotors.push(m);
          } else if (mName === 'CyberPaint') {
            m.envMapIntensity = 0.72;
          } else if (mName === 'CarRimAccent') {
            m.envMapIntensity = 0.90;
          } else if (mName === 'CarTire') {
            m.roughness = 0.86;
            m.envMapIntensity = 0.22;
          } else if (mName === 'CarInterior' || mName === 'CarSeat') {
            m.envMapIntensity = 0.25;
          }
          m.side = THREE.DoubleSide;
        });
        node.material = Array.isArray(node.material) ? mats : mats[0];
        node.castShadow = true;
        node.receiveShadow = true;
      }
    });

    // Attach exact Blender wheel nodes to live steering/spinning pivots in their parent's local frame!
    const mapWheel = (names, key) => {
      const wNode = names.map((nm) => inst.getObjectByName(nm)).find(Boolean);
      if (!wNode || !wNode.parent) return;
      const parent = wNode.parent;
      const wp = new THREE.Group();
      wp.position.copy(wNode.position);
      wp.quaternion.copy(wNode.quaternion);
      wp.scale.copy(wNode.scale);
      const ws = new THREE.Group();
      wp.add(ws);
      wNode.position.set(0, 0, 0);
      wNode.quaternion.identity();
      wNode.scale.set(1, 1, 1);
      ws.add(wNode);
      parent.add(wp);
      carObj.wheels[key] = { pivot: wp, spin: ws, rotorMat: null };
    };
    mapWheel(['Wheel_FL', 'wheel_FL'], 'fl');
    mapWheel(['Wheel_FR', 'wheel_FR'], 'fr');
    mapWheel(['Wheel_RL', 'wheel_RL'], 'rl');
    mapWheel(['Wheel_RR', 'wheel_RR'], 'rr');

    // Keep Blender GT wing bolted cleanly to rear deck (hinge sits at car origin)
    carObj.wingBlade = null;
    bodyTilt.add(inst);
  });

  return carObj;
}

/**
 * Builds a smooth compound-curved civilian traffic vehicle (sedan or SUV).
 */
export function buildTrafficCar(colorHex, isSuv = false) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.24,
    metalness: 0.45,
    envMapIntensity: 1.25,
    emissive: colorHex,
    emissiveIntensity: 0.08,
    side: THREE.DoubleSide
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0b1524,
    roughness: 0.08,
    metalness: 0.85,
    side: THREE.DoubleSide
  });
  const spec = isSuv
    ? {
      len: 4.76, halfW: 1.05, wR: 0.37, frontZ: 1.44, rearZ: -1.42,
      widthKeys: [[-1.0, 0.86], [-0.85, 0.98], [-0.55, 1.02], [0.55, 1.02], [0.88, 0.94], [1.0, 0.72]],
      botKeys: [[-1.0, 0.34], [0.0, 0.28], [1.0, 0.3]],
      beltKeys: [[-1.0, 0.94], [-0.85, 1.08], [0.45, 1.05], [0.88, 0.92], [1.0, 0.66]],
      centerCrown: [[-1.0, 0.96], [-0.85, 1.1], [0.45, 1.08], [0.88, 0.95], [1.0, 0.68]],
      fenderPeaks: false,
      cabStart: -0.84, cabEnd: 0.42,
      cabRoofKeys: [[-0.84, 1.08], [-0.66, 1.68], [0.22, 1.66], [0.42, 1.04]],
      cabBaseW: 0.86, cabTopW: 0.72, rearHaunch: 0.04
    }
    : {
      len: 4.54, halfW: 0.98, wR: 0.35, frontZ: 1.34, rearZ: -1.34,
      widthKeys: [[-1.0, 0.82], [-0.85, 0.96], [-0.55, 1.01], [0.55, 1.01], [0.88, 0.92], [1.0, 0.68]],
      botKeys: [[-1.0, 0.3], [0.0, 0.24], [1.0, 0.26]],
      beltKeys: [[-1.0, 0.78], [-0.82, 0.94], [0.45, 0.9], [0.88, 0.74], [1.0, 0.5]],
      centerCrown: [[-1.0, 0.8], [-0.82, 0.96], [0.45, 0.93], [0.88, 0.77], [1.0, 0.52]],
      fenderPeaks: false,
      cabStart: -0.68, cabEnd: 0.38,
      cabRoofKeys: [[-0.68, 0.92], [-0.36, 1.38], [0.1, 1.38], [0.38, 0.88]],
      cabBaseW: 0.82, cabTopW: 0.64, rearHaunch: 0.04
    };

  const base = new THREE.Mesh(buildSculptedBodyGeometry(spec, 0), bodyMat);
  base.castShadow = true;
  base.frustumCulled = false;
  g.add(base);

  const cabin = new THREE.Mesh(buildSculptedGlassGeometry(spec, 0), glassMat);
  cabin.frustumCulled = false;
  g.add(cabin);

  const wm = new THREE.MeshStandardMaterial({ color: 0x11141a, roughness: 0.85 });
  const rm = new THREE.MeshStandardMaterial({ color: 0xd0d8e4, metalness: 0.92, roughness: 0.2 });
  for (const [wx, wz] of [[-spec.halfW + 0.08, spec.frontZ], [spec.halfW - 0.08, spec.frontZ], [-spec.halfW + 0.08, spec.rearZ], [spec.halfW - 0.08, spec.rearZ]]) {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(spec.wR, spec.wR, 0.22, 18), wm);
    wh.rotation.z = Math.PI / 2;
    wh.position.set(wx, spec.wR, wz);
    g.add(wh);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(spec.wR * 0.62, spec.wR * 0.62, 0.24, 14), rm);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(wx, spec.wR, wz);
    g.add(hub);
  }

  const hm = new THREE.MeshBasicMaterial({ color: 0xfff6dd });
  const tm = new THREE.MeshBasicMaterial({ color: 0xff2244 });
  for (const lx of [-0.56, 0.56]) {
    const hMesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.07), hm);
    hMesh.position.set(lx, 0.58, spec.len * 0.5 - 0.14);
    g.add(hMesh);
    const tMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.07), tm);
    tMesh.position.set(lx, 0.62, -spec.len * 0.5 + 0.06);
    g.add(tMesh);
  }
  return g;
}
