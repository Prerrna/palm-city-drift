import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// Model: Ford Crown Victoria Police Interceptor 2005 — BlendSwap #89245 (CC-BY 3.0).
// Optimized & re-finished with original Palm City PD glossy black-and-white PBR materials.
const POLICE_GLB_URL = './models/police_cvpi.glb';
let policeGlbCache = null;
let policeGlbLoading = false;
const policeGlbWaiters = [];
const sharedPoliceLoader = new GLTFLoader();
let cachedPoliceFlareTex = null;

function getPoliceFlareTexture() {
  if (cachedPoliceFlareTex) return cachedPoliceFlareTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.14)');
  g.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  cachedPoliceFlareTex = new THREE.CanvasTexture(c);
  return cachedPoliceFlareTex;
}

function loadPoliceCVPI(cb) {
  if (policeGlbCache) {
    cb(policeGlbCache);
    return;
  }
  policeGlbWaiters.push(cb);
  if (policeGlbLoading) return;
  policeGlbLoading = true;
  sharedPoliceLoader.load(
    POLICE_GLB_URL,
    (gltf) => {
      policeGlbCache = gltf.scene;
      policeGlbLoading = false;
      while (policeGlbWaiters.length) {
        const fn = policeGlbWaiters.shift();
        try { fn(policeGlbCache); } catch { /* ignore */ }
      }
    },
    undefined,
    () => {
      policeGlbLoading = false;
      policeGlbWaiters.length = 0;
    }
  );
}

/**
 * Builds a realistic 2005 Ford Crown Victoria Police Interceptor with
 * flashing red/blue rooftop lightbar casting real dynamic glare.
 * Swaps in the real optimized Blender GLB as soon as it streams in.
 */
