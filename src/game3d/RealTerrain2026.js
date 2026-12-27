import * as THREE from 'three';

/**
 * Deterministic 2D value noise + FBM + ridged multifractal noise for continuous,
 * organic, real-world heightmap terrain (replaces primitive cones & spheres!).
 */
function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise2(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x, z, octaves = 5) {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    v += noise2(x * freq, z * freq) * amp;
    norm += amp;
    freq *= 2.04;
    amp *= 0.5;
  }
  return v / norm;
}

function ridged(x, z, octaves = 5) {
  let v = 0;
  let amp = 0.55;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = noise2(x * freq, z * freq);
    const r = 1 - Math.abs(n * 2 - 1);
    v += r * r * amp;
    norm += amp;
    freq *= 2.12;
    amp *= 0.48;
  }
  return v / norm;
}

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * Signed distance from any point (x, z) to the nearest road asphalt strip.
 * Keeps ALL roads flat and cleanly carved through valleys, hills, cliffs, and ice!
 */
const ROAD_XS = [-312, -208, -104, 0, 104, 208];
const ROAD_ZS = [-416, -312, -208, -104, 0, 104, 208, 312, 416];

function distToRoadNetwork(x, z) {
  const insideX = x >= -330 && x <= 226;
  const insideZ = z >= -434 && z <= 434;
  let d = 9999;
  if (insideZ) {
    for (const rx of ROAD_XS) {
      d = Math.min(d, Math.abs(x - rx));
    }
  }
  if (insideX) {
    for (const rz of ROAD_ZS) {
      d = Math.min(d, Math.abs(z - rz));
    }
  }
  // Outside the whole road grid: distance to perimeter box
  const dxOut = Math.max(0, Math.max(-330 - x, x - 226));
  const dzOut = Math.max(0, Math.max(-434 - z, z - 434));
  const outDist = Math.hypot(dxOut, dzOut);
  return Math.max(d === 9999 ? outDist : d, outDist);
}

/**
 * Generates a subtle photographic micro-grain canvas texture for natural matte terrain.
 */
function makeNaturalGrainMap() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d8d8d8';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 185 + Math.floor(Math.random() * 68);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(32, 32);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a continuous sculpted heightfield mesh with vertex-color elevation & slope blending.
 * Roads are automatically carved flat at y = -0.18 with smooth embankment shoulders!
 */
export function buildContinuousTerrain(mode, grainMap) {
  const span = 1800;
  const segs = 120;
  const geo = new THREE.PlaneGeometry(span, span, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const heights = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) - 52;
    const wz = pos.getZ(i);
    const dRoad = distToRoadNetwork(wx, wz);
    const roadCarve = smoothstep(18, 42, dRoad);
    // Distance outside outer road perimeter drives towering distant horizon ranges
    const outX = Math.max(0, Math.max(-330 - wx, wx - 226));
    const outZ = Math.max(0, Math.max(-434 - wz, wz - 434));
    const outDist = Math.hypot(outX, outZ);
    const outerRamp = smoothstep(24, 340, outDist);

    let h = 0;
    if (mode === 'mountain') {
      const nInner = ridged(wx * 0.008, wz * 0.008, 4) * 34;
      const nOuter = ridged(wx * 0.0042 + 12, wz * 0.0042 - 7, 5) * 260;
      const valley = fbm(wx * 0.006, wz * 0.006, 4) * 22;
      h = (nInner * 0.72 + valley * 0.3) * roadCarve + nOuter * outerRamp;
    } else if (mode === 'hill') {
      const rollInner = fbm(wx * 0.009 + 4, wz * 0.009 + 9, 4) * 24;
      const rollOuter = fbm(wx * 0.0045 - 3, wz * 0.0045 + 11, 5) * 115;
      h = rollInner * roadCarve + rollOuter * outerRamp;
    } else if (mode === 'ice') {
      const drifts = fbm(wx * 0.011, wz * 0.011, 4) * 10;
      const glaciers = ridged(wx * 0.0048 + 20, wz * 0.0048 + 5, 5) * 185;
      h = drifts * roadCarve + glaciers * outerRamp;
    } else if (mode === 'sea') {
      // Gently sloped coastal dunes west of beach, dropping below sea level east of OCEAN_X!
      const coastalFade = smoothstep(255, 222, wx);
      const dunes = fbm(wx * 0.012 + 7, wz * 0.012 + 2, 4) * 12;
      const westRidge = ridged(wx * 0.004 + 9, wz * 0.004, 4) * 80 * smoothstep(-320, -680, wx);
      h = (dunes * roadCarve + westRidge) * coastalFade - (1 - coastalFade) * 14;
    }

    const finalY = -0.22 + h;
    pos.setX(i, wx);
    pos.setY(i, finalY);
    pos.setZ(i, wz);
    heights[i] = finalY;
  }

  geo.computeVertexNormals();
  const norm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const h = heights[i];
    const ny = norm.getY(i); // 1 = flat, 0 = sheer cliff
    const wx = pos.getX(i);
    const wz = pos.getZ(i);
    const patch = (fbm(wx * 0.025, wz * 0.025, 3) - 0.5) * 0.14;
    const steep = smoothstep(0.86, 0.52, ny);

    if (mode === 'mountain') {
      const grass = new THREE.Color(0x3f4c33);
      const scree = new THREE.Color(0x5c5852);
      const rock = new THREE.Color(0x4b4e54);
      const snow = new THREE.Color(0xcfd8e2);
      tmp.copy(grass).lerp(scree, smoothstep(8, 34, h));
      tmp.lerp(rock, Math.max(steep, smoothstep(32, 85, h) * 0.72));
      const snowLine = smoothstep(78, 128, h) * (1 - steep * 0.68);
      tmp.lerp(snow, snowLine);
    } else if (mode === 'hill') {
      const dryGrass = new THREE.Color(0x6e733b);
      const lush = new THREE.Color(0x456b32);
      const ridge = new THREE.Color(0x56643a);
      const soil = new THREE.Color(0x6b5c46);
      tmp.copy(lush).lerp(dryGrass, smoothstep(0.35, 0.7, fbm(wx * 0.015, wz * 0.015, 3)));
      tmp.lerp(ridge, smoothstep(25, 78, h) * 0.6);
      tmp.lerp(soil, steep * 0.75);
    } else if (mode === 'ice') {
      const snowFlat = new THREE.Color(0xc9d7e4);
      const packed = new THREE.Color(0xa6bdd0);
      const glacial = new THREE.Color(0x6f97b5);
      tmp.copy(snowFlat).lerp(packed, smoothstep(0.3, 0.75, fbm(wx * 0.018, wz * 0.018, 3)));
      tmp.lerp(glacial, Math.max(steep * 0.85, smoothstep(40, 120, h) * 0.45));
    } else {
      const sand = new THREE.Color(0xcab58f);
      const duneGrass = new THREE.Color(0x6b7d4e);
      const limestone = new THREE.Color(0x8e8679);
      tmp.copy(sand).lerp(duneGrass, smoothstep(2.0, 7.5, h) * 0.75);
      tmp.lerp(limestone, steep * 0.8 + smoothstep(20, 55, h) * 0.6);
    }

    tmp.offsetHSL(0, 0, patch * 0.45);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: grainMap,
    roughness: mode === 'ice' ? 0.64 : 0.94,
    metalness: mode === 'ice' ? 0.05 : 0.0,
    envMapIntensity: mode === 'ice' ? 0.32 : 0.12
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Adds grounded steel highway W-beam guardrails & reflective posts cleanly around
 * the outer perimeter of open nature tracks, with exact 1:1 solid colliders!
 */
