import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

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

  // Define natural coastal vegetation clusters (Worli Sea Face, Bandra headland, East Lighthouse Island!)
  const zones = [
    { xMin: -540, xMax: -366, zMin: -420, zMax: 420, yBase: 3.1, count: 65 }, // Worli Sea Face park strip
    { xMin: -310, xMax: 180, zMin: -610, zMax: -542, yBase: 4.5, count: 42 }, // Bandra Reclamation coast
    { xMin: 486, xMax: 554, zMin: 96, zMax: 158, yBase: 8.5, count: 16 } // Lighthouse island ridge
  ];

  // 1. Broad Branching Banyan & Rain Trees (multi-lobe canopies + splayed trunks!)
  const treeSpots = [];
  let seed = 1;
  for (const z of zones) {
    for (let i = 0; i < z.count; i++) {
      const tx = z.xMin + hash(seed++) * (z.xMax - z.xMin);
      const tz = z.zMin + hash(seed++) * (z.zMax - z.zMin);
      const sc = 0.72 + hash(seed++) * 0.95;
      treeSpots.push({ x: tx, y: z.yBase, z: tz, sc });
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

  // 2. Dense Tropical Shrubs, Roadside Bushes & Coastal Undergrowth (clustered naturally!)
  const shrubCount = 260;
  const shrubGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const shrubInst = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubCount);
  for (let i = 0; i < shrubCount; i++) {
    const zone = zones[i % zones.length];
    // Cluster near existing trees or seawall edge for organic look
    const useEdge = i % 3 !== 0;
    let sx;
    let sz;
    let sy;
    if (zone === zones[0]) {
      sx = useEdge ? (-364 - hash(i * 4.3) * 18) : (zone.xMin + hash(i * 4.3) * 165);
      sz = zone.zMin + hash(i * 7.7) * (zone.zMax - zone.zMin);
      sy = 3.2;
    } else if (zone === zones[1]) {
      sx = zone.xMin + hash(i * 5.9) * (zone.xMax - zone.xMin);
      sz = useEdge ? (-536 - hash(i * 8.1) * 16) : (zone.zMin + hash(i * 8.1) * 65);
      sy = 4.3;
    } else {
      const a = hash(i * 6.7) * Math.PI * 2;
      const r = 16 + hash(i * 9.3) * 30;
      sx = 520 + Math.cos(a) * r;
      sz = 125 + Math.sin(a) * r;
      sy = 7.2 + Math.max(0, 1 - r / 48) * 6.5;
    }
    const rad = 1.6 + hash(i * 11.7) * 2.8;
    dummy.position.set(sx, sy + rad * 0.32, sz);
    dummy.scale.set(rad * 1.25, rad * (0.62 + hash(i * 3.3) * 0.35), rad);
    dummy.rotation.set(0, hash(i * 13.1) * Math.PI * 2, 0);
    dummy.updateMatrix();
    shrubInst.setMatrixAt(i, dummy.matrix);
    tmpCol.setHSL(0.26 + (hash(i * 2.7) - 0.5) * 0.09, 0.36 + hash(i * 4.9) * 0.22, 0.24 + hash(i * 6.1) * 0.16);
    shrubInst.setColorAt(i, tmpCol);
  }
  shrubInst.instanceMatrix.needsUpdate = true;
  if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true;
  group.add(shrubInst);

  // 3. Decorative Flowering Bougainvillea Plants (coastal magenta/coral/amber accents!)
  const flowerCount = 68;
  const flowerGeo = new THREE.IcosahedronGeometry(0.9, 1);
  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const flowerPalette = [0xd93872, 0xe85a4f, 0xe68a2e, 0xc23a8a, 0xf26b8a];
  for (let i = 0; i < flowerCount; i++) {
    const isPromenade = i < 46;
    const fx = isPromenade ? (-358 - hash(i * 12.1) * 18) : (-280 + hash(i * 12.1) * 440);
    const fz = isPromenade ? (-340 + hash(i * 15.7) * 680) : (-534 - hash(i * 15.7) * 14);
    const fy = isPromenade ? 3.9 : 5.0;
    const s = 0.75 + hash(i * 17.3) * 1.1;
    dummy.position.set(fx, fy, fz);
    dummy.scale.set(s * 1.35, s * 0.72, s * 1.1);
    dummy.rotation.y = hash(i * 19.9) * Math.PI * 2;
    dummy.updateMatrix();
    flowerInst.setMatrixAt(i, dummy.matrix);
    tmpCol.setHex(flowerPalette[i % flowerPalette.length]);
    flowerInst.setColorAt(i, tmpCol);
  }
  flowerInst.instanceMatrix.needsUpdate = true;
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  group.add(flowerInst);

  // 4. Coastal Grass Tufts & Ground Cover along seawalls and island rocks
  const grassCount = 190;
  const grassGeo = new THREE.ConeGeometry(0.9, 1.8, 5);
  grassGeo.translate(0, 0.9, 0);
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  for (let i = 0; i < grassCount; i++) {
    const onIsland = i >= 140;
    const gx = onIsland ? (492 + hash(i * 5.2) * 58) : (-360 - hash(i * 5.2) * 22);
    const gz = onIsland ? (96 + hash(i * 8.8) * 58) : (-380 + hash(i * 8.8) * 760);
    const gy = onIsland ? 6.5 : 2.9;
    const s = 0.8 + hash(i * 6.4) * 1.2;
    dummy.position.set(gx, gy, gz);
    dummy.scale.set(s, s * (0.65 + hash(i * 3.1) * 0.55), s);
    dummy.rotation.set((hash(i) - 0.5) * 0.25, hash(i * 2.1) * Math.PI, (hash(i * 4.1) - 0.5) * 0.25);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
    tmpCol.setHSL(0.24 + (hash(i * 1.9) - 0.5) * 0.08, 0.35 + hash(i * 3.7) * 0.18, 0.28 + hash(i * 7.1) * 0.14);
    grassInst.setColorAt(i, tmpCol);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  group.add(grassInst);

  // 5. Poly Haven CC0 Brown Karoo Photogrammetry Boulders (preserving real PBR rock texture & normal map!)
  const rockClusters = [
    { cx: -358, cz: -320, rx: 14, rz: 140 },
    { cx: -358, cz: 180, rx: 14, rz: 160 },
    { cx: 10, cz: -522, rx: 160, rz: 14 },
    { cx: 472, cz: 125, rx: 22, rz: 48 }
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
      mat.envMapIntensity = 0.24;
      mat.roughness = Math.max(mat.roughness ?? 0.9, 0.88);
    }
    const rockCount = 96;
    const rockInst = new THREE.InstancedMesh(rockGeoSrc, mat, rockCount);
    for (let i = 0; i < rockCount; i++) {
      const cl = rockClusters[i % rockClusters.length];
      const rx = cl.cx + (hash(i * 7.3) - 0.5) * cl.rx * 2;
      const rz = cl.cz + (hash(i * 11.1) - 0.5) * cl.rz * 2;
      const rs = 2.4 + hash(i * 13.7) * 5.0;
      dummy.position.set(rx, -0.25 + hash(i * 4.7) * 1.4, rz);
      dummy.scale.set(rs * (1.0 + hash(i * 2.1) * 0.45), rs * (0.65 + hash(i * 3.3) * 0.35), rs);
      dummy.rotation.set((hash(i) - 0.5) * 0.35, hash(i * 5.9) * Math.PI * 2, (hash(i * 8.3) - 0.5) * 0.35);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
      // Slight natural basalt-to-sandstone wet/dry shade variation while preserving full PBR map!
      const v = 0.62 + hash(i * 9.7) * 0.36;
      tmpCol.setRGB(v, v * 0.97, v * 0.93);
      rockInst.setColorAt(i, tmpCol);
    }
    rockInst.instanceMatrix.needsUpdate = true;
    if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
    group.add(rockInst);
  }, undefined, () => {});

  // 6. Poly Haven CC0 Wood Sorrel Botanical Plants (real photogrammetry flowering coastal ground cover!)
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
    const plantCount = 84;
    const plantInst = new THREE.InstancedMesh(plantGeo, mat, plantCount);
    for (let i = 0; i < plantCount; i++) {
      const onIsland = i >= 64;
      const onNorth = !onIsland && i >= 44;
      const px = onIsland ? (492 + hash(i * 4.9) * 56) : (onNorth ? (-290 + hash(i * 4.9) * 440) : (-358 - hash(i * 4.9) * 26));
      const pz = onIsland ? (96 + hash(i * 8.1) * 56) : (onNorth ? (-535 - hash(i * 8.1) * 20) : (-380 + hash(i * 8.1) * 760));
      const py = onIsland ? 6.8 : (onNorth ? 4.4 : 3.15);
      // Raw Poly Haven scan is ~0.06 m tall; scale to lush ~1.8–3.2 m tropical coastal plant clusters!
      const sc = 34 + hash(i * 12.3) * 24;
      dummy.position.set(px, py, pz);
      dummy.scale.setScalar(sc);
      dummy.rotation.set(0, hash(i * 6.7) * Math.PI * 2, 0);
      dummy.updateMatrix();
      plantInst.setMatrixAt(i, dummy.matrix);
    }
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