export function buildPoliceCar() {
  const root = new THREE.Group();
  const fallback = new THREE.Group();

  const blackMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c1018,
    metalness: 0.78,
    roughness: 0.16,
    clearcoat: 1.0,
    envMapIntensity: 1.35
  });
  const whiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xeef3fa,
    metalness: 0.28,
    roughness: 0.18,
    clearcoat: 1.0,
    envMapIntensity: 1.25
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x08101c,
    roughness: 0.05,
    metalness: 0.92,
    clearcoat: 1.0
  });

  // Fallback silhouette shown only while police_cvpi.glb streams in
  const beltShape = new THREE.Shape();
  beltShape.moveTo(-2.36, 0.32);
  beltShape.lineTo(-2.38, 0.86);
  beltShape.lineTo(-2.12, 0.98);
  beltShape.lineTo(0.65, 0.96);
  beltShape.lineTo(1.9, 0.84);
  beltShape.lineTo(2.38, 0.62);
  beltShape.lineTo(2.42, 0.34);
  beltShape.closePath();
  const baseGeom = new THREE.ExtrudeGeometry(beltShape, {
    depth: 1.82,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.07,
    bevelSegments: 2
  });
  baseGeom.translate(0, 0, -0.91);
  baseGeom.rotateY(-Math.PI / 2);
  baseGeom.computeVertexNormals();
  const base = new THREE.Mesh(baseGeom, blackMat);
  base.castShadow = true;
  fallback.add(base);

  const doors = new THREE.Mesh(new THREE.BoxGeometry(2.13, 0.56, 2.02), whiteMat);
  doors.position.set(0, 0.68, -0.06);
  fallback.add(doors);

  const cabShape = new THREE.Shape();
  cabShape.moveTo(-1.55, 0.94);
  cabShape.lineTo(-0.98, 1.44);
  cabShape.lineTo(0.18, 1.44);
  cabShape.lineTo(0.86, 0.92);
  cabShape.closePath();
  const cabGeom = new THREE.ExtrudeGeometry(cabShape, {
    depth: 1.56,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.05,
    bevelSegments: 2
  });
  cabGeom.translate(0, 0, -0.78);
  cabGeom.rotateY(-Math.PI / 2);
  cabGeom.computeVertexNormals();
  fallback.add(new THREE.Mesh(cabGeom, glassMat));

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.07, 1.18), whiteMat);
  roof.position.set(0, 1.5, -0.38);
  fallback.add(roof);

  const wm = new THREE.MeshStandardMaterial({ color: 0x14171e, roughness: 0.9 });
  const wheels = [];
  for (const [wx, wz] of [[-1.06, 1.48], [1.06, 1.48], [-1.06, -1.48], [1.06, -1.48]]) {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 14), wm);
    wh.rotation.z = Math.PI / 2;
    wh.position.set(wx, 0.38, wz);
    fallback.add(wh);
    wheels.push(wh);
  }
  root.add(fallback);

  // Rooftop flashing red/blue lightbar + real alternating dynamic street glare
  const redMat = new THREE.MeshBasicMaterial({ color: 0xff1e3c });
  const blueMat = new THREE.MeshBasicMaterial({ color: 0x1e8cff });
  const barBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.16, 0.07, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x11151d, metalness: 0.7, roughness: 0.3 })
  );
  barBase.position.set(0, 1.30, -0.10);
  const redBulb = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.11, 0.22), redMat);
  redBulb.position.set(-0.30, 1.34, -0.10);
  const blueBulb = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.11, 0.22), blueMat);
  blueBulb.position.set(0.30, 1.34, -0.10);
  root.add(barBase, redBulb, blueBulb);

  // Additive emissive strobe flare sprites (zero dynamic PointLight shader cost across the scene!)
  const flareTex = getPoliceFlareTexture();
  const redFlareMat = new THREE.SpriteMaterial({
    map: flareTex, color: 0xff1e3c, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const blueFlareMat = new THREE.SpriteMaterial({
    map: flareTex, color: 0x1e8cff, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const redFlare = new THREE.Sprite(redFlareMat);
  redFlare.position.set(-0.34, 1.44, -0.10);
  redFlare.scale.set(2.4, 2.4, 1);
  const blueFlare = new THREE.Sprite(blueFlareMat);
  blueFlare.position.set(0.34, 1.44, -0.10);
  blueFlare.scale.set(2.4, 2.4, 1);
  root.add(redFlare, blueFlare);

  // Lightweight intensity facade keeps existing police chase code driving strobe flare opacity cleanly!
  const redLight = {
    get intensity() { return redFlareMat.opacity * 5.2; },
    set intensity(v) {
      const a = Math.max(0, Math.min(1, v / 4.8));
      redFlare.visible = a > 0.05;
      redFlareMat.opacity = a * 0.88;
    }
  };
  const blueLight = {
    get intensity() { return blueFlareMat.opacity * 5.2; },
    set intensity(v) {
      const a = Math.max(0, Math.min(1, v / 4.8));
      blueFlare.visible = a > 0.05;
      blueFlareMat.opacity = a * 0.88;
    }
  };

  // Swap in real 2005 Ford Crown Victoria Police Interceptor GLB once loaded!
  const carObj = { root, redBulb, blueBulb, redLight, blueLight, wheels, isGLB: false };
  loadPoliceCVPI((src) => {
    const clone = src.clone(true);
    const glbWheels = [];
    clone.traverse((child) => {
      if (child.isMesh) {
        const n = child.name || '';
        const isMain = /^(Body|Front|Middle|Rear|Tire|Door|Hood|Trunk|Roof)/i.test(n);
        child.castShadow = isMain;
        child.receiveShadow = false;
        // Share cached template materials directly instead of cloning 76 materials per cruiser!
        if (child.material && child.material.isMeshStandardMaterial) {
          child.material.envMapIntensity = 1.15;
        }
        if (/^Tire/i.test(n)) glbWheels.push(child);
      }
    });
    // Ensure GLB rests squarely on Y=0 & faces +Z forward (glTF from Blender -Y nose)
    clone.position.set(0, 0, 0);
    clone.rotation.set(0, 0, 0);
    fallback.visible = false;
    root.add(clone);
    if (glbWheels.length) carObj.wheels = glbWheels;
    carObj.isGLB = true;
  });

  return carObj;
}

/**
 * Builds glowing NFS-style Speed Trap portals along fast straightaways.
 */
export function buildSpeedTraps(scene, colliders = null) {
  const spots = [
    { x: 208, z: -120, rotY: 0, label: 'OCEAN TRAP' },
    { x: 208, z: 180, rotY: 0, label: 'BEACH TRAP' },
    { x: 0, z: -50, rotY: 0, label: 'DOWNTOWN TRAP' },
    { x: -208, z: 100, rotY: 0, label: 'BAY TRAP' },
    { x: -50, z: 312, rotY: Math.PI / 2, label: 'MARINA TRAP' }
  ];

  const traps = [];
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1b1f2c, metalness: 0.7, roughness: 0.3 });
  const stripMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });

  for (const s of spots) {
    const g = new THREE.Group();
    g.position.set(s.x, 0, s.z);
    g.rotation.y = s.rotY;

    for (const px of [-13, 13]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.85, 8.8, 0.85), pillarMat);
      p.position.set(px, 4.4, 0);
      g.add(p);
      if (colliders) {
        const wx = s.x + Math.cos(s.rotY) * px;
        const wz = s.z - Math.sin(s.rotY) * px;
        colliders.push({ minX: wx - 0.72, maxX: wx + 0.72, minZ: wz - 0.72, maxZ: wz + 0.72 });
      }
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 7.6, 0.95), stripMat);
      glow.position.set(px, 4.2, 0);
      g.add(glow);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(27, 1.1, 0.9), pillarMat);
    bar.position.set(0, 8.8, 0);
    g.add(bar);
    const barGlow = new THREE.Mesh(new THREE.BoxGeometry(25, 0.28, 1.0), stripMat);
    barGlow.position.set(0, 8.35, 0);
    g.add(barGlow);

    scene.add(g);
    traps.push({ ...s, cooldown: 0 });
  }
  return traps;
}

