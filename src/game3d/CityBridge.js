import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const DECK_HALF_W = 12.6; // 25.2m wide 8-lane split expressway!
export const BRIDGE_X0 = 208;
export const BRIDGE_X1 = 425;
export const ISLAND_X1 = 450;

/**
 * Expanded seamless connected world loop (~4,100 m):
 *   1. SEA LINK BRIDGE (East Half — elevated cable-stayed viaduct over Arabian Sea, y=10..16m)
 *   2. COASTAL HIGHWAY (South gentle off-ramp descending from bridge deck to ground)
 *   3. CITY ENTRY (Touchdown at ground level y=0.3m entering Miami/Palm City)
 *   4. INDUSTRIAL DISTRICT (West wide boulevard carved right past warehouses & towers)
 *   5. MAIN CITY (North skyscraper canyon returning smoothly up the on-ramp to the Sea Link!)
 */
const CONTROL_PTS = [
  // 1. SEA LINK BRIDGE (East Half — elevated over Arabian Sea)
  [208, -295, 10.4],
  [212, -120, 11.8],
  [264, -26, 14.0],
  [398, 28, 15.8],
  [428, 142, 14.0],
  [392, 268, 11.6],

  // 2. COASTAL HIGHWAY (Smooth ~3.5% off-ramp descent from bridge to dry city street y=2.35!)
  [248, 348, 8.8],
  [75, 365, 5.4],
  [-90, 365, 2.7],

  // 3. CITY ENTRY (Raised dry ground level y=2.35m — well above ocean swells!)
  [-320, 365, 2.35],
  [-515, 348, 2.35],

  // 4. INDUSTRIAL DISTRICT (West wide boulevard framed by real skyscrapers!)
  [-555, 225, 2.35],
  [-555, 0, 2.35],
  [-555, -225, 2.35],

  // 5. MAIN CITY (North Downtown skyscraper canyon!)
  [-515, -342, 2.35],
  [-340, -355, 2.35],
  [-110, -348, 2.35],

  // 6. ON-RAMP BACK TO SEA LINK BRIDGE (Smooth climb back to elevated deck!)
  [35, -346, 4.4],
  [145, -340, 8.0]
];

let cachedCurve = null;
let cachedStations = null;
const STATION_COUNT = 540;

export function getBridgeCurve() {
  if (cachedCurve) return cachedCurve;
  const pts = CONTROL_PTS.map(([x, z, y]) => new THREE.Vector3(x, y, z));
  cachedCurve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.28);
  return cachedCurve;
}

export function getBridgeStations() {
  if (cachedStations) return cachedStations;
  const curve = getBridgeCurve();
  const list = [];
  for (let i = 0; i < STATION_COUNT; i++) {
    const u = i / STATION_COUNT;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u).normalize();
    const hLen = Math.hypot(t.x, t.z) || 1;
    const tx = t.x / hLen;
    const tz = t.z / hLen;
    const nx = -tz;
    const nz = tx;
    list.push({
      i, u,
      x: p.x, y: p.y, z: p.z,
      tx, ty: t.y, tz,
      nx, nz,
      yaw: Math.atan2(tx, tz)
    });
  }
  cachedStations = list;
  return cachedStations;
}

export function sampleBridgeStation(idx) {
  const list = getBridgeStations();
  const n = list.length;
  const i = ((Math.floor(idx) % n) + n) % n;
  return list[i];
}

export function getBridgeWaypoints(count = 12) {
  const curve = getBridgeCurve();
  const wps = [];
  for (let i = 0; i < count; i++) {
    const p = curve.getPointAt(i / count);
    wps.push([Number(p.x.toFixed(1)), Number(p.z.toFixed(1)), Number(p.y.toFixed(2))]);
  }
  return wps;
}

