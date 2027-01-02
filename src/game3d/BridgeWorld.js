import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { getBridgeStations, isNearRoadCorridor } from './CityBridge.js';
import { buildWesternGhats, updateWesternGhats } from './WesternGhats.js';
import { buildMumbaiFlora, updateMumbaiFlora } from './MumbaiFlora.js';
import { buildMumbaiMarine, updateMumbaiMarine } from './MumbaiMarine.js';
import { buildRoadsideLife, updateRoadsideLife } from './RoadsideLife.js';
import { createCrispCityMaterials } from './CityFacades.js';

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

        // Zero out wave crests underneath the dry City Mainland district (x < -28, z in [-525, 505])
        float inCityX = 1.0 - smoothstep(-32.0, 28.0, xz.x);
        float inCityZ = (1.0 - smoothstep(460.0, 520.0, abs(xz.y + 10.0)));
        float oceanMask = 1.0 - (inCityX * inCityZ);
        float distFade = (1.0 - smoothstep(900.0, 1800.0, length(xz))) * oceanMask;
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
        // Hard-clip ocean pixels underneath the raised dry City Mainland plateau (zero road flooding!)
        if (vPos.x < -30.0 && vPos.z > -522.0 && vPos.z < 502.0) discard;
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

  // 3. Solid paved City Mainland Plateau raised cleanly above high-tide sea level (zero ocean flooding!)
  const cityGroundMat = new THREE.MeshStandardMaterial({
    color: 0x262930,
    roughness: 0.94,
    metalness: 0.04,
    envMapIntensity: 0.16
  });
  const cityPlateau = new THREE.Mesh(new THREE.BoxGeometry(920, 6.0, 1020), cityGroundMat);
  cityPlateau.position.set(-490, -1.0, -10);
  cityPlateau.receiveShadow = true;
  group.add(cityPlateau);

  // Coastal concrete seawall rim along the east edge facing the Arabian Sea
  const seaWallMat = new THREE.MeshStandardMaterial({ color: 0x9b9484, roughness: 0.88, metalness: 0.05 });
  const eastSeawall = new THREE.Mesh(new THREE.BoxGeometry(4.5, 6.6, 1020), seaWallMat);
  eastSeawall.position.set(-30, -0.7, -10);
  group.add(eastSeawall);

  // Lush Coastal Mumbai Landmasses framing the outer bay
  const westShore = buildSculptedIsland(380, 680, 22, 0x3b4248, 0x335432);
  westShore.position.set(-990, -0.4, -20);
  group.add(westShore);

  // Solid interior city district sidewalk plaza (sits cleanly at y=2.00..2.22m, strictly INSIDE the road loop!)
  const plazaMat = new THREE.MeshStandardMaterial({ color: 0x353942, roughness: 0.9, metalness: 0.06 });
  const interiorPlaza = new THREE.Mesh(new THREE.BoxGeometry(408, 0.44, 588), plazaMat);
  interiorPlaza.position.set(-285, 2.00, 5); // X: -489..-81, Z: -289..+299 (zero road overlap!)
  interiorPlaza.receiveShadow = true;
  group.add(interiorPlaza);

  const northCape = buildSculptedIsland(640, 260, 48, 0x3c434c, 0x355234);
  northCape.position.set(10, -0.4, -770);
  group.add(northCape);

  const southPoint = buildSculptedIsland(340, 190, 26, 0x3a4046, 0x345032);
  southPoint.position.set(0, -0.4, 720);
  group.add(southPoint);

  const eastIsland = buildSculptedIsland(62, 72, 22, 0x3c434c, 0x3a523e);
  eastIsland.position.set(520, -0.5, 125);
  group.add(eastIsland);

  // 3. Dense Crisp PBR Metropolitan City Grid — 3 distinct 512×512 architectural styles
  //    (reflective glass curtain-wall, balcony coastal residential, terracotta commercial),
  //    gravel rooftops, grounded podium bases, stepped rooftop penthouses & parapet rims!
  const cityMats = createCrispCityMaterials(preset.id);
  const cityFillMat = cityMats.emissiveMats[0];
  const cityFillMats = cityMats.emissiveMats;
  const dummy = new THREE.Object3D();
  const famBoxes = [[], [], []];
  const podiumMats = [];
  const parapetMats = [];
  const penthouseMats = [];
  const beaconCoords = [];

  const pushCityBuilding = (bx, bz, w, d, h, baseY, yaw, familyIdx) => {
    // Main shaft sunk solidly into plateau (ZERO floating ever!)
    dummy.position.set(bx, h * 0.5 + baseY, bz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    famBoxes[familyIdx].push(dummy.matrix.clone());

    // Solid dark granite ground-floor podium & overhang cornice
    dummy.position.set(bx, baseY + 2.8, bz);
    dummy.scale.set(w + 1.8, 5.6, d + 1.8);
    dummy.updateMatrix();
    podiumMats.push(dummy.matrix.clone());

    // Crisp projecting rooftop parapet rim
    dummy.position.set(bx, baseY + h + 0.65, bz);
    dummy.scale.set(w + 0.9, 1.35, d + 0.9);
    dummy.updateMatrix();
    parapetMats.push(dummy.matrix.clone());

    // Rooftop mechanical penthouse / elevator core for authentic skyline silhouette!
    const phH = 3.8 + (familyIdx === 0 ? 3.2 : 1.6);
    dummy.position.set(bx, baseY + h + 0.6 + phH * 0.5, bz);
    dummy.scale.set(w * 0.44, phH, d * 0.44);
    dummy.updateMatrix();
    penthouseMats.push(dummy.matrix.clone());

    if (h > 44) beaconCoords.push([bx, baseY + h + phH + 1.4, bz]);
  };

  // (a) Central Interior City District (framed on all 4 sides by Sea Link, Coastal Hwy, Industrial & Main City!)
  for (let x = -468; x <= -104; x += 52) {
    for (let z = -268; z <= 278; z += 52) {
      if (Math.random() < 0.14) continue;
      const bx = x + (Math.random() - 0.5) * 10;
      const bz = z + (Math.random() - 0.5) * 10;
      if (isNearRoadCorridor(bx, bz, 30)) continue;
      const h = 18 + Math.random() * (z < -40 ? 48 : 34);
      const fam = z < -60 ? (Math.random() < 0.62 ? 0 : 1) : (Math.random() < 0.48 ? 1 : (Math.random() < 0.65 ? 2 : 0));
      pushCityBuilding(bx, bz, 22 + Math.random() * 12, 22 + Math.random() * 12, h, 0.6, (Math.random() - 0.5) * 0.12, fam);
    }
  }
  // (b) Solid outer west metropolitan skyline (strictly inside west plateau X: -920..-620!)
  for (let x = -920; x <= -624; x += 54) {
    for (let z = -470; z <= 450; z += 54) {
      if (Math.random() < 0.16) continue;
      const bx = x + (Math.random() - 0.5) * 12;
      const bz = z + (Math.random() - 0.5) * 12;
      if (isNearRoadCorridor(bx, bz, 32)) continue;
      const h = 18 + Math.random() * (x < -740 ? 54 : 38);
      const fam = Math.random() < 0.44 ? 0 : (Math.random() < 0.55 ? 1 : 2);
      pushCityBuilding(bx, bz, 24 + Math.random() * 12, 24 + Math.random() * 12, h, 0.6, (Math.random() - 0.5) * 0.2, fam);
    }
  }
  // (c) Bandra Reclamation north background fabric (sunk solidly into northCape!)
  for (let x = -280; x <= 280; x += 56) {
    for (let z = -840; z <= -660; z += 56) {
      if (Math.random() < 0.18) continue;
      const bx = x + (Math.random() - 0.5) * 12;
      const bz = z + (Math.random() - 0.5) * 12;
      if (isNearRoadCorridor(bx, bz, 36)) continue;
      const h = 16 + Math.random() * 42;
      const fam = Math.random() < 0.42 ? 0 : (Math.random() < 0.55 ? 1 : 2);
      pushCityBuilding(bx, bz, 24 + Math.random() * 12, 22 + Math.random() * 12, h, 0.2, (Math.random() - 0.5) * 0.18, fam);
    }
  }
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  famBoxes.forEach((mats, famIdx) => {
    if (!mats.length) return;
    const inst = new THREE.InstancedMesh(unitBoxGeo, cityMats.families[famIdx], mats.length);
    inst.receiveShadow = true;
    mats.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  });
  for (const list of [podiumMats, parapetMats, penthouseMats]) {
    if (!list.length) continue;
    const trimInst = new THREE.InstancedMesh(unitBoxGeo, cityMats.trimMat, list.length);
    trimInst.receiveShadow = true;
    list.forEach((m, i) => trimInst.setMatrixAt(i, m));
    trimInst.instanceMatrix.needsUpdate = true;
    group.add(trimInst);
  }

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

  // 4. Hero Blender Mumbai Skyline: 100% Solid, Complete, Grounded Towers & Residential Blocks!
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2b40 });
  const gltfLoader = new GLTFLoader();

  const glassTints = [0x1b344d, 0x8d7244, 0x253242, 0x3b596b, 0x566473, 0x223b4a];
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x353b45, roughness: 0.78, metalness: 0.25 });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x2b303a, roughness: 0.88, metalness: 0.12 });
  const podiumGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe4ad });

  const addSolidTowerBase = (x, z, w, d, topY = 2.15) => {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w, 2.8, d), baseMat);
    plinth.position.set(x, topY - 1.4, z);
    plinth.receiveShadow = true;
    group.add(plinth);
  };

  const boostBuildingSharpness = (root) => {
    root.traverse((n) => {
      if (!n.isMesh || !n.material) return;
      const mats = Array.isArray(n.material) ? n.material : [n.material];
      for (const m of mats) {
        for (const key of ['map', 'normalMap', 'roughnessMap', 'emissiveMap']) {
          if (m[key]) {
            m[key].anisotropy = 8;
            m[key].minFilter = THREE.LinearMipmapLinearFilter;
          }
        }
        if (m.isMeshStandardMaterial) m.envMapIntensity = Math.max(m.envMapIntensity || 0, 0.55);
      }
    });
  };

  gltfLoader.load('./models/mumbai_tower.glb', (gltf) => {
    const base = gltf.scene;
    boostBuildingSharpness(base);
    const spots = [
      // Framing inside Main City / Coastal Highway / Industrial loop
      [-150, -180], [-290, -210], [-420, -170], [-160, 40], [-305, 80], [-420, 140], [-195, 220], [-360, 235],
      // Framing West Waterfront skyline
      [-645, -360], [-720, -250], [-655, -120], [-735, 10], [-660, 130], [-740, 250], [-670, 360],
      [-830, -320], [-850, -160], [-835, 0], [-855, 160], [-825, 310]
    ];
    spots.forEach(([x, z], i) => {
      if (isNearRoadCorridor(x, z, 36)) return;
      const inst = base.clone(true);
      const sx = 0.78 + (i % 4) * 0.14;
      const sy = 0.72 + (i % 5) * 0.24;
      inst.scale.set(sx, sy, sx);
      inst.position.set(x, 1.90, z); // grounded firmly inside y=2.0m plateau!
      inst.rotation.y = (i * 1.1) % (Math.PI * 2);
      const tint = glassTints[i % glassTints.length];
      inst.traverse((n) => {
        if (n.isMesh && n.material?.name === 'TowerGlass') {
          n.material = n.material.clone();
          n.material.color.setHex(tint);
        }
      });
      group.add(inst);
      addSolidTowerBase(x, z, sx * 30, sx * 30, 2.25);
      if (i % 2 === 0) {
        const ph = new THREE.Mesh(new THREE.BoxGeometry(sx * 9.5, 4.5 + (i % 3) * 2.2, sx * 8.5), roofMat);
        ph.position.set(x, 1.90 + sy * 98, z);
        group.add(ph);
      }
      if (sy > 1.15) {
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.55, 16, 6), roofMat);
        spire.position.set(x, 1.90 + sy * 102 + 8, z);
        group.add(spire);
        const b = new THREE.Mesh(new THREE.SphereGeometry(1.15, 6, 6), beaconMat);
        b.position.set(x, 1.90 + sy * 102 + 16, z);
        group.add(b);
      }
      if (i % 3 === 0) {
        const lobby = new THREE.Mesh(new THREE.BoxGeometry(sx * 16, 1.4, sx * 14), podiumGlowMat);
        lobby.position.set(x, 3.0, z);
        group.add(lobby);
      }
    });
    // North Bandra Reclamation landmark towers (grounded firmly on north headland!)
    for (let i = 0; i < 10; i++) {
      const tx = -240 + i * 56;
      const tz = -700 - (i % 2) * 55;
      if (isNearRoadCorridor(tx, tz, 40)) continue;
      const inst = base.clone(true);
      const sy = 0.65 + (i % 4) * 0.28;
      inst.scale.set(0.95, sy, 0.95);
      inst.position.set(tx, 1.6, tz);
      inst.rotation.y = i * 0.6;
      group.add(inst);
      addSolidTowerBase(tx, tz, 29, 29, 2.8);
    }
  }, undefined, () => {});

  // Distant tapered landmark glass skyscraper spires (Mint CC0) grounded firmly with solid bases!
  gltfLoader.load('./models/mint_glass_tower.glb', (gltf) => {
    const base = gltf.scene;
    base.traverse((n) => {
      if (n.isMesh && n.material) {
        n.material.envMapIntensity = 0.55;
      }
    });
    const spireSpots = [
      [-260, -80, 1.18], [-390, -25, 1.28], [-780, -260, 1.35],
      [-860, -90, 1.52], [-790, 105, 1.4], [-850, 260, 1.25],
      [-110, -760, 1.32], [150, -750, 1.22]
    ];
    for (const [x, z, sc] of spireSpots) {
      if (isNearRoadCorridor(x, z, 36)) continue;
      const inst = base.clone(true);
      inst.scale.set(sc * 1.1, sc, sc * 1.1);
      inst.position.set(x, 1.85, z);
      inst.rotation.y = Math.random() * Math.PI * 2;
      group.add(inst);
      addSolidTowerBase(x, z, sc * 31, sc * 31, 2.25);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.3, 6, 6), beaconMat);
      beacon.position.set(x, 1.85 + sc * 110 + 1.5, z);
      group.add(beacon);
    }
  }, undefined, () => {});

  const resTints = [0xe4dccb, 0xd8c6b2, 0xe8e4dc, 0xcfc4b8, 0xd4c2a8];
  gltfLoader.load('./models/mumbai_residential.glb', (gltf) => {
    const base = gltf.scene;
    boostBuildingSharpness(base);
    const resSpots = [
      [-130, -80], [-220, -140], [-360, -120], [-240, 10], [-380, 60], [-140, 150], [-290, 190], [-435, 60],
      [-650, -280], [-700, -180], [-650, -30], [-705, 70], [-650, 210], [-715, 310],
      [-210, -680], [-110, -710], [10, -695], [110, -720], [210, -685]
    ];
    resSpots.forEach(([x, z], i) => {
      if (isNearRoadCorridor(x, z, 34)) return;
      const inst = base.clone(true);
      const sy = 0.72 + (i % 4) * 0.22;
      const sx = 0.9 + (i % 3) * 0.16;
      inst.scale.set(sx, sy, sx);
      inst.position.set(x, 1.85, z); // grounded cleanly inside plateau!
      inst.rotation.y = (i * 0.7) % (Math.PI * 2);
      const tint = resTints[i % resTints.length];
      inst.traverse((n) => {
        if (n.isMesh && n.material?.name === 'ResWall') {
          n.material = n.material.clone();
          n.material.color.setHex(tint);
        }
      });
      group.add(inst);
      addSolidTowerBase(x, z, sx * 24, sx * 22, 2.2);
    });
  }, undefined, () => {});

  // 4b. Reconstructed Blender 5.3.1 Hero City Architecture (palm_city_reconstructed.blend)
  // Every building has a built-in -1.6m solid foundation, real balconies/pilasters/storefronts/loading docks, & strict road clearance!
  const loadDistrictAsset = (url, placements, defaultGroundY = 2.0) => {
    gltfLoader.load(url, (gltf) => {
      const base = gltf.scene;
      boostBuildingSharpness(base);
      base.traverse((n) => {
        if (n.isMesh) {
          n.castShadow = false;
          n.receiveShadow = true;
          if (n.material && n.material.isMeshStandardMaterial) {
            n.material.envMapIntensity = 0.58;
          }
        }
      });
      for (const [x, z, rotY, sx, sy, sz, gy] of placements) {
        if (isNearRoadCorridor(x, z, 30)) continue;
        const inst = base.clone(true);
        inst.position.set(x, gy ?? defaultGroundY, z);
        inst.rotation.y = rotY;
        inst.scale.set(sx, sy, sz);
        group.add(inst);
      }
    }, undefined, () => {});
  };

  // Modern stepped glass skyscrapers with mullions, sky-lobby, canopy & crown beacon
  loadDistrictAsset('./models/palm_glass_skyscraper.glb', [
    [-210, -220, 0, 1.05, 1.0, 1.05], [-345, -245, Math.PI, 1.15, 1.18, 1.1],
    [-225, -45, Math.PI * 0.5, 0.98, 0.92, 0.98], [-395, -90, -Math.PI * 0.5, 1.08, 1.06, 1.08],
    [-165, 145, Math.PI, 0.95, 0.88, 0.95], [-660, -200, Math.PI * 0.5, 1.12, 1.24, 1.1],
    [-675, 45, Math.PI * 0.5, 1.05, 1.08, 1.05], [-745, -80, 0, 1.22, 1.32, 1.18]
  ], 2.0);

  // Luxury coastal residential towers with real 3D projecting balconies & glass railings
  loadDistrictAsset('./models/palm_luxury_residential.glb', [
    [-135, -140, Math.PI * 0.5, 1.0, 0.95, 1.0], [-145, -10, Math.PI * 0.5, 1.05, 1.08, 1.05],
    [-145, 225, Math.PI * 0.5, 1.0, 0.86, 1.0], [-305, 15, 0, 1.02, 1.02, 1.02],
    [-315, 185, Math.PI, 1.08, 0.96, 1.05], [-635, -310, Math.PI * 0.5, 1.05, 1.12, 1.05],
    [-645, 180, Math.PI * 0.5, 1.0, 0.98, 1.0], [-655, 310, Math.PI * 0.5, 1.05, 1.06, 1.05]
  ], 2.0);

  // Mid-rise commercial hotels & retail complexes with ground-floor glass storefronts
  loadDistrictAsset('./models/palm_commercial_hotel.glb', [
    [-250, -145, 0, 1.0, 1.0, 1.0], [-255, 105, Math.PI, 1.08, 1.05, 1.05],
    [-140, 80, Math.PI * 0.5, 0.96, 0.95, 0.96], [-415, 210, Math.PI, 1.04, 1.02, 1.02],
    [-405, -210, 0, 1.0, 1.1, 1.0], [-640, -65, Math.PI * 0.5, 1.05, 1.0, 1.05]
  ], 2.0);

  // Industrial District logistics warehouses with recessed loading bays, canopies & safety bollards
  loadDistrictAsset('./models/palm_industrial_warehouse.glb', [
    [-465, 165, Math.PI * 0.5, 1.0, 1.0, 1.0], [-465, 70, Math.PI * 0.5, 1.05, 1.0, 1.0],
    [-465, -30, Math.PI * 0.5, 1.0, 1.08, 1.0], [-465, -135, Math.PI * 0.5, 1.05, 1.0, 1.0],
    [-635, 115, -Math.PI * 0.5, 1.1, 1.05, 1.05], [-635, 10, -Math.PI * 0.5, 1.05, 1.0, 1.0],
    [-635, -110, -Math.PI * 0.5, 1.1, 1.08, 1.05]
  ], 2.0);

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
    for (let i = 0; i < 36; i++) {
      const onNorth = i >= 22;
      const x = onNorth ? (-260 + (i - 22) * 34) : (-48 + (Math.random() - 0.5) * 14);
      const z = onNorth ? (-565 - Math.random() * 40) : (-310 + (i % 22) * 30);
      if (isNearRoadCorridor(x, z, 20)) continue;
      const ti = treeBase.clone(true);
      const s = 1.5 + Math.random() * 0.8;
      ti.scale.setScalar(s);
      ti.position.set(x, onNorth ? 2.7 : 1.98, z);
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
      [498, 95, 6.2], [542, 108, 6.4], [534, 148, 6.3], [502, 154, 6.2],
      [-42, -250, 1.96], [-44, -135, 1.96], [-40, -15, 1.96], [-43, 105, 1.96], [-42, 220, 1.96],
      [-90, -552, 2.7], [-15, -548, 2.7], [55, -556, 2.7], [130, -550, 2.7]
    ];
    for (const [px, pz, py] of spots) {
      if (isNearRoadCorridor(px, pz, 18)) continue;
      const pInst = palmBase.clone(true);
      pInst.scale.setScalar(1.3 + Math.random() * 0.55);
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
      { cx: -24, cz: -180, count: 16, spread: 48 },
      { cx: -24, cz: 160, count: 16, spread: 48 },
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
  const lhLantern = new THREE.Mesh(
    new THREE.CylinderGeometry(1.55, 1.55, 2.3, 14),
    new THREE.MeshBasicMaterial({ color: 0xfff3d4 })
  );
  lhLantern.position.y = 28.0;
  lhGroup.add(lhLantern);

  // Subtle steel glazing mullions & gallery railing around the lantern house
  const lhGlassRing = new THREE.Mesh(
    new THREE.CylinderGeometry(1.92, 1.92, 2.55, 8, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x1c2430, roughness: 0.45, metalness: 0.72, wireframe: true })
  );
  lhGlassRing.position.y = 28.0;
  lhGroup.add(lhGlassRing);

  const lhGallery = new THREE.Mesh(
    new THREE.TorusGeometry(2.85, 0.14, 6, 18),
    new THREE.MeshStandardMaterial({ color: 0xc93545, roughness: 0.65, metalness: 0.3 })
  );
  lhGallery.rotation.x = Math.PI / 2;
  lhGallery.position.y = 27.1;
  lhGroup.add(lhGallery);

  // Volumetric soft-edged Fresnel lighthouse beam (zero hard cone edges or flat cutoff!)
  const makeLighthouseGlowTex = () => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0.0, 'rgba(255, 250, 232, 1.0)');
    g.addColorStop(0.18, 'rgba(255, 236, 178, 0.78)');
    g.addColorStop(0.45, 'rgba(255, 214, 132, 0.24)');
    g.addColorStop(0.76, 'rgba(255, 200, 110, 0.05)');
    g.addColorStop(1.0, 'rgba(255, 195, 100, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const lhInitIntensity = preset.id === 'night' ? 0.56 : preset.id === 'sunset' ? 0.34 : 0.10;
  const lighthouseBeamUniforms = {
    time: { value: 0 },
    intensity: { value: lhInitIntensity },
    colorCore: { value: new THREE.Color(0xfff4d6) },
    colorEdge: { value: new THREE.Color(0xffd280) }
  };

  const makeBeamMat = () => new THREE.ShaderMaterial({
    uniforms: lighthouseBeamUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform float intensity;
      uniform vec3 colorCore;
      uniform vec3 colorEdge;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;

      void main() {
        // vUv.y: 0.0 at Fresnel lens -> 1.0 at far mist tail
        float d = clamp(vUv.y, 0.0, 1.0);

        // Soft volumetric edge fade dissolves the silhouette from every angle (no sharp cone!)
        float ndv = abs(dot(normalize(vWorldNormal), normalize(vViewDir)));
        float edgeFade = pow(ndv, 2.75);

        // Gentle fade right at lens lip + exponential atmospheric sea-mist dissipation to zero
        float startFade = smoothstep(0.0, 0.055, d);
        float lenFade = exp(-d * 3.15) * (1.0 - smoothstep(0.68, 1.0, d));

        // Subtle drifting coastal haze / mist scatter inside the light shaft
        float mist = 0.86 + 0.14 * sin(d * 18.0 - time * 1.15 + vUv.x * 12.566);

        float alpha = edgeFade * startFade * lenFade * mist * intensity;
        if (alpha < 0.002) discard;

        vec3 col = mix(colorCore, colorEdge, smoothstep(0.0, 0.72, d));
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `
  });

  const lighthouseBeam = new THREE.Group();
  lighthouseBeam.position.y = 28.0;

  // Dual opposing smoothly rounded volumetric light shafts + wide faint atmospheric scatter sheath
  const buildBeamArm = (yaw, topR, botR, len, tiltZ) => {
    const geo = new THREE.CylinderGeometry(topR, botR, len, 32, 1, true);
    geo.translate(0, len * 0.5, 0);
    geo.rotateZ(-Math.PI / 2 - tiltZ);
    const mesh = new THREE.Mesh(geo, makeBeamMat());
    mesh.rotation.y = yaw;
    mesh.renderOrder = 5;
    return mesh;
  };
  // Focused core shaft (narrow lens -> soft widening haze)
  lighthouseBeam.add(buildBeamArm(0, 17.5, 0.62, 185, 0.032));
  lighthouseBeam.add(buildBeamArm(Math.PI, 17.5, 0.62, 185, 0.032));
  // Subtle secondary wider atmospheric mist scatter envelope around the same axis
  const scatterMat = makeBeamMat();
  scatterMat.uniforms = {
    time: lighthouseBeamUniforms.time,
    intensity: { value: lhInitIntensity * 0.34 },
    colorCore: lighthouseBeamUniforms.colorCore,
    colorEdge: lighthouseBeamUniforms.colorEdge
  };
  const scatterGeoA = new THREE.CylinderGeometry(32, 1.35, 195, 28, 1, true);
  scatterGeoA.translate(0, 97.5, 0);
  scatterGeoA.rotateZ(-Math.PI / 2 - 0.032);
  const scatterA = new THREE.Mesh(scatterGeoA, scatterMat);
  const scatterB = new THREE.Mesh(scatterGeoA, scatterMat);
  scatterB.rotation.y = Math.PI;
  lighthouseBeam.add(scatterA, scatterB);
  lhGroup.add(lighthouseBeam);

  // Soft glowing Fresnel lens atmospheric halo sprite (zero hard circle edges!)
  const haloTex = makeLighthouseGlowTex();
  const lighthouseHaloMat = new THREE.SpriteMaterial({
    map: haloTex,
    color: 0xffecc2,
    transparent: true,
    opacity: preset.id === 'night' ? 0.92 : preset.id === 'sunset' ? 0.72 : 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const lighthouseHalo = new THREE.Sprite(lighthouseHaloMat);
  lighthouseHalo.position.set(0, 28.0, 0);
  lighthouseHalo.scale.set(22, 22, 1);
  lhGroup.add(lighthouseHalo);

  group.add(lhGroup);

  // 7. Coastal Promenade Walkway & Marine Drive overlooking the Sea Link (cleanly seated at y=2.0m!)
  const promX = -46;
  const promDeck = new THREE.Mesh(
    new THREE.BoxGeometry(10, 0.5, 580),
    new THREE.MeshStandardMaterial({ color: 0xbcb6a8, roughness: 0.92 })
  );
  promDeck.position.set(promX, 2.02, 0);
  group.add(promDeck);
  const blvdRoad = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.4, 580),
    new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.88 })
  );
  blvdRoad.position.set(promX - 13, 2.0, 0);
  group.add(blvdRoad);

  // Articulated naturally-walking 3D pedestrians grounded squarely on the coastal promenade!
  const pedestrians = [];
  for (let i = 0; i < 20; i++) {
    const p = createRealisticPedestrian(i);
    const z = -260 + i * 26 + (Math.random() - 0.5) * 8;
    const x = promX + (Math.random() - 0.5) * 6.0;
    const dir = i % 2 === 0 ? 1 : -1;
    p.group.position.set(x, 2.28, z);
    p.group.rotation.y = dir > 0 ? 0 : Math.PI;
    group.add(p.group);
    pedestrians.push({ ...p, x, z, dir, speed: 1.35 + Math.random() * 0.75, phase: Math.random() * Math.PI * 2 });
  }

  // Authentic Mumbai Traffic cruising on the coastal Sea Face Boulevard (grounded at y=2.2m!)
  const coastalTraffic = [];
  const loadTrafficModel = (path, laneOff, dir, speed, count) => {
    gltfLoader.load(path, (gltf) => {
      for (let i = 0; i < count; i++) {
        const inst = gltf.scene.clone(true);
        const z = -260 + i * (520 / count) + (Math.random() - 0.5) * 18;
        const x = promX - 13 + laneOff;
        inst.position.set(x, 2.22, z);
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
  // Rich roadside street life along BOTH sides of Coastal Hwy, City Entry, Industrial District & Main City!
  const roadsideLife = buildRoadsideLife(group, preset);

  const lighthouse = {
    beam: lighthouseBeam,
    uniforms: lighthouseBeamUniforms,
    scatterIntensity: scatterMat.uniforms.intensity,
    halo: lighthouseHalo,
    haloMat: lighthouseHaloMat
  };

  return { group, bayWaterUniforms, foamRingUniforms, westernGhats, flora, marine, roadsideLife, cityFillMat, cityFillMats, cityBeaconMat, lighthouseBeam, lighthouse, boats, barges, ferries, buoys, pedestrians, coastalTraffic };
}

export function setLighthouseLighting(bw, presetId) {
  const lh = bw?.lighthouse;
  if (!lh) return;
  const base = presetId === 'night' ? 0.56 : presetId === 'sunset' ? 0.34 : 0.10;
  lh.uniforms.intensity.value = base;
  lh.scatterIntensity.value = base * 0.34;
  lh.haloMat.opacity = presetId === 'night' ? 0.92 : presetId === 'sunset' ? 0.72 : 0.35;
}

export function updateBridgeWorld(bw, timeSec, dt) {
  if (!bw) return;
  if (bw.bayWaterUniforms) bw.bayWaterUniforms.time.value = timeSec;
  if (bw.foamRingUniforms) bw.foamRingUniforms.time.value = timeSec;
  if (bw.westernGhats) updateWesternGhats(bw.westernGhats, timeSec);
  if (bw.flora) updateMumbaiFlora(bw.flora, timeSec);
  if (bw.marine) updateMumbaiMarine(bw.marine, timeSec);
  if (bw.roadsideLife) updateRoadsideLife(bw.roadsideLife, timeSec, dt);
  if (bw.lighthouseBeam) bw.lighthouseBeam.rotation.y = timeSec * 0.62;
  if (bw.lighthouse) {
    bw.lighthouse.uniforms.time.value = timeSec;
    const gleam = 1.0 + 0.18 * Math.pow(Math.abs(Math.sin(timeSec * 0.62)), 6.0);
    bw.lighthouse.halo.scale.set(22 * gleam, 22 * gleam, 1);
  }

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
