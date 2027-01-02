import * as THREE from 'three';
import { DECK_HALF_W, getBridgeStations } from './CityBridge.js';

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function finalizeTex(canvas, isSRGB, repeatX = 1, repeatY = 1) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = 8;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

/**
 * Generates crisp 1024×1024 PBR maps (albedo, roughness, bump) for modern coastal
 * Miami / Mumbai interlocking concrete promenade footpath slabs with realistic tile
 * shade variation, recessed mortar joints, hairline cracks, weathering & sand grit.
 */
function buildFootpathTileMaps() {
  const S = 1024;
  const alb = document.createElement('canvas');
  const rgh = document.createElement('canvas');
  const bmp = document.createElement('canvas');
  alb.width = rgh.width = bmp.width = S;
  alb.height = rgh.height = bmp.height = S;
  const ac = alb.getContext('2d');
  const rc = rgh.getContext('2d');
  const bc = bmp.getContext('2d');

  // Dark mortar/joint bed base
  ac.fillStyle = '#3d3e42';
  ac.fillRect(0, 0, S, S);
  rc.fillStyle = '#f0f0f0'; // matte dirt inside joints
  rc.fillRect(0, 0, S, S);
  bc.fillStyle = '#202020'; // deep joint recess
  bc.fillRect(0, 0, S, S);

  // Running-bond large-format architectural concrete & warm stone slabs (8 rows × 4 cols)
  const rows = 8;
  const cols = 4;
  const rw = S / cols;
  const rh = S / rows;

  for (let r = 0; r < rows; r++) {
    const xOff = (r % 2) * (rw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const px = c * rw + xOff + 4;
      const py = r * rh + 4;
      const pw = rw - 8;
      const ph = rh - 8;
      const h = hash(r * 19.7 + (c + 2) * 31.3);

      // Subtle architectural concrete palette (cool slate, warm sand, light coastal travertine)
      const isAccentBand = r === 0 || r === 4;
      let baseR; let baseG; let baseB;
      if (isAccentBand) {
        baseR = 132 + Math.floor(h * 18);
        baseG = 122 + Math.floor(h * 16);
        baseB = 110 + Math.floor(h * 14);
      } else {
        const lum = 104 + Math.floor(h * 30);
        baseR = lum + Math.floor((hash(r * 7 + c * 3) - 0.5) * 10);
        baseG = lum + Math.floor((hash(r * 11 + c * 5) - 0.5) * 8);
        baseB = lum + Math.floor((hash(r * 13 + c * 2) - 0.5) * 8) + 2;
      }
      ac.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      ac.fillRect(px, py, pw, ph);

      // Subtle bevel edge highlight on each slab
      ac.strokeStyle = 'rgba(255,255,255,0.09)';
      ac.lineWidth = 2;
      ac.strokeRect(px + 1, py + 1, pw - 2, ph - 2);

      // Roughness variance (worn footpaths have smooth foot-traffic patches catching dusk glow!)
      const rv = isAccentBand ? 185 : (175 + Math.floor(h * 52));
      rc.fillStyle = `rgb(${rv},${rv},${rv})`;
      rc.fillRect(px, py, pw, ph);

      // Raised slab plateau in bump map
      const bv = 205 + Math.floor(h * 36);
      bc.fillStyle = `rgb(${bv},${bv},${bv})`;
      bc.fillRect(px, py, pw, ph);

      // Fine concrete aggregate speckle & subtle coastal sand grit
      for (let g = 0; g < 160; g++) {
        const gx = px + hash(g * 3.1 + r * 53 + c * 17) * pw;
        const gy = py + hash(g * 5.7 + r * 29 + c * 41) * ph;
        const dark = hash(g * 7.3 + r + c) > 0.5;
        ac.fillStyle = dark ? 'rgba(30,30,32,0.14)' : 'rgba(235,230,220,0.12)';
        ac.fillRect(gx, gy, 2, 2);
        bc.fillStyle = dark ? 'rgba(120,120,120,0.35)' : 'rgba(255,255,255,0.3)';
        bc.fillRect(gx, gy, 2, 2);
      }

      // Occasional hairline weathering crack across individual slabs
      if (h > 0.80) {
        ac.strokeStyle = 'rgba(36,34,32,0.42)';
        ac.lineWidth = 1.5;
        ac.beginPath();
        const sx = px + pw * 0.2;
        const sy = py + ph * hash(r * 3.3 + c);
        ac.moveTo(sx, sy);
        ac.lineTo(sx + pw * 0.28, sy + 14);
        ac.lineTo(sx + pw * 0.62, sy + 6);
        ac.stroke();
        bc.strokeStyle = '#383838';
        bc.lineWidth = 2;
        bc.stroke();
      }
    }
  }

  // Subtle curb-side weathering grime along X = 0 (roadside gutter edge)
  const grime = ac.createLinearGradient(0, 0, S * 0.22, 0);
  grime.addColorStop(0.0, 'rgba(28, 25, 22, 0.34)');
  grime.addColorStop(1.0, 'rgba(28, 25, 22, 0.0)');
  ac.fillStyle = grime;
  ac.fillRect(0, 0, S * 0.22, S);

  return {
    map: finalizeTex(alb, true, 1, 1),
    roughnessMap: finalizeTex(rgh, false, 1, 1),
    bumpMap: finalizeTex(bmp, false, 1, 1)
  };
}

