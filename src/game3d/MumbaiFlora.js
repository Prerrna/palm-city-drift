import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { isNearRoadCorridor } from './CityBridge.js';

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Generates an organic multi-lobe serrated tropical leaf texture (for bushes/palms/canopy variation).
 */
function makeFoliageClusterTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#385b2c';
  ctx.fillRect(0, 0, 128, 128);
  const shades = ['#2a4822', '#3a622e', '#4c7636', '#213b1b', '#5b823c'];
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = shades[i % shades.length];
    ctx.beginPath();
    ctx.ellipse(
      hash(i * 1.7) * 128,
      hash(i * 3.1) * 128,
      4 + hash(i * 5.3) * 11,
      2.5 + hash(i * 7.9) * 6,
      hash(i * 11.1) * Math.PI,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Rich, natural, multi-species tropical coastal flora using GPU instancing
 * so hundreds of Banyan/Rain trees, coastal bushes, bougainvillea flowers,
 * grass patches, and jagged basalt boulders render in just a handful of draw calls!
 */
export function buildMumbaiFlora(parent) {
  const group = new THREE.Group();
  parent.add(group);

  const foliageTex = makeFoliageClusterTexture();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3d2f, roughness: 0.94, metalness: 0.0 });
  const canopyMat = new THREE.MeshStandardMaterial({
    map: foliageTex,
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.14
  });
  const shrubMat = new THREE.MeshStandardMaterial({
    map: foliageTex,
    color: 0xeaf4e2,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.12
  });
  const flowerMat = new THREE.MeshStandardMaterial({
    color: 0xd9467e, // authentic Mumbai bougainvillea blossoms
    roughness: 0.85,
    metalness: 0.0
  });
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x4a6b32,
    roughness: 0.95,
    metalness: 0.0,
    side: THREE.DoubleSide
  });
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x4a4642,
    roughness: 0.96,
    metalness: 0.04,
    envMapIntensity: 0.1
  });

  // Natural grounded coastal & city park greenbelt zones — ZERO overlap with road corridors!
  const zones = [
    { xMin: -58, xMax: -34, zMin: -440, zMax: 440, yBase: 2.0, count: 86 },   // Coastal seawall park promenade
    { xMin: -310, xMax: 180, zMin: -610, zMax: -545, yBase: 2.8, count: 72 }, // North Bandra headland
    { xMin: 486, xMax: 554, zMin: 96, zMax: 158, yBase: 6.4, count: 28 },     // East Lighthouse island ridge
    { xMin: -480, xMax: -90, zMin: -280, zMax: 290, yBase: 2.2, count: 68 }   // Interior City park greenbelts!
  ];

  // 1. Broad Branching Banyan & Rain Trees (strictly outside road corridors, trunks seated below ground!)
  const treeSpots = [];
  let seed = 1;
  for (const z of zones) {
    let attempts = 0;
    let placed = 0;
    while (placed < z.count && attempts < z.count * 6) {
      attempts++;
      const tx = z.xMin + hash(seed++) * (z.xMax - z.xMin);
      const tz = z.zMin + hash(seed++) * (z.zMax - z.zMin);
      if (isNearRoadCorridor(tx, tz, 18)) continue;
      const sc = 0.72 + hash(seed++) * 0.88;
      treeSpots.push({ x: tx, y: z.yBase, z: tz, sc });
      placed++;
    }
  }

  const trunkGeo = new THREE.CylinderGeometry(0.45, 1.05, 7.2, 7);
  trunkGeo.translate(0, 3.6, 0);
  const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpots.length);

  // 3 overlapping irregular canopy puffs per tree (detail=1 cuts 88,800 tris while staying lush!)
  const puffGeo = new THREE.IcosahedronGeometry(1.0, 1);
  const canopyInst = new THREE.InstancedMesh(puffGeo, canopyMat, treeSpots.length * 3);
  const swayAnchors = [];
  const dummy = new THREE.Object3D();
  const tmpCol = new THREE.Color();
  const canopyHues = [0.27, 0.29, 0.25, 0.31, 0.23];

  let ci = 0;
  treeSpots.forEach((sp, idx) => {
    const leanX = (hash(idx * 3.7) - 0.5) * 0.16;
    const leanZ = (hash(idx * 5.1) - 0.5) * 0.16;
    dummy.position.set(sp.x, sp.y - 0.3, sp.z);
    dummy.rotation.set(leanX, hash(idx * 2.3) * Math.PI * 2, leanZ);
    dummy.scale.set(sp.sc * 0.95, sp.sc * (0.9 + hash(idx * 9.3) * 0.5), sp.sc * 0.95);
    dummy.updateMatrix();
    trunksInst.setMatrixAt(idx, dummy.matrix);

    const baseH = sp.y + 6.8 * sp.sc;
    const baseHue = canopyHues[idx % canopyHues.length];
    for (let k = 0; k < 3; k++) {
      const ang = (k / 3) * Math.PI * 2 + hash(idx * 7.1 + k) * 0.8;
      const spread = (k === 0 ? 0.6 : 2.9) * sp.sc;
      const px = sp.x + Math.cos(ang) * spread;
      const pz = sp.z + Math.sin(ang) * spread;
      const py = baseH + (k === 0 ? 1.8 : -0.4 + hash(idx + k) * 1.1) * sp.sc;
      const sx = (k === 0 ? 5.6 : 4.2 + hash(idx * 2.9 + k) * 1.8) * sp.sc;
      const sy = (k === 0 ? 2.8 : 2.3 + hash(idx * 4.1 + k) * 0.9) * sp.sc;
      const sz = sx * (0.82 + hash(idx * 6.3 + k) * 0.32);

      dummy.position.set(px, py, pz);
      dummy.rotation.set(0, ang, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      canopyInst.setMatrixAt(ci, dummy.matrix);
      tmpCol.setHSL(baseHue + (hash(ci * 1.3) - 0.5) * 0.04, 0.38 + hash(ci * 2.1) * 0.2, 0.30 + hash(ci * 3.7) * 0.16);
      canopyInst.setColorAt(ci, tmpCol);
      ci++;
    }
    swayAnchors.push(sp);
  });
  trunksInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  group.add(trunksInst, canopyInst);

  // 2. Dense Tropical Shrubs, Roadside Bushes & Coastal Undergrowth (grounded firmly, zero road overlap!)
  const shrubPositions = [];
  for (let i = 0; i < 420 && shrubPositions.length < 180; i++) {
    const zone = zones[i % zones.length];
    let sx;
    let sz;
    let sy;
    if (zone === zones[0]) {
      sx = zone.xMin + hash(i * 4.3) * (zone.xMax - zone.xMin);
      sz = zone.zMin + hash(i * 7.7) * (zone.zMax - zone.zMin);
      sy = 2.0;
    } else if (zone === zones[1]) {
      sx = zone.xMin + hash(i * 5.9) * (zone.xMax - zone.xMin);
      sz = zone.zMin + hash(i * 8.1) * (zone.zMax - zone.zMin);
      sy = 2.8;
    } else if (zone === zones[3]) {
      sx = zone.xMin + hash(i * 6.1) * (zone.xMax - zone.xMin);
      sz = zone.zMin + hash(i * 8.7) * (zone.zMax - zone.zMin);
      sy = 2.05;
    } else {
      const a = hash(i * 6.7) * Math.PI * 2;
      const r = 16 + hash(i * 9.3) * 30;
      sx = 520 + Math.cos(a) * r;
      sz = 125 + Math.sin(a) * r;
      sy = 5.4 + Math.max(0, 1 - r / 48) * 4.5;
    }
    if (isNearRoadCorridor(sx, sz, 16)) continue;
    shrubPositions.push({ sx, sy, sz, idx: i });
  }
  const shrubGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const shrubInst = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubPositions.length);
  shrubPositions.forEach(({ sx, sy, sz, idx }, outIdx) => {
    const rad = 1.4 + hash(idx * 11.7) * 2.2;
    dummy.position.set(sx, sy + rad * 0.25, sz);
    dummy.scale.set(rad * 1.25, rad * (0.58 + hash(idx * 3.3) * 0.3), rad);
    dummy.rotation.set(0, hash(idx * 13.1) * Math.PI * 2, 0);
    dummy.updateMatrix();
    shrubInst.setMatrixAt(outIdx, dummy.matrix);
    tmpCol.setHSL(0.26 + (hash(idx * 2.7) - 0.5) * 0.08, 0.34 + hash(idx * 4.9) * 0.18, 0.24 + hash(idx * 6.1) * 0.14);
    shrubInst.setColorAt(outIdx, tmpCol);
  });
  shrubInst.instanceMatrix.needsUpdate = true;
  if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true;
  group.add(shrubInst);

  // 3. Decorative Flowering Bougainvillea Plants (coastal magenta/coral/amber accents, grounded!)
  const flowerPos = [];
  for (let i = 0; i < 140 && flowerPos.length < 52; i++) {
    const isPromenade = i < 95;
    const fx = isPromenade ? (-52 + hash(i * 12.1) * 16) : (-280 + hash(i * 12.1) * 440);
    const fz = isPromenade ? (-360 + hash(i * 15.7) * 720) : (-548 - hash(i * 15.7) * 16);
    const fy = isPromenade ? 2.25 : 3.0;
    if (isNearRoadCorridor(fx, fz, 16)) continue;
    flowerPos.push({ fx, fy, fz, idx: i });
  }
  const flowerGeo = new THREE.IcosahedronGeometry(0.9, 1);
  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerPos.length);
  const flowerPalette = [0xd93872, 0xe85a4f, 0xe68a2e, 0xc23a8a, 0xf26b8a];
  flowerPos.forEach(({ fx, fy, fz, idx }, outIdx) => {
    const s = 0.72 + hash(idx * 17.3) * 0.95;
    dummy.position.set(fx, fy, fz);
    dummy.scale.set(s * 1.3, s * 0.68, s * 1.1);
    dummy.rotation.y = hash(idx * 19.9) * Math.PI * 2;
    dummy.updateMatrix();
    flowerInst.setMatrixAt(outIdx, dummy.matrix);
    tmpCol.setHex(flowerPalette[outIdx % flowerPalette.length]);
    flowerInst.setColorAt(outIdx, tmpCol);
  });
  flowerInst.instanceMatrix.needsUpdate = true;
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  group.add(flowerInst);

  // 4. Coastal Grass Tufts & Ground Cover along seawall edge and island rocks (grounded!)
  const grassPos = [];
  for (let i = 0; i < 320 && grassPos.length < 150; i++) {
    const onIsland = i >= 220;
    const gx = onIsland ? (492 + hash(i * 5.2) * 58) : (-54 + hash(i * 5.2) * 18);
    const gz = onIsland ? (96 + hash(i * 8.8) * 58) : (-380 + hash(i * 8.8) * 760);
    const gy = onIsland ? 5.8 : 1.98;
    if (isNearRoadCorridor(gx, gz, 15)) continue;
    grassPos.push({ gx, gy, gz, idx: i });
  }
  const grassGeo = new THREE.ConeGeometry(0.9, 1.8, 5);
  grassGeo.translate(0, 0.9, 0);
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassPos.length);
  grassPos.forEach(({ gx, gy, gz, idx }, outIdx) => {
    const s = 0.75 + hash(idx * 6.4) * 1.0;
    dummy.position.set(gx, gy, gz);
    dummy.scale.set(s, s * (0.62 + hash(idx * 3.1) * 0.45), s);
    dummy.rotation.set((hash(idx) - 0.5) * 0.22, hash(idx * 2.1) * Math.PI, (hash(idx * 4.1) - 0.5) * 0.22);
    dummy.updateMatrix();
    grassInst.setMatrixAt(outIdx, dummy.matrix);
    tmpCol.setHSL(0.24 + (hash(idx * 1.9) - 0.5) * 0.08, 0.34 + hash(idx * 3.7) * 0.16, 0.26 + hash(idx * 7.1) * 0.12);
    grassInst.setColorAt(outIdx, tmpCol);
  });
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  group.add(grassInst);

  // 5. Poly Haven CC0 Coastal Boulders — strictly on rocky shoreline, seawall toe & lighthouse island!
  const rockClusters = [
    { cx: -22, cz: -210, rx: 6, rz: 110, yBase: -0.6 },  // East seawall shoreline toe (far from roads!)
    { cx: -22, cz: 190, rx: 6, rz: 120, yBase: -0.6 },   // South seawall shoreline toe
    { cx: 10, cz: -522, rx: 160, rz: 14, yBase: -0.4 },  // North rocky headland
    { cx: 472, cz: 125, rx: 22, rz: 48, yBase: -0.4 },   // East Lighthouse Island cliff base
    { cx: 562, cz: 125, rx: 18, rz: 52, yBase: -0.5 }    // Outer sea cliff rocks
  ];
  const loader = new GLTFLoader();
  loader.load('./models/boulder_coast.glb', (gltf) => {
    let rockGeoSrc = null;
    let rockMatSrc = null;
    gltf.scene.traverse((n) => {
      if (n.isMesh && !rockGeoSrc) {
        rockGeoSrc = n.geometry;
        rockMatSrc = n.material;
      }
    });
    if (!rockGeoSrc) return;
    const mat = rockMatSrc ? rockMatSrc.clone() : rockMat;
    if (mat) {
      mat.envMapIntensity = 0.22;
      mat.roughness = Math.max(mat.roughness ?? 0.9, 0.88);
    }
    const validRocks = [];
    for (let i = 0; i < 220 && validRocks.length < 96; i++) {
      const cl = rockClusters[i % rockClusters.length];
      const rx = cl.cx + (hash(i * 7.3) - 0.5) * cl.rx * 2;
      const rz = cl.cz + (hash(i * 11.1) - 0.5) * cl.rz * 2;
      if (isNearRoadCorridor(rx, rz, 24)) continue;
      validRocks.push({ rx, rz, ry: cl.yBase + hash(i * 4.7) * 1.1, i });
    }
    const rockInst = new THREE.InstancedMesh(rockGeoSrc, mat, validRocks.length);
    validRocks.forEach(({ rx, rz, ry, i }, outIdx) => {
      const rs = 2.0 + hash(i * 13.7) * 4.8;
      dummy.position.set(rx, ry, rz);
      dummy.scale.set(rs * (1.0 + hash(i * 2.1) * 0.45), rs * (0.58 + hash(i * 3.3) * 0.36), rs);
      dummy.rotation.set((hash(i) - 0.5) * 0.3, hash(i * 5.9) * Math.PI * 2, (hash(i * 8.3) - 0.5) * 0.3);
      dummy.updateMatrix();
      rockInst.setMatrixAt(outIdx, dummy.matrix);
      const v = 0.56 + hash(i * 9.7) * 0.34;
      tmpCol.setRGB(v, v * 0.96, v * 0.91);
      rockInst.setColorAt(outIdx, tmpCol);
    });
    rockInst.instanceMatrix.needsUpdate = true;
    if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
    group.add(rockInst);
  }, undefined, () => {});

  // 6. Poly Haven CC0 Wood Sorrel Botanical Plants (strictly grounded off-road!)
  loader.load('./models/coastal_shrub.glb', (gltf) => {
    let plantGeo = null;
    let plantMat = null;
    gltf.scene.traverse((n) => {
      if (n.isMesh && !plantGeo) {
        plantGeo = n.geometry;
        plantMat = n.material;
      }
    });
    if (!plantGeo || !plantMat) return;
    const mat = plantMat.clone();
    mat.alphaTest = 0.32;
    mat.transparent = false;
    mat.side = THREE.DoubleSide;
    mat.envMapIntensity = 0.2;
    const validPlants = [];
    for (let i = 0; i < 180 && validPlants.length < 72; i++) {
      const onIsland = i >= 120;
      const onNorth = !onIsland && i >= 65;
      const px = onIsland ? (492 + hash(i * 4.9) * 56) : (onNorth ? (-290 + hash(i * 4.9) * 440) : (-54 + hash(i * 4.9) * 18));
      const pz = onIsland ? (96 + hash(i * 8.1) * 56) : (onNorth ? (-548 - hash(i * 8.1) * 18) : (-380 + hash(i * 8.1) * 760));
      const py = onIsland ? 6.1 : (onNorth ? 2.8 : 2.0);
      if (isNearRoadCorridor(px, pz, 16)) continue;
      validPlants.push({ px, py, pz, i });
    }
    const plantInst = new THREE.InstancedMesh(plantGeo, mat, validPlants.length);
    validPlants.forEach(({ px, py, pz, i }, outIdx) => {
      const sc = 30 + hash(i * 12.3) * 20;
      dummy.position.set(px, py, pz);
      dummy.scale.setScalar(sc);
      dummy.rotation.set(0, hash(i * 6.7) * Math.PI * 2, 0);
      dummy.updateMatrix();
      plantInst.setMatrixAt(outIdx, dummy.matrix);
    });
    plantInst.instanceMatrix.needsUpdate = true;
    group.add(plantInst);
  }, undefined, () => {});

  return { group, canopyInst, grassInst, swayAnchors };
}

export function updateMumbaiFlora(flora, timeSec) {
  if (!flora || !flora.grassInst) return;
  // Subtle gentle coastal sea-breeze sway on grass & tree canopies (zero heavy per-tree matrix rebuild!)
  flora.grassInst.rotation.z = Math.sin(timeSec * 1.15) * 0.015;
  flora.canopyInst.position.x = Math.sin(timeSec * 0.68) * 0.28;
  flora.canopyInst.position.z = Math.cos(timeSec * 0.54) * 0.14;
}
