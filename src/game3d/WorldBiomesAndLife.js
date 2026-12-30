import * as THREE from 'three';
import {
  buildContinuousTerrain,
  buildHighwayGuardrails,
  buildRealisticPine,
  makeNaturalGrainMap
} from './RealTerrain2026.js';

export const BIOMES = [
  { id: 'city', label: 'SEA LINK', timeKey: 'sunset', rain: false, groundColor: 0x3a3b42, roadTint: 0xffffff, mapBg: '#0c2030', mapRoad: 'rgba(218,230,242,0.58)', mapAccent: '#f0b85a', snow: false, gripMult: 1.0 },
  { id: 'sea', label: 'SEA VIEW', timeKey: 'day', rain: false, groundColor: 0xcab58f, roadTint: 0xd8dce2, mapBg: '#0c2640', mapRoad: 'rgba(245,240,228,0.6)', mapAccent: '#38d8f5', snow: false, gripMult: 1.0 },
  { id: 'mountain', label: 'MOUNTAIN', timeKey: 'sunset', rain: false, groundColor: 0x4b4e54, roadTint: 0xc0c6d0, mapBg: '#181c24', mapRoad: 'rgba(218,224,234,0.58)', mapAccent: '#e6a860', snow: false, gripMult: 0.96 },
  { id: 'hill', label: 'HILL', timeKey: 'day', rain: false, groundColor: 0x4b6e38, roadTint: 0xd4d8cf, mapBg: '#152418', mapRoad: 'rgba(232,240,224,0.58)', mapAccent: '#98db60', snow: false, gripMult: 1.0 },
  { id: 'ice', label: 'ICE', timeKey: 'night', rain: true, groundColor: 0xc0d2e0, roadTint: 0xaec6d9, mapBg: '#0c1c2e', mapRoad: 'rgba(210,234,248,0.72)', mapAccent: '#70e2f5', snow: true, gripMult: 0.62 }
];

/**
 * Builds continuous FBM-sculpted real-world biome terrains around flat carved highways
 * with 1:1 highway guardrails & exact solid colliders (zero primitive cones/spheres!).
 */
export function buildBiomeBackdrops(scene) {
  const root = new THREE.Group();
  scene.add(root);

  const grainMap = makeNaturalGrainMap();
  const groups = {
    city: new THREE.Group(),
    sea: new THREE.Group(),
    mountain: new THREE.Group(),
    hill: new THREE.Group(),
    ice: new THREE.Group()
  };
  const biomeColliders = {
    city: [],
    sea: [],
    mountain: [],
    hill: [],
    ice: []
  };

  const blockCenters = [];
  const rXs = [-312, -208, -104, 0, 104, 208];
  const rZs = [-416, -312, -208, -104, 0, 104, 208, 312, 416];
  for (let xi = 0; xi < rXs.length - 1; xi++) {
    for (let zi = 0; zi < rZs.length - 1; zi++) {
      blockCenters.push([(rXs[xi] + rXs[xi + 1]) * 0.5, (rZs[zi] + rZs[zi + 1]) * 0.5]);
    }
  }

  // 1. MOUNTAIN — Continuous ridged alpine peaks + organic multi-tier pines + steel guardrails!
  groups.mountain.add(buildContinuousTerrain('mountain', grainMap));
  buildHighwayGuardrails(groups.mountain, biomeColliders.mountain);
  blockCenters.forEach(([bx, bz], idx) => {
    const spots = idx % 2 === 0
      ? [[-20, -16], [18, -12], [-8, 18]]
      : [[-16, 12], [16, 16]];
    for (const [ox, oz] of spots) {
      const px = bx + ox;
      const pz = bz + oz;
      groups.mountain.add(buildRealisticPine(px, pz, 0.85 + ((idx * 7 + ox) & 3) * 0.14, false));
      biomeColliders.mountain.push({ minX: px - 0.85, maxX: px + 0.85, minZ: pz - 0.85, maxZ: pz + 0.85 });
    }
  });

  // 2. HILL — Continuous rolling sunlit hills + cypress/pine hedgerows + guardrails!
  groups.hill.add(buildContinuousTerrain('hill', grainMap));
  buildHighwayGuardrails(groups.hill, biomeColliders.hill);
  blockCenters.forEach(([bx, bz], idx) => {
    const spots = [[-19, -15], [19, 15]];
    for (const [ox, oz] of spots) {
      const px = bx + ox;
      const pz = bz + oz;
      groups.hill.add(buildRealisticPine(px, pz, 0.72 + (idx % 3) * 0.1, false));
      biomeColliders.hill.push({ minX: px - 0.8, maxX: px + 0.8, minZ: pz - 0.8, maxZ: pz + 0.8 });
    }
  });

  // 3. ICE — Continuous Arctic glacier valley + frost-dusted conifers + steel guardrails!
  groups.ice.add(buildContinuousTerrain('ice', grainMap));
  buildHighwayGuardrails(groups.ice, biomeColliders.ice);
  blockCenters.forEach(([bx, bz], idx) => {
    if (idx % 2 === 0) {
      const px = bx + 16;
      const pz = bz - 14;
      groups.ice.add(buildRealisticPine(px, pz, 0.82 + (idx % 3) * 0.12, true));
      biomeColliders.ice.push({ minX: px - 0.8, maxX: px + 0.8, minZ: pz - 0.8, maxZ: pz + 0.8 });
    }
  });
  const auroraMat = new THREE.MeshBasicMaterial({
    color: 0x3ecfa4,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const aurora = new THREE.Mesh(new THREE.PlaneGeometry(1400, 120, 24, 1), auroraMat);
  const posAttr = aurora.geometry.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    posAttr.setZ(i, Math.sin(posAttr.getX(i) * 0.009) * 80);
  }
  aurora.geometry.computeVertexNormals();
  aurora.position.set(-100, 290, -520);
  groups.ice.add(aurora);

  // 4. SEA VIEW — Continuous coastal dunes + wooden ocean pier (zero city buildings!)
  groups.sea.add(buildContinuousTerrain('sea', grainMap));
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x7d5a3b, roughness: 0.94, envMapIntensity: 0.1 });
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(110, 0.7, 14), pierMat);
  pierDeck.position.set(315, 2.2, -160);
  groups.sea.add(pierDeck);
  for (let x = 266; x <= 364; x += 14) {
    for (const pz of [-165, -155]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 5, 6), pierMat);
      post.position.set(x, 0, pz);
      groups.sea.add(post);
    }
  }
  // West side highway guardrail keeping sea-view drivers cleanly on the coastal road
  const seaRailMat = new THREE.MeshStandardMaterial({ color: 0x8d95a0, roughness: 0.5, metalness: 0.55 });
  const westRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 864), seaRailMat);
  westRail.position.set(-328, 0.68, 0);
  groups.sea.add(westRail);
  biomeColliders.sea.push({ minX: -328.8, maxX: -327.2, minZ: -432, maxZ: 432 });

  Object.values(groups).forEach((g) => {
    g.visible = false;
    root.add(g);
  });
  groups.city.visible = true;

  return { root, groups, biomeColliders, aurora };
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
