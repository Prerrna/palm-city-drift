import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { getBridgeStations } from './CityBridge.js';
import { buildWesternGhats, updateWesternGhats } from './WesternGhats.js';
import { buildMumbaiFlora, updateMumbaiFlora } from './MumbaiFlora.js';
import { buildMumbaiMarine, updateMumbaiMarine } from './MumbaiMarine.js';

/**
 * Generates a subtle procedural window-lit urban block texture for dense mid-rise Mumbai fill.
 */
function makeUrbanBlockTex() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c8beae';
  ctx.fillRect(0, 0, 64, 64);
  for (let r = 0; r < 8; r++) {
    for (let col = 0; col < 8; col++) {
      ctx.fillStyle = Math.random() > 0.3 ? '#3b4859' : '#6c7078';
      ctx.fillRect(col * 8 + 1.5, r * 8 + 1.5, 5, 4);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Generates varied warm-amber & cool-white illuminated Mumbai apartment/office windows for night mode!
 */
function makeNightWindowEmissiveTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 128, 128);
  const palette = ['#ffd89b', '#fff0d4', '#cfe4ff', '#ffbe76', '#a8d0ff'];
  for (let r = 0; r < 16; r++) {
    for (let col = 0; col < 16; col++) {
      const rnd = Math.random();
      if (rnd > 0.62) {
        const bright = 0.45 + Math.random() * 0.55;
        ctx.globalAlpha = bright;
        ctx.fillStyle = palette[Math.floor(Math.random() * palette.length)];
        ctx.fillRect(col * 8 + 1.5, r * 8 + 2.0, 5.0, 4.0);
      }
    }
  }
  ctx.globalAlpha = 1.0;
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Builds a naturally proportioned articulated 3D human pedestrian (varied Mumbai outfits,
 * skin tones, hair caps, opposing arm/leg walking animation & smooth turning!).
 */
const _pedMatCache = { skins: [], shirts: [], pants: [], hair: [], shoe: null, shadow: null };
function _initPedMats() {
  if (_pedMatCache.shoe) return;
  [0xc58d63, 0xa86f49, 0xd8a67e, 0x8f5b3a, 0xbc8258].forEach((c) => _pedMatCache.skins.push(new THREE.MeshStandardMaterial({ color: c, roughness: 0.72 })));
  [0xe8eef4, 0x2c6fa8, 0xd6534f, 0xe8b038, 0x3b8f68, 0x7056a8, 0xe07842].forEach((c) => _pedMatCache.shirts.push(new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })));
  [0x222c3c, 0x3c434d, 0x1e2530, 0x5c4b3a, 0x2b3d54].forEach((c) => _pedMatCache.pants.push(new THREE.MeshStandardMaterial({ color: c, roughness: 0.88 })));
  [0x171412, 0x241c16, 0x101012, 0x362418].forEach((c) => _pedMatCache.hair.push(new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 })));
  _pedMatCache.shoe = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.75 });
  _pedMatCache.shadow = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false });
}

function createRealisticPedestrian(idx) {
  _initPedMats();
  const skinMat = _pedMatCache.skins[idx % _pedMatCache.skins.length];
  const shirtMat = _pedMatCache.shirts[(idx * 3) % _pedMatCache.shirts.length];
  const pantMat = _pedMatCache.pants[(idx * 5) % _pedMatCache.pants.length];
  const hairMat = _pedMatCache.hair[idx % _pedMatCache.hair.length];
  const shoeMat = _pedMatCache.shoe;

  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);

  // Subtle grounded contact shadow
  const sh = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 8),
    _pedMatCache.shadow
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.03;
  g.add(sh);

  // Sculpted tapered hips & torso
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.2), pantMat);
  hips.position.y = 0.86;
  body.add(hips);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.48, 8), shirtMat);
  torso.scale.set(1.12, 1, 0.72);
  torso.position.y = 1.18;
  body.add(torso);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.08, 6), skinMat);
  neck.position.y = 1.44;
  body.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), skinMat);
  head.scale.set(0.92, 1.08, 0.98);
  head.position.y = 1.56;
  body.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.122, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
  hair.position.y = 1.57;
  body.add(hair);

  // Pivoted arms & legs for fluid natural walking stride!
  const makeLimb = (x, y, geo, mat, footGeo = null, footMat = null) => {
    const piv = new THREE.Group();
    piv.position.set(x, y, 0);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = -geo.parameters.height * 0.5;
    piv.add(mesh);
    if (footGeo) {
      const f = new THREE.Mesh(footGeo, footMat);
      f.position.set(0, -geo.parameters.height, 0.05);
      piv.add(f);
    }
    body.add(piv);
    return piv;
  };
  const legGeo = new THREE.CylinderGeometry(0.068, 0.052, 0.78, 7);
  const armGeo = new THREE.CylinderGeometry(0.048, 0.038, 0.56, 7);
  const shoeGeo = new THREE.BoxGeometry(0.10, 0.07, 0.22);

  const lLeg = makeLimb(-0.095, 0.82, legGeo, pantMat, shoeGeo, shoeMat);
  const rLeg = makeLimb(0.095, 0.82, legGeo, pantMat, shoeGeo, shoeMat);
  const lArm = makeLimb(-0.23, 1.38, armGeo, shirtMat);
  const rArm = makeLimb(0.23, 1.38, armGeo, shirtMat);

  return { group: g, body, lLeg, rLeg, lArm, rArm };
}

function buildSculptedIsland(rx, rz, height, colorHex = 0x3b424c, grassHex = 0x3a5b38) {
  const geo = new THREE.PlaneGeometry(rx * 2, rz * 2, 28, 28);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const cols = [];
  const rockCol = new THREE.Color(colorHex);
  const greenCol = new THREE.Color(grassHex);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const d = Math.hypot(x / rx, z / rz);
    const ridge = Math.max(0, 1 - d * d);
    const n1 = Math.sin(x * 0.025 + 0.7) * Math.cos(z * 0.022 - 0.4);
    const n2 = Math.sin((x + z) * 0.052) * 0.45;
    const h = ridge > 0.01 ? ridge * ridge * height * (0.76 + 0.24 * (n1 * 0.6 + n2 * 0.4)) - 2.2 : -6.0;
    pos.setY(i, h);
    const grassMix = Math.max(0, Math.min(1, (h - height * 0.16) / (height * 0.35)));
    tmp.copy(rockCol).lerp(greenCol, grassMix * 0.85);
    cols.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0.02, envMapIntensity: 0.12 })
  );
}

