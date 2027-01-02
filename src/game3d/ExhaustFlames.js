/**
 * PALM CITY DRIFT — Organic Volumetric Exhaust Flame & Spark System
 * Replaces the old ConeGeometry placeholder with:
 *  - Multi-plane intersecting ribbon sheets (looks 3D from rear, side & 3/4 angles!)
 *  - Custom GLSL turbulent combustion shader (white-hot core -> cyan-blue jet -> orange-amber tips)
 *  - Tailpipe radial mouth glow sprites (zero dynamic PointLight cost!)
 *  - Pooled zero-allocation backfire spark particles
 *  - Vehicle-specific exhaust outlet coordinates & flame personalities
 */
import * as THREE from 'three';

export const EXHAUST_PROFILES = {
  redwing: {
    outlets: [[-0.14, 0.25, -2.28], [0.14, 0.25, -2.28]],
    length: 1.35,
    width: 0.34,
    coreColor: [1.0, 0.98, 0.90],
    midColor: [0.16, 0.72, 1.0],
    outerColor: [1.0, 0.36, 0.06],
    popRate: 0.16
  },
  cyber: {
    outlets: [[-0.48, 0.30, -2.28], [0.48, 0.30, -2.28]],
    length: 1.52,
    width: 0.38,
    coreColor: [0.95, 1.0, 1.0],
    midColor: [0.10, 0.88, 1.0],
    outerColor: [0.35, 0.42, 1.0],
    popRate: 0.12
  },
  gt3r: {
    outlets: [[-0.16, 0.24, -2.30], [0.16, 0.24, -2.30]],
    length: 1.48,
    width: 0.36,
    coreColor: [1.0, 0.96, 0.84],
    midColor: [0.18, 0.68, 1.0],
    outerColor: [1.0, 0.42, 0.04],
    popRate: 0.20
  },
  '155ti': {
    outlets: [[-0.46, 0.24, -2.26], [0.46, 0.24, -2.26]],
    length: 1.28,
    width: 0.34,
    coreColor: [1.0, 0.92, 0.72],
    midColor: [1.0, 0.56, 0.12],
    outerColor: [0.95, 0.18, 0.03],
    popRate: 0.24
  },
  gtam: {
    outlets: [[-0.22, 0.26, -2.28], [0.22, 0.26, -2.28]],
    length: 1.38,
    width: 0.35,
    coreColor: [1.0, 0.97, 0.88],
    midColor: [0.14, 0.76, 1.0],
    outerColor: [1.0, 0.38, 0.05],
    popRate: 0.18
  }
};

export function getExhaustProfile(style = 'redwing') {
  return EXHAUST_PROFILES[style] || EXHAUST_PROFILES.redwing;
}

let cachedGlowTex = null;
function getMouthGlowTexture() {
  if (cachedGlowTex || typeof document === 'undefined') return cachedGlowTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.28, 'rgba(130,225,255,0.72)');
  g.addColorStop(0.62, 'rgba(255,120,25,0.28)');
  g.addColorStop(1.0, 'rgba(255,60,0,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  cachedGlowTex = new THREE.CanvasTexture(c);
  return cachedGlowTex;
}

