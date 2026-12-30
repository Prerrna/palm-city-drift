import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

/**
 * Generates weathered old painted plaster/stucco wall texture (peeling patina,
 * subtle damp streaks near base, hairline mortar cracks) for realistic street-level depth.
 */
export function makeWeatheredWallTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');

  // Warm sun-aged painted plaster base
  const bg = ctx.createLinearGradient(0, 0, 0, s);
  bg.addColorStop(0.0, '#c8b8a2');
  bg.addColorStop(0.65, '#baa993');
  bg.addColorStop(1.0, '#786e60'); // natural street-level damp darkening
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);

  // Subtle peeled paint blotches & weathered patches
  for (let i = 0; i < 42; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const rx = 10 + Math.random() * 28;
    const ry = 8 + Math.random() * 22;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(92,84,74,0.16)' : 'rgba(235,226,210,0.15)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hairline plaster cracks
  ctx.strokeStyle = 'rgba(55,48,40,0.34)';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 14; i++) {
    let cx = Math.random() * s;
    let cy = Math.random() * s;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let k = 0; k < 5; k++) {
      cx += (Math.random() - 0.5) * 18;
      cy += Math.random() * 16;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * GPU-instanced street-level atmosphere along Ocean Drive boardwalk (zero overlap with z=0 bridge!):
 *  - Overhead festoon warm Edison string lights on draped cables (1 InstancedMesh!)
 *  - Coastal market / food stalls with weathered bases & striped awnings (InstancedMeshes!)
 *  - Instanced market crowd visitors browsing the stalls!
 */
export function buildInstancedStreetLife(cityGroup, OCEAN_X) {
  const wallTex = makeWeatheredWallTexture();
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.94, metalness: 0.02 });
  const awningMat = new THREE.MeshStandardMaterial({ color: 0xbf4d3a, roughness: 0.88 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a2f3b, roughness: 0.65, metalness: 0.45 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd78c }); // blooms gently with emissive pass!

  // 1. Coastal Stalls (12 stalls, skipping z=[-30..30] for bridge entrance!)
  const stallZs = [];
  for (let z = -340; z <= 340; z += 48) {
    if (Math.abs(z) < 38) continue;
    stallZs.push(z);
  }
  const stallX = OCEAN_X + 1.5;
  const dummy = new THREE.Object3D();

  const counterMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, 1.35, 5.2), wallMat, stallZs.length);
  const roofMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(4.2, 0.25, 6.2), awningMat, stallZs.length);
  const stallBulbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.18, 6, 6), bulbMat, stallZs.length * 3);
  const crowdTorso = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.18, 0.22, 0.85, 7),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }),
    stallZs.length * 3
  );
  const crowdHead = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.16, 7, 7),
    new THREE.MeshStandardMaterial({ color: 0xd4a37a, roughness: 0.78 }),
    stallZs.length * 3
  );
  const shirtPalette = [0x3d5a80, 0x98c1d9, 0xe07a5f, 0x2a9d8f, 0xf2cc8f, 0x5c4d7d, 0x264653];
  const tmpCol = new THREE.Color();

  let bIdx = 0;
  let cIdx = 0;
  stallZs.forEach((z, i) => {
    dummy.position.set(stallX, 0.9, z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    counterMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(stallX, 3.25, z);
    dummy.rotation.set(0, 0, 0.14);
    dummy.updateMatrix();
    roofMesh.setMatrixAt(i, dummy.matrix);

    for (const oz of [-2.0, 0, 2.0]) {
      dummy.position.set(stallX - 1.75, 2.95, z + oz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      stallBulbMesh.setMatrixAt(bIdx++, dummy.matrix);

      // Instanced visitor standing beside the stall counter
      const vx = stallX - 2.6 - Math.random() * 0.9;
      const vz = z + oz + (Math.random() - 0.5) * 0.8;
      dummy.position.set(vx, 0.95, vz);
      dummy.updateMatrix();
      crowdTorso.setMatrixAt(cIdx, dummy.matrix);
      tmpCol.setHex(shirtPalette[(cIdx + i) % shirtPalette.length]);
      crowdTorso.setColorAt(cIdx, tmpCol);

      dummy.position.set(vx, 1.54, vz);
      dummy.updateMatrix();
      crowdHead.setMatrixAt(cIdx, dummy.matrix);
      cIdx++;
    }
  });
  [counterMesh, roofMesh, stallBulbMesh, crowdTorso, crowdHead].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    cityGroup.add(m);
  });
  if (crowdTorso.instanceColor) crowdTorso.instanceColor.needsUpdate = true;

  // 2. Overhead Festoon String Lights along Ocean Drive boardwalk (GPU InstancedMesh!)
  const bulbCoords = [];
  const poleCoords = [];
  for (let z = -340; z <= 320; z += 36) {
    if (Math.abs(z) < 28 || Math.abs(z + 36) < 28) continue;
    poleCoords.push([OCEAN_X - 12, z], [OCEAN_X - 1.5, z]);
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const x = (OCEAN_X - 12) + t * 10.5;
      const sag = Math.sin(t * Math.PI) * 1.1;
      bulbCoords.push([x, 6.9 - sag, z]);
    }
  }
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.14, 7.2, 6), poleMat, poleCoords.length);
  poleCoords.forEach(([x, z], i) => {
    dummy.position.set(x, 3.6, z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);
  });
  poles.instanceMatrix.needsUpdate = true;
  cityGroup.add(poles);

  const stringBulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 6, 6), bulbMat, bulbCoords.length);
  bulbCoords.forEach(([x, y, z], i) => {
    dummy.position.set(x, y, z);
    dummy.updateMatrix();
    stringBulbs.setMatrixAt(i, dummy.matrix);
  });
  stringBulbs.instanceMatrix.needsUpdate = true;
  cityGroup.add(stringBulbs);
}