export function buildHighwayGuardrails(group, colliders) {
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x8d95a0,
    roughness: 0.48,
    metalness: 0.62,
    envMapIntensity: 0.4
  });
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x3b4048,
    roughness: 0.72,
    metalness: 0.38
  });

  const segments = [
    { x1: -328, z1: -432, x2: -328, z2: 432 }, // West outer rail
    { x1: 224, z1: -432, x2: 224, z2: 432 },   // East outer rail
    { x1: -328, z1: -432, x2: 224, z2: -432 }, // North outer rail
    { x1: -328, z1: 432, x2: 224, z2: 432 }    // South outer rail
  ];

  const postGeo = new THREE.BoxGeometry(0.18, 0.95, 0.18);
  const postPositions = [];

  for (const s of segments) {
    const len = Math.hypot(s.x2 - s.x1, s.z2 - s.z1);
    const cx = (s.x1 + s.x2) * 0.5;
    const cz = (s.z1 + s.z2) * 0.5;
    const isNS = Math.abs(s.x2 - s.x1) < 1;

    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(isNS ? 0.16 : len, 0.34, isNS ? len : 0.16),
      railMat
    );
    beam.position.set(cx, 0.68, cz);
    beam.receiveShadow = true;
    group.add(beam);

    // Exact solid guardrail collider!
    colliders.push({
      minX: Math.min(s.x1, s.x2) - 0.65,
      maxX: Math.max(s.x1, s.x2) + 0.65,
      minZ: Math.min(s.z1, s.z2) - 0.65,
      maxZ: Math.max(s.z1, s.z2) + 0.65
    });

    const count = Math.floor(len / 8);
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      postPositions.push([s.x1 + (s.x2 - s.x1) * t, s.z1 + (s.z2 - s.z1) * t]);
    }
  }

  const posts = new THREE.InstancedMesh(postGeo, postMat, postPositions.length);
  const dummy = new THREE.Object3D();
  postPositions.forEach(([x, z], i) => {
    dummy.position.set(x, 0.45, z);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
  });
  posts.instanceMatrix.needsUpdate = true;
  group.add(posts);
}

/**
 * Natural organic pine / conifer cluster (multi-tier layered irregular boughs, not 1 toy cone!).
 */
export function buildRealisticPine(x, z, scale = 1.0, snowDust = false) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28 * scale, 0.46 * scale, 5.2 * scale, 7),
    new THREE.MeshStandardMaterial({ color: 0x453222, roughness: 0.96 })
  );
  trunk.position.y = 2.6 * scale;
  g.add(trunk);

  const fColor = snowDust ? 0x3b585c : 0x25402b;
  const mat = new THREE.MeshStandardMaterial({ color: fColor, roughness: 0.92, envMapIntensity: 0.1 });
  const tiers = [
    { y: 5.4, r: 3.4, h: 4.8 },
    { y: 8.1, r: 2.7, h: 4.5 },
    { y: 10.6, r: 2.0, h: 4.2 },
    { y: 12.9, r: 1.2, h: 3.6 }
  ];
  tiers.forEach((t, idx) => {
    const tier = new THREE.Mesh(new THREE.ConeGeometry(t.r * scale, t.h * scale, 8), mat);
    tier.position.y = t.y * scale;
    tier.rotation.y = idx * 0.65;
    tier.castShadow = true;
    g.add(tier);
  });
  return g;
}

export { makeNaturalGrainMap };