const FLAME_VERT = /* glsl */ `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uIntensity;
  uniform float uSeed;

  void main() {
    vUv = uv;
    vec3 pos = position;
    // Subtle organic wave whipping across the flame tongue along its length (uv.y: 0=mouth, 1=tip)
    float along = uv.y;
    float wave = sin(uTime * 36.0 - along * 9.5 + uSeed) * 0.055 * along * (0.4 + uIntensity * 0.6);
    float flutter = cos(uTime * 54.0 - along * 14.0 + uSeed * 1.7) * 0.028 * along;
    pos.x += wave + flutter;
    // Slight organic width taper from mouth -> sharp irregular tip (not a rigid cone!)
    float pinch = 1.0 - smoothstep(0.18, 1.0, along) * 0.82;
    pos.x *= pinch * (0.85 + 0.15 * sin(uTime * 42.0 + along * 8.0 + uSeed));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const FLAME_FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uIntensity;
  uniform float uSeed;
  uniform vec3 uCoreColor;
  uniform vec3 uMidColor;
  uniform vec3 uOuterColor;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    float along = vUv.y; // 0 = exhaust mouth, 1 = tail tip
    float across = abs(vUv.x - 0.5) * 2.0; // 0 = center axis, 1 = outer edge

    // Multi-octave fast scrolling flame turbulence
    float n1 = noise(vec2(vUv.x * 4.5 + uSeed, along * 5.2 - uTime * 20.0));
    float n2 = noise(vec2(vUv.x * 8.5 - uSeed, along * 10.5 - uTime * 34.0));
    float turb = n1 * 0.65 + n2 * 0.35;

    // Broken irregular tip envelope (no geometric triangle!)
    float maxReach = mix(0.28, 1.0, uIntensity) * (0.78 + turb * 0.36);
    float lengthMask = 1.0 - smoothstep(maxReach * 0.32, maxReach, along);
    float mouthFade = smoothstep(0.0, 0.08, along);

    // Organic jagged cross-section width
    float halfW = (1.0 - pow(along, 0.85) * 0.68) * (0.62 + turb * 0.52);
    float radialMask = 1.0 - smoothstep(halfW * 0.18, max(0.05, halfW), across);

    float alpha = lengthMask * radialMask * mouthFade * (0.78 + 0.35 * turb) * clamp(uIntensity * 1.25, 0.0, 1.0);
    if (alpha < 0.02) discard;

    // Temperature gradient: white-hot core -> cyan-blue inner jet -> orange-amber outer licking tips
    float coreMask = (1.0 - smoothstep(0.0, 0.42, across)) * (1.0 - smoothstep(0.0, 0.48, along));
    float midMask = (1.0 - smoothstep(0.10, 0.68, along)) * (1.0 - smoothstep(0.22, 0.85, across));

    vec3 col = mix(uOuterColor, uMidColor, midMask);
    col = mix(col, uCoreColor, coreMask * 0.95);
    col *= (1.15 + uIntensity * 0.65);

    gl_FragColor = vec4(col, alpha * 0.92);
  }
`;

/**
 * Builds the volumetric exhaust afterfire + spark pool directly on a car's bodyTilt group.
 */