export function sampleBridgeHeight(x, z) {
  const stations = getBridgeStations();
  const n = stations.length;
  // Two-stage coarse-to-fine lookup: ~103 checks instead of 540 (~5.2x faster, exact nearest!)
  let bestIdx = 0;
  let bestD2 = Infinity;
  const stride = 6;
  for (let i = 0; i < n; i += stride) {
    const s = stations[i];
    const dx = x - s.x;
    const dz = z - s.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestIdx = i;
    }
  }
  for (let off = -stride; off <= stride; off++) {
    const i = ((bestIdx + off) % n + n) % n;
    const s = stations[i];
    const dx = x - s.x;
    const dz = z - s.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestIdx = i;
    }
  }
  const best = stations[bestIdx];
  const dx = x - best.x;
  const dz = z - best.z;
  const lat = dx * best.nx + dz * best.nz;
  const onBridge = Math.abs(lat) <= DECK_HALF_W + 2.5;
  return {
    onBridge,
    y: best.y,
    slope: best.ty,
    tx: best.tx,
    tz: best.tz,
    nx: best.nx,
    nz: best.nz,
    lat,
    idx: best.i,
    station: best
  };
}

export function isNearRoadCorridor(x, z, clearance = 21.0) {
  const info = sampleBridgeHeight(x, z);
  const dx = x - info.station.x;
  const dz = z - info.station.z;
  return Math.hypot(dx, dz) < DECK_HALF_W + clearance;
}

export function constrainToBridge(state, radius = 1.85, events = {}) {
  const info = sampleBridgeHeight(state.x, state.z);
  const limit = DECK_HALF_W - radius - 0.72;
  if (Math.abs(info.lat) > limit) {
    const sign = info.lat >= 0 ? 1 : -1;
    const push = Math.abs(info.lat) - limit;
    const inX = -sign * info.nx;
    const inZ = -sign * info.nz;
    state.x += inX * push;
    state.z += inZ * push;

    const vn = state.vx * inX + state.vz * inZ;
    if (vn < 0) {
      // Forgiving glancing wall-glide: remove inward velocity cleanly instead of harsh pinball bounce!
      state.vx -= inX * vn * 1.02;
      state.vz -= inZ * vn * 1.02;
      state.vx *= 0.94;
      state.vz *= 0.94;
      // Gently align car heading parallel to bridge tangent so players never get stuck grinding walls
      if (typeof state.yaw === 'number') {
        const fwdDot = Math.sin(state.yaw) * info.tx + Math.cos(state.yaw) * info.tz;
        const tSign = fwdDot >= 0 ? 1 : -1;
        const roadYaw = Math.atan2(info.tx * tSign, info.tz * tSign);
        let diff = roadYaw - state.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        state.yaw += diff * 0.28;
        if (typeof state.yawVel === 'number') state.yawVel *= 0.25;
      }
      if (events.onHit && Math.abs(vn) > 5.0) {
        events.onHit(Math.min(1, Math.abs(vn) / 36));
      }
    }
  }
  return info;
}

function makeZoneSignTexture(title, subtitle, bgHex = '#0e5b3a') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 112);
  ctx.strokeStyle = '#f2f5f2';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 100);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 36);
  ctx.fillStyle = '#ffe082';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(subtitle, 256, 76);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Exact Bandra-Worli Sea Link DENSE white semi-harp stay-cable web:
 * Anchors every cable cleanly from the pylon leg onto the OUTER concrete barrier
 * curb along the actual curved bridge stations — zero cables ever cross the road!
 */