/**
 * Generates crisp 512×128 weathered precast concrete curbstone texture
 * with alternating Mumbai/Miami subtle stone blocks & expansion joints.
 */
function buildCurbMaps() {
  const W = 512;
  const H = 128;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  c.width = b.width = W;
  c.height = b.height = H;
  const ctx = c.getContext('2d');
  const bctx = b.getContext('2d');

  ctx.fillStyle = '#8b8a84';
  ctx.fillRect(0, 0, W, H);
  bctx.fillStyle = '#d4d4d4';
  bctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 8; i++) {
    const x0 = i * 64;
    const shade = 128 + Math.floor(hash(i * 11.7) * 28);
    ctx.fillStyle = `rgb(${shade},${shade - 2},${shade - 6})`;
    ctx.fillRect(x0 + 2, 0, 60, H);
    // Subtle road-edge dirt darkening at curb bottom
    const grad = ctx.createLinearGradient(0, H * 0.45, 0, H);
    grad.addColorStop(0, 'rgba(26,24,22,0)');
    grad.addColorStop(1, 'rgba(26,24,22,0.52)');
    ctx.fillStyle = grad;
    ctx.fillRect(x0 + 2, H * 0.45, 60, H * 0.55);
    // Joint groove
    ctx.fillStyle = '#333230';
    ctx.fillRect(x0, 0, 3, H);
    bctx.fillStyle = '#303030';
    bctx.fillRect(x0, 0, 3, H);
  }
  return {
    map: finalizeTex(c, true, 1, 1),
    bumpMap: finalizeTex(b, false, 1, 1)
  };
}

/**
 * Generates crisp cast-iron stormwater drainage grate texture.
 */
function buildDrainGrateTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3a3e45';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#555b66';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 118);
  // Crisp slotted drainage bars
  ctx.fillStyle = '#121417';
  for (let x = 22; x < 234; x += 22) {
    ctx.fillRect(x, 18, 12, 38);
    ctx.fillRect(x, 72, 12, 38);
  }
  return finalizeTex(c, true, 1, 1);
}

/**
 * Generates realistic yellow tactile blister-dot paving texture for pedestrian crossings.
 */
function buildTactileTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d4a328';
  ctx.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 6; r++) {
    for (let col = 0; col < 6; col++) {
      const x = 11 + col * 21;
      const y = 11 + r * 21;
      ctx.fillStyle = '#8f6c14';
      ctx.beginPath();
      ctx.arc(x + 1, y + 1.5, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#eac04b';
      ctx.beginPath();
      ctx.arc(x, y, 5.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return finalizeTex(c, true, 3, 1);
}

/**
 * Builds ONE continuous curve-following ribbon mesh along stations [iStart..iEnd]
 * with exact arc-length metric UVs so pavement tiles stay razor-sharp around curves!
 */
function buildRibbonMesh(stations, iStart, iEnd, side, profile, tileSizeU, tileSizeV, mat) {
  // profile = array of { lat, dy } points ordered from road edge outward
  const cols = profile.length;
  const positions = [];
  const uvs = [];
  const indices = [];

  let arcLen = 0;
  for (let idx = iStart; idx <= iEnd; idx++) {
    const s = stations[idx];
    if (idx > iStart) {
      const prev = stations[idx - 1];
      arcLen += Math.hypot(s.x - prev.x, s.z - prev.z);
    }
    const vCoord = arcLen / tileSizeV;
    let across = 0;
    for (let c = 0; c < cols; c++) {
      const p = profile[c];
      if (c > 0) {
        const pp = profile[c - 1];
        across += Math.hypot(p.lat - pp.lat, p.dy - pp.dy);
      }
      const x = s.x + s.nx * (side * p.lat);
      const z = s.z + s.nz * (side * p.lat);
      const y = s.y + p.dy;
      positions.push(x, y, z);
      uvs.push(across / tileSizeU, vCoord);
    }
  }

  const rows = iEnd - iStart;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      if (side === 1) {
        indices.push(a, b, d, b, e, d); // (+N) × (+T) = +Y UP!
      } else {
        indices.push(a, d, b, b, d, e); // (+T) × (-N) = +Y UP!
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds complete AAA modern coastal-city footpath infrastructure seamlessly following
 * the entire curved dry-land road loop (Coastal Hwy -> City Entry -> Industrial -> Main City):
 *   - Continuous beveled concrete curb rising +18cm above road edge (zero straight-slab gaps!)
 *   - 1024×1024 PBR interlocking concrete & travertine promenade paving (zero blur, dusk-ready!)
 *   - Solid outer foundation skirt sunk into plateau (zero floating edges!)
 *   - Instanced cast-iron stormwater drainage grates flush along curb gutters
 *   - Instanced yellow blister-dot tactile paving & decorative stone accent inlays
 *   - Subtle pedestrian zebra crossing strips + sloped curb-ramp wedges
 */
export function buildSidewalkInfrastructure(parent) {
  const group = new THREE.Group();
  group.name = 'PalmCity_SidewalkInfra';
  parent.add(group);

  const stations = getBridgeStations();
  const iStart = 201;
  const iEnd = 492;

  const tileMaps = buildFootpathTileMaps();
  const curbMaps = buildCurbMaps();
  const drainTex = buildDrainGrateTex();
  const tactileTex = buildTactileTex();

  const footpathMat = new THREE.MeshStandardMaterial({
    ...tileMaps,
    bumpScale: 0.14,
    roughness: 0.88,
    metalness: 0.04,
    envMapIntensity: 0.24
  });
  const curbMat = new THREE.MeshStandardMaterial({
    ...curbMaps,
    bumpScale: 0.12,
    roughness: 0.84,
    metalness: 0.05,
    envMapIntensity: 0.22
  });
  const drainMat = new THREE.MeshStandardMaterial({
    map: drainTex,
    roughness: 0.44,
    metalness: 0.78,
    envMapIntensity: 0.55
  });
  const tactileMat = new THREE.MeshStandardMaterial({
    map: tactileTex,
    roughness: 0.76,
    metalness: 0.02,
    envMapIntensity: 0.2
  });
  const zebraMat = new THREE.MeshStandardMaterial({
    color: 0xd8dad6,
    roughness: 0.82,
    metalness: 0.02,
    transparent: true,
    opacity: 0.82,
    depthWrite: false
  });
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0x3b3d44,
    roughness: 0.86,
    metalness: 0.06,
    envMapIntensity: 0.2
  });

  const roadEdge = DECK_HALF_W; // 12.60m exact match with CityBridge deck!
  // Continuous beveled concrete curb profile (visible 18cm height step + chamfered nose)
  const curbProfile = [
    { lat: roadEdge - 0.12, dy: -0.14 },
    { lat: roadEdge + 0.02, dy: 0.15 },
    { lat: roadEdge + 0.28, dy: 0.195 },
    { lat: roadEdge + 0.52, dy: 0.18 }
  ];
  // Continuous footpath deck + outer foundation skirt sunk solidly below plateau
  const topProfile = [
    { lat: roadEdge + 0.50, dy: 0.18 },
    { lat: roadEdge + 5.60, dy: 0.20 },
    { lat: roadEdge + 10.60, dy: 0.17 },
    { lat: roadEdge + 10.75, dy: -0.85 }
  ];

  for (const side of [-1, 1]) {
    group.add(buildRibbonMesh(stations, iStart, iEnd, side, curbProfile, 0.85, 6.0, curbMat));
    group.add(buildRibbonMesh(stations, iStart, iEnd, side, topProfile, 6.4, 9.6, footpathMat));
  }

  // Instanced roadside infrastructure details along the curved dry corridor
  const dummy = new THREE.Object3D();
  const drainMatrices = [];
  const tactileMatrices = [];
  const rampMatrices = [];
  const bandMatrices = [];
  const zebraMatrices = [];

  for (let idx = iStart + 4; idx <= iEnd - 4; idx++) {
    const s = stations[idx];

    // 1. Cast-iron stormwater drainage grates flush along curb gutters every ~38m
    if (idx % 5 === 0) {
      for (const side of [-1, 1]) {
        const dx = s.x + s.nx * (side * (roadEdge - 0.22));
        const dz = s.z + s.nz * (side * (roadEdge - 0.22));
        dummy.position.set(dx, s.y + 0.028, dz);
        dummy.rotation.set(0, s.yaw, 0);
        dummy.scale.set(0.62, 0.04, 1.35);
        dummy.updateMatrix();
        drainMatrices.push(dummy.matrix.clone());
      }
    }

    // 2. Decorative dark basalt accent cross-bands breaking up long footpath stretches
    if (idx % 10 === 2) {
      for (const side of [-1, 1]) {
        const bx = s.x + s.nx * (side * (roadEdge + 5.4));
        const bz = s.z + s.nz * (side * (roadEdge + 5.4));
        dummy.position.set(bx, s.y + 0.196, bz);
        dummy.rotation.set(0, s.yaw, 0);
        dummy.scale.set(9.6, 0.03, 0.85);
        dummy.updateMatrix();
        bandMatrices.push(dummy.matrix.clone());
      }
    }

    // 3. Pedestrian crossings with tactile yellow warning strips & sloped curb ramps every ~260m
    if (idx % 34 === 16) {
      for (const side of [-1, 1]) {
        // Yellow tactile blister-dot warning pad flush at crossing lip
        const tx = s.x + s.nx * (side * (roadEdge + 0.92));
        const tz = s.z + s.nz * (side * (roadEdge + 0.92));
        dummy.position.set(tx, s.y + 0.205, tz);
        dummy.rotation.set(0, s.yaw, 0);
        dummy.scale.set(0.95, 0.03, 3.6);
        dummy.updateMatrix();
        tactileMatrices.push(dummy.matrix.clone());

        // Wheelchair-accessible sloped curb ramp wedge connecting road to footpath
        const rx = s.x + s.nx * (side * (roadEdge + 0.16));
        const rz = s.z + s.nz * (side * (roadEdge + 0.16));
        dummy.position.set(rx, s.y + 0.09, rz);
        dummy.rotation.set(0, s.yaw, side * 0.26);
        dummy.scale.set(0.92, 0.16, 2.8);
        dummy.updateMatrix();
        rampMatrices.push(dummy.matrix.clone());
      }
      // Subtle thermoplastic zebra crossing bars across road deck (zero obstacle!)
      for (let lat = -10.0; lat <= 10.0; lat += 2.0) {
        const zx = s.x + s.nx * lat;
        const zz = s.z + s.nz * lat;
        dummy.position.set(zx, s.y + 0.035, zz);
        dummy.rotation.set(0, s.yaw, 0);
        dummy.scale.set(0.85, 0.02, 3.2);
        dummy.updateMatrix();
        zebraMatrices.push(dummy.matrix.clone());
      }
    }
  }

  const addInst = (geo, mat, list, recvShadow = false) => {
    if (!list.length) return;
    const inst = new THREE.InstancedMesh(geo, mat, list.length);
    inst.receiveShadow = recvShadow;
    list.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
  };

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  addInst(unitBox, drainMat, drainMatrices, false);
  addInst(unitBox, bandMat, bandMatrices, false);
  addInst(unitBox, tactileMat, tactileMatrices, false);
  addInst(unitBox, curbMat, rampMatrices, true);
  addInst(unitBox, zebraMat, zebraMatrices, false);

  return { group, footpathMat, curbMat };
}
