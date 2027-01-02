import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { getBridgeStations } from './CityBridge.js';

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Checks that a world coordinate (x, z) lies strictly on the dry City Mainland plateau
 * and does NOT encroach on any non-adjacent road segment (intersections/curves/ramps).
 */
function isDrySidewalkSpot(x, z, srcIdx, stations, minClear = 14.3) {
  // Strictly inside dry City Mainland plateau (east seawall ends at x=-30, north/south edges ±500)
  if (x > -46 || x < -900 || z < -492 || z > 476) return false;
  const minD2 = minClear * minClear;
  const n = stations.length;
  for (let i = 0; i < n; i += 2) {
    let di = Math.abs(i - srcIdx);
    if (di > n * 0.5) di = n - di;
    if (di < 18) continue; // skip own immediate road segment
    const s = stations[i];
    const dx = x - s.x;
    const dz = z - s.z;
    if (dx * dx + dz * dz < minD2) return false;
  }
  return true;
}

function classifyDistrict(x, z) {
  if (x < -480 && z > -265 && z < 265) return 'industrial';
  if (z < -265) return 'city';
  return 'coastal';
}

function makeAwningTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#f4f1ea' : '#c93856';
    ctx.fillRect(i * 16, 0, 16, 64);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeSignTex(lines, bgHex, accentHex, textHex = '#ffffff') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 256, 8);
  ctx.fillRect(0, 88, 256, 8);
  ctx.fillStyle = textHex;
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(lines[0], 128, lines.length > 1 ? 36 : 50);
  if (lines[1]) {
    ctx.fillStyle = accentHex;
    ctx.font = '600 18px sans-serif';
    ctx.fillText(lines[1], 128, 66);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Adds rich, grounded, low-draw-call street life along BOTH sides of every land road:
 *   - Raised concrete sidewalks & curb aprons framing Coastal Hwy, City Entry, Industrial & Main City
 *   - Stone planter beds holding real leaf-textured Coconut Palms, Banyan/Rain Trees & lush shrubs
 *   - Colorful bougainvillea flowering strips & warm amber curb bollard uplights
 *   - Illuminated bus shelters, café awnings, vending kiosks & glowing corner shop signs
 *   - Industrial District shipping containers, cargo pallets, hazard drums & yard floodlights
 *   - Parked Mumbai taxis, auto-rickshaws & buses in curb bays outside barriers
 *   - Animated 3D pedestrians strolling along left & right sidewalks right beside the race!
 *
 * Everything is strictly outside ±14.3m road clearance — ZERO road or checkpoint obstruction!
 */
export function buildRoadsideLife(parent, preset) {
  const group = new THREE.Group();
  group.name = 'PalmCity_RoadsideLife';
  parent.add(group);

  const stations = getBridgeStations();
  const dummy = new THREE.Object3D();
  const tmpCol = new THREE.Color();
  const loader = new GLTFLoader();

  const isNight = preset?.id === 'night';
  const isDusk = preset?.id === 'sunset';
  const glowFactor = isNight ? 1.0 : isDusk ? 0.65 : 0.14;

  // Shared PBR Materials
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x565963, roughness: 0.90, metalness: 0.04, envMapIntensity: 0.18 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x8d8d88, roughness: 0.86, metalness: 0.02 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x3b2f24, roughness: 0.98, metalness: 0.0 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x2c333e, roughness: 0.48, metalness: 0.72 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x88b4cc, roughness: 0.18, metalness: 0.25, transparent: true, opacity: 0.46 });
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x7c5332, roughness: 0.82, metalness: 0.04 });
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xe04882, roughness: 0.82, metalness: 0.0 });
  const crateMat = new THREE.MeshStandardMaterial({ color: 0xa47b4a, roughness: 0.90, metalness: 0.02 });
  const containerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.74, metalness: 0.28, envMapIntensity: 0.28 });
  const drumMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.56, metalness: 0.45 });
  const awningMat = new THREE.MeshStandardMaterial({ map: makeAwningTex(), roughness: 0.84, side: THREE.DoubleSide });

  const warmGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd58a, transparent: true, opacity: 0.35 + glowFactor * 0.65 });
  const cyanSignMat = new THREE.MeshBasicMaterial({ color: 0x45e8ff, transparent: true, opacity: 0.25 + glowFactor * 0.72 });
  const pinkSignMat = new THREE.MeshBasicMaterial({ color: 0xff4fa3, transparent: true, opacity: 0.22 + glowFactor * 0.74 });
  const glowMats = [
    { mat: warmGlowMat, night: 0.96, dusk: 0.78, day: 0.28 },
    { mat: cyanSignMat, night: 0.96, dusk: 0.72, day: 0.22 },
    { mat: pinkSignMat, night: 0.94, dusk: 0.70, day: 0.20 }
  ];

  // Collect valid land station-side slots (left & right sidewalks)
  const sidewalkMats = [];
  const planterSlots = [];
  const palmSlots = [];
  const treeSlots = [];
  const shrubSlots = [];
  const flowerSlots = [];
  const bollardSlots = [];
  const shelterSlots = [];
  const kioskSlots = [];
  const containerSlots = [];
  const crateSlots = [];
  const drumSlots = [];
  const parkVehicleSlots = [];
  const pedTracks = [];

  for (let i = 0; i < stations.length; i += 1) {
    const s = stations[i];
    if (s.y > 3.6) continue;
    const dist = classifyDistrict(s.x, s.z);

    for (const side of [-1, 1]) {
      // 1. Continuous segmented concrete sidewalk slabs (lat = ±17.0m, grounded y=1.88..2.42m)
      if (i % 2 === 0) {
        const sx = s.x + s.nx * side * 17.0;
        const sz = s.z + s.nz * side * 17.0;
        if (isDrySidewalkSpot(sx, sz, i, stations, 13.8)) {
          dummy.position.set(sx, 2.15, sz);
          dummy.rotation.set(0, s.yaw, 0);
          dummy.scale.set(8.2, 0.54, 16.4);
          dummy.updateMatrix();
          sidewalkMats.push(dummy.matrix.clone());
        }
      }

      // 2. Warm curb bollards lining outer barrier apron every ~24m (instant depth & speed sensation!)
      if (i % 3 === 0) {
        const bx = s.x + s.nx * side * 14.35;
        const bz = s.z + s.nz * side * 14.35;
        if (isDrySidewalkSpot(bx, bz, i, stations, 13.6)) {
          bollardSlots.push({ x: bx, y: s.y, z: bz, yaw: s.yaw });
        }
      }

      // 3. Planter beds + Coconut Palms & Banyan/Rain Trees every ~32m alternating sides
      if (i % 4 === (side === 1 ? 0 : 2)) {
        const px = s.x + s.nx * side * 17.6;
        const pz = s.z + s.nz * side * 17.6;
        if (isDrySidewalkSpot(px, pz, i, stations, 15.6)) {
          planterSlots.push({ x: px, y: 2.0, z: pz, yaw: s.yaw });
          const r = hash(i * 13.7 + side * 5.3);
          if (dist === 'industrial') {
            if (r < 0.48) palmSlots.push({ x: px, y: 2.22, z: pz, sc: 1.05 + r * 0.65, rot: r * Math.PI * 2 });
            else treeSlots.push({ x: px, y: 2.18, z: pz, sc: 0.95 + (r - 0.4) * 0.72, rot: r * Math.PI * 2 });
          } else if (dist === 'coastal') {
            if (r < 0.68) palmSlots.push({ x: px, y: 2.22, z: pz, sc: 1.1 + r * 0.7, rot: r * Math.PI * 2 });
            else treeSlots.push({ x: px, y: 2.18, z: pz, sc: 1.0 + (r - 0.4) * 0.68, rot: r * Math.PI * 2 });
          } else {
            if (r < 0.52) treeSlots.push({ x: px, y: 2.18, z: pz, sc: 0.95 + r * 0.75, rot: r * Math.PI * 2 });
            else palmSlots.push({ x: px, y: 2.22, z: pz, sc: 1.08 + (r - 0.4) * 0.62, rot: r * Math.PI * 2 });
          }
          // Pair lush green shrub + bougainvillea cluster right inside/beside each planter bed!
          shrubSlots.push({
            x: px + s.tx * 2.1,
            y: 2.28,
            z: pz + s.tz * 2.1,
            sc: 34 + hash(i * 7.1 + side) * 24,
            rot: hash(i * 3.3 + side) * Math.PI * 2
          });
          flowerSlots.push({
            x: px - s.tx * 2.0,
            y: 2.52,
            z: pz - s.tz * 2.0,
            sc: 0.62 + hash(i * 9.7 + side) * 0.42,
            rot: hash(i * 5.1) * Math.PI * 2,
            idx: i * 2 + (side === 1 ? 1 : 0)
          });
        }
      }

      // 4. Extra dense green hedges tucked between planters (lat = ±16.8m)
      if (i % 3 === 1) {
        const hx = s.x + s.nx * side * 16.5;
        const hz = s.z + s.nz * side * 16.5;
        if (isDrySidewalkSpot(hx, hz, i, stations, 15.0)) {
          shrubSlots.push({
            x: hx,
            y: 2.22,
            z: hz,
            sc: 28 + hash(i * 11.3 + side * 2) * 22,
            rot: hash(i * 15.7) * Math.PI * 2
          });
        }
      }

      // 5. District-specific street life at outer apron (lat = ±20..24m)
      if (dist === 'industrial') {
        // Stacked shipping containers, cargo pallets, crates & hazard drums!
        if (i % 10 === (side === 1 ? 2 : 7)) {
          const cx = s.x + s.nx * side * 22.8;
          const cz = s.z + s.nz * side * 22.8;
          if (isDrySidewalkSpot(cx, cz, i, stations, 18.5)) {
            containerSlots.push({
              x: cx, y: 2.0, z: cz, yaw: s.yaw + (hash(i * 4.7) - 0.5) * 0.08,
              stacked: hash(i * 8.3 + side) > 0.36, colorIdx: i + (side === 1 ? 1 : 0)
            });
            crateSlots.push({ x: cx - s.nx * side * 3.8 + s.tx * 2.2, y: 2.0, z: cz - s.nz * side * 3.8 + s.tz * 2.2, yaw: s.yaw });
            drumSlots.push({ x: cx - s.nx * side * 3.6 - s.tx * 3.0, y: 2.0, z: cz - s.nz * side * 3.6 - s.tz * 3.0, idx: i });
          }
        }
      } else {
        // City & Coastal: Bus shelters & glowing café/street kiosks!
        if (i % 18 === (side === 1 ? 4 : 13)) {
          const bx = s.x + s.nx * side * 19.6;
          const bz = s.z + s.nz * side * 19.6;
          if (isDrySidewalkSpot(bx, bz, i, stations, 17.0)) {
            shelterSlots.push({ x: bx, y: 2.22, z: bz, yaw: s.yaw + (side === 1 ? Math.PI : 0) });
          }
        }
        if (i % 14 === (side === 1 ? 8 : 1)) {
          const kx = s.x + s.nx * side * 21.8;
          const kz = s.z + s.nz * side * 21.8;
          if (isDrySidewalkSpot(kx, kz, i, stations, 18.5)) {
            kioskSlots.push({ x: kx, y: 2.15, z: kz, yaw: s.yaw + (side === 1 ? Math.PI * 0.5 : -Math.PI * 0.5), kind: i % 3 });
          }
        }
      }

      // 6. Parked Mumbai Taxis, Autos & Buses neatly tucked along curb bays (lat = ±19.8m)
      if (i % 13 === (side === 1 ? 5 : 10)) {
        const vx = s.x + s.nx * side * 20.1;
        const vz = s.z + s.nz * side * 20.1;
        if (isDrySidewalkSpot(vx, vz, i, stations, 17.2)) {
          parkVehicleSlots.push({
            x: vx, y: 2.24, z: vz,
            yaw: s.yaw + (side === 1 ? 0 : Math.PI) + (hash(i * 6.1) - 0.5) * 0.06,
            kind: i % 5 === 0 ? 'bus' : (i % 2 === 0 ? 'taxi' : 'auto')
          });
        }
      }

      // 7. Sidewalk pedestrian walking corridors (right outside concrete barriers!)
      if (i % 11 === 0) {
        const wx = s.x + s.nx * side * 15.65;
        const wz = s.z + s.nz * side * 15.65;
        if (isDrySidewalkSpot(wx, wz, i, stations, 14.8)) {
          pedTracks.push({ idx: i, side, dir: side === 1 ? 1 : -1 });
        }
      }
    }
  }

  // ── Build Instanced Sidewalks ───────────────────────────────────────────────
  if (sidewalkMats.length) {
    const swInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), sidewalkMat, sidewalkMats.length);
    swInst.receiveShadow = true;
    sidewalkMats.forEach((m, idx) => swInst.setMatrixAt(idx, m));
    swInst.instanceMatrix.needsUpdate = true;
    group.add(swInst);
  }

  // ── Build Instanced Planter Curbs & Dark Mulch Soil ─────────────────────────
  if (planterSlots.length) {
    const curbGeo = new THREE.BoxGeometry(3.8, 0.72, 6.2);
    const soilGeo = new THREE.BoxGeometry(3.3, 0.52, 5.7);
    const curbInst = new THREE.InstancedMesh(curbGeo, curbMat, planterSlots.length);
    const soilInst = new THREE.InstancedMesh(soilGeo, soilMat, planterSlots.length);
    planterSlots.forEach((p, idx) => {
      dummy.position.set(p.x, p.y + 0.14, p.z);
      dummy.rotation.set(0, p.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      curbInst.setMatrixAt(idx, dummy.matrix);
      dummy.position.set(p.x, p.y + 0.28, p.z);
      dummy.updateMatrix();
      soilInst.setMatrixAt(idx, dummy.matrix);
    });
    curbInst.instanceMatrix.needsUpdate = true;
    soilInst.instanceMatrix.needsUpdate = true;
    group.add(curbInst, soilInst);
  }

  // ── Build Instanced Curb Bollards + Warm Reflective Glow Tips ───────────────
  if (bollardSlots.length) {
    const postGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.96, 6);
    const tipGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.16, 6);
    const postInst = new THREE.InstancedMesh(postGeo, steelMat, bollardSlots.length);
    const tipInst = new THREE.InstancedMesh(tipGeo, warmGlowMat, bollardSlots.length);
    bollardSlots.forEach((b, idx) => {
      dummy.position.set(b.x, b.y - 0.1 + 0.48, b.z);
      dummy.rotation.set(0, b.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(idx, dummy.matrix);
      dummy.position.set(b.x, b.y - 0.1 + 0.84, b.z);
      dummy.updateMatrix();
      tipInst.setMatrixAt(idx, dummy.matrix);
    });
    postInst.instanceMatrix.needsUpdate = true;
    tipInst.instanceMatrix.needsUpdate = true;
    group.add(postInst, tipInst);
  }

  // ── Build Colorful Bougainvillea Flowering Clusters ─────────────────────────
  if (flowerSlots.length) {
    const flGeo = new THREE.IcosahedronGeometry(0.95, 1);
    const flInst = new THREE.InstancedMesh(flGeo, flowerMat, flowerSlots.length);
    const palette = [0xd93872, 0xf05a4f, 0xe8902e, 0xc23a8a, 0xf56e92];
    flowerSlots.forEach((f, idx) => {
      dummy.position.set(f.x, f.y, f.z);
      dummy.rotation.set(0, f.rot, 0);
      dummy.scale.set(f.sc * 1.35, f.sc * 0.72, f.sc * 1.15);
      dummy.updateMatrix();
      flInst.setMatrixAt(idx, dummy.matrix);
      tmpCol.setHex(palette[f.idx % palette.length]);
      flInst.setColorAt(idx, tmpCol);
    });
    flInst.instanceMatrix.needsUpdate = true;
    if (flInst.instanceColor) flInst.instanceColor.needsUpdate = true;
    group.add(flInst);
  }

  // ── Build Industrial District Shipping Containers, Crates & Drums ───────────
  if (containerSlots.length) {
    const contPalette = [0xa83b2e, 0x26547c, 0x2e6f4f, 0xc78f2e, 0x4f5661, 0x8c3c4f];
    const totalBoxes = containerSlots.reduce((acc, c) => acc + (c.stacked ? 2 : 1), 0);
    const cGeo = new THREE.BoxGeometry(2.6, 2.75, 9.6);
    const cInst = new THREE.InstancedMesh(cGeo, containerMat, totalBoxes);
    cInst.receiveShadow = true;
    let bi = 0;
    containerSlots.forEach((c) => {
      dummy.position.set(c.x, c.y + 1.37, c.z);
      dummy.rotation.set(0, c.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      cInst.setMatrixAt(bi, dummy.matrix);
      tmpCol.setHex(contPalette[c.colorIdx % contPalette.length]);
      cInst.setColorAt(bi, tmpCol);
      bi++;
      if (c.stacked) {
        dummy.position.set(c.x, c.y + 4.12, c.z);
        dummy.rotation.set(0, c.yaw + 0.03, 0);
        dummy.updateMatrix();
        cInst.setMatrixAt(bi, dummy.matrix);
        tmpCol.setHex(contPalette[(c.colorIdx + 2) % contPalette.length]);
        cInst.setColorAt(bi, tmpCol);
        bi++;
      }
    });
    cInst.instanceMatrix.needsUpdate = true;
    if (cInst.instanceColor) cInst.instanceColor.needsUpdate = true;
    group.add(cInst);

    // Wooden cargo crates
    const crInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 1.3, 1.5), crateMat, crateSlots.length * 2);
    crateSlots.forEach((cr, idx) => {
      dummy.position.set(cr.x, cr.y + 0.65, cr.z);
      dummy.rotation.set(0, cr.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      crInst.setMatrixAt(idx * 2, dummy.matrix);
      dummy.position.set(cr.x + 1.65, cr.y + 0.52, cr.z + 0.35);
      dummy.rotation.set(0, cr.yaw + 0.35, 0);
      dummy.scale.set(0.8, 0.8, 0.8);
      dummy.updateMatrix();
      crInst.setMatrixAt(idx * 2 + 1, dummy.matrix);
    });
    crInst.instanceMatrix.needsUpdate = true;
    group.add(crInst);

    // Steel industrial hazard drums (amber, teal & crimson)
    const dInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.36, 0.36, 1.05, 8), drumMat, drumSlots.length * 3);
    const dPalette = [0xd47d26, 0x26658c, 0xa83232];
    drumSlots.forEach((d, idx) => {
      for (let k = 0; k < 3; k++) {
        const ox = k === 0 ? 0 : (k === 1 ? 0.78 : 0.38);
        const oz = k === 2 ? 0.68 : 0;
        dummy.position.set(d.x + ox, d.y + 0.52, d.z + oz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        dInst.setMatrixAt(idx * 3 + k, dummy.matrix);
        tmpCol.setHex(dPalette[(d.idx + k) % dPalette.length]);
        dInst.setColorAt(idx * 3 + k, tmpCol);
      }
    });
    dInst.instanceMatrix.needsUpdate = true;
    if (dInst.instanceColor) dInst.instanceColor.needsUpdate = true;
    group.add(dInst);
  }

  // ── Build Bus Shelters (Steel Roof + Glass Back + Wooden Bench + Ad Glow) ───
  if (shelterSlots.length) {
    const roofGeo = new THREE.BoxGeometry(2.6, 0.16, 6.2);
    const backGeo = new THREE.BoxGeometry(0.12, 2.5, 5.8);
    const seatGeo = new THREE.BoxGeometry(0.55, 0.14, 4.4);
    const adGeo = new THREE.BoxGeometry(0.24, 1.85, 1.2);
    const rInst = new THREE.InstancedMesh(roofGeo, steelMat, shelterSlots.length);
    const gInst = new THREE.InstancedMesh(backGeo, glassMat, shelterSlots.length);
    const bInst = new THREE.InstancedMesh(seatGeo, benchMat, shelterSlots.length);
    const aInst = new THREE.InstancedMesh(adGeo, cyanSignMat, shelterSlots.length);

    shelterSlots.forEach((sh, idx) => {
      const m = new THREE.Object3D();
      m.position.set(sh.x, sh.y, sh.z);
      m.rotation.set(0, sh.yaw, 0);
      m.updateMatrixWorld();

      const localSet = (inst, lx, ly, lz) => {
        const v = new THREE.Vector3(lx, ly, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), sh.yaw);
        dummy.position.set(sh.x + v.x, sh.y + v.y, sh.z + v.z);
        dummy.rotation.set(0, sh.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
      };
      localSet(rInst, 0, 2.85, 0);
      localSet(gInst, -1.1, 1.4, 0);
      localSet(bInst, -0.65, 0.56, 0);
      localSet(aInst, 0.15, 1.35, 2.85);
    });
    rInst.instanceMatrix.needsUpdate = true;
    gInst.instanceMatrix.needsUpdate = true;
    bInst.instanceMatrix.needsUpdate = true;
    aInst.instanceMatrix.needsUpdate = true;
    group.add(rInst, gInst, bInst, aInst);
  }

  // ── Build Glowing Street Kiosks & Café Awnings ──────────────────────────────
  if (kioskSlots.length) {
    const signMats = [
      new THREE.MeshBasicMaterial({ map: makeSignTex(['CHAI & CAFE', 'OPEN 24 HRS'], '#1e1624', '#ffb84d') }),
      new THREE.MeshBasicMaterial({ map: makeSignTex(['PALM MOTORS', 'TUNING BAY'], '#101d28', '#38e8ff') }),
      new THREE.MeshBasicMaterial({ map: makeSignTex(['SEA SIDE', 'NIGHT MARKET'], '#241322', '#ff4fa3') })
    ];
    kioskSlots.forEach((k) => {
      const kg = new THREE.Group();
      kg.position.set(k.x, k.y, k.z);
      kg.rotation.y = k.yaw;
      const body = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.1, 3.2), curbMat);
      body.position.y = 1.55;
      kg.add(body);
      const awning = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.14, 2.1), awningMat);
      awning.position.set(0, 2.55, 2.2);
      awning.rotation.x = 0.28;
      kg.add(awning);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.2), warmGlowMat);
      win.position.set(0, 1.45, 1.62);
      kg.add(win);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.25), signMats[k.kind % signMats.length]);
      sign.position.set(0, 3.75, 1.62);
      kg.add(sign);
      const backSign = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.25), signMats[k.kind % signMats.length]);
      backSign.position.set(0, 3.75, -1.62);
      backSign.rotation.y = Math.PI;
      kg.add(backSign);
      group.add(kg);
    });
  }

  // ── Instanced Real Leaf-Textured Coconut Palms, Banyan Trees & Shrubs ───────
  const mountInstancedGLB = (url, slots, specs, tints) => {
    if (!slots.length) return;
    loader.load(url, (gltf) => {
      const meshes = [];
      gltf.scene.traverse((ch) => { if (ch.isMesh) meshes.push(ch); });
      for (const spec of specs) {
        const m = meshes.find((x) => spec.match.test(x.name));
        if (!m) continue;
        const geo = m.geometry.clone();
        const mat = m.material.clone();
        if (spec.isLeaf) {
          mat.alphaTest = 0.35;
          mat.transparent = false;
          mat.side = THREE.DoubleSide;
        }
        if (mat.isMeshStandardMaterial) {
          mat.roughness = Math.max(0.75, mat.roughness || 0.85);
          mat.metalness = 0.0;
          mat.envMapIntensity = 0.22;
        }
        const inst = new THREE.InstancedMesh(geo, mat, slots.length);
        slots.forEach((sl, idx) => {
          dummy.position.set(sl.x, sl.y, sl.z);
          dummy.rotation.set(0, sl.rot, 0);
          dummy.scale.setScalar(sl.sc);
          dummy.updateMatrix();
          inst.setMatrixAt(idx, dummy.matrix);
          if (spec.isLeaf && tints?.length) {
            tmpCol.setHex(tints[idx % tints.length]);
            inst.setColorAt(idx, tmpCol);
          }
        });
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        group.add(inst);
      }
    }, undefined, () => {});
  };

  mountInstancedGLB(
    './models/mumbai_palm.glb',
    palmSlots,
    [{ match: /Trunk/i, isLeaf: false }, { match: /Fronds/i, isLeaf: true }],
    [0xb4e386, 0x92cf66, 0xc4eb9b, 0x7cbd52]
  );
  mountInstancedGLB(
    './models/mumbai_canopy_tree.glb',
    treeSlots,
    [{ match: /Trunk/i, isLeaf: false }, { match: /Leaves/i, isLeaf: true }],
    [0xa8dc7e, 0x82c45e, 0xbbe694, 0x6aaa48, 0x94cf6c]
  );
  mountInstancedGLB(
    './models/coastal_shrub.glb',
    shrubSlots,
    [{ match: /./, isLeaf: true }],
    [0x9bd670, 0x74bd52, 0xb2e08d, 0x5ea342, 0x88c963]
  );

  // ── Parked Mumbai Taxis, Autos & Buses in Curbside Bays ─────────────────────
  const parkByKind = {
    taxi: parkVehicleSlots.filter((v) => v.kind === 'taxi'),
    auto: parkVehicleSlots.filter((v) => v.kind === 'auto'),
    bus: parkVehicleSlots.filter((v) => v.kind === 'bus')
  };
  const mountParked = (url, list) => {
    if (!list.length) return;
    loader.load(url, (gltf) => {
      list.forEach((v) => {
        const clone = gltf.scene.clone(true);
        clone.position.set(v.x, v.y, v.z);
        clone.rotation.y = v.yaw;
        group.add(clone);
      });
    }, undefined, () => {});
  };
  mountParked('./models/mumbai_taxi.glb', parkByKind.taxi);
  mountParked('./models/mumbai_auto.glb', parkByKind.auto);
  mountParked('./models/mumbai_bus.glb', parkByKind.bus);

  // ── Animated Sidewalk Pedestrians Along BOTH Sides of City & Industrial Roads ─
  const pedSkins = [0xc58d63, 0xa86f49, 0xd8a67e, 0x8f5b3a].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 }));
  const pedShirts = [0xff4fa3, 0x38c8ff, 0xf2f4f7, 0xffbe3b, 0x45d68a, 0x946ef5, 0xe86b42].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.82 }));
  const pedPants = [0x1e293b, 0x334155, 0x263f66, 0x4f4338].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.88 }));
  const pTorsoGeo = new THREE.BoxGeometry(0.42, 0.56, 0.24);
  const pHeadGeo = new THREE.SphereGeometry(0.145, 7, 7);
  const pLegGeo = new THREE.BoxGeometry(0.14, 0.72, 0.14);
  const pArmGeo = new THREE.BoxGeometry(0.11, 0.52, 0.12);

  const pedestrians = [];
  const chosenTracks = pedTracks.slice(0, 44);
  chosenTracks.forEach((tr, idx) => {
    const g = new THREE.Group();
    const sMat = pedSkins[idx % pedSkins.length];
    const shMat = pedShirts[(idx * 3) % pedShirts.length];
    const paMat = pedPants[(idx * 2) % pedPants.length];
    const torso = new THREE.Mesh(pTorsoGeo, shMat);
    torso.position.y = 1.06;
    const head = new THREE.Mesh(pHeadGeo, sMat);
    head.position.y = 1.50;
    const lLeg = new THREE.Mesh(pLegGeo, paMat);
    lLeg.position.set(-0.10, 0.40, 0);
    const rLeg = new THREE.Mesh(pLegGeo, paMat);
    rLeg.position.set(0.10, 0.40, 0);
    const lArm = new THREE.Mesh(pArmGeo, shMat);
    lArm.position.set(-0.27, 1.02, 0);
    const rArm = new THREE.Mesh(pArmGeo, shMat);
    rArm.position.set(0.27, 1.02, 0);
    g.add(torso, head, lLeg, rLeg, lArm, rArm);
    const st = stations[tr.idx];
    const lat = 15.65 * tr.side;
    g.position.set(st.x + st.nx * lat, 2.42, st.z + st.nz * lat);
    g.rotation.y = st.yaw + (tr.dir < 0 ? Math.PI : 0);
    group.add(g);
    pedestrians.push({
      group: g, lLeg, rLeg, lArm, rArm,
      stFloat: tr.idx, side: tr.side, latAbs: 15.65,
      dir: tr.dir, speed: 0.14 + hash(idx * 9.3) * 0.10,
      phase: hash(idx * 4.7) * Math.PI * 2,
      minIdx: Math.max(0, tr.idx - 9),
      maxIdx: Math.min(stations.length - 1, tr.idx + 9)
    });
  });

  return { group, glowMats, pedestrians, stations };
}

