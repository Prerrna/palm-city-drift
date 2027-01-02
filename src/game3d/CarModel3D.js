import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ACCESSORY_OPTIONS, DEFAULT_CUSTOM } from '../data/catalog.js';
import { buildExhaustFlameRig } from './ExhaustFlames.js';

const STYLE_TO_GLB = {
  cyber: './models/car_cyber.glb',
  redwing: './models/car_redwing.glb',
  gt3r: './models/car_gt3r.glb',
  '155ti': './models/car_155ti.glb',
  gtam: './models/car_gtam.glb'
};

// Only preload the 2 starter cars before gameplayStart() so CrazyGames initial download stays < 20 MB!
const CAR_GLB_URLS = ['./models/car_cyber.glb', './models/car_redwing.glb'];

const glbCache = new Map();
const glbWaiters = new Map();
const glbLoading = new Set();
const sharedGLTFLoader = new GLTFLoader();

function requestBlenderCarGLB(style, cb) {
  const url = STYLE_TO_GLB[style] || STYLE_TO_GLB.redwing;
  const cached = glbCache.get(url);
  if (cached) {
    cb(cached, true);
    return;
  }
  if (!glbWaiters.has(url)) glbWaiters.set(url, []);
  glbWaiters.get(url).push({ cb, isDedicated: true });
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

/**
 * Preloads the real car GLB models before the 3D scene appears so the player
 * never sees an empty frame or placeholder car on load.
 */
export function preloadCarGLBs(onProgress) {
  const progressByUrl = new Map();
  const totalUrls = CAR_GLB_URLS.length;

  const emitProgress = () => {
    if (!onProgress) return;
    let sum = 0;
    for (const u of CAR_GLB_URLS) sum += progressByUrl.get(u) || 0;
    onProgress(Math.min(1, sum / Math.max(1, totalUrls)));
  };

  return Promise.all(CAR_GLB_URLS.map((url) => {
    if (glbCache.has(url)) {
      progressByUrl.set(url, 1);
      emitProgress();
      return Promise.resolve(glbCache.get(url));
    }
    return new Promise((resolve) => {
      sharedGLTFLoader.load(
        url,
        (gltf) => {
          glbCache.set(url, gltf.scene);
          glbLoading.delete(url);
          progressByUrl.set(url, 1);
          emitProgress();
          const waiters = glbWaiters.get(url) || [];
          glbWaiters.set(url, []);
          while (waiters.length) {
            const w = waiters.shift();
            try { w.cb(gltf.scene, w.isDedicated); } catch { /* ignore */ }
          }
          resolve(gltf.scene);
        },
        (evt) => {
          if (evt && evt.total > 0) {
            progressByUrl.set(url, Math.min(0.98, evt.loaded / evt.total));
            emitProgress();
          }
        },
        () => {
          glbLoading.delete(url);
          progressByUrl.set(url, 1);
          emitProgress();
          resolve(null);
        }
      );
    });
  }));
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

// Cached shared contact shadow & underglow textures (zero per-spawn leaks!)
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

const underglowTexCache = new Map();
function getUnderglowTexture(colorHex) {
  if (underglowTexCache.has(colorHex)) return underglowTexCache.get(colorHex);
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  const r = (colorHex >> 16) & 255;
  const gCh = (colorHex >> 8) & 255;
  const b = colorHex & 255;
  // Properly feathered ellipse strictly inside bounds (ZERO clipped rectangular box edges!)
  ctx.save();
  ctx.translate(64, 64);
  ctx.scale(0.66, 0.96);
  const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 56);
  g.addColorStop(0.0, `rgba(${r},${gCh},${b},0.62)`);
  g.addColorStop(0.45, `rgba(${r},${gCh},${b},0.26)`);
  g.addColorStop(0.82, `rgba(${r},${gCh},${b},0.06)`);
  g.addColorStop(1.0, `rgba(${r},${gCh},${b},0.0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  underglowTexCache.set(colorHex, tex);
  return tex;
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

function buildSculptedBodyGeometry(spec, wideAdd) {
  const halfLen = spec.len * 0.5;
  const baseHW = spec.halfW + wideAdd * 0.5;
  const wR = spec.wR;
  const archR = wR + 0.075;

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

function makeDummyWheel() {
  const pivot = new THREE.Group();
  const spin = new THREE.Group();
  pivot.add(spin);
  return { pivot, spin, rotorMat: null };
}

/**
 * Builds the player or rival 3D vehicle using ONLY our real Blender-exported GLBs
 * (`car_redwing.glb` and `car_cyber.glb`) with zero procedural placeholder car flash.
 */
export function buildCarModel3D(carDef, options = {}) {
  const custom = { ...DEFAULT_CUSTOM, ...(options.custom || {}) };
  const finishOpt = findOpt(ACCESSORY_OPTIONS.paintFinish, custom.paintFinish);
  const caliperOpt = findOpt(ACCESSORY_OPTIONS.calipers, custom.calipers);
  const rimOpt = findOpt(ACCESSORY_OPTIONS.rims, custom.rims);
  const glowOpt = findOpt(ACCESSORY_OPTIONS.underglow, custom.underglow);
  const headOpt = findOpt(ACCESSORY_OPTIONS.headlights, custom.headlights);
  const tintOpt = findOpt(ACCESSORY_OPTIONS.tint, custom.tint);
  const flameOpt = findOpt(ACCESSORY_OPTIONS.flames, custom.flames);

  const style = STYLE_TO_GLB[carDef.style] ? carDef.style : 'redwing';
  const len = style === 'cyber' ? 4.62 : style === 'gt3r' ? 4.68 : style === '155ti' ? 4.44 : style === 'gtam' ? 4.64 : 4.56;
  const halfLen = len * 0.5;
  const wid = style === '155ti' ? 1.82 : 2.04;

  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const doorPivot = new THREE.Group();
  bodyTilt.add(doorPivot);

  // Grounded cached ambient occlusion contact shadow
  const shadowGeo = new THREE.PlaneGeometry(wid + 1.35, len + 1.25);
  const shadowMat = new THREE.MeshBasicMaterial({ map: getContactShadowTexture(), transparent: true, depthWrite: false });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.04;
  root.add(shadowPlane);

  const ownedMaterials = [shadowMat];
  const ownedGeometries = [shadowGeo];

  // Neon underglow kit (feathered ellipse — zero rectangular clipping & zero dynamic PointLight overhead!)
  if (glowOpt.color !== null) {
    const glowGeo = new THREE.PlaneGeometry(wid + 1.0, len + 0.9);
    const glowMat = new THREE.MeshBasicMaterial({
      map: getUnderglowTexture(glowOpt.color),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const glowPlane = new THREE.Mesh(glowGeo, glowMat);
    glowPlane.rotation.x = -Math.PI / 2;
    glowPlane.position.y = 0.04;
    root.add(glowPlane);
    ownedGeometries.push(glowGeo);
    ownedMaterials.push(glowMat);
  }

  // Organic volumetric GLSL exhaust flame & pooled backfire spark rig (replaces old ConeGeometry!)
  const exhaustFX = buildExhaustFlameRig(bodyTilt, style, flameOpt.color, ownedGeometries, ownedMaterials);
  const flames = exhaustFX.legacyMeshes;

  // Player dynamic headlight SpotLight
  let headLight = null;
  if (options.isPlayer) {
    headLight = new THREE.SpotLight(headOpt.color, 8.5, 110, Math.PI / 5.2, 0.55, 1.05);
    headLight.position.set(0, 0.85, halfLen);
    headLight.target.position.set(0, 0.2, halfLen + 36);
    root.add(headLight);
    root.add(headLight.target);
  }

  const carObj = {
    root,
    bodyTilt,
    doorPivot,
    wingBlade: null,
    rotors: [],
    wheels: {
      fl: makeDummyWheel(),
      fr: makeDummyWheel(),
      rl: makeDummyWheel(),
      rr: makeDummyWheel()
    },
    tailMat: null,
    tailGlowMat: null,
    flames,
    exhaustFX,
    headLight,
    radius: wid * 0.6,
    _ownedMaterials: ownedMaterials,
    _ownedGeometries: ownedGeometries,
    _disposed: false
  };

  requestBlenderCarGLB(style, (template) => {
    if (carObj._disposed) return;
    const inst = template.clone(true);
    const isExactScan = style === 'redwing';
    const isModularGLB = style === 'gt3r' || style === '155ti' || style === 'gtam' || style === 'cyber';
    const hasCustomPaint = Boolean(carDef.paintId && carDef.paintId !== 'factory');
    const isRivalTint = !options.isPlayer && carDef.paintId === 'rival';
    const needMatClone = Boolean(options.isPlayer || isRivalTint);
    const matCache = new Map();
    const bboxSize = new THREE.Vector3();

    // Permanently drop any stray Blender Icosphere helper meshes before computing bounds
    const toRemove = [];
    inst.traverse((node) => {
      if (node.isMesh && (node.name || '').toLowerCase().includes('icosphere')) {
        toRemove.push(node);
      }
    });
    for (const bad of toRemove) {
      bad.visible = false;
      if (bad.parent) bad.parent.remove(bad);
    }

    const prepareMat = (origMat, nLower) => {
      if (!needMatClone) {
        // Rivals share cached template materials directly (zero shader bloat & zero VRAM duplication!)
        return origMat;
      }
      if (matCache.has(origMat.uuid)) return matCache.get(origMat.uuid);
      const m = origMat.clone();
      matCache.set(origMat.uuid, m);
      ownedMaterials.push(m);

      const mRaw = m.name || '';
      const mName = mRaw.replace(/\.\d+$/, '');
      const mLow = mRaw.toLowerCase();
      if (isModularGLB) {
        const isWingPart = nLower.includes('wing') || nLower.includes('spoiler') || nLower.includes('banner') || mLow.includes('carbon');
        const isBodyPaint = !isWingPart && (
          mLow.startsWith('paint_body') || mName === 'CyberPaint' || mLow.includes('ext_carpaint') ||
          (style === '155ti' && mLow.includes('carpaint') && !mLow.includes('int_')) ||
          (style === 'gtam' && (mLow.includes('paint_material') || mLow.includes('coloured_material')))
        );
        const isRim = mLow.startsWith('rim_metal') || mName === 'CarRim' || (mLow.includes('ext_rim') && !mLow.includes('blur'));
        const isCaliper = mLow.startsWith('caliper_paint') || mName === 'CarCaliper' || mLow.includes('caliper') || mLow.includes('calliper');
        const isGlass = mLow.startsWith('glass_tintable') || mLow.includes('ext_windows') || mLow.includes('int_windows') || mLow.includes('window_material') || (mLow.includes('windows') && !mLow.includes('decal'));
        const isHead = mLow.startsWith('headlight_emit') || mName === 'CarHeadlight' || mLow.includes('emissive_light_front') || mLow.includes('head_lights');
        const isTail = mLow.startsWith('taillight_emit') || mName === 'CarTaillight' || mLow.includes('emissive_light_rear') || mLow.includes('tail_lights');
        const isRotor = mLow.startsWith('brake_disc') || mName === 'CarRotor';

        if (isBodyPaint) {
          if (hasCustomPaint) {
            // KEEP the original livery texture (m.map) so #91/#8/#87 decals, racing stripes,
            // sponsor marks & panel seams stay 100% intact while shifting ONLY the paint colour!
            const tintCol = new THREE.Color(carDef.primaryColor);
            if (m.map) tintCol.lerp(new THREE.Color(0xffffff), 0.16);
            m.color.copy(tintCol);
          }
          if (options.isPlayer && (hasCustomPaint || finishOpt.id !== DEFAULT_CUSTOM.paintFinish)) {
            m.metalness = finishOpt.metalness;
            m.roughness = finishOpt.roughness;
            if ('clearcoat' in m) m.clearcoat = finishOpt.clearcoat;
            if ('clearcoatRoughness' in m) m.clearcoatRoughness = finishOpt.ccRough;
            m.envMapIntensity = Math.max(0.75, finishOpt.env);
          } else {
            m.envMapIntensity = 0.88;
          }
        } else if (isRim) {
          if (options.isPlayer && rimOpt.color !== null) {
            m.color.setHex(rimOpt.color);
            m.metalness = 0.88;
            m.roughness = rimOpt.id === 'chrome' ? 0.12 : 0.24;
          }
          m.envMapIntensity = 0.86;
        } else if (isCaliper) {
          if (options.isPlayer && caliperOpt.color !== null) {
            m.color.setHex(caliperOpt.color);
          }
        } else if (isGlass) {
          m.envMapIntensity = 0.92;
          if (options.isPlayer && tintOpt.color !== null) {
            m.transparent = true;
            m.color.setHex(tintOpt.color);
            m.opacity = tintOpt.opacity ?? 0.78;
            m.roughness = 0.06;
            m.metalness = 0.45;
          }
        } else if (isHead) {
          if (options.isPlayer && headOpt.id !== DEFAULT_CUSTOM.headlights) {
            m.color.setHex(headOpt.color);
            if (m.emissive) m.emissive.setHex(headOpt.color);
          }
        } else if (isTail) {
          carObj.tailMat = m;
        } else if (isRotor) {
          carObj.rotors.push(m);
        } else {
          m.envMapIntensity = 0.78;
        }
        // Only force DoubleSide on thin glass/wing panels instead of every solid mesh (cuts GPU cost ~2x!)
        if (isGlass || isWingPart) {
          m.side = THREE.DoubleSide;
        }
      } else if (isExactScan) {
        if (mName === 'paint_red') {
          if (carDef.id !== 'red-wing-rs' || (carDef.paintId && carDef.paintId !== 'factory')) {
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
          if (options.isPlayer && rimOpt.color !== null) {
            m.color.setHex(rimOpt.color);
          } else if (carDef.factoryRim) {
            m.color.setHex(carDef.factoryRim);
          }
          m.envMapIntensity = 0.78;
        } else if (mName === 'caliper') {
          if (options.isPlayer && caliperOpt.color !== null) {
            m.color.setHex(caliperOpt.color);
          } else if (carDef.factoryCaliper) {
            m.color.setHex(carDef.factoryCaliper);
          }
        } else if (mName === 'emit_white') {
          if (options.isPlayer && headOpt.id !== DEFAULT_CUSTOM.headlights) {
            m.color.setHex(headOpt.color);
            if (m.emissive) m.emissive.setHex(headOpt.color);
          }
        } else if (mName === 'glass_clear' || mName === 'glass_tint') {
          m.envMapIntensity = 0.85;
          if (options.isPlayer && tintOpt.color !== null) {
            m.transparent = true;
            m.color.setHex(tintOpt.color);
            m.opacity = tintOpt.opacity ?? 0.78;
            m.roughness = 0.08;
            m.metalness = 0.45;
          }
        } else if (mName === 'emit_red') {
          carObj.tailMat = m;
        } else if (mName === 'brake_disc') {
          carObj.rotors.push(m);
        }
      }
      return m;
    };

    inst.traverse((node) => {
      const nLower = (node.name || '').toLowerCase();
      if (options.isPlayer && custom.spoiler === 'none' &&
          (nLower.includes('spoilerwing') || nLower.includes('wingblade') || nLower.includes('wingend') ||
           nLower.includes('wingstrut') || nLower.includes('rearwing') || nLower.includes('wing_main') ||
           nLower.includes('wing_flap') || nLower.includes('wing_endplate') || nLower.includes('wing_swanneck') ||
           nLower.includes('wing_dorsal'))) {
        node.visible = false;
      }
      if (node.isMesh && node.material) {
        const mats = Array.isArray(node.material)
          ? node.material.map((m) => prepareMat(m, nLower))
          : prepareMat(node.material, nLower);
        node.material = mats;

        // Cast shadows ONLY on major exterior silhouette meshes (skips tiny bolts/decals/interior/glass!)
        let cast = false;
        const isMinor = nLower.includes('glass') || nLower.includes('window') || nLower.includes('decal') ||
          nLower.includes('bolt') || nLower.includes('screw') || nLower.includes('logo') ||
          nLower.includes('badge') || nLower.includes('emblem') || nLower.includes('gauge') ||
          nLower.includes('light') || nLower.includes('caliper') || nLower.includes('brake');
        if (!isMinor && node.geometry) {
          if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
          node.geometry.boundingBox.getSize(bboxSize);
          const maxDim = Math.max(bboxSize.x, bboxSize.y, bboxSize.z);
          const isMajorName = nLower.includes('body') || nLower.includes('wheel') || nLower.includes('tire') ||
            nLower.includes('chassis') || nLower.includes('hood') || nLower.includes('door') || nLower.includes('wing');
          cast = options.isPlayer ? (isMajorName || maxDim > 0.75) : (isMajorName && maxDim > 0.9);
        }
        node.castShadow = cast;
        node.receiveShadow = Boolean(options.isPlayer && cast);
      }
    });

    // Attach exact Blender wheel nodes to live steering/spinning pivots in their parent's local frame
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

    // Auto-ground & center newly imported race cars cleanly on Y=0
    if (style === 'gt3r' || style === '155ti' || style === 'gtam') {
      inst.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(inst);
      const sz = new THREE.Vector3();
      const ct = new THREE.Vector3();
      b.getSize(sz);
      b.getCenter(ct);
      const span = Math.max(sz.x, sz.z, 0.01);
      const sc = 4.65 / span;
      inst.scale.multiplyScalar(sc);
      if (sz.x > sz.z) inst.rotation.y = Math.PI / 2;
      inst.updateMatrixWorld(true);
      const b2 = new THREE.Box3().setFromObject(inst);
      const c2 = new THREE.Vector3();
      b2.getCenter(c2);
      inst.position.x -= c2.x;
      inst.position.z -= c2.z;
      inst.position.y -= b2.min.y;
    }

    bodyTilt.add(inst);
  });

  return carObj;
}

/**
 * Cleanly disposes per-instance cloned materials & helper geometries without
 * touching cached GLB templates or shared textures.
 */
export function disposeCarModel3D(carObj) {
  if (!carObj || carObj._disposed) return;
  carObj._disposed = true;
  if (Array.isArray(carObj._ownedMaterials)) {
    for (const m of carObj._ownedMaterials) {
      try { m.dispose(); } catch { /* ignore */ }
    }
    carObj._ownedMaterials.length = 0;
  }
  if (Array.isArray(carObj._ownedGeometries)) {
    for (const g of carObj._ownedGeometries) {
      try { g.dispose(); } catch { /* ignore */ }
    }
    carObj._ownedGeometries.length = 0;
  }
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