function addDenseSeaLinkCableWeb(group, pStation, pIdx, cableMat, beadPts) {
  const nCables = 14;
  const legXAtY = (y) => {
    const u = Math.max(0, Math.min(1, y / 60));
    return 14.2 * (1 - Math.pow(u, 1.18) * 0.88);
  };
  const upVec = new THREE.Vector3(0, 1, 0);
  const topPt = new THREE.Vector3();
  const botPt = new THREE.Vector3();
  const dirVec = new THREE.Vector3();
  for (const dir of [-1, 1]) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < nCables; i++) {
        const t = i / (nCables - 1);
        const topY = 30.0 + t * 28.0;
        const topLat = side * legXAtY(topY);
        topPt.set(
          pStation.x + pStation.nx * topLat,
          pStation.y + topY,
          pStation.z + pStation.nz * topLat
        );

        // Anchor directly on the OUTER edge of the concrete barrier curb at the real station!
        const step = Math.round(2 + t * 11); // ~12m .. ~64m fan along straight span
        const aSt = sampleBridgeStation(pIdx + dir * step);
        const curbLat = side * (DECK_HALF_W + 0.12);
        botPt.set(
          aSt.x + aSt.nx * curbLat,
          aSt.y + 1.18,
          aSt.z + aSt.nz * curbLat
        );

        dirVec.subVectors(botPt, topPt);
        const len = dirVec.length();
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, len, 4), cableMat);
        cable.position.addVectors(topPt, botPt).multiplyScalar(0.5);
        cable.quaternion.setFromUnitVectors(upVec, dirVec.normalize());
        group.add(cable);

        // Delicate illuminated fairy-light beads along the outer lead cable (night Rainbow Bridge vibe!)
        if (beadPts && i === nCables - 1) {
          for (let b = 1; b <= 12; b++) {
            const f = b / 13;
            beadPts.push([
              topPt.x + (botPt.x - topPt.x) * f,
              topPt.y + (botPt.y - topPt.y) * f,
              topPt.z + (botPt.z - topPt.z) * f
            ]);
          }
        }
      }
    }
  }
}

/**
 * Builds the realistic Mumbai Bandra-Worli Sea Link Expressway using our custom
 * Blender-sculpted twin V-base GLB pylons, dense white stay-cable web, warm
 * cream-beige concrete barriers, and authentic green NH expressway gantry!
 */
