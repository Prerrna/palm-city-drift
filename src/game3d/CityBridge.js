import * as THREE from 'three';

export const DECK_HALF_W = 12.6; // 25.2m wide 4-lane elevated highway!
export const BRIDGE_X0 = 208;
export const BRIDGE_X1 = 425;
export const ISLAND_X1 = 450;

/**
 * Closed elevated Coastal Sky-Bridge Highway loop:
 * Runs high above Ocean Drive, sweeps dramatically EAST over the Atlantic Ocean
 * beneath cable-stayed pylons & past the Harbor Lighthouse, then glides back
 * over South Marina, West Downtown Skyline & Palm Heights back to Start/Finish!
 * Corner pairs hug the 28m road centerlines so ZERO city buildings ever pierce the deck.
 */
const CONTROL_PTS = [
  [208, -280, 9.6],  // 0: START/FINISH above Ocean Drive facing South (+Z)
  [208, -110, 10.6], // Ocean Drive overpass straight
  [222, -52, 12.0],  // Smooth east curve entry onto Bay Span
  [305, -2, 14.2],   // Climbing over beach onto Atlantic Ocean!
  [412, 34, 15.6],   // High Ocean Span Crest (twin cable-stayed pylons!)
  [424, 125, 13.8],  // Ocean Viaduct beside Harbor Lighthouse!
  [412, 224, 12.0],  // South Ocean Viaduct
  [308, 296, 10.4],  // Sweeping re-entry toward South Marina
  [218, 312, 9.6],   // South Marina straight
  [0, 312, 9.5],     // South Expressway elevated deck
  [-178, 312, 9.8],  // West Port curve entry
  [-208, 280, 10.6], // West Port sweeping North
  [-208, 0, 14.0],   // Downtown West Sky-Bridge (twin cable-stayed pylons!)
  [-208, -280, 10.6],// Palm Heights climbing North-East
  [-178, -312, 9.8], // North Skyway curve entry
  [0, -312, 9.5],    // North Skyway elevated straight (cable-stayed pylons!)
  [178, -312, 9.6]   // Final sweep back onto Ocean Drive Start!
];

let cachedCurve = null;
let cachedStations = null;
const STATION_COUNT = 420;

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
    // Right-hand horizontal perpendicular unit vector
    const nx = -tz;
    const nz = tx;
    list.push({
      i,
      u,
      x: p.x,
      y: p.y,
      z: p.z,
      tx,
      ty: t.y,
      tz,
      nx,
      nz,
      yaw: Math.atan2(tx, tz)
    });
  }
  cachedStations = list;
  return cachedStations;
}

export function sampleBridgeStation(idx) {
  const list = getBridgeStations();
  const n = list.length;
  return list[((idx % n) + n) % n];
}

/**
 * Returns evenly spaced checkpoint waypoints around the FULL Sky-Bridge loop,
 * starting cleanly at the Ocean Drive Start/Finish straight (u = 0).
 */
export function getBridgeWaypoints(count = 12) {
  const curve = getBridgeCurve();
  const wps = [];
  for (let i = 0; i < count; i++) {
    const p = curve.getPointAt(i / count);
    wps.push([Number(p.x.toFixed(1)), Number(p.z.toFixed(1)), Number(p.y.toFixed(2))]);
  }
  return wps;
}

/**
 * Finds the nearest Sky-Bridge station for any world (x, z) coordinate.
 * Returns exact deck elevation, forward tangent, barrier normal, lateral offset, and slope!
 */
export function sampleBridgeHeight(x, z) {
  const stations = getBridgeStations();
  let best = stations[0];
  let bestD2 = Infinity;
  for (let i = 0; i < stations.length; i++) {
    const s = stations[i];
    const dx = x - s.x;
    const dz = z - s.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = s;
    }
  }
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

/**
 * 1:1 exact mathematical guardrail collision along the entire curved Sky-Bridge!
 * Cars can slide smoothly along both barriers at 350+ KM/H with sparks — ZERO falling off,
 * ZERO corner snags, ZERO invisible ground-building collisions!
 */