/**
 * #7 Volumetric Light: true 3D Fresnel-softened additive headlight beam cones cutting through light fog!
 * Auto-disabled by AdaptiveFXGuard on low FPS / phones.
 */
export function buildVolumetricHeadlightBeams(root, colorHex = 0xdbeeff) {
  const geo = new THREE.ConeGeometry(2.6, 26, 20, 1, true);
  geo.translate(0, -13, 0);
  geo.rotateX(-Math.PI / 2); // cone projects forward along +Z!

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0.11 }
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
    vertexShader: `
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying float vLen;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        vLen = clamp(position.z / 26.0, 0.0, 1.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying float vLen;
      void main() {
        float edge = pow(abs(dot(vNormalV, vViewDir)), 1.65);
        float distFade = pow(1.0 - vLen, 1.35);
        float a = edge * distFade * uOpacity;
        gl_FragColor = vec4(uColor, a);
      }
    `
  });

  const group = new THREE.Group();
  for (const sx of [-0.68, 0.68]) {
    const beam = new THREE.Mesh(geo, mat);
    beam.position.set(sx, 0.66, 2.25);
    group.add(beam);
  }
  root.add(group);
  return { group, mat };
}

/**
 * #8 Planar Reflections: real-time Three.js Reflector mirroring neon signs, taillights,
 * headlights, bridge pylons & moonlit sky subtly into Ocean Drive's wet night road!
 * Auto-disabled by AdaptiveFXGuard on low FPS / phones.
 */
export function buildWetRoadReflector(cityGroup) {
  const geo = new THREE.PlaneGeometry(26, 480);
  const reflector = new Reflector(geo, {
    clipBias: 0.004,
    textureWidth: 320,
    textureHeight: 320,
    color: 0x162030
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.set(208, 0.032, 0);
  if (reflector.material) {
    reflector.material.transparent = true;
    reflector.material.blending = THREE.AdditiveBlending;
    reflector.material.depthWrite = false;
  }
  cityGroup.add(reflector);
  return reflector;
}

/**
 * #9 Feathered soft multi-puff radial billboard texture for realistic wispy tyre smoke!
 */
let cachedSmokeTex = null;
export function getWispySmokeTexture() {
  if (cachedSmokeTex) return cachedSmokeTex;
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, s, s);
  for (let i = 0; i < 6; i++) {
    const px = 22 + Math.random() * 20;
    const py = 22 + Math.random() * 20;
    const r = 16 + Math.random() * 14;
    const g = ctx.createRadialGradient(px, py, 2, px, py, r);
    g.addColorStop(0.0, 'rgba(235,240,248,0.42)');
    g.addColorStop(0.55, 'rgba(210,220,235,0.18)');
    g.addColorStop(1.0, 'rgba(200,210,225,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }
  cachedSmokeTex = new THREE.CanvasTexture(c);
  cachedSmokeTex.colorSpace = THREE.SRGBColorSpace;
  return cachedSmokeTex;
}
