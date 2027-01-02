import * as THREE from 'three';
import { buildNFSRaceTrackFX, updateNFSRaceTrackFX } from './RaceTrackFX.js';
import { BRIDGE_CITY_WAYPOINTS } from './RaceFXPlus.js';
import {
  createCityMaterialLibrary,
  addRealBuilding,
  buildStreetLevelProps
} from './RealCityBuildings.js';
import { makePBRAsphaltMaps, getFeatheredPalmTexture } from './PostFX2026.js';
import { buildCityBridge } from './CityBridge.js';
import { buildBridgeWorld, updateBridgeWorld, setLighthouseLighting } from './BridgeWorld.js';
import { setRoadsideLifeLighting } from './RoadsideLife.js';
import { buildInstancedStreetLife, buildWetRoadReflector } from './StreetCinemaFX.js';

let cachedFrondGeo = null;
let cachedFrondMat = null;
let cachedTrunkMat = null;

export const WORLD_HALF = 520;
export const BLOCK_SIZE = 104; // Distance between road centers
export const ROAD_WIDTH = 28;
export const SIDEWALK_WIDTH = 6;
export const OCEAN_X = 240; // East of this is beach & ocean

export const TIME_PRESETS = {
  sunset: {
    id: 'sunset',
    label: 'GOLDEN DUSK',
    skyTop: 0x1b2f66,       // deep twilight sapphire-indigo zenith
    skyMid: 0x76587e,       // natural dusty violet-mauve transition
    skyHorizon: 0xf4a068,   // luminous warm golden-apricot coastal horizon
    sunColor: 0xffcfa0,     // natural golden-hour sun disc & sheen
    sunDir: new THREE.Vector3(-0.82, 0.16, -0.45).normalize(),
    fogColor: 0x9e7d78,     // soft atmospheric rose-amber coastal mist
    fogDensity: 0.00056,
    ambientColor: 0xc29fa0,
    ambientIntensity: 0.54,
    hemiSky: 0x8f7ab0,
    hemiGround: 0x3b3536,
    hemiIntensity: 0.78,
    dirColor: 0xffc88c,
    dirIntensity: 2.05,
    lampGlow: 0.76,         // streetlights gracefully coming alive at dusk!
    windowGlow: 0.58,       // warm skyline windows beginning to glow!
    waterColor: 0x1b4662,
    waterDeep: 0x0b1d36,
    roadRoughness: 0.78,
    roadMetalness: 0.08
  },
  night: {
    id: 'night',
    label: 'NIGHT DRIVE',
    skyTop: 0x030817,
    skyMid: 0x091836,
    skyHorizon: 0x1b3054,
    sunColor: 0xc6ddff,
    sunDir: new THREE.Vector3(-0.55, 0.42, -0.48).normalize(),
    fogColor: 0x081326,
    fogDensity: 0.00068,
    ambientColor: 0x244070,
    ambientIntensity: 0.40,
    hemiSky: 0x4278cc,
    hemiGround: 0x0c1424,
    hemiIntensity: 0.68,
    dirColor: 0x9cc0f2,
    dirIntensity: 1.22,
    lampGlow: 1.22,
    windowGlow: 1.15,
    waterColor: 0x071e3a,
    waterDeep: 0x020a18,
    roadRoughness: 0.68,
    roadMetalness: 0.10
  },
  day: {
    id: 'day',
    label: 'COASTAL DAY',
    skyTop: 0x0f5cc4,
    skyMid: 0x59a6e8,
    skyHorizon: 0xd8effc,
    sunColor: 0xfff6e2,
    sunDir: new THREE.Vector3(0.45, 0.76, -0.35).normalize(),
    fogColor: 0x9fd2f0,
    fogDensity: 0.00050,
    ambientColor: 0xddeeff,
    ambientIntensity: 0.60,
    hemiSky: 0x8ecaff,
    hemiGround: 0x4f4b44,
    hemiIntensity: 0.80,
    dirColor: 0xfff4de,
    dirIntensity: 1.98,
    lampGlow: 0.04,
    windowGlow: 0.03,
    waterColor: 0x0b6c94,
    waterDeep: 0x052e4f,
    roadRoughness: 0.90,
    roadMetalness: 0.03
  }
};

function makeGlowPoolTexture(colorHex) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, colorHex + 'cc');
  g.addColorStop(0.5, colorHex + '44');
  g.addColorStop(1, colorHex + '00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function makeNeonSignTexture(text, colorHex) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#120b1e';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 248, 56);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = colorHex;
  ctx.shadowBlur = 14;
  ctx.fillStyle = colorHex;
  ctx.fillText(text, 128, 34);
  return new THREE.CanvasTexture(c);
}

function makeSandTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e7c697';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,245,215,0.35)' : 'rgba(190,145,95,0.28)';
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 28);
  return tex;
}