export function updateRoadsideLife(rl, timeSec, dt) {
  if (!rl || !rl.pedestrians?.length) return;
  const sts = rl.stations;
  for (const p of rl.pedestrians) {
    p.stFloat += p.dir * p.speed * dt;
    if (p.stFloat > p.maxIdx) { p.stFloat = p.maxIdx; p.dir = -1; }
    if (p.stFloat < p.minIdx) { p.stFloat = p.minIdx; p.dir = 1; }
    const i0 = Math.floor(p.stFloat);
    const i1 = Math.min(sts.length - 1, i0 + 1);
    const t = p.stFloat - i0;
    const s0 = sts[i0];
    const s1 = sts[i1];
    const x = (s0.x + (s1.x - s0.x) * t) + s0.nx * (p.side * p.latAbs);
    const z = (s0.z + (s1.z - s0.z) * t) + s0.nz * (p.side * p.latAbs);
    p.group.position.set(x, 2.42, z);
    p.group.rotation.y = s0.yaw + (p.dir < 0 ? Math.PI : 0);
    const swing = Math.sin(timeSec * 5.6 + p.phase) * 0.45;
    p.lLeg.rotation.x = swing;
    p.rLeg.rotation.x = -swing;
    p.lArm.rotation.x = -swing * 0.65;
    p.rArm.rotation.x = swing * 0.65;
  }
}

export function setRoadsideLifeLighting(rl, presetId) {
  if (!rl?.glowMats) return;
  for (const g of rl.glowMats) {
    g.mat.opacity = presetId === 'night' ? g.night : presetId === 'sunset' ? g.dusk : g.day;
  }
}