export function buildExhaustFlameRig(bodyTilt, style = 'redwing', customFlameHex = null, ownedGeometries = [], ownedMaterials = []) {
  const profile = getExhaustProfile(style);
  const group = new THREE.Group();
  group.name = 'ExhaustFlameRig';
  bodyTilt.add(group);

  // Respect player's custom exhaust flame color choice while keeping realistic white-hot core + orange-tipped combustion!
  let midColor = new THREE.Color(...profile.midColor);
  let outerColor = new THREE.Color(...profile.outerColor);
  const coreColor = new THREE.Color(...profile.coreColor);
  if (customFlameHex && customFlameHex !== 0x33e6ff) {
    midColor = new THREE.Color(customFlameHex);
    outerColor = new THREE.Color(customFlameHex).lerp(new THREE.Color(0xff5a12), 0.45);
  }

  // Reusable flat plane extending along -Z (from mouth y=0 -> tail y=1 rotated backwards!)
  const baseGeo = new THREE.PlaneGeometry(profile.width, profile.length, 2, 8);
  baseGeo.translate(0, profile.length * 0.5, 0);
  ownedGeometries.push(baseGeo);

  const glowTex = getMouthGlowTexture();
  const outletRigs = [];
  const legacyMeshes = [];

  profile.outlets.forEach(([ox, oy, oz], idx) => {
    const oGroup = new THREE.Group();
    oGroup.position.set(ox, oy, oz);
    // Rotate plane +Y axis straight backward along -Z out of the tailpipe
    oGroup.rotation.x = -Math.PI / 2;
    oGroup.visible = false;
    group.add(oGroup);

    const uniforms = {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uSeed: { value: idx * 3.17 + 0.5 },
      uCoreColor: { value: coreColor },
      uMidColor: { value: midColor },
      uOuterColor: { value: outerColor }
    };

    const flameMat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: FLAME_VERT,
      fragmentShader: FLAME_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    ownedMaterials.push(flameMat);

    // 3 intersecting planes rotated 0°, 60°, 120° around exhaust axis => organic 3D volume from EVERY angle!
    for (let p = 0; p < 3; p++) {
      const sheet = new THREE.Mesh(baseGeo, flameMat);
      sheet.rotation.y = (p * Math.PI) / 3;
      sheet.frustumCulled = false;
      oGroup.add(sheet);
    }

    // Soft radial tailpipe mouth glow sprite (zero dynamic PointLight cost!)
    let glowSprite = null;
    if (glowTex) {
      const glowMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: midColor,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      ownedMaterials.push(glowMat);
      glowSprite = new THREE.Sprite(glowMat);
      glowSprite.position.set(0, 0.04, 0);
      glowSprite.scale.set(0.46, 0.46, 1);
      oGroup.add(glowSprite);
    }

    outletRigs.push({ group: oGroup, uniforms, glowSprite });
    legacyMeshes.push(oGroup);
  });

  // Pooled zero-allocation spark particles ejected during nitro & gear-shift backfire pops!
  const MAX_SPARKS = 28;
  const sparkPos = new Float32Array(MAX_SPARKS * 3);
  const sparkVel = new Float32Array(MAX_SPARKS * 3);
  const sparkLife = new Float32Array(MAX_SPARKS);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({
    color: 0xffd188,
    size: 0.085,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  sparkPoints.visible = false;
  group.add(sparkPoints);
  ownedGeometries.push(sparkGeo);
  ownedMaterials.push(sparkMat);

  let sparkCursor = 0;
  let curIntensity = 0;

  const emitSpark = (ox, oy, oz, power = 1.0) => {
    const i3 = sparkCursor * 3;
    sparkPos[i3] = ox + (Math.random() - 0.5) * 0.08;
    sparkPos[i3 + 1] = oy + (Math.random() - 0.5) * 0.06;
    sparkPos[i3 + 2] = oz;
    sparkVel[i3] = (Math.random() - 0.5) * 1.4;
    sparkVel[i3 + 1] = (Math.random() - 0.35) * 1.0 + 0.3;
    sparkVel[i3 + 2] = -(5.5 + Math.random() * 6.5) * power;
    sparkLife[sparkCursor] = 0.14 + Math.random() * 0.16;
    sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
  };

  return {
    group,
    legacyMeshes,
    outlets: profile.outlets,
    update(dt, tSec, state = {}) {
      const safeDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
      const isNitro = Boolean(state.boostActive);
      const isBackfire = Boolean(state.backfireActive);
      const revLevel = Math.max(0, Math.min(1, Number(state.revLevel) || 0));
      const highRpmPop = Boolean(state.highRpm) && Math.random() < (profile.popRate * safeDt * 18);

      let target = 0;
      if (isNitro) target = 0.88 + Math.sin(tSec * 48) * 0.12;
      else if (isBackfire) target = 0.72 + Math.random() * 0.24;
      else if (revLevel > 0.65) target = (revLevel - 0.5) * 1.45;
      else if (highRpmPop) target = 0.48 + Math.random() * 0.22;

      const rate = target > curIntensity ? 26.0 : 16.0;
      curIntensity += (target - curIntensity) * (1 - Math.exp(-rate * safeDt));
      if (target === 0 && curIntensity < 0.025) curIntensity = 0;

      const active = curIntensity > 0.025;
      const scaleLen = isNitro ? 1.0 + Math.sin(tSec * 52) * 0.14 : isBackfire ? 0.58 + Math.random() * 0.26 : 0.42 + curIntensity * 0.45;

      for (let i = 0; i < outletRigs.length; i++) {
        const rig = outletRigs[i];
        rig.group.visible = active;
        if (!active) continue;
        rig.uniforms.uTime.value = tSec;
        rig.uniforms.uIntensity.value = curIntensity;
        rig.group.scale.set(0.88 + curIntensity * 0.24, scaleLen, 0.88 + curIntensity * 0.24);
        if (rig.glowSprite) {
          rig.glowSprite.material.opacity = curIntensity * 0.78;
          const gs = 0.34 + curIntensity * 0.36;
          rig.glowSprite.scale.set(gs, gs, 1);
        }
        if ((isNitro && Math.random() < 0.45) || (isBackfire && Math.random() < 0.75)) {
          const [ox, oy, oz] = profile.outlets[i];
          emitSpark(ox, oy, oz, isNitro ? 1.25 : 0.95);
        }
      }

      // Advance pooled spark particles (zero allocations!)
      let anySpark = false;
      for (let i = 0; i < MAX_SPARKS; i++) {
        if (sparkLife[i] <= 0) {
          sparkPos[i * 3 + 1] = -999; // tuck dead spark off-screen
          continue;
        }
        anySpark = true;
        sparkLife[i] -= safeDt;
        const i3 = i * 3;
        sparkPos[i3] += sparkVel[i3] * safeDt;
        sparkPos[i3 + 1] += sparkVel[i3 + 1] * safeDt;
        sparkPos[i3 + 2] += sparkVel[i3 + 2] * safeDt;
        sparkVel[i3 + 1] -= 3.8 * safeDt;
      }
      sparkPoints.visible = anySpark;
      if (anySpark) {
        sparkGeo.attributes.position.needsUpdate = true;
      }
    }
  };
}