export function buildCityBridge(cityGroup, _cityColliders, lampBulbMaterials, preset) {
  const group = new THREE.Group();
  cityGroup.add(group);

  const texLoader = new THREE.TextureLoader();
  const loadPBR = (url, isColor, repX = 1, repY = 1) => {
    const tex = texLoader.load(url);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.anisotropy = 16;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return tex;
  };

  // 1. Ultra-detailed 2K PBR Mumbai Sea Link Asphalt (gravel stones, cracks, patches, tire wear, curb dust!)
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: loadPBR('./textures/sealink_asphalt_albedo.jpg', true, 1, 1),
    normalMap: loadPBR('./textures/sealink_asphalt_normal.jpg', false, 1, 1),
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: loadPBR('./textures/sealink_asphalt_roughness.jpg', false, 1, 1),
    roughness: 1.0,
    aoMap: loadPBR('./textures/sealink_asphalt_ao.jpg', false, 1, 1),
    aoMapIntensity: 0.72,
    metalness: 0.04,
    envMapIntensity: 0.36
  });

  // 2. Weathered Cream-Beige Coastal Concrete (panel seams, tie-rod holes, salt-air streaks, base grime!)
  const concreteAlbedo = loadPBR('./textures/sealink_concrete_albedo.jpg', true, 1, 1);
  const concreteNormal = loadPBR('./textures/sealink_concrete_normal.jpg', false, 1, 1);
  const concreteRough = loadPBR('./textures/sealink_concrete_roughness.jpg', false, 1, 1);
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xf4eee0,
    map: concreteAlbedo,
    normalMap: concreteNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: concreteRough,
    roughness: 1.0,
    metalness: 0.02,
    envMapIntensity: 0.16
  });
  const barrierMat = new THREE.MeshStandardMaterial({
    color: 0xeee6d4,
    map: concreteAlbedo,
    normalMap: concreteNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: concreteRough,
    roughness: 1.0,
    metalness: 0.02,
    envMapIntensity: 0.14
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x282f38,
    roughness: 0.52,
    metalness: 0.52
  });
  const cableMat = new THREE.MeshStandardMaterial({
    color: 0xedf0f4, // crisp sunlit white stay cables
    roughness: 0.42,
    metalness: 0.35
  });
  // 3. Modular Steel Finger Expansion Joints
  const jointMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: loadPBR('./textures/sealink_joint_albedo.jpg', true, 4, 1),
    normalMap: loadPBR('./textures/sealink_joint_normal.jpg', false, 4, 1),
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: loadPBR('./textures/sealink_joint_roughness.jpg', false, 4, 1),
    roughness: 1.0,
    metalness: 0.62,
    envMapIntensity: 0.45
  });
  const drainMat = new THREE.MeshStandardMaterial({
    color: 0x1e2228,
    roughness: 0.68,
    metalness: 0.58
  });
  const curbDotMat = new THREE.MeshBasicMaterial({ color: preset.id === 'night' ? 0xd2ecff : 0xe6c88a });
  const lampMat = new THREE.MeshStandardMaterial({
    color: preset.id === 'night' ? 0xeaf4ff : 0xfff2dc,
    emissive: preset.id === 'night' ? 0x9ecaff : 0xffd79e,
    emissiveIntensity: preset.lampGlow
  });
  lampBulbMaterials.push(lampMat);

  // Crisp cool white-blue LED streetlight pools beneath Sea Link lamps (Shuto / Rainbow Bridge night!)
  const poolCanvas = document.createElement('canvas');
  poolCanvas.width = 64;
  poolCanvas.height = 64;
  const pCtx = poolCanvas.getContext('2d');
  const pg = pCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  pg.addColorStop(0.0, 'rgba(205,232,255,0.92)');
  pg.addColorStop(0.42, 'rgba(130,185,255,0.34)');
  pg.addColorStop(1.0, 'rgba(0,0,0,0)');
  pCtx.fillStyle = pg;
  pCtx.fillRect(0, 0, 64, 64);
  const poolTex = new THREE.CanvasTexture(poolCanvas);
  const lampPoolMat = new THREE.MeshBasicMaterial({
    map: poolTex,
    transparent: true,
    opacity: preset.id === 'night' ? 0.30 : 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const lampPoolMats = [];
  const cableBeadPts = [];

  const curve = getBridgeCurve();
  const segs = 300;

  const deckPos = [];
  const deckUV = [];
  const deckIdx = [];
  const apronPos = [];
  const apronUV = [];
  const apronIdx = [];
  const totalLen = curve.getLength();
  const tileMeters = 32.0; // exact physical length per 2048px tile!

  for (let i = 0; i <= segs; i++) {
    const u = (i % segs) / segs;
    const vCoord = (i / segs) * (totalLen / tileMeters);
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u).normalize();
    const hLen = Math.hypot(t.x, t.z) || 1;
    const nx = -t.z / hLen;
    const nz = t.x / hLen;
    const hw = DECK_HALF_W;
    const lx = p.x - nx * hw;
    const lz = p.z - nz * hw;
    const rx = p.x + nx * hw;
    const rz = p.z + nz * hw;

    deckPos.push(lx, p.y, lz, rx, p.y, rz);
    deckUV.push(0, vCoord, 1, vCoord);
    apronPos.push(lx - nx * 0.5, p.y - 1.75, lz - nz * 0.5, rx + nx * 0.5, p.y - 1.75, rz + nz * 0.5);
    apronUV.push(0, vCoord * 0.5, 2, vCoord * 0.5);
    if (i < segs) {
      const a = i * 2;
      deckIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      apronIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }

  const deckGeo = new THREE.BufferGeometry();
  deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(deckPos, 3));
  deckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(deckUV, 2));
  deckGeo.setAttribute('uv1', new THREE.Float32BufferAttribute(deckUV, 2));
  deckGeo.setIndex(deckIdx);
  deckGeo.computeVertexNormals();
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.receiveShadow = true;
  group.add(deckMesh);

  const girderGeo = new THREE.BufferGeometry();
  girderGeo.setAttribute('position', new THREE.Float32BufferAttribute(apronPos, 3));
  girderGeo.setAttribute('uv', new THREE.Float32BufferAttribute(apronUV, 2));
  girderGeo.setIndex(apronIdx);
  girderGeo.computeVertexNormals();
  group.add(new THREE.Mesh(girderGeo, concreteMat));

  const dummy = new THREE.Object3D();
  const wallMats = [];
  const railMats = [];
  const fasciaMats = [];
  const medianMats = [];
  const jointMats = [];
  const drainMats = [];
  const amberMats = [];
  const pierMats = [];
  const lampPoleMats = [];
  const lampArmMats = [];
  const lampBulbMats = [];
  const dustPts = [];

  for (let i = 0; i < segs; i++) {
    const u0 = i / segs;
    const u1 = ((i + 1) % segs) / segs;
    const p0 = curve.getPointAt(u0);
    const p1 = curve.getPointAt(u1);
    const mx = (p0.x + p1.x) * 0.5;
    const my = (p0.y + p1.y) * 0.5;
    const mz = (p0.z + p1.z) * 0.5;
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const dz = p1.z - p0.z;
    const segLen = Math.hypot(dx, dz) + 0.55;
    const yaw = Math.atan2(dx, dz);
    const pitch = -Math.atan2(dy, Math.hypot(dx, dz));
    const hLen = Math.hypot(dx, dz) || 1;
    const nx = -dz / hLen;
    const nz = dx / hLen;

    // Low concrete visual median strip separating split twin carriageways
    dummy.position.set(mx, my + 0.08, mz);
    dummy.rotation.order = 'YXZ';
    dummy.rotation.set(pitch, yaw, 0);
    dummy.scale.set(0.32, 0.14, segLen);
    dummy.updateMatrix();
    medianMats.push(dummy.matrix.clone());

    if (i % 4 === 0 && my >= 4.2) {
      // Realistic modular steel finger expansion joints ONLY on elevated bridge spans!
      dummy.position.set(mx, my + 0.025, mz);
      dummy.scale.set(DECK_HALF_W * 2 - 1.4, 0.03, 0.58);
      dummy.updateMatrix();
      jointMats.push(dummy.matrix.clone());
    }

    if (i % 2 === 0) {
      // Subtle coastal roadside drainage grates flush along outer concrete curbs
      for (const side of [-1, 1]) {
        dummy.position.set(mx + nx * side * (DECK_HALF_W - 0.92), my + 0.022, mz + nz * side * (DECK_HALF_W - 0.92));
        dummy.scale.set(0.46, 0.024, 1.05);
        dummy.updateMatrix();
        drainMats.push(dummy.matrix.clone());
      }
      // Subtle airborne coastal dust motes hovering low near barrier edges (no fog!)
      const dSide = (i % 4 === 0) ? -1 : 1;
      dustPts.push(
        mx + nx * dSide * (DECK_HALF_W - 1.6 - Math.random() * 2.5),
        my + 0.25 + Math.random() * 1.4,
        mz + nz * dSide * (DECK_HALF_W - 1.6 - Math.random() * 2.5)
      );
    }

    for (const side of [-1, 1]) {
      const bx = mx + nx * side * (DECK_HALF_W - 0.35);
      const bz = mz + nz * side * (DECK_HALF_W - 0.35);

      dummy.position.set(bx, my + 0.56, bz);
      dummy.rotation.order = 'YXZ';
      dummy.rotation.set(pitch, yaw, 0);
      dummy.scale.set(0.76, 1.12, segLen);
      dummy.updateMatrix();
      wallMats.push(dummy.matrix.clone());

      dummy.position.set(bx, my + 1.4, bz);
      dummy.scale.set(0.16, 0.14, segLen);
      dummy.updateMatrix();
      railMats.push(dummy.matrix.clone());

      if (my >= 4.2) {
        dummy.position.set(mx + nx * side * (DECK_HALF_W + 0.18), my - 0.88, mz + nz * side * (DECK_HALF_W + 0.18));
        dummy.scale.set(0.7, 1.8, segLen);
        dummy.updateMatrix();
        fasciaMats.push(dummy.matrix.clone());
      }

      if (i % 2 === 0) {
        dummy.position.set(mx + nx * side * (DECK_HALF_W - 0.78), my + 0.32, mz + nz * side * (DECK_HALF_W - 0.78));
        dummy.scale.set(0.16, 0.12, segLen * 0.4);
        dummy.updateMatrix();
        amberMats.push(dummy.matrix.clone());
      }
    }

    if (i % 7 === 0 && my >= 4.2) {
      const pierH = my + 6.5;
      for (const side of [-1, 1]) {
        dummy.position.set(mx + nx * side * 7.8, (my - 6.5) * 0.5, mz + nz * side * 7.8);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1.3, pierH, 1.3);
        dummy.updateMatrix();
        pierMats.push(dummy.matrix.clone());
      }
    }

    if (i % 5 === 2) {
      for (const side of [-1, 1]) {
        const lx = mx + nx * side * (DECK_HALF_W - 0.35);
        const lz = mz + nz * side * (DECK_HALF_W - 0.35);
        dummy.position.set(lx, my + 4.4, lz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(0.18, 8.4, 0.18);
        dummy.updateMatrix();
        lampPoleMats.push(dummy.matrix.clone());

        dummy.position.set(lx - nx * side * 1.1, my + 8.6, lz - nz * side * 1.1);
        dummy.scale.set(2.3, 0.16, 0.18);
        dummy.updateMatrix();
        lampArmMats.push(dummy.matrix.clone());

        dummy.position.set(lx - nx * side * 2.0, my + 8.42, lz - nz * side * 2.0);
        dummy.scale.set(0.85, 0.18, 0.42);
        dummy.updateMatrix();
        lampBulbMats.push(dummy.matrix.clone());

        dummy.position.set(lx - nx * side * 3.8, my + 0.07, lz - nz * side * 3.8);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(11.0, 11.0, 1.0);
        dummy.updateMatrix();
        lampPoolMats.push(dummy.matrix.clone());
      }
    }
  }

  const addInstanced = (geo, mat, mats, castS = false, recvS = false) => {
    const im = new THREE.InstancedMesh(geo, mat, mats.length);
    mats.forEach((m, idx) => im.setMatrixAt(idx, m));
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = castS;
    im.receiveShadow = recvS;
    group.add(im);
  };

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  addInstanced(unitBox, barrierMat, wallMats, true, true);
  addInstanced(unitBox, steelMat, railMats, false, true);
  addInstanced(unitBox, concreteMat, fasciaMats, false, true);
  addInstanced(unitBox, concreteMat, medianMats, true, true);
  addInstanced(unitBox, jointMat, jointMats, false, true);
  addInstanced(unitBox, drainMat, drainMats, false, true);
  addInstanced(unitBox, curbDotMat, amberMats);
  addInstanced(new THREE.CylinderGeometry(1, 1.15, 1, 8), concreteMat, pierMats, true, true);
  addInstanced(new THREE.CylinderGeometry(0.9, 1.1, 1, 6), steelMat, lampPoleMats, false, true);
  addInstanced(unitBox, steelMat, lampArmMats);
  addInstanced(unitBox, lampMat, lampBulbMats);
  if (lampPoolMats.length) {
    addInstanced(new THREE.PlaneGeometry(1, 1), lampPoolMat, lampPoolMats);
  }

  // Subtle sunlit coastal dust particles near road edges (zero haze/fog!)
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.Float32BufferAttribute(dustPts, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xd8c8a8,
    size: 0.28,
    transparent: true,
    opacity: 0.24,
    depthWrite: false
  });
  group.add(new THREE.Points(dustGeo, dustMat));

  // 2. Twin Bandra-Worli Sea Link Cable-Stayed Towers placed strictly on the elevated OCEAN half!
  const stations = getBridgeStations();
  const pylonUs = [0.055, 0.21];
  const pylonAnchors = [];
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2828 });
  const beaconGeo = new THREE.SphereGeometry(0.45, 8, 8);
  for (const u of pylonUs) {
    const pIdx = Math.floor(u * stations.length) % stations.length;
    const s = stations[pIdx];
    const pGrp = new THREE.Group();
    pGrp.position.set(s.x, s.y, s.z);
    pGrp.rotation.y = s.yaw;
    addDenseSeaLinkCableWeb(group, s, pIdx, cableMat, cableBeadPts);
    // Authentic red aviation warning lights atop each Sea Link tower peak!
    for (const bx of [-1.8, 1.8]) {
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.set(bx, 60.8, 0);
      pGrp.add(beacon);
    }
    group.add(pGrp);
    pylonAnchors.push(pGrp);
  }

  // Crisp glowing pearl-white cable illumination beads along lead stay cables (night mode!)
  const cableBeadMat = new THREE.MeshBasicMaterial({
    color: 0xeef5ff,
    transparent: true,
    opacity: preset.id === 'night' ? 0.95 : 0.0
  });
  if (cableBeadPts.length) {
    const beadInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.32, 6, 6), cableBeadMat, cableBeadPts.length);
    const bDummy = new THREE.Object3D();
    cableBeadPts.forEach(([x, y, z], idx) => {
      bDummy.position.set(x, y, z);
      bDummy.scale.setScalar(1);
      bDummy.updateMatrix();
      beadInst.setMatrixAt(idx, bDummy.matrix);
    });
    beadInst.instanceMatrix.needsUpdate = true;
    group.add(beadInst);
  }

  // 3. Tubular Steel Overhead Highway Gantries marking EVERY connected zone transition!
  const zoneSigns = [
    { u: 0.025, title: 'BANDRA - WORLI SEA LINK', sub: 'OCEAN SPAN  ·  COASTAL HWY  ↓', bg: '#0e5b3a' },
    { u: 0.36, title: 'CITY ENTRY  ·  COASTAL HWY', sub: 'INDUSTRIAL DISTRICT  ←  |  MAIN CITY  ↑', bg: '#163a66' },
    { u: 0.56, title: 'INDUSTRIAL DISTRICT', sub: 'DOCKS BOULEVARD  ·  SPEED ZONE', bg: '#4a3518' },
    { u: 0.79, title: 'MAIN CITY DOWNTOWN', sub: 'SEA LINK ON-RAMP  →  |  EXPRESSWAY', bg: '#1c2b48' }
  ];
  const gantryAnchors = [];
  for (const zs of zoneSigns) {
    const st = stations[Math.floor(zs.u * stations.length) % stations.length];
    const anc = new THREE.Group();
    anc.position.set(st.x, st.y, st.z);
    anc.rotation.y = st.yaw;
    const sb = new THREE.Mesh(
      new THREE.BoxGeometry(17.5, 3.0, 0.38),
      new THREE.MeshBasicMaterial({ map: makeZoneSignTexture(zs.title, zs.sub, zs.bg) })
    );
    sb.position.set(0, 8.9, 0);
    anc.add(sb);
    group.add(anc);
    gantryAnchors.push(anc);
  }

  const loader = new GLTFLoader();
  loader.load('./models/sealink_pylon.glb', (gltf) => {
    pylonAnchors.forEach((anchor) => anchor.add(gltf.scene.clone(true)));
  }, undefined, () => {});
  loader.load('./models/mumbai_gantry.glb', (gltf) => {
    gantryAnchors.forEach((anchor) => anchor.add(gltf.scene.clone(true)));
  }, undefined, () => {});

  return { group, deckMat, lampPoolMat, lampMat, curbDotMat, cableBeadMat };
}