export function constrainToBridge(state, radius = 1.85, events = {}) {
  const info = sampleBridgeHeight(state.x, state.z);
  const limit = DECK_HALF_W - radius - 0.72;
  if (Math.abs(info.lat) > limit) {
    const sign = info.lat >= 0 ? 1 : -1;
    const push = Math.abs(info.lat) - limit;
    // Inward wall normal pointing toward deck centerline
    const inX = -sign * info.nx;
    const inZ = -sign * info.nz;
    state.x += inX * push;
    state.z += inZ * push;

    const vn = state.vx * inX + state.vz * inZ;
    if (vn < 0) {
      state.vx -= inX * vn * 1.12;
      state.vz -= inZ * vn * 1.12;
      state.vx *= 0.88;
      state.vz *= 0.88;
      if (events.onHit && Math.abs(vn) > 3.8) {
        events.onHit(Math.min(1, Math.abs(vn) / 34));
      }
    }
  }
  return info;
}

/**
 * Builds the ENTIRE closed elevated Coastal Cable-Stayed Sky-Bridge Expressway:
 *  - Seamless 4-lane asphalt deck + concrete underside box girder
 *  - Left & right jersey barriers + steel handrails + subtle LED guide strips
 *  - 4 pairs of iconic towering Cable-Stayed Pylons + diagonal steel stay cables
 *  - Support piers descending straight down into city avenues & ocean waves
 *  - Overhead highway streetlamps, "BAY SKYBRIDGE" welcome arch,
 *    Harbor Lighthouse with rotating golden sweep & bobbing bay channel buoys!
 */
