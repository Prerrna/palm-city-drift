import * as THREE from 'three';

export const BIOMES = [
  { id: 'city', label: 'CITY', timeKey: 'sunset', rain: false, groundColor: 0x3a3b42, roadTint: 0xffffff, mapBg: '#0b1426', mapRoad: 'rgba(220,234,255,0.52)', mapAccent: '#00f0ff', snow: false },
  { id: 'sea', label: 'SEA VIEW', timeKey: 'day', rain: false, groundColor: 0xe6c795, roadTint: 0xeef3f8, mapBg: '#0a2540', mapRoad: 'rgba(255,250,238,0.6)', mapAccent: '#38e8ff', snow: false },
  { id: 'mountain', label: 'MOUNTAIN', timeKey: 'sunset', rain: false, groundColor: 0x4e545c, roadTint: 0xcbd2dc, mapBg: '#161b26', mapRoad: 'rgba(218,224,234,0.58)', mapAccent: '#ffb866', snow: false },
  { id: 'hill', label: 'HILL', timeKey: 'day', rain: false, groundColor: 0x4a7840, roadTint: 0xe6eadc, mapBg: '#13261a', mapRoad: 'rgba(235,244,225,0.58)', mapAccent: '#a8ff60', snow: false },
  { id: 'ice', label: 'ICE', timeKey: 'night', rain: true, groundColor: 0xcfe8f7, roadTint: 0xaedcff, mapBg: '#0a1c30', mapRoad: 'rgba(210,242,255,0.72)', mapAccent: '#7ef6ff', snow: true }
];

/**
 * Builds sculpted outer scenic biome landmarks around the race perimeter:
 *  - MOUNTAIN: towering snow-capped alpine peaks + rocky ridges + pines
 *  - HILL: rolling sunlit green hills + cypress clusters
 *  - ICE: translucent glacier icebergs + crystalline snow banks + aurora ribbon
 *  - SEA VIEW: coastal limestone cliffs + glowing oceanfront wooden pier
 * Each biome group toggles cleanly via .visible = true/false (zero rebuild hitch!).
 */