export class CityBuilder {
  static build(scene, initialTime = 'sunset') {
    const preset = TIME_PRESETS[initialTime] || TIME_PRESETS.sunset;
    scene.fog = new THREE.FogExp2(preset.fogColor, preset.fogDensity);

    // 1. Lighting Rig
    const ambientLight = new THREE.AmbientLight(preset.ambientColor, preset.ambientIntensity);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(preset.hemiSky, preset.hemiGround, preset.hemiIntensity);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(preset.dirColor, preset.dirIntensity);
    sunLight.position.copy(preset.sunDir).multiplyScalar(320);
    sunLight.castShadow = true;
    const isMobileGPU = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '') || window.innerWidth < 720;
    const shadowSize = isMobileGPU ? 1024 : 2048;
    sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    sunLight.shadow.camera.near = 20;
    sunLight.shadow.camera.far = 750;
    const s = 115;
    sunLight.shadow.camera.left = -s;
    sunLight.shadow.camera.right = s;
    sunLight.shadow.camera.top = s;
    sunLight.shadow.camera.bottom = -s;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.04;
    scene.add(sunLight);
    scene.add(sunLight.target);

    // 2. Photographic Volumetric Sky Dome Shader (drifting clouds + Rayleigh haze + night stars!)
    const skyUniforms = {
      time: { value: 0 },
      isNight: { value: initialTime === 'night' ? 1.0 : 0.0 },
      topColor: { value: new THREE.Color(preset.skyTop) },
      midColor: { value: new THREE.Color(preset.skyMid) },
      horizonColor: { value: new THREE.Color(preset.skyHorizon) },
      sunColor: { value: new THREE.Color(preset.sunColor) },
      sunDir: { value: preset.sunDir.clone() }
    };
    const skyMat = new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float time;
        uniform float isNight;
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 sunColor;
        uniform vec3 sunDir;
        varying vec3 vWorldDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p *= 2.06;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.24, h));
          col = mix(col, topColor, smoothstep(0.22, 0.82, h));

          // Soft atmospheric Mie scattering, golden-hour horizon rim & solar/moon disc!
          float sunDot = max(dot(dir, normalize(sunDir)), 0.0);
          float halo = pow(sunDot, 8.0) * (isNight > 0.5 ? 0.34 : 0.52) + pow(sunDot, 48.0) * 0.38;
          float disc = smoothstep(0.9968, 0.9988, sunDot) * (isNight > 0.5 ? 1.15 : 1.55);
          float duskRim = (1.0 - smoothstep(0.0, 0.16, h)) * pow(sunDot, 2.5) * (isNight > 0.5 ? 0.08 : 0.34);
          col += sunColor * (halo + disc + duskRim);

          // Procedural drifting volumetric cloud deck lit warmly underneath at sunset
          if (dir.y > 0.04) {
            vec2 cuv = dir.xz / (dir.y + 0.18) * 1.45 + vec2(time * 0.008, time * 0.004);
            float cl = fbm(cuv);
            float mask = smoothstep(0.44, 0.76, cl) * smoothstep(0.04, 0.22, dir.y) * (1.0 - smoothstep(0.72, 0.98, dir.y));
            vec3 cloudShade = mix(midColor * 0.88, sunColor * 1.18, pow(sunDot, 1.8) * 0.78 + 0.22);
            col = mix(col, cloudShade, mask * (isNight > 0.5 ? 0.30 : 0.68));
          }

          // Subtle crisp starfield visible in Night mode
          if (isNight > 0.1 && dir.y > 0.12) {
            vec2 sp = floor(dir.xz / (dir.y + 0.05) * 260.0);
            float st = hash(sp);
            float twinkle = 0.65 + 0.35 * sin(time * 2.2 + st * 40.0);
            if (st > 0.993) col += vec3(0.85, 0.92, 1.0) * twinkle * smoothstep(0.12, 0.45, dir.y) * isNight;
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(2050, 32, 20), skyMat);
    scene.add(skyDome);

    // 3. Flat Biome Ground & Sandy Ocean Beach (hidden in pure Open-Ocean Bridge View!)
    const legacyGroundGroup = new THREE.Group();
    scene.add(legacyGroundGroup);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(1600, 1600),
      new THREE.MeshStandardMaterial({ color: 0x3a3b42, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(-200, -0.08, 0);
    ground.receiveShadow = true;
    legacyGroundGroup.add(ground);

    const beachGroup = new THREE.Group();
    scene.add(beachGroup);

    const beach = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 1600),
      new THREE.MeshStandardMaterial({ map: makeSandTexture(), roughness: 0.96, envMapIntensity: 0.12 })
    );
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(OCEAN_X + 60, -0.02, 0);
    beach.receiveShadow = true;
    beachGroup.add(beach);

    // Coastal wooden boardwalk right beside Ocean Drive
    const boardwalk = new THREE.Mesh(
      new THREE.BoxGeometry(10, 0.35, 1100),
      new THREE.MeshStandardMaterial({ color: 0x8f6644, roughness: 0.92, envMapIntensity: 0.1 })
    );
    boardwalk.position.set(OCEAN_X - 4, 0.08, 0);
    boardwalk.receiveShadow = true;
    beachGroup.add(boardwalk);

    // Animated Ocean Water Shader
    const waterUniforms = {
      time: { value: 0 },
      waterColor: { value: new THREE.Color(preset.waterColor) },
      deepColor: { value: new THREE.Color(preset.waterDeep) },
      sunColor: { value: new THREE.Color(preset.sunColor) },
      sunDir: { value: preset.sunDir.clone() }
    };
    const waterMat = new THREE.ShaderMaterial({
      uniforms: waterUniforms,
      vertexShader: `
        uniform float time;
        varying vec3 vPos;
        void main() {
          vec3 p = position;
          float wave = sin(p.x * 0.08 + time * 1.4) * 0.45 + cos(p.y * 0.06 + time * 1.1) * 0.35;
          p.z += wave;
          vPos = (modelMatrix * vec4(p, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
        }
      `,
      fragmentShader: `
        uniform float time;
        uniform vec3 waterColor;
        uniform vec3 deepColor;
        uniform vec3 sunColor;
        uniform vec3 sunDir;
        varying vec3 vPos;
        void main() {
          float shore = smoothstep(${(OCEAN_X + 125).toFixed(1)}, ${(OCEAN_X + 360).toFixed(1)}, vPos.x);
          vec3 col = mix(waterColor, deepColor, shore);
          float foam = smoothstep(${(OCEAN_X + 134).toFixed(1)}, ${(OCEAN_X + 120).toFixed(1)}, vPos.x + sin(vPos.z * 0.09 + time * 1.8) * 3.5);
          col = mix(col, vec3(0.95, 0.92, 0.88), foam * 0.58);
          vec3 viewDir = normalize(cameraPosition - vPos);
          vec3 n = normalize(vec3(sin(vPos.z * 0.14 + time * 2.0) * 0.08, 1.0, cos(vPos.x * 0.12 + time * 1.7) * 0.08));
          vec3 refl = reflect(-normalize(sunDir), n);
          float spec = pow(max(dot(viewDir, refl), 0.0), 48.0);
          col += sunColor * spec * 1.15;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(1100, 1800, 60, 80), waterMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(OCEAN_X + 670, -0.35, 0);
    beachGroup.add(ocean);

    // 4. Normal-Mapped Wet Reflective PBR City Asphalt
    const { map: asphaltTex, roughnessMap: asphaltRough, normalMap: asphaltNormal } = makePBRAsphaltMaps();
    const roadMat = new THREE.MeshStandardMaterial({
      map: asphaltTex,
      roughnessMap: asphaltRough,
      normalMap: asphaltNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: preset.roadRoughness,
      metalness: preset.roadMetalness
    });
    const yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xffc83d });
    const whiteLineMat = new THREE.MeshBasicMaterial({ color: 0xe6e8ee });

    // Road center coordinates: NS avenues & EW cross-streets
    const roadXs = [-312, -208, -104, 0, 104, 208]; // x=208 is Ocean Drive!
    const roadZs = [-416, -312, -208, -104, 0, 104, 208, 312, 416];

    // North-South Avenues
    for (const rx of roadXs) {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, 920), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(rx, 0.01, 0);
      road.receiveShadow = true;
      legacyGroundGroup.add(road);

      // Double yellow centerline
      for (const ox of [-0.45, 0.45]) {
        const line = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 920), yellowLineMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(rx + ox, 0.03, 0);
        legacyGroundGroup.add(line);
      }

      // Dashed white lane dividers
      for (let z = -440; z <= 440; z += 18) {
        for (const lx of [-ROAD_WIDTH * 0.25, ROAD_WIDTH * 0.25]) {
          const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 6.5), whiteLineMat);
          dash.rotation.x = -Math.PI / 2;
          dash.position.set(rx + lx, 0.03, z);
          legacyGroundGroup.add(dash);
        }
      }
    }

    // East-West Cross Streets
    for (const rz of roadZs) {
      const span = 208 - (-312) + ROAD_WIDTH;
      const cx = (208 + (-312)) / 2;
      const road = new THREE.Mesh(new THREE.PlaneGeometry(span, ROAD_WIDTH), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(cx, 0.02, rz);
      road.receiveShadow = true;
      legacyGroundGroup.add(road);

      for (const oz of [-0.45, 0.45]) {
        const line = new THREE.Mesh(new THREE.PlaneGeometry(span, 0.28), yellowLineMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(cx, 0.04, rz + oz);
        legacyGroundGroup.add(line);
      }

      for (let x = -300; x <= 200; x += 18) {
        for (const lz of [-ROAD_WIDTH * 0.25, ROAD_WIDTH * 0.25]) {
          const dash = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 0.22), whiteLineMat);
          dash.rotation.x = -Math.PI / 2;
          dash.position.set(x, 0.04, rz + lz);
          legacyGroundGroup.add(dash);
        }
      }
    }

    // 5. Miami City Group (cleanly hidden when switching to SEA VIEW, MOUNTAIN, HILL, or ICE!)
    const cityGroup = new THREE.Group();
    scene.add(cityGroup);
    const beachColliders = [];
    const trackColliders = [];
    const cityColliders = [];
    const sharedColliders = [];
    const colliders = [];
    const windowMaterials = [];
    const lampBulbMaterials = [];
    const palmCrowns = [];
    const signNames = ['OCEAN VIEW', 'PALM BAY', 'PALM CLUB', 'SUNSET INN', 'NEON HOTEL', 'MARINA'];
    const signColors = ['#ff4fa3', '#00f0ff', '#ffb800', '#ff6e40', '#5cff8d'];

    const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x9ca2ac, roughness: 0.94, envMapIntensity: 0.14 });
    const beaconList = [];
    const cityLib = createCityMaterialLibrary(preset, windowMaterials);

    // Populate every city block between roads (inside cityGroup!)
    for (let xi = 0; xi < roadXs.length - 1; xi++) {
      for (let zi = 0; zi < roadZs.length - 1; zi++) {
        const bx = (roadXs[xi] + roadXs[xi + 1]) / 2;
        const bz = (roadZs[zi] + roadZs[zi + 1]) / 2;
        const bw = BLOCK_SIZE - ROAD_WIDTH;
        const bd = BLOCK_SIZE - ROAD_WIDTH;

        // Raised concrete sidewalk slab
        const slab = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.34, bd), sidewalkMat);
        slab.position.set(bx, 0.14, bz);
        slab.receiveShadow = true;
        cityGroup.add(slab);

        // One lush Miami Palm Plaza Park in the center
        if (xi === 3 && zi === 4) {
          const grass = new THREE.Mesh(
            new THREE.BoxGeometry(bw - 10, 0.38, bd - 10),
            new THREE.MeshStandardMaterial({ color: 0x2f7d47, roughness: 0.96, envMapIntensity: 0.1 })
          );
          grass.position.set(bx, 0.18, bz);
          grass.receiveShadow = true;
          cityGroup.add(grass);

          // Fountain basin
          const pool = new THREE.Mesh(
            new THREE.CylinderGeometry(11, 11.5, 1.2, 24),
            new THREE.MeshStandardMaterial({ color: 0xcfc8bc, roughness: 0.88 })
          );
          pool.position.set(bx, 0.65, bz);
          cityGroup.add(pool);
          const waterTop = new THREE.Mesh(
            new THREE.CylinderGeometry(9.6, 9.6, 0.2, 24),
            new THREE.MeshStandardMaterial({ color: 0x16a8bf, roughness: 0.25, emissive: 0x063540, emissiveIntensity: 0.25 })
          );
          waterTop.position.set(bx, 1.18, bz);
          cityGroup.add(waterTop);

          cityColliders.push({ minX: bx - 11.4, maxX: bx + 11.4, minZ: bz - 11.4, maxZ: bz + 11.4 });

          for (const [px, pz] of [[-22, -22], [22, -22], [-22, 22], [22, 22]]) {
            palmCrowns.push(this.addPalmTree(cityGroup, bx + px, bz + pz, 11 + Math.random() * 4, cityColliders));
          }
          continue;
        }

        // Art Deco hotels along Ocean Drive (xi === 4), taller skyscrapers downtown
        const isOceanfront = xi === roadXs.length - 2;
        const count = isOceanfront ? 2 : 1 + (Math.random() > 0.55 ? 1 : 0);

        for (let b = 0; b < count; b++) {
          const isTower = !isOceanfront && Math.random() > 0.32;
          const styleIdx = isOceanfront
            ? (zi + b) % 4
            : isTower
              ? 4 + ((xi + zi + b) % 2)
              : (xi + zi + b) % 4;

          const bW = count === 2 ? bw * 0.44 - 5 : bw - 18;
          const bD = count === 2 ? bd - 20 : bd - 18;
          const bH = isOceanfront
            ? (styleIdx === 3 ? 38 + Math.random() * 24 : 20 + Math.random() * 18)
            : isTower
              ? 52 + Math.random() * 72
              : 22 + Math.random() * 26;

          const ox = count === 2 ? (b === 0 ? -bw * 0.24 : bw * 0.24) : 0;
          const cx = bx + ox;
          const cz = bz;

          addRealBuilding(cityGroup, cityLib, {
            cx,
            cz,
            bW,
            bD,
            bH,
            styleIdx,
            beaconList
          });

          if (isOceanfront && b === 1) {
            const label = signNames[(zi + xi) % signNames.length];
            const sCol = signColors[(zi + b) % signColors.length];
            const sign = new THREE.Mesh(
              new THREE.PlaneGeometry(16, 4.0),
              new THREE.MeshBasicMaterial({ map: makeNeonSignTexture(label, sCol) })
            );
            sign.rotation.y = Math.PI / 2;
            sign.position.set(cx + bW * 0.5 + 1.32, 9.5, cz);
            cityGroup.add(sign);
          }

          cityColliders.push({
            minX: cx - bW / 2 - 1.7,
            maxX: cx + bW / 2 + 1.7,
            minZ: cz - bD / 2 - 1.7,
            maxZ: cz + bD / 2 + 1.7
          });
        }

        // Corner palm trees framing sidewalks
        palmCrowns.push(this.addPalmTree(cityGroup, bx - bw / 2 + 3.2, bz - bd / 2 + 3.2, 10 + Math.random() * 4, cityColliders));
        palmCrowns.push(this.addPalmTree(cityGroup, bx + bw / 2 - 3.2, bz + bd / 2 - 3.2, 10 + Math.random() * 4, cityColliders));
      }
    }

    // 6. Iconic Ocean Drive palm tree boulevard + street-level bollards & downtown lamps!
    buildStreetLevelProps(cityGroup, roadXs, roadZs, OCEAN_X, lampBulbMaterials, preset, cityColliders);
    const pinkGlowTex = makeGlowPoolTexture('#ff2ea6');
    const cyanGlowTex = makeGlowPoolTexture('#00f0ff');
    const pinkPoolMat = new THREE.MeshBasicMaterial({ map: pinkGlowTex, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false });
    const cyanPoolMat = new THREE.MeshBasicMaterial({ map: cyanGlowTex, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false });
    const neonPools = [];

    for (let z = -420; z <= 420; z += 32) {
      // Keep the z=0 Ocean Drive bridge entrance completely clear of trees & lamps!
      if (Math.abs(z) < 22) continue;
      palmCrowns.push(this.addPalmTree(beachGroup, OCEAN_X - 9.5, z, 11.5 + Math.random() * 3.5, beachColliders));
      palmCrowns.push(this.addPalmTree(beachGroup, OCEAN_X + 6, z + 14, 12.5 + Math.random() * 3.5, beachColliders));

      const pool = new THREE.Mesh(
        new THREE.PlaneGeometry(16, 16),
        Math.abs(z) % 64 === 0 ? pinkPoolMat : cyanPoolMat
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(OCEAN_X - 13, 0.05, z);
      cityGroup.add(pool);
      neonPools.push(pool);

      if (z % 64 === 0) {
        this.addStreetLamp(cityGroup, OCEAN_X - 16, z, -Math.PI / 2, lampBulbMaterials, preset.lampGlow, cityColliders);
      }
    }

    // Subtle LED curb strips along Ocean Drive (split cleanly for the z=0 bay bridge!)
    const pinkStripMat = new THREE.MeshBasicMaterial({ color: 0xcc2b85 });
    const cyanStripMat = new THREE.MeshBasicMaterial({ color: 0x00a8ba });
    for (const segZ of [-238, 238]) {
      const eastCurb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 444), pinkStripMat);
      eastCurb.position.set(OCEAN_X - 18.2, 0.14, segZ);
      cityGroup.add(eastCurb);
    }
    const westCurb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 920), cyanStripMat);
    westCurb.position.set(OCEAN_X - 45.8, 0.14, 0);
    cityGroup.add(westCurb);

    // Dedicated clean Open-Ocean Coastal Bridge World + Elevated Cable-Stayed Sky-Bridge!
    const bridgeGroup = new THREE.Group();
    scene.add(bridgeGroup);
    const bridgeFX = buildCityBridge(bridgeGroup, cityColliders, lampBulbMaterials, preset);
    const bridgeWorld = buildBridgeWorld(scene, preset, windowMaterials);

    // Legacy ground-level props stay inside cityGroup (hidden in clean Bridge View!)
    buildInstancedStreetLife(cityGroup, OCEAN_X);
    const wetReflector = buildWetRoadReflector(cityGroup);

    // Default startup view = pure clean Open-Ocean Bridge View (zero cluttered city boxes underneath!)
    legacyGroundGroup.visible = false;
    cityGroup.visible = false;
    beachGroup.visible = false;
    bridgeGroup.visible = true;
    bridgeWorld.group.visible = true;

    // Overhead avenue billboards (inside cityGroup!)
    const billboardSpecs = [
      { x: 208, z: -220, rotY: 0, text: 'PALM CITY', color: '#ff4fa3' },
      { x: 208, z: 60, rotY: 0, text: 'HEAT NIGHT', color: '#00d2e6' },
      { x: 208, z: 260, rotY: 0, text: 'PALM 305', color: '#f0b024' },
      { x: 0, z: -180, rotY: 0, text: 'DRIFT ZONE', color: '#ff4fa3' },
      { x: 0, z: 160, rotY: 0, text: 'SPEED SHOP', color: '#47db5c' }
    ];
    const poleSteel = new THREE.MeshStandardMaterial({ color: 0x1e222e, metalness: 0.45, roughness: 0.6 });
    for (const bb of billboardSpecs) {
      const bg = new THREE.Group();
      bg.position.set(bb.x, 0, bb.z);
      bg.rotation.y = bb.rotY;
      for (const px of [-15, 15]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.9, 13, 0.9), poleSteel);
        leg.position.set(px, 6.5, 0);
        bg.add(leg);
        const lx = bb.x + px;
        cityColliders.push({ minX: lx - 0.65, maxX: lx + 0.65, minZ: bb.z - 0.65, maxZ: bb.z + 0.65 });
      }
      const boardTex = makeNeonSignTexture(bb.text, bb.color);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(24, 5.2, 0.65),
        new THREE.MeshBasicMaterial({ map: boardTex })
      );
      board.position.set(0, 11.4, 0);
      bg.add(board);
      cityGroup.add(bg);
    }

    // Streetlamps along main downtown avenue (x = 0)
    for (let z = -390; z <= 390; z += 78) {
      this.addStreetLamp(cityGroup, -ROAD_WIDTH / 2 - 2.2, z, Math.PI / 2, lampBulbMaterials, preset.lampGlow, cityColliders);
      this.addStreetLamp(cityGroup, ROAD_WIDTH / 2 + 2.2, z + 39, -Math.PI / 2, lampBulbMaterials, preset.lampGlow, cityColliders);
      const dp = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), cyanPoolMat);
      dp.rotation.x = -Math.PI / 2;
      dp.position.set(-8, 0.05, z);
      cityGroup.add(dp);
      neonPools.push(dp);
    }

    // Colorful Miami beach umbrellas & lifeguard tower (inside beachGroup!)
    const umbrellaColors = [0xd6538d, 0x20a4bd, 0xd4aa3a, 0xc96949, 0xdedede];
    for (let z = -360; z <= 360; z += 44) {
      if (Math.abs(z) < 22) continue; // keep beach clear under the z=0 bridge span!
      const ux = OCEAN_X + 44 + (Math.random() - 0.5) * 32;
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 4.4, 8),
        new THREE.MeshStandardMaterial({ color: 0xc9c2b8, roughness: 0.9 })
      );
      pole.position.set(ux, 2.2, z);
      beachGroup.add(pole);
      beachColliders.push({ minX: ux - 0.45, maxX: ux + 0.45, minZ: z - 0.45, maxZ: z + 0.45 });
      const top = new THREE.Mesh(
        new THREE.ConeGeometry(4.2, 1.5, 10),
        new THREE.MeshStandardMaterial({ color: umbrellaColors[Math.abs(z) % umbrellaColors.length], roughness: 0.88 })
      );
      top.position.set(ux, 4.6, z);
      top.castShadow = true;
      beachGroup.add(top);
    }

    const towerBase = new THREE.Mesh(
      new THREE.BoxGeometry(5.5, 5.2, 5.5),
      new THREE.MeshStandardMaterial({ color: 0xd97d9f, roughness: 0.88 })
    );
    towerBase.position.set(OCEAN_X + 76, 4.6, 20);
    towerBase.castShadow = true;
    beachGroup.add(towerBase);
    const towerRoof = new THREE.Mesh(
      new THREE.ConeGeometry(4.9, 2.2, 4),
      new THREE.MeshStandardMaterial({ color: 0x2ca9bf, roughness: 0.82 })
    );
    towerRoof.rotation.y = Math.PI / 4;
    towerRoof.position.set(OCEAN_X + 76, 8.2, 20);
    beachGroup.add(towerRoof);
    beachColliders.push({ minX: OCEAN_X + 72.5, maxX: OCEAN_X + 79.5, minZ: 16.5, maxZ: 23.5 });

    // Full-track Elevated Coastal Cable-Stayed Sky-Bridge Circuit!
    const raceWaypoints = BRIDGE_CITY_WAYPOINTS.map(([x, z, y = 0]) => new THREE.Vector3(x, y, z));

    // Full Need for Speed Heat × Unbound street-race circuit:
    // animated scrolling neon chevron ribbon + braking zones + portal gantries + corner flares!
    const raceTrackFX = buildNFSRaceTrackFX(scene, raceWaypoints, { fullBridge: true });
    const gateGroup = raceTrackFX.group;
    const gateMeshes = raceTrackFX.gates;
    // Solid colliders for every Race Portal Gantry steel pillar!
    if (raceTrackFX.pillarColliders) {
      trackColliders.push(...raceTrackFX.pillarColliders);
    }
    sharedColliders.push(...trackColliders);
    colliders.push(...trackColliders, ...beachColliders, ...cityColliders);

    const world = {
      skyDome,
      skyUniforms,
      waterUniforms,
      ambientLight,
      hemiLight,
      sunLight,
      windowMaterials,
      lampBulbMaterials,
      roadMat,
      groundMat: ground.material,
      beachGroup,
      cityGroup,
      legacyGroundGroup,
      bridgeGroup,
      bridgeWorld,
      bridge: bridgeFX,
      bridgeFX,
      wetReflector,
      neonPools,
      palmCrowns,
      beacons: beaconList,
      beaconMat: cityLib.beaconMat,
      colliders,
      cityColliders,
      beachColliders,
      trackColliders,
      sharedColliders,
      roadXs,
      roadZs,
      raceWaypoints,
      raceTrackFX,
      gateGroup,
      gateMeshes
    };
    return world;
  }

  static addPalmTree(scene, x, z, height = 12, colliders = null) {
    if (colliders) {
      colliders.push({ minX: x - 0.85, maxX: x + 0.85, minZ: z - 0.85, maxZ: z + 0.85 });
    }
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    // Gently curved segmented trunk
    if (!cachedTrunkMat) cachedTrunkMat = new THREE.MeshStandardMaterial({ color: 0x6b5038, roughness: 0.94 });
    const leanX = (Math.random() - 0.5) * 1.5;
    const leanZ = (Math.random() - 0.5) * 1.5;
    const segs = 5;
    let tx = 0;
    let tz = 0;
    let ty = 0;
    for (let i = 0; i < segs; i++) {
      const h = height / segs;
      const rTop = 0.48 - i * 0.065;
      const rBot = 0.56 - i * 0.065;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h + 0.25, 8), cachedTrunkMat);
      seg.position.set(tx + leanX * 0.18, ty + h / 2, tz + leanZ * 0.18);
      seg.rotation.z = -leanX * 0.05;
      seg.rotation.x = leanZ * 0.05;
      seg.castShadow = true;
      group.add(seg);
      tx += leanX * 0.36;
      tz += leanZ * 0.36;
      ty += h;
    }

    // Lush feathered arched palm fronds (alpha-cutout curved planes — shared geo/mat!)
    if (!cachedFrondGeo) {
      cachedFrondGeo = new THREE.PlaneGeometry(2.6, 6.2, 2, 7);
      cachedFrondGeo.translate(0, 3.1, 0);
      const pos = cachedFrondGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const t = y / 6.2;
        pos.setZ(i, -Math.pow(t, 1.85) * 2.1); // graceful tropical arch droop!
      }
      cachedFrondGeo.computeVertexNormals();
      cachedFrondMat = new THREE.MeshStandardMaterial({
        map: getFeatheredPalmTexture(),
        alphaTest: 0.25,
        roughness: 0.68,
        side: THREE.DoubleSide
      });
    }

    const crown = new THREE.Group();
    crown.position.set(tx, ty - 0.1, tz);
    crown.userData = { phase: Math.random() * Math.PI * 2 };
    const count = 9;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.18;
      const frond = new THREE.Mesh(cachedFrondGeo, cachedFrondMat);
      frond.rotation.order = 'YXZ';
      frond.rotation.y = ang;
      frond.rotation.x = 1.08 + (i % 2) * 0.22;
      frond.castShadow = true;
      crown.add(frond);
    }
    group.add(crown);
    scene.add(group);
    return crown;
  }

  static addStreetLamp(scene, x, z, rotY, lampBulbMaterials, glow, colliders = null) {
    if (colliders) {
      colliders.push({ minX: x - 0.55, maxX: x + 0.55, minZ: z - 0.55, maxZ: z + 0.55 });
    }
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2b303a, metalness: 0.65, roughness: 0.4 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 10.5, 8), poleMat);
    pole.position.y = 5.25;
    g.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 3.6), poleMat);
    arm.position.set(0, 10.4, 1.6);
    g.add(arm);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffe4a8,
      emissive: 0xffc66d,
      emissiveIntensity: glow
    });
    lampBulbMaterials.push(bulbMat);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.28, 1.2), bulbMat);
    bulb.position.set(0, 10.22, 3.1);
    g.add(bulb);
    scene.add(g);
  }

  static applyTimePreset(scene, world, presetKey) {
    const p = TIME_PRESETS[presetKey] || TIME_PRESETS.sunset;
    scene.fog.color.setHex(p.fogColor);
    scene.fog.density = p.fogDensity;

    world.skyUniforms.topColor.value.setHex(p.skyTop);
    world.skyUniforms.midColor.value.setHex(p.skyMid);
    world.skyUniforms.horizonColor.value.setHex(p.skyHorizon);
    world.skyUniforms.sunColor.value.setHex(p.sunColor);
    world.skyUniforms.sunDir.value.copy(p.sunDir);
    if (world.skyUniforms.isNight) {
      world.skyUniforms.isNight.value = p.id === 'night' ? 1.0 : 0.0;
    }

    world.waterUniforms.waterColor.value.setHex(p.waterColor);
    world.waterUniforms.deepColor.value.setHex(p.waterDeep);
    world.waterUniforms.sunColor.value.setHex(p.sunColor);
    world.waterUniforms.sunDir.value.copy(p.sunDir);
    if (world.bridgeWorld?.bayWaterUniforms) {
      const bu = world.bridgeWorld.bayWaterUniforms;
      bu.waterColor.value.setHex(p.waterColor);
      bu.deepColor.value.setHex(p.waterDeep);
      bu.sunColor.value.setHex(p.sunColor);
      bu.sunDir.value.copy(p.sunDir).normalize();
      if (bu.skyTop && p.skyTop !== undefined) bu.skyTop.value.setHex(p.skyTop);
      if (bu.skyHorizon && p.skyHorizon !== undefined) bu.skyHorizon.value.setHex(p.skyHorizon);
      if (bu.fogColor && p.fogColor !== undefined) bu.fogColor.value.setHex(p.fogColor);
    }
    if (world.bridgeWorld?.westernGhats?.ghatsUniforms) {
      const gu = world.bridgeWorld.westernGhats.ghatsUniforms;
      gu.sunDir.value.copy(p.sunDir).normalize();
      gu.sunColor.value.setHex(p.sunColor);
      if (p.skyHorizon !== undefined) gu.skyHorizon.value.setHex(p.skyHorizon);
      if (p.fogColor !== undefined) gu.fogColor.value.setHex(p.fogColor);
      if (p.ambientColor !== undefined) gu.ambientColor.value.setHex(p.ambientColor);
      if (world.bridgeWorld.westernGhats.cloudMat) {
        world.bridgeWorld.westernGhats.cloudMat.color.setHex(p.id === 'night' ? 0x3b4d6e : (p.skyHorizon ?? 0xece6dc));
        world.bridgeWorld.westernGhats.cloudMat.opacity = p.id === 'night' ? 0.22 : 0.36;
      }
    }
    if (world.bridgeWorld?.cityFillMats) {
      const ei = p.id === 'night' ? 0.92 : p.id === 'sunset' ? 0.24 : 0.0;
      for (const m of world.bridgeWorld.cityFillMats) m.emissiveIntensity = ei;
    } else if (world.bridgeWorld?.cityFillMat) {
      world.bridgeWorld.cityFillMat.emissiveIntensity = p.id === 'night' ? 0.92 : p.id === 'sunset' ? 0.14 : 0.0;
    }
    if (world.bridgeWorld?.roadsideLife) {
      setRoadsideLifeLighting(world.bridgeWorld.roadsideLife, p.id);
    }
    if (world.bridgeWorld?.lighthouse) {
      setLighthouseLighting(world.bridgeWorld, p.id);
    }
    if (world.bridge?.lampPoolMat) {
      world.bridge.lampPoolMat.opacity = p.id === 'night' ? 0.30 : 0.0;
    }
    if (world.bridge?.cableBeadMat) {
      world.bridge.cableBeadMat.opacity = p.id === 'night' ? 0.95 : 0.0;
    }
    if (world.bridge?.curbDotMat) {
      world.bridge.curbDotMat.color.setHex(p.id === 'night' ? 0xd2ecff : 0xe6c88a);
    }
    if (world.bridge?.lampMat) {
      world.bridge.lampMat.color.setHex(p.id === 'night' ? 0xeaf4ff : 0xfff2dc);
      world.bridge.lampMat.emissive.setHex(p.id === 'night' ? 0x9ecaff : 0xffd79e);
    }
    if (world.bridgeWorld?.cityBeaconMat) {
      world.bridgeWorld.cityBeaconMat.opacity = p.id === 'night' ? 0.95 : 0.0;
    }
    if (world.bridge?.deckMat) {
      world.bridge.deckMat.envMapIntensity = p.id === 'night' ? 0.52 : 0.36;
    }

    world.ambientLight.color.setHex(p.ambientColor);
    world.ambientLight.intensity = p.ambientIntensity;
    world.hemiLight.color.setHex(p.hemiSky);
    world.hemiLight.groundColor.setHex(p.hemiGround);
    world.hemiLight.intensity = p.hemiIntensity;
    world.sunLight.color.setHex(p.dirColor);
    world.sunLight.intensity = p.dirIntensity;

    for (const m of world.windowMaterials) m.emissiveIntensity = p.windowGlow;
    for (const m of world.lampBulbMaterials) m.emissiveIntensity = p.lampGlow;
    if (world.roadMat) {
      world.roadMat.roughness = p.roadRoughness;
      world.roadMat.metalness = p.roadMetalness;
    }
    if (world.neonPools) {
      const showPools = p.id !== 'day';
      for (const pool of world.neonPools) pool.visible = showPools;
    }
  }

  static update(world, timeSec, carPos, dt = 0.016, activeGateIdx = 0) {
    world.waterUniforms.time.value = timeSec;
    if (world.skyUniforms.time) world.skyUniforms.time.value = timeSec;
    world.skyDome.position.copy(carPos);

    // Keep shadow map tightly crisp around the player's car!
    world.sunLight.position.copy(carPos).addScaledVector(world.skyUniforms.sunDir.value, 240);
    world.sunLight.target.position.copy(carPos);

    // Gentle Miami breeze swaying palm fronds
    for (const c of world.palmCrowns) {
      c.rotation.z = Math.sin(timeSec * 1.15 + c.userData.phase) * 0.055;
      c.rotation.x = Math.cos(timeSec * 0.9 + c.userData.phase) * 0.04;
    }

    // Animate NFS scrolling neon racing line, pulsing flares & active gate gantry!
    if (world.raceTrackFX && world.gateGroup.visible) {
      updateNFSRaceTrackFX(world.raceTrackFX, dt, timeSec, activeGateIdx);
    }

    // Blink red aircraft warning beacons atop tall skyscrapers!
    if (world.beaconMat) {
      const pulseOn = Math.sin(timeSec * 3.1) > 0.2;
      world.beaconMat.color.setHex(pulseOn ? 0xff1e3c : 0x3b0812);
    }

    // Animate clean Open-Ocean Bridge World (bay waves, lighthouse sweep, ferries, buoys & distance-culled walkers!)
    if (world.bridgeWorld) {
      updateBridgeWorld(world.bridgeWorld, timeSec, dt, carPos);
    }
  }
}