/**
 * Lightweight 3D falling rain streak system centered on the player car.
 */
export function buildRainSystem(scene, count = 480) {
  const positions = new Float32Array(count * 6); // 2 vertices per streak
  for (let i = 0; i < count; i++) {
    const x = (Math.random() - 0.5) * 90;
    const y = Math.random() * 32;
    const z = (Math.random() - 0.5) * 90;
    const idx = i * 6;
    positions[idx] = x;
    positions[idx + 1] = y;
    positions[idx + 2] = z;
    positions[idx + 3] = x - 0.25;
    positions[idx + 4] = y - 1.85;
    positions[idx + 5] = z - 0.15;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({
    color: 0xaad8ff,
    transparent: true,
    opacity: 0.34
  });
  const lines = new THREE.LineSegments(geom, mat);
  lines.visible = false;
  scene.add(lines);
  return lines;
}

export function updateRainSystem(rainLines, dt, centerPos, speed = 0) {
  if (!rainLines || !rainLines.visible) return;
  const posAttr = rainLines.geometry.attributes.position;
  const arr = posAttr.array;
  const fall = 38 + speed * 0.35;
  rainLines.position.set(centerPos.x, 0, centerPos.z);

  for (let i = 0; i < arr.length; i += 6) {
    arr[i + 1] -= fall * dt;
    arr[i + 4] -= fall * dt;
    if (arr[i + 1] < 0) {
      const x = (Math.random() - 0.5) * 90;
      const y = 26 + Math.random() * 10;
      const z = (Math.random() - 0.5) * 90;
      arr[i] = x;
      arr[i + 1] = y;
      arr[i + 2] = z;
      arr[i + 3] = x - 0.25;
      arr[i + 4] = y - (1.8 + speed * 0.015);
      arr[i + 5] = z - 0.15;
    }
  }
  posAttr.needsUpdate = true;
}
