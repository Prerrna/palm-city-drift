import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

function makeHullGeo(halfW, depth, len, bowPinch = 0.1) {
  const s = new THREE.Shape();
  s.moveTo(-halfW * 0.86, -len * 0.48);
  s.lineTo(halfW * 0.86, -len * 0.48);
  s.lineTo(halfW, -len * 0.12);
  s.quadraticCurveTo(halfW * 0.95, len * 0.26, halfW * bowPinch, len * 0.5);
  s.lineTo(-halfW * bowPinch, len * 0.5);
  s.quadraticCurveTo(-halfW * 0.95, len * 0.26, -halfW, -len * 0.12);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.14, bevelSegments: 2 });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, depth * 0.55, 0);
  return geo;
}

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
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.65, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  return m;
}

function buildIndianFishingBoat(hullHex = 0x2a6ca6, trimHex = 0xe87b35) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(makeHullGeo(1.75, 1.45, 9.6, 0.08), new THREE.MeshStandardMaterial({ color: hullHex, roughness: 0.72 }));
  g.add(hull);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.18, 7.6), new THREE.MeshStandardMaterial({ color: 0x7c5c3e, roughness: 0.88 }));
  deck.position.set(0, 0.9, -0.4);
  g.add(deck);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.65, 2.5), new THREE.MeshStandardMaterial({ color: 0xede8dc, roughness: 0.72 }));
  cabin.position.set(0, 1.78, -1.6);
  g.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.22, 2.9), new THREE.MeshStandardMaterial({ color: trimHex, roughness: 0.66 }));
  roof.position.set(0, 2.68, -1.6);
  g.add(roof);
  const win = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.55, 1.4), new THREE.MeshStandardMaterial({ color: 0x162436, metalness: 0.8, roughness: 0.18 }));
  win.position.set(0, 2.0, -1.1);
  g.add(win);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 4.8, 6), new THREE.MeshStandardMaterial({ color: 0x4a3d2f, roughness: 0.85 }));
  mast.position.set(0, 3.2, 1.6);
  g.add(mast);
  const nav = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffe4a0 }));
  nav.position.set(0, 5.6, 1.6);
  g.add(nav);
  const wake = makeWakeMesh(3.4, 16);
  wake.position.set(0, 0.08, -12.6);
  g.add(wake);
  return g;
}

function buildSpeedboat(accentHex = 0x1e6091) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(makeHullGeo(1.5, 1.05, 8.2, 0.05), new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.32, metalness: 0.15 }));
  g.add(hull);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.25, 5.8), new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.38 }));
  stripe.position.set(0, 0.48, -0.6);
  g.add(stripe);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.62, 1.9), new THREE.MeshStandardMaterial({ color: 0x0f1f30, metalness: 0.88, roughness: 0.12 }));
  glass.position.set(0, 1.05, 0.25);
  glass.rotation.x = -0.35;
  g.add(glass);
  const wake = makeWakeMesh(4.4, 24);
  wake.position.set(0, 0.09, -15.8);
  g.add(wake);
  return g;
}

function buildLuxuryYacht() {
  const g = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf2f4f7, roughness: 0.28, metalness: 0.12 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x102033, roughness: 0.12, metalness: 0.86 });
  const hull = new THREE.Mesh(makeHullGeo(3.6, 2.5, 22.0, 0.06), whiteMat);
  g.add(hull);
  const deck1 = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.1, 13.5), whiteMat);
  deck1.position.set(0, 2.3, -1.6);
  g.add(deck1);
  const win1 = new THREE.Mesh(new THREE.BoxGeometry(5.96, 0.85, 11.8), glassMat);
  win1.position.set(0, 2.5, -1.5);
  g.add(win1);
  const deck2 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.8, 8.6), whiteMat);
  deck2.position.set(0, 4.1, -2.5);
  g.add(deck2);
  const win2 = new THREE.Mesh(new THREE.BoxGeometry(4.56, 0.72, 7.2), glassMat);
  win2.position.set(0, 4.2, -2.3);
  g.add(win2);
  const arch = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.45, 0.9), whiteMat);
  arch.position.set(0, 5.4, -3.2);
  g.add(arch);
  const glow = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.16, 10.6), new THREE.MeshBasicMaterial({ color: 0xffe4ad }));
  glow.position.set(0, 3.25, -1.6);
  g.add(glow);
  const nav = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6), new THREE.MeshBasicMaterial({ color: 0xfff5db }));
  nav.position.set(0, 6.2, -3.2);
  g.add(nav);
  const wake = makeWakeMesh(6.2, 26);
  wake.position.set(0, 0.08, -23.5);
  g.add(wake);
  return g;
}

