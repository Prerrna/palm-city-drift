import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

function makeWakeMesh(width, length) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(235, 246, 255, 0.58)');
  g.addColorStop(0.55, 'rgba(210, 232, 248, 0.22)');
  g.addColorStop(1, 'rgba(210, 232, 248, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.lineTo(40, 0);
  ctx.lineTo(62, 128);
  ctx.lineTo(2, 128);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(width, length),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.62, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  return m;
}

function buildWoodenPier(length = 42, width = 7.5) {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b533e, roughness: 0.92 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(length, 0.85, width), woodMat);
  deck.position.y = 3.1;
  g.add(deck);
  for (let px = -length * 0.44; px <= length * 0.44; px += 9) {
    for (const pz of [-width * 0.42, width * 0.42]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 5.2, 6), woodMat);
      post.position.set(px, 1.3, pz);
      g.add(post);
    }
  }
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe4ad });
  for (const lx of [length * 0.44, length * 0.1]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6), lampMat);
    l.position.set(lx, 4.1, width * 0.42);
    g.add(l);
  }
  return g;
}

function polishMarineMaterials(root, envIntensity = 0.6) {
  root.traverse((n) => {
    if (!n.isMesh || !n.material) return;
    const mats = Array.isArray(n.material) ? n.material : [n.material];
    for (const m of mats) {
      if (m.map) m.map.anisotropy = 8;
      if (m.normalMap) m.normalMap.anisotropy = 8;
      if (m.isMeshStandardMaterial) m.envMapIntensity = envIntensity;
    }
  });
}

/**
 * Real-GLB-only Mumbai Harbour fleet (zero blocky/primitive placeholder boats!):
 *   - fishing_boat.glb (sculpted Blender Indian fishing vessels)
 *   - speedboat_hero.glb (Mint CC0 sport speedboats)
 *   - yacht_hero.glb (sculpted Blender luxury yachts)
 *   - cargo_ship.glb (Mint CC0 distant container cargo ships)
 * Plus wooden coastal piers, flapping soaring seagulls, and distant aircraft beacon.
 */
