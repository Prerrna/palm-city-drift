import * as THREE from 'three';

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise2(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x, y, oct = 4) {
  let v = 0;
  let amp = 0.52;
  let freq = 1.0;
  for (let i = 0; i < oct; i++) {
    v += noise2(x * freq, y * freq) * amp;
    freq *= 2.07;
    amp *= 0.48;
  }
  return v;
}

function ridged(x, y, oct = 3) {
  let v = 0;
  let amp = 0.55;
  let freq = 1.0;
  for (let i = 0; i < oct; i++) {
    const n = 1.0 - Math.abs(noise2(x * freq, y * freq) * 2.0 - 1.0);
    v += n * n * amp;
    freq *= 2.13;
    amp *= 0.48;
  }
  return v;
}

/**
 * Iconic Maharashtra Western Ghats / Sahyadri height function:
 *  - High, dramatic flat-topped Deccan basalt plateaus behind Mumbai skyline (N/W/S/E)
 *  - Slightly lower open Arabian Sea saddle directly W-SW for unobstructed sunset sea views!
 */
function sampleGhatsHeight(theta, tRadial, baseH, seed) {
  const cx = Math.cos(theta);
  const cz = Math.sin(theta);

  // Directional skyline framing: tall behind Bandra (N, -Z), Worli/Sahyadri (W/NE/SE), open sea gap W-SW
  const behindCity = 0.55 + 0.45 * Math.cos(theta + 1.15);
  const seaGap = 1.0 - 0.58 * Math.exp(-Math.pow(((theta - 2.35 + Math.PI * 3) % (Math.PI * 2)) - Math.PI, 2) / 0.48);

  const macro = fbm(cx * 2.1 + seed, cz * 2.1 + seed * 0.7, 4);
  const ridge = ridged(cx * 3.8 + seed * 1.4, cz * 3.8 - seed * 0.9, 3);
  const spur = fbm(cx * 7.6 + tRadial * 2.4 + seed, cz * 7.6 - tRadial * 2.1, 3);

  // Bell profile radially so mountains rise from water/coast, crest along the spine, then slope back
  const spineEnv = Math.sin(Math.pow(tRadial, 0.85) * Math.PI);
  const raw = (macro * 0.48 + ridge * 0.40 + spur * 0.22) * spineEnv;

  // Authentic Deccan basalt flat-topped table-mountain plateau shaping!
  const plateau = raw > 0.48 ? 0.48 + (raw - 0.48) * 0.42 : raw;
  return Math.max(-4.0, (plateau * 1.55 * behindCity * seaGap * baseH) - 3.5);
}

/**
 * Builds 1 sculpted ring mesh for a mountain range layer (LOD via segTheta × segRad).
 */