function buildCargoShip(hullHex = 0x223344) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(makeHullGeo(9.2, 8.8, 72, 0.14), new THREE.MeshStandardMaterial({ color: hullHex, roughness: 0.78 }));
  g.add(hull);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(17.8, 1.4, 62), new THREE.MeshStandardMaterial({ color: 0x8f2d28, roughness: 0.76 }));
  stripe.position.set(0, 0.6, -2);
  g.add(stripe);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(14.0, 12.0, 11.0), new THREE.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 0.7 }));
  bridge.position.set(0, 10.8, -23);
  g.add(bridge);
  const bridgeWin = new THREE.Mesh(new THREE.BoxGeometry(14.2, 1.4, 8.0), new THREE.MeshBasicMaterial({ color: 0xffdfa8 }));
  bridgeWin.position.set(0, 14.5, -22.2);
  g.add(bridgeWin);
  // Stacked colourful shipping containers
  const cCols = [0x2b6cb0, 0xb83c32, 0xc77d24, 0x2d6a4f, 0xd8dce0];
  for (let row = 0; row < 4; row++) {
    for (let stack = 0; stack < 3; stack++) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(12.2, 2.8, 8.6),
        new THREE.MeshStandardMaterial({ color: cCols[(row + stack) % cCols.length], roughness: 0.72 })
      );
      box.position.set(0, 6.2 + stack * 2.9, -8 + row * 10.5);
      g.add(box);
    }
  }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 10, 6), new THREE.MeshStandardMaterial({ color: 0xcbd5e1 }));
  mast.position.set(0, 21.0, -23);
  g.add(mast);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff3b3b }));
  beacon.position.set(0, 26.2, -23);
  g.add(beacon);
  return g;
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
  // Small glowing bollard lamps
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe4ad });
  for (const lx of [length * 0.44, length * 0.1]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6), lampMat);
    l.position.set(lx, 4.1, width * 0.42);
    g.add(l);
  }
  return g;
}