export function buildMumbaiMarine(parent) {
  const group = new THREE.Group();
  parent.add(group);

  // Wooden coastal piers jutting out from Worli Sea Face
  const pierA = buildWoodenPier(44, 7.2);
  pierA.position.set(-328, 0, -180);
  group.add(pierA);
  const pierB = buildWoodenPier(38, 6.8);
  pierB.position.set(-331, 0, 140);
  group.add(pierB);

  const gltfLoader = new GLTFLoader();
  const movingVessels = [];
  const cargoShips = [];

  // 1. Real Blender Indian Fishing Boats (9 vessels across Mahim Bay, Worli & Sea Link!)
  const fishingSpecs = [
    { cx: -270, cz: -175, rx: 14, rz: 18, speed: 0.04, col: 0x2a6ca6 },
    { cx: -265, cz: -145, rx: 12, rz: 16, speed: 0.035, col: 0x2a8068 },
    { cx: -275, cz: 145, rx: 16, rz: 20, speed: 0.045, col: 0x9b3b3b },
    { cx: 145, cz: 210, rx: 85, rz: 95, speed: 0.055, col: 0x3b6998 },
    { cx: 65, cz: -295, rx: 75, rz: 65, speed: 0.06, col: 0x2d6a4f },
    { cx: 120, cz: 45, rx: 60, rz: 70, speed: 0.048, col: 0xc26d2b },
    { cx: 560, cz: 260, rx: 85, rz: 75, speed: 0.052, col: 0x2f5f8f },
    { cx: 340, cz: 390, rx: 95, rz: 60, speed: 0.042, col: 0x3c7d5e },
    { cx: 280, cz: -180, rx: 55, rz: 68, speed: 0.05, col: 0x8f3f3f }
  ];
  gltfLoader.load('./models/fishing_boat.glb', (gltf) => {
    const tmpl = gltf.scene;
    polishMarineMaterials(tmpl, 0.55);
    fishingSpecs.forEach((f, i) => {
      const holder = new THREE.Group();
      const inst = tmpl.clone(true);
      inst.traverse((n) => {
        if (n.isMesh && n.material?.name === 'FishBlue') {
          n.material = n.material.clone();
          n.material.color.setHex(f.col);
        }
      });
      holder.add(inst);
      const wake = makeWakeMesh(3.8, 17);
      wake.position.set(0, 0.08, -12.6);
      holder.add(wake);
      group.add(holder);
      movingVessels.push({ mesh: holder, ...f, phase: i * 1.3 });
    });
  }, undefined, () => {});

  // 2. Real Sport Speedboats (Mint CC0 — 6 gliding boats with V-wakes!)
  const speedSpecs = [
    { cx: 40, cz: 120, rx: 130, rz: 110, speed: 0.14 },
    { cx: 320, cz: -230, rx: 115, rz: 90, speed: 0.16 },
    { cx: 120, cz: -80, rx: 90, rz: 120, speed: 0.12 },
    { cx: 490, cz: -30, rx: 95, rz: 130, speed: 0.15 },
    { cx: 190, cz: 310, rx: 110, rz: 80, speed: 0.13 },
    { cx: 610, cz: 80, rx: 85, rz: 115, speed: 0.145 }
  ];
  gltfLoader.load('./models/speedboat_hero.glb', (gltf) => {
    const tmpl = gltf.scene;
    polishMarineMaterials(tmpl, 0.68);
    speedSpecs.forEach((sp, i) => {
      const holder = new THREE.Group();
      holder.add(tmpl.clone(true));
      const wake = makeWakeMesh(4.6, 25);
      wake.position.set(0, 0.09, -15.8);
      holder.add(wake);
      group.add(holder);
      movingVessels.push({ mesh: holder, ...sp, phase: i * 2.1 });
    });
  }, undefined, () => {});

  // 3. Real Blender Luxury Yachts (7 gleaming cruisers!)
  const yachtSpecs = [
    { cx: -120, cz: 290, rx: 52, rz: 36, speed: 0.032 },
    { cx: 430, cz: -110, rx: 45, rz: 60, speed: 0.028 },
    { cx: 210, cz: -340, rx: 60, rz: 38, speed: 0.025 },
    { cx: 520, cz: -140, rx: 72, rz: 85, speed: 0.03 },
    { cx: 580, cz: 220, rx: 64, rz: 58, speed: 0.026 },
    { cx: 100, cz: 170, rx: 48, rz: 54, speed: 0.034 },
    { cx: 60, cz: -195, rx: 55, rz: 48, speed: 0.029 }
  ];
  gltfLoader.load('./models/yacht_hero.glb', (gltf) => {
    const tmpl = gltf.scene;
    polishMarineMaterials(tmpl, 0.65);
    yachtSpecs.forEach((y, i) => {
      const holder = new THREE.Group();
      holder.add(tmpl.clone(true));
      const wake = makeWakeMesh(6.2, 26);
      wake.position.set(0, 0.08, -23.5);
      holder.add(wake);
      group.add(holder);
      movingVessels.push({ mesh: holder, ...y, phase: i * 1.8 });
    });
  }, undefined, () => {});

  // 4. Real Distant Container Cargo Ships (Mint CC0 — 5 horizon ships!)
  const cargoCoords = [
    [760, -320, 0.35],
    [840, 260, -0.55],
    [620, 620, 1.05],
    [710, -40, 0.12],
    [480, -640, 1.48]
  ];
  gltfLoader.load('./models/cargo_ship.glb', (gltf) => {
    const tmpl = gltf.scene;
    polishMarineMaterials(tmpl, 0.48);
    cargoCoords.forEach(([cx, cz, rot]) => {
      const holder = new THREE.Group();
      holder.add(tmpl.clone(true));
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.6, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff3b3b }));
      beacon.position.set(0, 24.5, -22.5);
      holder.add(beacon);
      holder.position.set(cx, 0, cz);
      holder.rotation.y = rot;
      group.add(holder);
      cargoShips.push({ mesh: holder, phase: cx * 0.01 });
    });
  }, undefined, () => {});

  // Articulated flapping seagulls circling the Sea Link pylons & bay
  const seagulls = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: 0xf4f6f9, side: THREE.DoubleSide });
  const wingGeo = new THREE.PlaneGeometry(1.5, 0.42);
  for (let i = 0; i < 28; i++) {
    const bg = new THREE.Group();
    const lWing = new THREE.Mesh(wingGeo, birdMat);
    lWing.position.x = -0.72;
    const rWing = new THREE.Mesh(wingGeo, birdMat);
    rWing.position.x = 0.72;
    bg.add(lWing, rWing);
    group.add(bg);
    seagulls.push({
      group: bg, lWing, rWing,
      cx: (i % 3 === 0 ? 380 : i % 2 === 0 ? 110 : -140) + (i - 14) * 14,
      cz: -240 + (i % 6) * 95,
      r: 36 + (i % 4) * 22,
      h: 36 + (i % 5) * 12,
      speed: 0.24 + (i % 3) * 0.07,
      phase: i * 0.75
    });
  }

  // Subtle distant high-altitude aircraft with blinking navigation beacon
  const plane = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 10.5), new THREE.MeshBasicMaterial({ color: 0xe6edf5 }));
  const wings = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.3, 2.2), new THREE.MeshBasicMaterial({ color: 0xd8e2ec }));
  const navDot = new THREE.Mesh(new THREE.SphereGeometry(0.65, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff3b3b }));
  navDot.position.set(0, 1.1, -3.2);
  plane.add(body, wings, navDot);
  group.add(plane);

  return { group, movingVessels, cargoShips, seagulls, plane, planeNav: navDot };
}