function buildSailboat() {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 8.2), new THREE.MeshStandardMaterial({ color: 0xecf0f5, roughness: 0.65 }));
  hull.position.y = 0.55; g.add(hull);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 9.6, 5), new THREE.MeshStandardMaterial({ color: 0xd0d6de, roughness: 0.5 }));
  mast.position.set(0, 5.6, 0.4); g.add(mast);
  const sailGeo = new THREE.ConeGeometry(2.8, 7.6, 3);
  sailGeo.scale(0.12, 1, 1);
  const sail = new THREE.Mesh(sailGeo, new THREE.MeshStandardMaterial({ color: 0xf7f5ef, roughness: 0.85, side: THREE.DoubleSide }));
  sail.position.set(0, 5.7, -1.2); g.add(sail);
  return g;
}

/**
 * Photo #3 authentic coastal harbor barge / tugboat anchored in Mahim Bay!
 */
function buildHarborBarge(hullCol = 0x2a455a, accentCol = 0xc8742a) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.2, 18.0), new THREE.MeshStandardMaterial({ color: hullCol, roughness: 0.78 }));
  hull.position.y = 0.7; g.add(hull);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.0, 5.2), new THREE.MeshStandardMaterial({ color: 0xe6e6e0, roughness: 0.72 }));
  cab.position.set(0, 3.1, -4.5); g.add(cab);
  const crane = new THREE.Mesh(new THREE.BoxGeometry(0.7, 9.5, 0.7), new THREE.MeshStandardMaterial({ color: accentCol, roughness: 0.6 }));
  crane.position.set(1.2, 5.6, 3.2); crane.rotation.x = 0.25; g.add(crane);
  return g;
}

function buildHarborFerry() {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(9.5, 4.5, 36), new THREE.MeshStandardMaterial({ color: 0x1d293b, roughness: 0.72 }));
  hull.position.y = 1.6; g.add(hull);
  const upper = new THREE.Mesh(new THREE.BoxGeometry(7.8, 4.2, 24), new THREE.MeshStandardMaterial({ color: 0xe6ecf2, roughness: 0.7 }));
  upper.position.set(0, 5.6, -2); g.add(upper);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.55, 22), new THREE.MeshBasicMaterial({ color: 0xffe0a6 }));
  strip.position.set(0, 5.6, -2); g.add(strip);
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 34), new THREE.MeshBasicMaterial({ color: 0xd8ecff, transparent: true, opacity: 0.16, depthWrite: false }));
  wake.rotation.x = -Math.PI / 2; wake.position.set(0, 0.08, -32); g.add(wake);
  return g;
}

/**
 * AAA-inspired Mumbai Coastal City & Arabian Sea Environment (matching all 4 user photos!):
 *  - Seamless teal-green -> deep slate-blue Arabian Sea shader with soft sunlight reflections
 *  - Dense multi-tier Worli Sea Face & Bandra Reclamation skyline (Blender glass towers,
 *    balcony residential slabs, instanced dense mid-rise blocks & lush green park canopies!)
 *  - Rocky coastal seawalls lined with Blender concrete tetrapods
 *  - Harbor barges, tugboats, gliding sailboats, ferries & bobbing buoys
 *  - Dedicated coastal promenade with naturally animated 3D human pedestrians + Mumbai traffic
 *    (red BEST buses, black-and-yellow autos & kaali-peeli taxis)!
 */