export function buildBiomeBackdrops(scene) {
  const root = new THREE.Group();
  scene.add(root);

  const groups = {
    city: new THREE.Group(),
    sea: new THREE.Group(),
    mountain: new THREE.Group(),
    hill: new THREE.Group(),
    ice: new THREE.Group()
  };

  // 1. MOUNTAIN — Dramatic ring of jagged snow-capped alpine peaks framing the horizon
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x565d68, roughness: 0.92, flatShading: true });
  const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xeff6ff, roughness: 0.72, flatShading: true });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x1d4d32, roughness: 0.88, flatShading: true });
  for (let i = 0; i < 20; i++) {
    const ang = (i / 20) * Math.PI * 2;
    const dist = 560 + (i % 3) * 90;
    const x = Math.cos(ang) * dist - 40;
    const z = Math.sin(ang) * dist;
    const h = 155 + (i % 4) * 55;
    const r = 110 + (i % 3) * 40;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), rockMat);
    peak.position.set(x, h * 0.45, z);
    peak.rotation.y = ang * 1.7;
    groups.mountain.add(peak);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.44, h * 0.42, 7), snowCapMat);
    cap.position.set(x, h * 0.74, z);
    cap.rotation.y = peak.rotation.y;
    groups.mountain.add(cap);
  }
  // Alpine pines tucked right outside road ring
  for (let z = -390; z <= 390; z += 48) {
    for (const px of [-360, -395, 250]) {
      const tree = new THREE.Mesh(new THREE.ConeGeometry(6.5, 22, 6), pineMat);
      tree.position.set(px + Math.sin(z) * 10, 11, z);
      groups.mountain.add(tree);
    }
  }

  // 2. HILL — Lush rolling green hillside domes & slender Mediterranean cypress trees
  const hillMatA = new THREE.MeshStandardMaterial({ color: 0x4b8f42, roughness: 0.92 });
  const hillMatB = new THREE.MeshStandardMaterial({ color: 0x67a84a, roughness: 0.9 });
  const cypMat = new THREE.MeshStandardMaterial({ color: 0x265c2b, roughness: 0.85 });
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2;
    const dist = 540 + (i % 2) * 85;
    const x = Math.cos(ang) * dist - 40;
    const z = Math.sin(ang) * dist;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(120 + (i % 3) * 35, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      i % 2 === 0 ? hillMatA : hillMatB
    );
    dome.scale.set(1.25, 0.58, 1.0);
    dome.position.set(x, -8, z);
    groups.hill.add(dome);
  }
  for (let z = -390; z <= 390; z += 44) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 3.6, 20, 7), cypMat);
    c.position.set(-356 + (z % 20) * 0.5, 10, z);
    groups.hill.add(c);
  }

  // 3. ICE — Shimmering blue glaciers, snow mounds & glowing polar aurora ribbons!
  const iceMat = new THREE.MeshPhysicalMaterial({
    color: 0x99dcff,
    roughness: 0.14,
    metalness: 0.15,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.88
  });
  const driftMat = new THREE.MeshStandardMaterial({ color: 0xe6f3ff, roughness: 0.65 });
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2;
    const dist = 520 + (i % 3) * 75;
    const x = Math.cos(ang) * dist - 30;
    const z = Math.sin(ang) * dist;
    const h = 110 + (i % 4) * 45;
    const berg = new THREE.Mesh(new THREE.ConeGeometry(75 + (i % 3) * 26, h, 5), i % 2 === 0 ? iceMat : driftMat);
    berg.position.set(x, h * 0.42, z);
    berg.rotation.y = ang * 2.1;
    groups.ice.add(berg);
  }
  // Glowing teal/violet Northern Lights aurora ribbon high across sky!
  const auroraMat = new THREE.MeshBasicMaterial({
    color: 0x38ffbe,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const aurora = new THREE.Mesh(new THREE.PlaneGeometry(1400, 140, 24, 1), auroraMat);
  const posAttr = aurora.geometry.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const px = posAttr.getX(i);
    posAttr.setZ(i, Math.sin(px * 0.009) * 80);
  }
  aurora.geometry.computeVertexNormals();
  aurora.position.set(-100, 280, -480);
  groups.ice.add(aurora);

  // 4. SEA VIEW — Glowing sunset boardwalk pier extending into the turquoise ocean!
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x8f623d, roughness: 0.86 });
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(110, 0.7, 14), pierMat);
  pierDeck.position.set(315, 2.2, -160);
  groups.sea.add(pierDeck);
  for (let x = 266; x <= 364; x += 14) {
    for (const pz of [-165, -155]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 5, 6), pierMat);
      post.position.set(x, 0, pz);
      groups.sea.add(post);
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffe49e })
      );
      lamp.position.set(x, 3.6, pz);
      groups.sea.add(lamp);
    }
  }

  Object.values(groups).forEach((g) => {
    g.visible = false;
    root.add(g);
  });
  groups.city.visible = true;

  return { root, groups, aurora };
}

/**
 * Builds articulated animated pedestrians strolling cleanly on sidewalks & boardwalk.
 * Zero collision/road intrusion, varied outfits & skin tones!
 */