export function updateMumbaiMarine(marine, timeSec) {
  if (!marine) return;
  for (const v of marine.movingVessels) {
    const a = timeSec * v.speed + v.phase;
    v.mesh.position.set(
      v.cx + Math.cos(a) * v.rx,
      Math.sin(timeSec * 1.4 + v.phase) * 0.22,
      v.cz + Math.sin(a) * v.rz
    );
    v.mesh.rotation.y = Math.atan2(-Math.sin(a) * v.rx, Math.cos(a) * v.rz);
    v.mesh.rotation.z = Math.sin(timeSec * 1.15 + v.phase) * 0.04;
    v.mesh.rotation.x = Math.cos(timeSec * 0.9 + v.phase) * 0.025;
  }
  for (const s of marine.cargoShips) {
    s.mesh.position.y = Math.sin(timeSec * 0.65 + s.phase) * 0.35;
    s.mesh.rotation.z = Math.sin(timeSec * 0.5 + s.phase) * 0.015;
  }
  for (const g of marine.seagulls) {
    const a = timeSec * g.speed + g.phase;
    g.group.position.set(
      g.cx + Math.cos(a) * g.r,
      g.h + Math.sin(timeSec * 0.8 + g.phase) * 3.2,
      g.cz + Math.sin(a) * g.r
    );
    g.group.rotation.y = Math.atan2(-Math.sin(a) * g.r, Math.cos(a) * g.r);
    const flap = Math.sin(timeSec * 6.5 + g.phase) * 0.48;
    g.lWing.rotation.z = flap;
    g.rWing.rotation.z = -flap;
  }
  if (marine.plane) {
    const pAngle = timeSec * 0.032;
    marine.plane.position.set(Math.cos(pAngle) * 1120, 295, Math.sin(pAngle) * 1120);
    marine.plane.rotation.y = Math.atan2(-Math.sin(pAngle), Math.cos(pAngle));
    marine.planeNav.visible = Math.sin(timeSec * 5.0) > 0.25;
  }
}