export function buildBridgeWorld(scene, preset) {
  const group = new THREE.Group();
  scene.add(group);

  // 1. Ultra-Realistic Physically Based Arabian Sea Ocean (6-layer Gerstner swells,
  //    3-scale normal maps, subsurface turquoise scatter, sky/cloud Fresnel reflections,
  //    dual-lobe sparkling sun-path & lacy breaking coastal + pillar foam!)
  const texLoader = new THREE.TextureLoader();
  const oceanNormalTex = texLoader.load('./textures/ocean_normal.jpg');
  oceanNormalTex.wrapS = oceanNormalTex.wrapT = THREE.RepeatWrapping;
  oceanNormalTex.anisotropy = 8;
  oceanNormalTex.colorSpace = THREE.NoColorSpace;

  const oceanFoamTex = texLoader.load('./textures/ocean_foam.jpg');
  oceanFoamTex.wrapS = oceanFoamTex.wrapT = THREE.RepeatWrapping;
  oceanFoamTex.anisotropy = 8;
  oceanFoamTex.colorSpace = THREE.SRGBColorSpace;

  const bayWaterUniforms = {
    time: { value: 0 },
    waterColor: { value: new THREE.Color(preset.waterColor) },
    deepColor: { value: new THREE.Color(preset.waterDeep) },
    sunColor: { value: new THREE.Color(preset.sunColor) },
    sunDir: { value: preset.sunDir.clone().normalize() },
    skyTop: { value: new THREE.Color(preset.skyTop ?? 0x2e6ba8) },
    skyHorizon: { value: new THREE.Color(preset.skyHorizon ?? 0xe8c49e) },
    fogColor: { value: new THREE.Color(preset.fogColor ?? 0xd8c8b6) },
    normalMap: { value: oceanNormalTex },
    foamMap: { value: oceanFoamTex }
  };
  const bayWaterMat = new THREE.ShaderMaterial({
    uniforms: bayWaterUniforms,
    vertexShader: `
      uniform float time;
      varying vec3 vPos;
      varying vec3 vWaveN;
      varying float vWaveH;
      varying float vCrest;

      void gerstner(vec2 p, vec2 dir, float amp, float freq, float speed, float steep,
                    inout vec3 disp, inout vec3 dT, inout vec3 dB) {
        vec2 d = normalize(dir);
        float ph = dot(d, p) * freq + time * speed;
        float s = sin(ph);
        float c = cos(ph);
        float q = steep / max(0.001, freq * amp * 6.0);
        disp.x += q * amp * d.x * c;
        disp.z += q * amp * d.y * c;
        disp.y += amp * s;
        float wa = freq * amp;
        dT.x -= q * d.x * d.x * wa * s;
        dT.y += d.x * wa * c;
        dT.z -= q * d.x * d.y * wa * s;
        dB.x -= q * d.x * d.y * wa * s;
        dB.y += d.y * wa * c;
        dB.z -= q * d.y * d.y * wa * s;
      }

      void main() {
        vec4 worldBase = modelMatrix * vec4(position, 1.0);
        vec2 xz = worldBase.xz;
        vec3 disp = vec3(0.0);
        vec3 dT = vec3(1.0, 0.0, 0.0);
        vec3 dB = vec3(0.0, 0.0, 1.0);

        // 6 non-aligned directional Arabian Sea monsoon swells & cross-chop
        gerstner(xz, vec2( 0.88,  0.47), 0.62, 0.024, 1.05, 0.52, disp, dT, dB);
        gerstner(xz, vec2(-0.56,  0.83), 0.44, 0.037, 1.28, 0.48, disp, dT, dB);
        gerstner(xz, vec2( 0.31, -0.95), 0.30, 0.056, 1.55, 0.42, disp, dT, dB);
        gerstner(xz, vec2( 0.96, -0.28), 0.21, 0.089, 1.88, 0.38, disp, dT, dB);
        gerstner(xz, vec2(-0.82, -0.57), 0.14, 0.132, 2.25, 0.32, disp, dT, dB);
        gerstner(xz, vec2( 0.15,  0.98), 0.09, 0.185, 2.60, 0.26, disp, dT, dB);

        // Attenuate swell amplitude slightly far near horizon for zero shimmer
        float distFade = 1.0 - smoothstep(900.0, 1800.0, length(xz));
        vec3 displaced = worldBase.xyz + disp * (0.35 + 0.65 * distFade);
        vPos = displaced;
        vWaveH = disp.y;
        vCrest = smoothstep(0.32, 1.18, disp.y);
        vWaveN = normalize(cross(dB, dT));
        gl_Position = projectionMatrix * viewMatrix * vec4(displaced, 1.0);
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform vec3 waterColor;
      uniform vec3 deepColor;
      uniform vec3 sunColor;
      uniform vec3 sunDir;
      uniform vec3 skyTop;
      uniform vec3 skyHorizon;
      uniform vec3 fogColor;
      uniform sampler2D normalMap;
      uniform sampler2D foamMap;
      varying vec3 vPos;
      varying vec3 vWaveN;
      varying float vWaveH;
      varying float vCrest;

      // Subtle drifting sky cloud reflection layer (matches Mumbai afternoon/sunset!)
      float cloudHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float cloudNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = cloudHash(i);
        float b = cloudHash(i + vec2(1.0, 0.0));
        float c = cloudHash(i + vec2(0.0, 1.0));
        float d = cloudHash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float cloudFbm(vec2 p) {
        float v = 0.0;
        v += 0.55 * cloudNoise(p);
        v += 0.30 * cloudNoise(p * 2.13 + 3.1);
        v += 0.15 * cloudNoise(p * 4.37 - 1.7);
        return v;
      }

      void main() {
        vec3 toCam = cameraPosition - vPos;
        float camDist = length(toCam);
        vec3 viewDir = toCam / max(camDist, 0.001);
        vec3 L = normalize(sunDir);

        // 3 rotated non-repeating scrolling normal map octaves (close-up capillary crispness!)
        mat2 rot1 = mat2(0.84, -0.54, 0.54, 0.84);
        mat2 rot2 = mat2(-0.62, -0.78, 0.78, -0.62);
        vec2 uvA = vPos.xz * 0.011 + vec2(time * 0.014, time * 0.009);
        vec2 uvB = (rot1 * vPos.xz) * 0.027 + vec2(-time * 0.019, time * 0.013);
        vec2 uvC = (rot2 * vPos.xz) * 0.072 + vec2(time * 0.026, -time * 0.021);
        vec3 nA = texture2D(normalMap, uvA).rgb * 2.0 - 1.0;
        vec3 nB = texture2D(normalMap, uvB).rgb * 2.0 - 1.0;
        vec3 nC = texture2D(normalMap, uvC).rgb * 2.0 - 1.0;

        // Fade ultra-fine ripples gracefully at long range to prevent aliasing
        float closeFade = 1.0 - smoothstep(140.0, 560.0, camDist);
        vec3 det = nA * 0.52 + nB * 0.42 + nC * (0.48 * closeFade);
        vec3 N = normalize(vec3(
          vWaveN.x + det.x * 0.34,
          max(0.28, vWaveN.y),
          vWaveN.z + det.y * 0.34
        ));

        // Realistic Arabian Sea depth & coastal color variation (deep navy -> teal-green -> olive shallows!)
        float bayDist = clamp(length(vPos.xz) / 1380.0, 0.0, 1.0);
        float westDist = smoothstep(-510.0, -240.0, vPos.x);
        float northDist = smoothstep(-600.0, -350.0, vPos.z);
        float southDist = smoothstep(580.0, 340.0, vPos.z);
        float islandDist = smoothstep(55.0, 140.0, length(vPos.xz - vec2(520.0, 125.0)));
        float shoreProx = 1.0 - min(min(westDist, northDist), min(southDist, islandDist));

        vec3 shallowOlive = vec3(0.09, 0.27, 0.26); // authentic Mumbai coastal silt-teal
        vec3 midTeal = mix(waterColor, vec3(0.04, 0.23, 0.33), 0.45);
        vec3 bodyCol = mix(mix(midTeal, deepColor, bayDist * 0.85), shallowOlive, shoreProx * 0.72);

        // Subsurface emerald-turquoise glow backlit through thin pinched wave crests (Photo #1!)
        float backLight = pow(clamp(dot(viewDir, -L + N * 0.45), 0.0, 1.0), 3.2);
        float sss = (0.35 + 0.65 * vCrest) * (0.28 + 0.72 * backLight);
        vec3 sssCol = vec3(0.05, 0.46, 0.48) * (0.5 + 0.5 * dot(sunColor, vec3(0.33)));
        bodyCol += sssCol * sss * 0.58;

        // Schlick Fresnel + Dynamic Sky & Soft Drifting Cloud Reflections (Photo #3!)
        float ndv = max(dot(N, viewDir), 0.0);
        float fresnel = 0.02 + 0.98 * pow(1.0 - ndv, 4.2);
        vec3 R = reflect(-viewDir, N);
        float rUp = clamp(R.y, 0.0, 1.0);
        vec3 skyRefl = mix(skyHorizon, skyTop, pow(rUp, 0.52));
        vec2 cloudUV = (R.xz / max(R.y + 0.22, 0.22)) * 0.72 + vec2(time * 0.008, -time * 0.004);
        float cVal = smoothstep(0.46, 0.78, cloudFbm(cloudUV));
        vec3 cloudCol = mix(skyHorizon * 1.15, vec3(0.98, 0.95, 0.92), 0.55) * (0.55 + 0.45 * clamp(L.y * 2.0, 0.15, 1.0));
        skyRefl = mix(skyRefl, cloudCol, cVal * 0.42 * (1.0 - smoothstep(0.0, 0.85, 1.0 - rUp) * 0.4));

        vec3 col = mix(bodyCol, skyRefl, clamp(fresnel * 0.62 + 0.05, 0.06, 0.72));

        // Dual-lobe Sunlight / Moonlight Specular: broad satin path + sharp sparkling glints!
        vec3 H = normalize(L + viewDir);
        float ndh = max(dot(N, H), 0.0);
        float broadSpec = pow(ndh, 38.0) * 0.28;
        float crispGlint = pow(ndh, 320.0) * 2.45;
        float sunVis = smoothstep(-0.08, 0.12, L.y);
        col += sunColor * (broadSpec + crispGlint) * sunVis;

        // Subtle Mumbai shoreline city-light shimmer reflected across coastal waves at night!
        float isNightWater = 1.0 - smoothstep(0.18, 0.45, dot(skyHorizon, vec3(0.33)));
        float cityGlint = isNightWater * shoreProx * pow(max(0.0, sin(vPos.z * 0.24 + nA.x * 5.0 + time * 1.1)), 14.0);
        col += mix(vec3(0.95, 0.72, 0.42), vec3(0.65, 0.82, 1.0), nB.y * 0.5 + 0.5) * cityGlint * 0.24;

        // Lacy organic breaking whitecap & shoreline foam web (Photo #2!)
        vec2 fUvA = vPos.xz * 0.036 + vec2(time * 0.016, time * 0.011);
        vec2 fUvB = (rot1 * vPos.xz) * 0.074 + vec2(-time * 0.022, time * 0.015);
        float foamWeb = texture2D(foamMap, fUvA).r * 0.62 + texture2D(foamMap, fUvB).r * 0.58;
        // Rolling shoreline surf bands along all 4 landmasses
        float surfWave = 0.5 + 0.5 * sin(shoreProx * 28.0 - time * 1.7 + nA.x * 2.4);
        float shoreFoam = smoothstep(0.28, 0.86, shoreProx) * smoothstep(0.32, 0.78, foamWeb + surfWave * 0.28);
        // Subtle lacy whitecaps on steepest ocean crests
        float crestFoam = smoothstep(0.42, 0.95, vCrest) * smoothstep(0.46, 0.88, foamWeb) * 0.68;
        float foamAmt = clamp(shoreFoam * 0.82 + crestFoam, 0.0, 0.92);
        vec3 foamTint = mix(vec3(0.86, 0.90, 0.92), sunColor, 0.22);
        col = mix(col, foamTint, foamAmt);

        // Smooth distance atmospheric horizon fade (seamless melt into coastal sky!)
        float fogAmt = smoothstep(680.0, 1780.0, camDist);
        col = mix(col, fogColor, fogAmt * 0.90);

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  // Optimized 72×72 grid (10,368 tris vs 64,800 tris!) — identical wave shading via ocean_normal.jpg
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(3800, 3800, 72, 72), bayWaterMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -0.35;
  group.add(ocean);

  // 1b. Animated Lacy Foam & Turbulence Wake Rings Around Every Bridge Pillar & Pylon Base!
  const foamRingUniforms = {
    time: { value: 0 },
    foamMap: { value: oceanFoamTex },
    tint: { value: new THREE.Color(0xeef4f6) }
  };
  const foamRingMat = new THREE.ShaderMaterial({
    uniforms: foamRingUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform sampler2D foamMap;
      uniform vec3 tint;
      varying vec2 vUv;
      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float r = length(c);
        float ring = smoothstep(0.26, 0.44, r) * (1.0 - smoothstep(0.62, 0.98, r));
        float ang = atan(c.y, c.x);
        float ripple = 0.72 + 0.28 * sin(r * 18.0 - time * 2.4 + ang * 2.0);
        vec2 fUv = c * 1.4 + vec2(time * 0.04, -time * 0.03);
        float lace = texture2D(foamMap, fUv).r;
        float a = ring * smoothstep(0.24, 0.76, lace * ripple) * 0.78;
        if (a < 0.02) discard;
        gl_FragColor = vec4(tint, a);
      }
    `
  });
  const bStations = getBridgeStations();
  const wakeMats = [];
  const wDummy = new THREE.Object3D();
  // Match bridge concrete piers (segs=240, i % 7 === 0, ±7.8m lateral)
  const pierSegs = 240;
  for (let i = 0; i < pierSegs; i += 7) {
    const s = bStations[Math.floor((i / pierSegs) * bStations.length) % bStations.length];
    for (const side of [-1, 1]) {
      wDummy.position.set(s.x + s.nx * side * 7.8, 0.06, s.z + s.nz * side * 7.8);
      wDummy.rotation.set(-Math.PI / 2, 0, i * 0.7 + side);
      wDummy.scale.set(9.2, 9.2, 1);
      wDummy.updateMatrix();
      wakeMats.push(wDummy.matrix.clone());
    }
  }
  // Larger turbulent wake collars around the 4 massive twin V-base pylon towers!
  for (const u of [0.048, 0.43, 0.71, 0.9]) {
    const s = bStations[Math.floor(u * bStations.length) % bStations.length];
    for (const side of [-1, 1]) {
      wDummy.position.set(s.x + s.nx * side * 14.2, 0.08, s.z + s.nz * side * 14.2);
      wDummy.rotation.set(-Math.PI / 2, 0, u * 12.0);
      wDummy.scale.set(17.5, 17.5, 1);
      wDummy.updateMatrix();
      wakeMats.push(wDummy.matrix.clone());
    }
  }
  const wakeGeo = new THREE.PlaneGeometry(1, 1);
  const wakeMesh = new THREE.InstancedMesh(wakeGeo, foamRingMat, wakeMats.length);
  wakeMats.forEach((m, idx) => wakeMesh.setMatrixAt(idx, m));
  wakeMesh.instanceMatrix.needsUpdate = true;
  group.add(wakeMesh);

  // 2. Concentric Maharashtra Western Ghats / Sahyadri Mountain Ranges + Peak Clouds!
  const westernGhats = buildWesternGhats(group, preset);

  // 3. Lush Coastal Mumbai Landmasses (West Worli Sea Face, North Bandra Reclamation, South Point, East Island)
  const westShore = buildSculptedIsland(380, 680, 22, 0x3b4248, 0x335432);
  westShore.position.set(-720, -0.4, -20);
  group.add(westShore);

  const northCape = buildSculptedIsland(640, 260, 48, 0x3c434c, 0x355234);
  northCape.position.set(10, -0.4, -770);
  group.add(northCape);

  const southPoint = buildSculptedIsland(340, 190, 26, 0x3a4046, 0x345032);
  southPoint.position.set(0, -0.4, 720);
  group.add(southPoint);

  const eastIsland = buildSculptedIsland(62, 72, 22, 0x3c434c, 0x3a523e);
  eastIsland.position.set(520, -0.5, 125);
  group.add(eastIsland);

  // 3. Dense Mid-Rise Metropolitan Background City Grid with realistic warm/cool night window lights!
  const cityBlockTex = makeUrbanBlockTex();
  const nightWinTex = makeNightWindowEmissiveTex();
  const blockMat = new THREE.MeshStandardMaterial({
    map: cityBlockTex,
    emissive: 0xffffff,
    emissiveMap: nightWinTex,
    emissiveIntensity: preset.id === 'night' ? 0.92 : preset.id === 'sunset' ? 0.14 : 0.0,
    roughness: 0.9,
    metalness: 0.04,
    envMapIntensity: 0.14
  });
  const cityFillMat = blockMat;
  const dummy = new THREE.Object3D();
  const blockMatrices = [];
  const beaconCoords = [];
  // Dense Worli / Lower Parel urban fabric
  for (let x = -980; x <= -430; x += 48) {
    for (let z = -520; z <= 520; z += 48) {
      if (Math.random() < 0.16) continue; // natural green park gaps!
      const h = 14 + Math.random() * (x < -560 ? 52 : 34);
      const bx = x + (Math.random() - 0.5) * 14;
      const bz = z + (Math.random() - 0.5) * 14;
      dummy.position.set(bx, h * 0.5 + 3, bz);
      dummy.rotation.set(0, (Math.random() - 0.5) * 0.25, 0);
      dummy.scale.set(22 + Math.random() * 14, h, 22 + Math.random() * 14);
      dummy.updateMatrix();
      blockMatrices.push(dummy.matrix.clone());
      if (h > 44) beaconCoords.push([bx, h + 4.2, bz]);
    }
  }
  // Dense Bandra Reclamation background fabric
  for (let x = -380; x <= 420; x += 52) {
    for (let z = -920; z <= -590; z += 50) {
      if (Math.random() < 0.18) continue;
      const h = 14 + Math.random() * 44;
      const bx = x + (Math.random() - 0.5) * 16;
      const bz = z + (Math.random() - 0.5) * 14;
      dummy.position.set(bx, h * 0.5 + 4, bz);
      dummy.rotation.set(0, (Math.random() - 0.5) * 0.2, 0);
      dummy.scale.set(24 + Math.random() * 14, h, 22 + Math.random() * 14);
      dummy.updateMatrix();
      blockMatrices.push(dummy.matrix.clone());
      if (h > 42) beaconCoords.push([bx, h + 5.2, bz]);
    }
  }
  const cityFill = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), blockMat, blockMatrices.length);
  blockMatrices.forEach((m, i) => cityFill.setMatrixAt(i, m));
  cityFill.instanceMatrix.needsUpdate = true;
  group.add(cityFill);

  // Crisp red rooftop aviation warning beacons across tall Mumbai skyline towers (night mode!)
  const cityBeaconMat = new THREE.MeshBasicMaterial({
    color: 0xff2828,
    transparent: true,
    opacity: preset.id === 'night' ? 0.95 : 0.0
  });
  if (beaconCoords.length) {
    const cbInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.95, 6, 6), cityBeaconMat, beaconCoords.length);
    beaconCoords.forEach(([x, y, z], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      cbInst.setMatrixAt(i, dummy.matrix);
    });
    cbInst.instanceMatrix.needsUpdate = true;
    group.add(cbInst);
  }

  // 4. Hero Blender Mumbai Skyline: Glass Skyscrapers + Balcony Residential Towers + Lush Green Trees!
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2b40 });
  const gltfLoader = new GLTFLoader();

  const glassTints = [0x1b344d, 0x8d7244, 0x253242, 0x3b596b, 0x566473, 0x223b4a]; // varied Mumbai steel blue, gold, charcoal, teal-slate!
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x353b45, roughness: 0.78, metalness: 0.25 });
  const podiumGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe4ad });
  gltfLoader.load('./models/mumbai_tower.glb', (gltf) => {
    const base = gltf.scene;
    for (let i = 0; i < 26; i++) {
      const z = -440 + i * 35 + (Math.random() - 0.5) * 14;
      const x = -490 - Math.random() * 250;
      const inst = base.clone(true);
      const sx = 0.78 + Math.random() * 0.7;
      const sy = 0.68 + Math.random() * (i > 5 && i < 19 ? 1.65 : 0.92);
      inst.scale.set(sx, sy, sx);
      inst.position.set(x, 6, z);
      inst.rotation.y = Math.random() * Math.PI * 2;
      const tint = glassTints[i % glassTints.length];
      inst.traverse((n) => {
        if (n.isMesh && n.material?.name === 'TowerGlass') {
          n.material = n.material.clone();
          n.material.color.setHex(tint);
        }
      });
      group.add(inst);
      // Distinct rooftop mechanical penthouse / AC structures & spires
      if (i % 2 === 0) {
        const ph = new THREE.Mesh(new THREE.BoxGeometry(sx * 9.5, 4.5 + (i % 3) * 2.2, sx * 8.5), roofMat);
        ph.position.set(x, 6 + sy * 98, z);
        group.add(ph);
      }
      if (sy > 1.25) {
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.55, 16, 6), roofMat);
        spire.position.set(x, 6 + sy * 102 + 8, z);
        group.add(spire);
        const b = new THREE.Mesh(new THREE.SphereGeometry(1.15, 6, 6), beaconMat);
        b.position.set(x, 6 + sy * 102 + 16, z);
        group.add(b);
      }
      // Subtle warm street-level lobby/podium lighting
      if (i % 3 === 0) {
        const lobby = new THREE.Mesh(new THREE.BoxGeometry(sx * 16, 1.4, sx * 14), podiumGlowMat);
        lobby.position.set(x, 7.6, z);
        group.add(lobby);
      }
    }
    // North Bandra Reclamation landmark towers
    for (let i = 0; i < 12; i++) {
      const inst = base.clone(true);
      const sy = 0.65 + Math.random() * 1.15;
      inst.scale.set(0.95, sy, 0.95);
      inst.position.set(-300 + i * 62, 8, -680 - Math.random() * 80);
      inst.rotation.y = Math.random() * Math.PI;
      group.add(inst);
    }
  }, undefined, () => {});

  // Distant tapered landmark glass skyscraper spires (Mint CC0) for richer skyline silhouette!
  gltfLoader.load('./models/mint_glass_tower.glb', (gltf) => {
    const base = gltf.scene;
    base.traverse((n) => {
      if (n.isMesh && n.material) {
        n.material.envMapIntensity = 0.55;
      }
    });
    const spireSpots = [
      [-740, -280, 1.35], [-790, -110, 1.55], [-730, 85, 1.4],
      [-760, 260, 1.25], [-120, -760, 1.32], [180, -750, 1.22]
    ];
    for (const [x, z, sc] of spireSpots) {
      const inst = base.clone(true);
      inst.scale.set(sc * 1.1, sc, sc * 1.1);
      inst.position.set(x, 6, z);
      inst.rotation.y = Math.random() * Math.PI * 2;
      group.add(inst);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.3, 6, 6), beaconMat);
      beacon.position.set(x, 6 + sc * 110 + 1.5, z);
      group.add(beacon);
    }
  }, undefined, () => {});

  const resTints = [0xe4dccb, 0xd8c6b2, 0xe8e4dc, 0xcfc4b8, 0xd4c2a8];
  gltfLoader.load('./models/mumbai_residential.glb', (gltf) => {
    const base = gltf.scene;
    for (let i = 0; i < 28; i++) {
      const onNorth = i >= 18;
      const x = onNorth ? (-300 + (i - 18) * 65) : (-440 - Math.random() * 260);
      const z = onNorth ? (-600 - Math.random() * 120) : (-440 + i * 48);
      const inst = base.clone(true);
      const sy = 0.72 + Math.random() * 1.15;
      inst.scale.set(0.85 + Math.random() * 0.45, sy, 0.85 + Math.random() * 0.45);
      inst.position.set(x, 5, z);
      inst.rotation.y = (Math.random() - 0.5) * 0.8;
      const tint = resTints[i % resTints.length];
      inst.traverse((n) => {
        if (n.isMesh && n.material?.name === 'ResWall') {
          n.material = n.material.clone();
          n.material.color.setHex(tint);
        }
      });
      group.add(inst);
    }
  }, undefined, () => {});

  // 5. Lush Green Park Canopy Trees + Coastal Coconut Palms + Tetrapod Breakwaters!
  gltfLoader.load('./models/mumbai_canopy_tree.glb', (gltf) => {
    const treeBase = gltf.scene;
    treeBase.traverse((n) => {
      if (n.isMesh && n.material?.name === 'RainTreeLeaves') {
        n.material.alphaTest = 0.35;
        n.material.transparent = false;
        n.material.side = THREE.DoubleSide;
        n.material.needsUpdate = true;
      }
    });
    for (let i = 0; i < 42; i++) {
      const onNorth = i >= 28;
      const x = onNorth ? (-260 + (i - 28) * 44) : (-395 - Math.random() * 140);
      const z = onNorth ? (-560 - Math.random() * 48) : (-420 + (i % 28) * 32);
      const ti = treeBase.clone(true);
      const s = 1.6 + Math.random() * 0.9;
      ti.scale.setScalar(s);
      ti.position.set(x, 3.0, z);
      ti.rotation.y = Math.random() * Math.PI * 2;
      group.add(ti);
    }
  }, undefined, () => {});

  gltfLoader.load('./models/mumbai_palm.glb', (gltf) => {
    const palmBase = gltf.scene;
    palmBase.traverse((n) => {
      if (n.isMesh && n.material?.name === 'PalmFrond') {
        n.material.alphaTest = 0.35;
        n.material.transparent = false;
        n.material.side = THREE.DoubleSide;
        n.material.needsUpdate = true;
      }
    });
    const spots = [
      [498, 95, 10], [542, 108, 12], [534, 148, 11], [502, 154, 9],
      [-378, -260, 4], [-380, -140, 4], [-376, -20, 4], [-378, 100, 4], [-380, 220, 4],
      [-90, -545, 5], [-15, -540, 5], [55, -548, 5], [130, -542, 5]
    ];
    for (const [px, pz, py] of spots) {
      const pInst = palmBase.clone(true);
      pInst.scale.setScalar(1.35 + Math.random() * 0.6);
      pInst.position.set(px, py, pz);
      pInst.rotation.y = Math.random() * Math.PI * 2;
      group.add(pInst);
    }
  }, undefined, () => {});

  gltfLoader.load('./models/sealink_tetrapod.glb', (gltf) => {
    const base = gltf.scene;
    const clusters = [
      { cx: 468, cz: 92, count: 14, spread: 24 },
      { cx: 468, cz: 158, count: 14, spread: 24 },
      { cx: -372, cz: -180, count: 16, spread: 48 },
      { cx: -372, cz: 120, count: 16, spread: 48 },
      { cx: 30, cz: -522, count: 18, spread: 64 }
    ];
    for (const cl of clusters) {
      for (let i = 0; i < cl.count; i++) {
        const inst = base.clone(true);
        inst.scale.setScalar(1.6 + Math.random() * 0.9);
        inst.position.set(cl.cx + (Math.random() - 0.5) * cl.spread, 0.35 + Math.random() * 1.4, cl.cz + (Math.random() - 0.5) * cl.spread);
        inst.rotation.set(Math.random() * 2, Math.random() * 6, Math.random() * 2);
        group.add(inst);
      }
    }
  }, undefined, () => {});

  // 6. Iconic East Harbor Lighthouse + Rotating Beam
  const lhGroup = new THREE.Group();
  lhGroup.position.set(518, 16, 125);
  const lhConcrete = new THREE.MeshStandardMaterial({ color: 0xd4dae2, roughness: 0.88 });
  const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.0, 12, 12), lhConcrete);
  lhBase.position.y = 6; lhGroup.add(lhBase);
  const lhStripe = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 8, 12), new THREE.MeshStandardMaterial({ color: 0xc93545, roughness: 0.72 }));
  lhStripe.position.y = 16; lhGroup.add(lhStripe);
  const lhTop = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.6, 7, 12), lhConcrete);
  lhTop.position.y = 23.5; lhGroup.add(lhTop);
  const lhCap = new THREE.Mesh(new THREE.ConeGeometry(2.8, 3.6, 12), new THREE.MeshStandardMaterial({ color: 0x1e2532, roughness: 0.45, metalness: 0.5 }));
  lhCap.position.y = 30.8; lhGroup.add(lhCap);
  const lhLantern = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 2.2, 10), new THREE.MeshBasicMaterial({ color: 0xffe4a0 }));
  lhLantern.position.y = 28.0; lhGroup.add(lhLantern);
  const lighthouseBeam = new THREE.Group();
  lighthouseBeam.position.y = 28.0;
  const beamGeo = new THREE.ConeGeometry(9.0, 96, 12, 1, true);
  beamGeo.translate(0, -48, 0); beamGeo.rotateZ(Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe6a3, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  lighthouseBeam.add(new THREE.Mesh(beamGeo, beamMat));
  const opp = new THREE.Mesh(beamGeo, beamMat); opp.rotation.y = Math.PI;
  lighthouseBeam.add(opp);
  lhGroup.add(lighthouseBeam);
  group.add(lhGroup);

  // 7. Coastal Promenade Walkway & Worli Sea Face Boulevard with Pedestrians + Mumbai Traffic!
  const promX = -352;
  const promDeck = new THREE.Mesh(
    new THREE.BoxGeometry(10, 1.2, 640),
    new THREE.MeshStandardMaterial({ color: 0xbcb6a8, roughness: 0.92 })
  );
  promDeck.position.set(promX, 2.6, 0);
  group.add(promDeck);
  const blvdRoad = new THREE.Mesh(
    new THREE.BoxGeometry(18, 0.9, 640),
    new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.88 })
  );
  blvdRoad.position.set(promX - 14, 2.65, 0);
  group.add(blvdRoad);

  // Articulated naturally-walking 3D pedestrians along the coastal promenade!
  const pedestrians = [];
  for (let i = 0; i < 24; i++) {
    const p = createRealisticPedestrian(i);
    const z = -260 + i * 22 + (Math.random() - 0.5) * 8;
    const x = promX + (Math.random() - 0.5) * 6.5;
    const dir = i % 2 === 0 ? 1 : -1;
    p.group.position.set(x, 3.2, z);
    p.group.rotation.y = dir > 0 ? 0 : Math.PI;
    group.add(p.group);
    pedestrians.push({ ...p, x, z, dir, speed: 1.35 + Math.random() * 0.75, phase: Math.random() * Math.PI * 2 });
  }

  // Authentic Mumbai Traffic cruising on the coastal Sea Face Boulevard (red BEST buses, autos, taxis!)
  const coastalTraffic = [];
  const loadTrafficModel = (path, laneOff, dir, speed, count) => {
    gltfLoader.load(path, (gltf) => {
      for (let i = 0; i < count; i++) {
        const inst = gltf.scene.clone(true);
        const z = -280 + i * (560 / count) + (Math.random() - 0.5) * 18;
        const x = promX - 14 + laneOff;
        inst.position.set(x, 3.12, z);
        inst.rotation.y = dir > 0 ? Math.PI : 0;
        group.add(inst);
        coastalTraffic.push({ mesh: inst, x, z, dir, speed });
      }
    }, undefined, () => {});
  };
  loadTrafficModel('./models/mumbai_bus.glb', -4.2, 1, 14, 3);
  loadTrafficModel('./models/mumbai_taxi.glb', 4.2, -1, 19, 5);
  loadTrafficModel('./models/mumbai_auto.glb', -4.2, 1, 12, 4);

  // 8. Mahim Bay Marine Vessels: Anchored Barges/Tugboats (Photo #3!), Sailboats, Ferries & Buoys!
  const boats = [];
  for (const cfg of [
    { cx: 50, cz: -40, rx: 110, rz: 150, speed: 0.08, phase: 0.4 },
    { cx: -60, cz: 100, rx: 95, rz: 130, speed: 0.06, phase: 2.1 },
    { cx: 520, cz: -140, rx: 90, rz: 120, speed: 0.07, phase: 4.0 },
    { cx: -280, cz: 180, rx: 70, rz: 110, speed: 0.055, phase: 1.5 }
  ]) {
    const b = buildSailboat(); group.add(b);
    boats.push({ mesh: b, ...cfg });
  }
  const barges = [];
  for (const [bx, bz, rot, col] of [
    [90, -140, 0.3, 0x2a455a], [150, -195, -0.5, 0x3b4852],
    [35, -220, 1.1, 0x52342c], [295, -135, -0.2, 0x264154],
    [255, 165, 0.8, 0x2f473e], [110, 120, -0.7, 0x4b3b30]
  ]) {
    const bg = buildHarborBarge(col, 0xd47b2e);
    bg.position.set(bx, 0, bz); bg.rotation.y = rot;
    bg.userData.phase = bx * 0.05;
    group.add(bg); barges.push(bg);
  }
  const ferries = [
    { mesh: buildHarborFerry(), x: -240, z: -420, dir: 1, speed: 10.5 },
    { mesh: buildHarborFerry(), x: 640, z: -260, dir: -1, speed: 9.0 }
  ];
  ferries[0].mesh.rotation.y = Math.PI / 2;
  ferries[1].mesh.rotation.y = Math.PI;
  ferries.forEach((f) => group.add(f.mesh));

  const buoys = [];
  for (const [i, [bx, bz, col]] of [
    [454, 15, 0xe03248], [456, 85, 0x22c46c], [456, 175, 0xe03248], [450, 240, 0x22c46c],
    [355, -24, 0x22c46c], [355, 290, 0xe03248], [-238, -100, 0xe03248], [-238, 100, 0x22c46c]
  ].entries()) {
    const bg = new THREE.Group(); bg.position.set(bx, 0.1, bz);
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.5, 2.6, 8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.65 }));
    hull.position.y = 0.7; bg.add(hull);
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.36, 6, 6), new THREE.MeshBasicMaterial({ color: col }));
    light.position.y = 2.35; bg.add(light);
    bg.userData.phase = i * 1.15;
    group.add(bg); buoys.push(bg);
  }

  // Rich instanced tropical flora (banyan/rain trees, shrubs, bougainvillea flowers, grass, boulders!)
  const flora = buildMumbaiFlora(group);
  // Expanded realistic Mumbai harbour fleet (fishing boats, speedboats, yachts, cargo ships, piers, seagulls, aircraft!)
  const marine = buildMumbaiMarine(group);

  return { group, bayWaterUniforms, foamRingUniforms, westernGhats, flora, marine, cityFillMat, cityBeaconMat, lighthouseBeam, boats, barges, ferries, buoys, pedestrians, coastalTraffic };
}