export function buildPedestrians(scene, OCEAN_X) {
  const skinTones = [0xf2c9a5, 0xd9a075, 0xa86f49, 0x6e4326, 0xf7d8bf];
  const shirtColors = [0xff4fa3, 0x00c8ff, 0xffffff, 0xffb800, 0x39ff88, 0x8b5cf6, 0xff6b4a, 0x1e293b];
  const pantsColors = [0x1e293b, 0x334155, 0x1d4ed8, 0xe2e8f0, 0x44403c];

  const peds = [];
  const lanes = [
    { x: OCEAN_X - 4.2, zMin: -360, zMax: 360 }, // Ocean Drive boardwalk east!
    { x: 192.4, zMin: -360, zMax: 360 },          // Ocean Drive west sidewalk!
    { x: -16.2, zMin: -340, zMax: 340 },          // Central avenue west sidewalk
    { x: 16.2, zMin: -340, zMax: 340 }            // Central avenue east sidewalk
  ];

  const headGeo = new THREE.SphereGeometry(0.18, 8, 8);
  const torsoGeo = new THREE.BoxGeometry(0.42, 0.56, 0.24);
  const limbGeo = new THREE.BoxGeometry(0.13, 0.56, 0.14);
  const legGeo = new THREE.BoxGeometry(0.15, 0.68, 0.15);

  for (let i = 0; i < 28; i++) {
    const lane = lanes[i % lanes.length];
    const g = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: skinTones[i % skinTones.length], roughness: 0.78 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColors[(i * 3) % shirtColors.length], roughness: 0.72 });
    const pantMat = new THREE.MeshStandardMaterial({ color: pantsColors[(i * 2) % pantsColors.length], roughness: 0.85 });

    const torso = new THREE.Mesh(torsoGeo, shirtMat);
    torso.position.y = 1.05;
    g.add(torso);

    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.y = 1.54;
    g.add(head);

    const armL = new THREE.Mesh(limbGeo, skinMat);
    armL.position.set(-0.29, 1.02, 0);
    const armR = new THREE.Mesh(limbGeo, skinMat);
    armR.position.set(0.29, 1.02, 0);
    const legL = new THREE.Mesh(legGeo, pantMat);
    legL.position.set(-0.11, 0.42, 0);
    const legR = new THREE.Mesh(legGeo, pantMat);
    legR.position.set(0.11, 0.42, 0);
    g.add(armL, armR, legL, legR);

    const z = lane.zMin + ((i * 53) % (lane.zMax - lane.zMin));
    const dir = i % 2 === 0 ? 1 : -1;
    g.position.set(lane.x + (Math.random() - 0.5) * 1.1, 0.25, z);
    g.rotation.y = dir === 1 ? 0 : Math.PI;
    scene.add(g);

    peds.push({
      group: g,
      armL,
      armR,
      legL,
      legR,
      x: g.position.x,
      z,
      zMin: lane.zMin,
      zMax: lane.zMax,
      dir,
      speed: 1.55 + Math.random() * 0.9,
      phase: Math.random() * Math.PI * 2
    });
  }
  return peds;
}

export function updatePedestrians(peds, dt, tSec) {
  if (!peds) return;
  for (const p of peds) {
    p.z += p.dir * p.speed * dt;
    if (p.z > p.zMax) { p.z = p.zMax; p.dir = -1; }
    if (p.z < p.zMin) { p.z = p.zMin; p.dir = 1; }
    p.group.position.set(p.x, 0.25, p.z);
    p.group.rotation.y = p.dir === 1 ? 0 : Math.PI;
    const swing = Math.sin(tSec * 5.8 + p.phase) * 0.52;
    p.legL.rotation.x = swing;
    p.legR.rotation.x = -swing;
    p.armL.rotation.x = -swing * 0.72;
    p.armR.rotation.x = swing * 0.72;
  }
}

/**
 * Rotating bite-sized in-race & driving missions rewarding bonus Cash + REP!
 */
export const MISSION_DEFS = [
  { id: 'speed_200', title: 'HIT 200 KM/H', target: 200, unit: 'KM/H', cash: 800, rep: 320 },
  { id: 'drift_1000', title: 'DRIFT 1,000 PTS', target: 1000, unit: 'PTS', cash: 1100, rep: 450 },
  { id: 'nitro_3', title: 'FIRE NITRO 3×', target: 3, unit: 'NOS', cash: 700, rep: 280 },
  { id: 'overtake_2', title: 'OVERTAKE 2 CARS', target: 2, unit: 'PASS', cash: 1000, rep: 400 },
  { id: 'clean_18', title: 'CLEAN DRIVE 18s', target: 18, unit: 's', cash: 900, rep: 360 }
];