/**
 * Adds a rich, authentic Mumbai Harbour fleet (Indian fishing vessels, speedboats,
 * luxury yachts, distant cargo ships, wooden piers), flapping soaring seagulls,
 * and a subtle distant high-altitude aircraft with blinking nav beacons!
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

  // Traditional Indian fishing boats (upgraded in-place with sculpted Blender fishing_boat.glb!)
  const fishingSpecs = [
    { cx: -270, cz: -175, rx: 14, rz: 18, speed: 0.04, col: 0x2a6ca6, trim: 0xe87b35 },
    { cx: -265, cz: -145, rx: 12, rz: 16, speed: 0.035, col: 0x2a8068, trim: 0xe6b83a },
    { cx: -275, cz: 145, rx: 16, rz: 20, speed: 0.045, col: 0x9b3b3b, trim: 0xf4efe2 },
    { cx: 145, cz: 210, rx: 85, rz: 95, speed: 0.055, col: 0x3b6998, trim: 0xf08c2d },
    { cx: 65, cz: -295, rx: 75, rz: 65, speed: 0.06, col: 0x2d6a4f, trim: 0xe9c46a }
  ];
  const fishEntries = [];
  fishingSpecs.forEach((f, i) => {
    const m = buildIndianFishingBoat(f.col, f.trim);
    group.add(m);
    const entry = { mesh: m, ...f, phase: i * 1.3 };
    movingVessels.push(entry);
    fishEntries.push(entry);
  });
  gltfLoader.load('./models/fishing_boat.glb', (gltf) => {
    const tmpl = gltf.scene;
    fishEntries.forEach((entry, i) => {
      const holder = new THREE.Group();
      const inst = tmpl.clone(true);
      inst.traverse((n) => {
        if (n.isMesh && n.material?.name === 'FishBlue') {
          n.material = n.material.clone();
          n.material.color.setHex(fishingSpecs[i].col);
        }
      });
      holder.add(inst);
      const wake = makeWakeMesh(3.8, 17);
      wake.position.set(0, 0.08, -12.6);
      holder.add(wake);
      group.remove(entry.mesh);
      group.add(holder);
      entry.mesh = holder;
    });
  }, undefined, () => {});

  // Modern speedboats gliding swiftly across Mahim Bay (upgraded with Mint CC0 speedboat_hero.glb!)
  const speedSpecs = [
    { cx: 40, cz: 120, rx: 130, rz: 110, speed: 0.14, col: 0x1e6091 },
    { cx: 320, cz: -230, rx: 115, rz: 90, speed: 0.16, col: 0xc93545 }
  ];
  const speedEntries = [];
  speedSpecs.forEach((sp, i) => {
    const m = buildSpeedboat(sp.col);
    group.add(m);
    const entry = { mesh: m, ...sp, phase: i * 2.4 };
    movingVessels.push(entry);
    speedEntries.push(entry);
  });
  gltfLoader.load('./models/speedboat_hero.glb', (gltf) => {
    const tmpl = gltf.scene;
    tmpl.traverse((n) => {
      if (n.isMesh && n.material) {
        n.material.envMapIntensity = 0.65;
      }
    });
    speedEntries.forEach((entry) => {
      const holder = new THREE.Group();
      holder.add(tmpl.clone(true));
      const wake = makeWakeMesh(4.6, 25);
      wake.position.set(0, 0.09, -15.8);
      holder.add(wake);
      group.remove(entry.mesh);
      group.add(holder);
      entry.mesh = holder;
    });
  }, undefined, () => {});

  // Luxury yachts (upgraded in-place with sculpted Blender yacht_hero.glb!)
  const yachtSpecs = [
    { cx: -120, cz: 290, rx: 52, rz: 36, speed: 0.032 },
    { cx: 430, cz: -110, rx: 45, rz: 60, speed: 0.028 },
    { cx: 210, cz: -340, rx: 60, rz: 38, speed: 0.025 }
  ];
  const yachtEntries = [];
  yachtSpecs.forEach((y, i) => {
    const m = buildLuxuryYacht();
    group.add(m);
    const entry = { mesh: m, ...y, phase: i * 2.0 };
    movingVessels.push(entry);
    yachtEntries.push(entry);
  });
  gltfLoader.load('./models/yacht_hero.glb', (gltf) => {
    const tmpl = gltf.scene;
    yachtEntries.forEach((entry) => {
      const holder = new THREE.Group();
      holder.add(tmpl.clone(true));
      const wake = makeWakeMesh(6.2, 26);
      wake.position.set(0, 0.08, -23.5);
      holder.add(wake);
      group.remove(entry.mesh);
      group.add(holder);
      entry.mesh = holder;
    });
  }, undefined, () => {});

  // Distant cargo ships anchored near the Arabian Sea horizon (upgraded with Mint CC0 cargo_ship.glb!)
  const cargoShips = [];
  const cargoCoords = [
    [760, -320, 0.35, 0x223344],
    [840, 260, -0.55, 0x2f3b44],
    [620, 620, 1.05, 0x1f2d3a]
  ];
  for (const [cx, cz, rot, col] of cargoCoords) {
    const ship = buildCargoShip(col);
    ship.position.set(cx, 0, cz);
    ship.rotation.y = rot;
    group.add(ship);
    cargoShips.push({ mesh: ship, phase: cx * 0.01 });
  }
  gltfLoader.load('./models/cargo_ship.glb', (gltf) => {
    const tmpl = gltf.scene;
    tmpl.traverse((n) => {
      if (n.isMesh && n.material) {
        n.material.envMapIntensity = 0.45;
      }
    });
    cargoShips.forEach((entry, i) => {
      const [cx, cz, rot] = cargoCoords[i];
      const holder = new THREE.Group();
      holder.add(tmpl.clone(true));
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.6, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff3b3b }));
      beacon.position.set(0, 24.5, -22.5);
      holder.add(beacon);
      holder.position.set(cx, 0, cz);
      holder.rotation.y = rot;
      group.remove(entry.mesh);
      group.add(holder);
      entry.mesh = holder;
    });
  }, undefined, () => {});

  // Articulated flapping seagulls circling the Sea Link pylons & bay!
  const seagulls = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: 0xf4f6f9, side: THREE.DoubleSide });
  const wingGeo = new THREE.PlaneGeometry(1.5, 0.42);
  for (let i = 0; i < 16; i++) {
    const bg = new THREE.Group();
    const lWing = new THREE.Mesh(wingGeo, birdMat);
    lWing.position.x = -0.72;
    const rWing = new THREE.Mesh(wingGeo, birdMat);
    rWing.position.x = 0.72;
    bg.add(lWing, rWing);
    group.add(bg);
    seagulls.push({
      group: bg, lWing, rWing,
      cx: (i % 2 === 0 ? 110 : -140) + (i - 8) * 18,
      cz: -180 + (i % 5) * 95,
      r: 36 + (i % 4) * 22,
      h: 42 + (i % 5) * 11,
      speed: 0.24 + (i % 3) * 0.07,
      phase: i * 0.9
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