function buildMountainRing(innerR, outerR, segTheta, segRad, maxH, seed, mat) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let ir = 0; ir <= segRad; ir++) {
    const tr = ir / segRad;
    const radBase = innerR + (outerR - innerR) * tr;
    for (let it = 0; it <= segTheta; it++) {
      const u = it / segTheta;
      const theta = u * Math.PI * 2;
      // Organic irregular coastline radius wobble so rings never look circular!
      const wobble = (fbm(Math.cos(theta) * 2.5 + seed, Math.sin(theta) * 2.5, 2) - 0.5) * 95;
      const r = radBase + wobble;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      const y = (ir === 0 || ir === segRad)
        ? -6.0
        : sampleGhatsHeight(theta, tr, maxH, seed);
      positions.push(x, y, z);
      uvs.push(u * 18.0, tr * 4.5);
    }
  }

  const stride = segTheta + 1;
  for (let ir = 0; ir < segRad; ir++) {
    for (let it = 0; it < segTheta; it++) {
      const a = ir * stride + it;
      const b = a + 1;
      const c = (ir + 1) * stride + it;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

function makeGhatsMaterial(rockTex, rockNorm, uniforms, hazeAmount, maxH) {
  return new THREE.ShaderMaterial({
    uniforms: {
      rockMap: { value: rockTex },
      rockNormal: { value: rockNorm },
      sunDir: uniforms.sunDir,
      sunColor: uniforms.sunColor,
      skyHorizon: uniforms.skyHorizon,
      fogColor: uniforms.fogColor,
      ambientColor: uniforms.ambientColor,
      hazeAmount: { value: hazeAmount },
      maxH: { value: maxH }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D rockMap;
      uniform sampler2D rockNormal;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      uniform vec3 skyHorizon;
      uniform vec3 fogColor;
      uniform vec3 ambientColor;
      uniform float hazeAmount;
      uniform float maxH;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(sunDir);

        // High-frequency rock & canopy texture variation (zero flat surfaces!)
        vec3 rockTex = texture2D(rockMap, vUv * vec2(1.4, 1.8)).rgb;
        vec3 rockDetail = texture2D(rockMap, vUv * vec2(4.2, 5.2)).rgb;
        vec3 rNorm = texture2D(rockNormal, vUv * vec2(2.6, 3.2)).rgb * 2.0 - 1.0;

        float slope = clamp(N.y, 0.0, 1.0); // 1 = flat plateau, 0 = vertical cliff
        float alt = clamp(vWorldPos.y / max(1.0, maxH), 0.0, 1.0);

        // Authentic Maharashtra Western Ghats biome layering (Photos #1, #2 & #3!):
        vec3 lushGrass = vec3(0.24, 0.38, 0.14) * (0.78 + 0.44 * rockDetail.g);
        vec3 darkForest = vec3(0.09, 0.19, 0.10) * (0.72 + 0.56 * rockTex.g);
        vec3 basaltRock = rockTex * vec3(0.86, 0.78, 0.68) * (0.78 + 0.40 * rockDetail.r);

        // Dark tropical forest on mid-slopes, emerald grass on gentle high plateaus,
        // exposed dark grey/brown Deccan basalt rock on steep cliffs & strata bands!
        float forestMix = smoothstep(0.55, 0.80, slope) * (1.0 - smoothstep(0.62, 0.90, alt) * 0.65);
        float grassMix = smoothstep(0.72, 0.92, slope) * smoothstep(0.18, 0.55, alt);
        float cliffStrata = smoothstep(0.74, 0.52, slope + (rockTex.r - 0.5) * 0.18);

        vec3 albedo = mix(darkForest, lushGrass, grassMix * 0.82);
        albedo = mix(albedo, basaltRock, clamp(cliffStrata * 0.92 + (1.0 - forestMix) * 0.32, 0.0, 0.95));

        // Subtle sunlit ridge normal perturbation for rocky crags & tree clumps
        vec3 pN = normalize(N + vec3(rNorm.x * 0.28, rNorm.y * 0.14, rNorm.z * 0.28));
        float ndl = max(dot(pN, L), 0.0);
        float wrap = max(dot(pN, L) * 0.55 + 0.45, 0.0);
        float sunVis = smoothstep(-0.08, 0.20, L.y);

        // Realistic warm sunlit faces vs cool shadowed Sahyadri valleys!
        vec3 shadeCol = mix(vec3(0.12, 0.16, 0.24), ambientColor, 0.52);
        vec3 col = albedo * (shadeCol * (0.58 + 0.42 * wrap) + sunColor * ndl * 0.98 * sunVis);

        // Atmospheric perspective: cool blue-grey coastal haze (stronger on mid & far ranges!)
        vec3 hazeCol = mix(fogColor, skyHorizon * 0.92 + vec3(0.10, 0.14, 0.20), 0.45);
        float dist = length(cameraPosition - vWorldPos);
        float distHaze = smoothstep(640.0, 1780.0, dist);
        float altFade = 1.0 - smoothstep(0.0, 0.85, alt) * 0.28;
        float finalHaze = clamp(hazeAmount * 0.62 + distHaze * 0.58 * altFade, 0.0, 0.88);
        col = mix(col, hazeCol, finalHaze);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.DoubleSide
  });
}

/**
 * Adds 3 concentric, ultra-realistic Maharashtra Western Ghats mountain ranges,
 * instanced dark-green tropical canopy groves on near foothills, and subtle
 * wispy peak clouds drifting softly past the summits.
 */
export function buildWesternGhats(scene, preset) {
  const group = new THREE.Group();
  scene.add(group);

  const loader = new THREE.TextureLoader();
  const rockTex = loader.load('./textures/ghats_rock_albedo.jpg');
  rockTex.wrapS = rockTex.wrapT = THREE.RepeatWrapping;
  rockTex.anisotropy = 8;
  rockTex.colorSpace = THREE.SRGBColorSpace;

  const rockNorm = loader.load('./textures/ghats_rock_normal.jpg');
  rockNorm.wrapS = rockNorm.wrapT = THREE.RepeatWrapping;
  rockNorm.anisotropy = 8;
  rockNorm.colorSpace = THREE.NoColorSpace;

  const cloudTex = loader.load('./textures/peak_cloud.png');
  cloudTex.colorSpace = THREE.SRGBColorSpace;

  const ghatsUniforms = {
    sunDir: { value: preset.sunDir.clone().normalize() },
    sunColor: { value: new THREE.Color(preset.sunColor) },
    skyHorizon: { value: new THREE.Color(preset.skyHorizon ?? 0xe8c49e) },
    fogColor: { value: new THREE.Color(preset.fogColor ?? 0xc2b8a8) },
    ambientColor: { value: new THREE.Color(preset.ambientColor ?? 0xd8c8b6) }
  };

  // Layer 1: Near Sahyadri Foothills (sharpest detail, visible rock/forest contrast)
  const nearMat = makeGhatsMaterial(rockTex, rockNorm, ghatsUniforms, 0.16, 175);
  group.add(buildMountainRing(960, 1220, 200, 14, 175, 1.7, nearMat));

  // Layer 2: Mid Western Ghats Deccan Plateaus (blue-grey misty depth)
  const midMat = makeGhatsMaterial(rockTex, rockNorm, ghatsUniforms, 0.44, 290);
  group.add(buildMountainRing(1210, 1490, 150, 10, 290, 5.3, midMat));

  // Layer 3: Far Sahyadri Horizon Peaks (soft atmospheric silhouette)
  const farMat = makeGhatsMaterial(rockTex, rockNorm, ghatsUniforms, 0.72, 415);
  group.add(buildMountainRing(1470, 1790, 110, 8, 415, 9.1, farMat));

  // Instanced tropical canopy tree clusters across near foothill slopes (single draw call!)
  const treeCount = 360;
  const canopyGeo = new THREE.IcosahedronGeometry(1.0, 1);
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x264422,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.08
  });
  const treeInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  let placed = 0;
  for (let i = 0; i < 650 && placed < treeCount; i++) {
    const theta = (i / 650) * Math.PI * 2 + (hash2(i, 3.1) - 0.5) * 0.12;
    const tr = 0.22 + hash2(i, 7.3) * 0.55;
    const y = sampleGhatsHeight(theta, tr, 175, 1.7);
    if (y < 14 || y > 130) continue;
    const wobble = (fbm(Math.cos(theta) * 2.5 + 1.7, Math.sin(theta) * 2.5, 2) - 0.5) * 95;
    const r = 960 + (1220 - 960) * tr + wobble;
    dummy.position.set(Math.cos(theta) * r, y + 3.2, Math.sin(theta) * r);
    const sx = 9 + hash2(i, 11.7) * 14;
    const sy = 5.5 + hash2(i, 13.1) * 7.5;
    dummy.scale.set(sx, sy, sx * (0.85 + hash2(i, 17.3) * 0.35));
    dummy.rotation.y = hash2(i, 19.7) * Math.PI;
    dummy.updateMatrix();
    treeInst.setMatrixAt(placed, dummy.matrix);
    cTmp.setHSL(0.28 + (hash2(i, 23.1) - 0.5) * 0.08, 0.36 + hash2(i, 29.3) * 0.18, 0.16 + hash2(i, 31.7) * 0.12);
    treeInst.setColorAt(placed, cTmp);
    placed++;
  }
  treeInst.count = placed;
  treeInst.instanceMatrix.needsUpdate = true;
  if (treeInst.instanceColor) treeInst.instanceColor.needsUpdate = true;
  group.add(treeInst);

  // Subtle wispy mountain peak clouds drifting softly near Sahyadri summits!
  const peakClouds = [];
  const cloudGeo = new THREE.PlaneGeometry(340, 145);
  const cloudMat = new THREE.MeshBasicMaterial({
    map: cloudTex,
    color: new THREE.Color(preset.skyHorizon ?? 0xece6dc),
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  for (let i = 0; i < 18; i++) {
    const theta = (i / 18) * Math.PI * 2 + (hash2(i, 41.2) - 0.5) * 0.2;
    const rad = 1180 + hash2(i, 47.7) * 320;
    const m = new THREE.Mesh(cloudGeo, cloudMat);
    const y = 185 + hash2(i, 53.3) * 145;
    m.position.set(Math.cos(theta) * rad, y, Math.sin(theta) * rad);
    m.lookAt(0, y, 0);
    m.scale.setScalar(0.85 + hash2(i, 59.1) * 0.8);
    group.add(m);
    peakClouds.push({ mesh: m, theta, rad, y, speed: 0.004 + hash2(i, 61.9) * 0.005 });
  }

  return { group, ghatsUniforms, peakClouds, cloudMat };
}

export function updateWesternGhats(wg, timeSec) {
  if (!wg) return;
  for (const c of wg.peakClouds) {
    const a = c.theta + timeSec * c.speed;
    c.mesh.position.set(Math.cos(a) * c.rad, c.y + Math.sin(timeSec * 0.25 + c.theta) * 5.0, Math.sin(a) * c.rad);
    c.mesh.lookAt(0, c.y, 0);
  }
}