export function updateBridgeWorld(bw, timeSec, dt) {
  if (!bw) return;
  if (bw.bayWaterUniforms) bw.bayWaterUniforms.time.value = timeSec;
  if (bw.foamRingUniforms) bw.foamRingUniforms.time.value = timeSec;
  if (bw.westernGhats) updateWesternGhats(bw.westernGhats, timeSec);
  if (bw.flora) updateMumbaiFlora(bw.flora, timeSec);
  if (bw.marine) updateMumbaiMarine(bw.marine, timeSec);
  if (bw.lighthouseBeam) bw.lighthouseBeam.rotation.y = timeSec * 0.75;

  for (const b of bw.boats) {
    const a = timeSec * b.speed + b.phase;
    b.mesh.position.set(b.cx + Math.cos(a) * b.rx, -0.1 + Math.sin(timeSec * 1.6 + b.phase) * 0.25, b.cz + Math.sin(a) * b.rz);
    b.mesh.rotation.y = Math.atan2(-Math.sin(a) * b.rx, Math.cos(a) * b.rz);
    b.mesh.rotation.z = Math.sin(timeSec * 1.3 + b.phase) * 0.05;
  }
  for (const bg of bw.barges || []) {
    bg.position.y = Math.sin(timeSec * 1.2 + bg.userData.phase) * 0.22;
    bg.rotation.z = Math.sin(timeSec * 0.9 + bg.userData.phase) * 0.03;
  }
  for (let i = 0; i < bw.ferries.length; i++) {
    const f = bw.ferries[i];
    if (i === 0) { f.x += f.dir * f.speed * dt; if (f.x > 620) f.x = -620; }
    else { f.z += f.dir * f.speed * dt; if (f.z < -620) f.z = 620; }
    f.mesh.position.set(f.x, -0.15, f.z);
  }
  for (const b of bw.buoys) {
    b.position.y = 0.05 + Math.sin(timeSec * 1.9 + b.userData.phase) * 0.25;
    b.rotation.z = Math.sin(timeSec * 1.4 + b.userData.phase) * 0.09;
  }
  // Smooth natural walking animations for coastal promenade pedestrians!
  for (const p of bw.pedestrians || []) {
    p.z += p.dir * p.speed * dt;
    if (p.z > 290) { p.z = 290; p.dir = -1; p.group.rotation.y = Math.PI; }
    if (p.z < -290) { p.z = -290; p.dir = 1; p.group.rotation.y = 0; }
    p.group.position.z = p.z;
    const stride = Math.sin(timeSec * 5.2 + p.phase);
    p.lLeg.rotation.x = stride * 0.48;
    p.rLeg.rotation.x = -stride * 0.48;
    p.lArm.rotation.x = -stride * 0.36;
    p.rArm.rotation.x = stride * 0.36;
    p.body.position.y = Math.abs(stride) * 0.045;
  }
  // Smooth continuous Mumbai coastal boulevard traffic (buses, autos, taxis!)
  for (const v of bw.coastalTraffic || []) {
    v.z += v.dir * v.speed * dt;
    if (v.z > 300) v.z = -300;
    if (v.z < -300) v.z = 300;
    v.mesh.position.z = v.z;
  }
}