export function buildCityBridge(cityGroup, _cityColliders, lampBulbMaterials, preset) {
  const group = new THREE.Group();
  cityGroup.add(group);

  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x22252e,
    roughness: 0.88,
    metalness: 0.05,
    envMapIntensity: 0.14
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xc2c8d2,
    roughness: 0.92,
    metalness: 0.03,
    envMapIntensity: 0.14
  });
  const barrierMat = new THREE.MeshStandardMaterial({
    color: 0xaab2be,
    roughness: 0.9,
    metalness: 0.04
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x28303e,
    roughness: 0.56,
    metalness: 0.52
  });
  const cableMat = new THREE.MeshStandardMaterial({
    color: 0xdce3ec,
    roughness: 0.45,
    metalness: 0.42
  });
  const yellowMat = new THREE.MeshBasicMaterial({ color: 0xdfb84c });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xdde3ec });
  const cyanLedMat = new THREE.MeshBasicMaterial({ color: 0x00b4c8 });
  const pinkLedMat = new THREE.MeshBasicMaterial({ color: 0xc8327c });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b0,
    emissive: 0xffc66d,
    emissiveIntensity: preset.lampGlow
  });
  lampBulbMaterials.push(lampMat);

  const curve = getBridgeCurve();
  const segs = 240;

  // 1. Continuous lofted 4-lane asphalt deck + concrete girder + jersey barriers + handrails!
  const deckPos = [];
  const deckIdx = [];
  const apronPos = [];
  const apronIdx = [];

  for (let i = 0; i <= segs; i++) {
    const u = (i % segs) / segs;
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
    apronPos.push(lx - nx * 0.45, p.y - 1.55, lz - nz * 0.45, rx + nx * 0.45, p.y - 1.55, rz + nz * 0.45);
    if (i < segs) {
      const a = i * 2;
      deckIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      apronIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }

  const deckGeo = new THREE.BufferGeometry();
  deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(deckPos, 3));
  deckGeo.setIndex(deckIdx);
  deckGeo.computeVertexNormals();
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.receiveShadow = true;
  group.add(deckMesh);

  // Side concrete fascia walls & bottom box girder along the entire elevated loop!
  const girderGeo = new THREE.BufferGeometry();
  girderGeo.setAttribute('position', new THREE.Float32BufferAttribute(apronPos, 3));
  girderGeo.setIndex(apronIdx);
  girderGeo.computeVertexNormals();
  group.add(new THREE.Mesh(girderGeo, concreteMat));

  // Build crisp side concrete wall strips + lane stripes + barrier blocks via InstancedMesh (ultra-fast 60 FPS!)
  const dummy = new THREE.Object3D();
  const wallMats = [];
  const railMats = [];
  const fasciaMats = [];
  const cLineMats = [];
  const dashMats = [];
  const cyanMats = [];
  const pinkMats = [];
  const pierMats = [];
  const lampPoleMats = [];
  const lampBulbMats = [];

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

    // Double yellow centerline
    for (const off of [-0.34, 0.34]) {
      dummy.position.set(mx + nx * off, my + 0.05, mz + nz * off);
      dummy.rotation.order = 'YXZ';
      dummy.rotation.set(pitch, yaw, 0);
      dummy.scale.set(0.24, 0.06, segLen);
      dummy.updateMatrix();
      cLineMats.push(dummy.matrix.clone());
    }

    // Dashed white lane dividers (every other segment)
    if (i % 2 === 0) {
      for (const off of [-6.2, 6.2]) {
        dummy.position.set(mx + nx * off, my + 0.05, mz + nz * off);
        dummy.rotation.order = 'YXZ';
        dummy.rotation.set(pitch, yaw, 0);
        dummy.scale.set(0.2, 0.06, segLen * 0.65);
        dummy.updateMatrix();
        dashMats.push(dummy.matrix.clone());
      }
    }

    // Left & right jersey barriers, steel handrails, concrete fascia & subtle LED guide rails
    for (const side of [-1, 1]) {
      const bx = mx + nx * side * (DECK_HALF_W - 0.35);
      const bz = mz + nz * side * (DECK_HALF_W - 0.35);

      dummy.position.set(bx, my + 0.56, bz);
      dummy.rotation.order = 'YXZ';
      dummy.rotation.set(pitch, yaw, 0);
      dummy.scale.set(0.75, 1.12, segLen);
      dummy.updateMatrix();
      wallMats.push(dummy.matrix.clone());

      dummy.position.set(bx, my + 1.38, bz);
      dummy.scale.set(0.18, 0.14, segLen);
      dummy.updateMatrix();
      railMats.push(dummy.matrix.clone());

      // Concrete side deck thickness girder
      dummy.position.set(mx + nx * side * (DECK_HALF_W + 0.15), my - 0.78, mz + nz * side * (DECK_HALF_W + 0.15));
      dummy.scale.set(0.65, 1.6, segLen);
      dummy.updateMatrix();
      fasciaMats.push(dummy.matrix.clone());

      // Restrained colored outer LED edge strip (cool cyan inner / coral magenta outer)
      dummy.position.set(mx + nx * side * (DECK_HALF_W - 0.78), my + 0.28, mz + nz * side * (DECK_HALF_W - 0.78));
      dummy.scale.set(0.18, 0.18, segLen);
      dummy.updateMatrix();
      if (side < 0) cyanMats.push(dummy.matrix.clone());
      else pinkMats.push(dummy.matrix.clone());
    }

    // Concrete cylindrical support piers every 7 segments descending straight into city/ocean!
    if (i % 7 === 0) {
      const pierH = my + 6.0;
      for (const side of [-1, 1]) {
        dummy.position.set(mx + nx * side * 7.8, (my - 6.0) * 0.5, mz + nz * side * 7.8);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1.2, pierH, 1.2);
        dummy.updateMatrix();
        pierMats.push(dummy.matrix.clone());
      }
    }

    // Overhead highway streetlamps every 6 segments
    if (i % 6 === 3) {
      for (const side of [-1, 1]) {
        const lx = mx + nx * side * (DECK_HALF_W - 0.35);
        const lz = mz + nz * side * (DECK_HALF_W - 0.35);
        dummy.position.set(lx, my + 4.0, lz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(0.16, 7.6, 0.16);
        dummy.updateMatrix();
        lampPoleMats.push(dummy.matrix.clone());

        dummy.position.set(lx - nx * side * 1.4, my + 7.75, lz - nz * side * 1.4);
        dummy.scale.set(1.5, 0.22, 0.65);
        dummy.updateMatrix();
        lampBulbMats.push(dummy.matrix.clone());
      }
    }
  }

  const addInstanced = (geo, mat, mats) => {
    const im = new THREE.InstancedMesh(geo, mat, mats.length);
    mats.forEach((m, idx) => im.setMatrixAt(idx, m));
    im.instanceMatrix.needsUpdate = true;
    group.add(im);
  };

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  addInstanced(unitBox, barrierMat, wallMats);
  addInstanced(unitBox, steelMat, railMats);
  addInstanced(unitBox, concreteMat, fasciaMats);
  addInstanced(unitBox, yellowMat, cLineMats);
  addInstanced(unitBox, whiteMat, dashMats);
  addInstanced(unitBox, cyanLedMat, cyanMats);
  addInstanced(unitBox, pinkLedMat, pinkMats);
  addInstanced(new THREE.CylinderGeometry(1, 1.12, 1, 8), concreteMat, pierMats);
  addInstanced(new THREE.CylinderGeometry(0.9, 1.1, 1, 6), steelMat, lampPoleMats);
  addInstanced(unitBox, lampMat, lampBulbMats);

  // 2. Four Iconic Cable-Stayed Pylon Arch Landmarks around the Sky-Bridge loop!
  const pylonUs = [0.22, 0.34, 0.72, 0.9];
  const stations = getBridgeStations();
  for (const u of pylonUs) {
    const sIdx = Math.floor(u * stations.length) % stations.length;
    const s = stations[sIdx];
    const mastH = 44;

    const pGrp = new THREE.Group();
    pGrp.position.set(s.x, s.y, s.z);
    pGrp.rotation.y = s.yaw;

    for (const side of [-1, 1]) {
      const px = side * (DECK_HALF_W + 0.35);
      // Tapered concrete pylon mast
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.15, mastH, 4), concreteMat);
      mast.rotation.y = Math.PI / 4;
      mast.position.set(px, mastH * 0.5, 0);
      pGrp.add(mast);

      // Deep foundation pier extending beneath bridge down to ground/ocean
      const subPier = new THREE.Mesh(new THREE.BoxGeometry(3.2, s.y + 8, 4.4), concreteMat);
      subPier.position.set(px, -(s.y + 8) * 0.5, 0);
      pGrp.add(subPier);

      // Subtle vertical accent LED strip along each pylon
      const pLed = new THREE.Mesh(new THREE.BoxGeometry(0.32, mastH - 4, 0.32), side < 0 ? cyanLedMat : pinkLedMat);
      pLed.position.set(px - side * 1.1, mastH * 0.48, 0);
      pGrp.add(pLed);

      // Aviation beacon peak cap
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff3a4c }));
      cap.position.set(px, mastH + 0.4, 0);
      pGrp.add(cap);

      // Fan of diagonal steel stay cables down to both front & back bridge deck!
      for (const dir of [-1, 1]) {
        for (let ci = 1; ci <= 5; ci++) {
          const zAnchor = dir * (ci * 11.5);
          const topY = mastH - 2.0 - (5 - ci) * 2.8;
          const dy = 0.8 - topY;
          const dz = zAnchor;
          const cLen = Math.hypot(dy, dz);
          const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, cLen, 5), cableMat);
          cable.position.set(px, (topY + 0.8) * 0.5, zAnchor * 0.5);
          cable.rotation.x = Math.atan2(dz, -dy);
          pGrp.add(cable);
        }
      }
    }

    // Overhead portal crossbeam connecting twin pylons high above traffic
    const cross = new THREE.Mesh(new THREE.BoxGeometry(DECK_HALF_W * 2 + 2.2, 2.4, 2.4), concreteMat);
    cross.position.set(0, 26, 0);
    pGrp.add(cross);
    group.add(pGrp);
  }

  // 3. "BAY SKYBRIDGE" Welcome Arch framing the Start/Finish straight!
  const s0 = stations[12];
  const archCanvas = document.createElement('canvas');
  archCanvas.width = 512;
  archCanvas.height = 80;
  const actx = archCanvas.getContext('2d');
  actx.fillStyle = '#0d1220';
  actx.fillRect(0, 0, 512, 80);
  actx.fillStyle = '#00d2e6';
  actx.fillRect(0, 0, 512, 6);
  actx.fillRect(0, 74, 512, 6);
  actx.fillStyle = '#f2f6ff';
  actx.font = '900 32px system-ui, sans-serif';
  actx.textAlign = 'center';
  actx.textBaseline = 'middle';
  actx.fillText('»  BAY SKYBRIDGE  ·  PALM 305  »', 256, 40);
  const archTex = new THREE.CanvasTexture(archCanvas);
  archTex.colorSpace = THREE.SRGBColorSpace;

  const entryArch = new THREE.Group();
  entryArch.position.set(s0.x, s0.y, s0.z);
  entryArch.rotation.y = s0.yaw;
  for (const side of [-1, 1]) {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(1.0, 10.6, 1.0), steelMat);
    ep.position.set(side * (DECK_HALF_W + 0.35), 5.3, 0);
    entryArch.add(ep);
  }
  const eBeam = new THREE.Mesh(new THREE.BoxGeometry(DECK_HALF_W * 2 + 1.8, 1.0, 1.0), steelMat);
  eBeam.position.set(0, 10.4, 0);
  entryArch.add(eBeam);
  const eSign = new THREE.Mesh(
    new THREE.BoxGeometry(16, 2.0, 0.45),
    new THREE.MeshBasicMaterial({ map: archTex })
  );
  eSign.position.set(0, 9.1, 0);
  entryArch.add(eSign);
  group.add(entryArch);

  // 4. Offshore Harbor Lighthouse Tower overlooking the East Ocean Viaduct!
  const lhGroup = new THREE.Group();
  lhGroup.position.set(464, 0, 125);
  const lhRock = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 11.5, 7.0, 12), concreteMat);
  lhRock.position.y = 2.0;
  lhGroup.add(lhRock);
  const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 10.0, 12), concreteMat);
  lhBase.position.y = 10.0;
  lhGroup.add(lhBase);
  const lhStripe = new THREE.Mesh(
    new THREE.CylinderGeometry(2.15, 2.6, 6.5, 12),
    new THREE.MeshStandardMaterial({ color: 0xcc3348, roughness: 0.72 })
  );
  lhStripe.position.y = 18.2;
  lhGroup.add(lhStripe);
  const lhTop = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.15, 6.0, 12), concreteMat);
  lhTop.position.y = 24.4;
  lhGroup.add(lhTop);
  const lhCap = new THREE.Mesh(
    new THREE.ConeGeometry(2.3, 2.8, 12),
    new THREE.MeshStandardMaterial({ color: 0x1b2230, metalness: 0.6, roughness: 0.4 })
  );
  lhCap.position.y = 30.2;
  lhGroup.add(lhCap);
  const lhLantern = new THREE.Mesh(
    new THREE.CylinderGeometry(1.35, 1.35, 1.8, 10),
    new THREE.MeshBasicMaterial({ color: 0xffe4a0 })
  );
  lhLantern.position.y = 28.0;
  lhGroup.add(lhLantern);

  const lighthouseBeam = new THREE.Group();
  lighthouseBeam.position.y = 28.0;
  const beamConeGeo = new THREE.ConeGeometry(7.0, 72, 12, 1, true);
  beamConeGeo.translate(0, -36, 0);
  beamConeGeo.rotateZ(Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe6a3,
    transparent: true,
    opacity: 0.13,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  lighthouseBeam.add(new THREE.Mesh(beamConeGeo, beamMat));
  const oppCone = new THREE.Mesh(beamConeGeo, beamMat);
  oppCone.rotation.y = Math.PI;
  lighthouseBeam.add(oppCone);
  lhGroup.add(lighthouseBeam);
  group.add(lhGroup);

  // 5. Bobbing Atlantic Channel Marker Buoys flanking the East Ocean Viaduct!
  const buoys = [];
  const buoySpots = [
    [452, 20, 0xe03248],
    [456, 75, 0x22c46c],
    [456, 175, 0xe03248],
    [450, 232, 0x22c46c],
    [365, -24, 0x22c46c],
    [365, 290, 0xe03248]
  ];
  for (let i = 0; i < buoySpots.length; i++) {
    const [bx, bz, col] = buoySpots[i];
    const bg = new THREE.Group();
    bg.position.set(bx, 0.1, bz);
    const hull = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.45, 2.5, 8),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.65 })
    );
    hull.position.y = 0.7;
    bg.add(hull);
    const topLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 6, 6),
      new THREE.MeshBasicMaterial({ color: col })
    );
    topLight.position.y = 2.25;
    bg.add(topLight);
    bg.userData.phase = i * 1.15;
    group.add(bg);
    buoys.push(bg);
  }

  return { group, lighthouseBeam, buoys };
}
