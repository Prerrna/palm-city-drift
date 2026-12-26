import * as THREE from 'three';

/**
 * Cross-game mechanics inspired by PUBG, Rocket League, Burnout,
 * Forza Horizon, and TrackMania — cleanly integrated into 3D Vice City!
 */

// 1. TrackMania / Mario Kart 3D Neon Stunt Jump Ramps
export function buildJumpRamps(scene) {
  const specs = [
    { x: 208, z: -40, rotY: 0 },
    { x: 208, z: 120, rotY: Math.PI },
    { x: 0, z: -120, rotY: 0 },
    { x: 0, z: 100, rotY: Math.PI },
    { x: -104, z: -220, rotY: 0 },
    { x: -208, z: 180, rotY: Math.PI },
    { x: 104, z: 312, rotY: Math.PI / 2 },
    { x: -104, z: -312, rotY: -Math.PI / 2 }
  ];

  const rampMat = new THREE.MeshStandardMaterial({
    color: 0x1e2235,
    metalness: 0.6,
    roughness: 0.35
  });
  const trimMat = new THREE.MeshBasicMaterial({ color: 0xffb800 });
  const arrowMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });

  const ramps = [];
  for (const s of specs) {
    const g = new THREE.Group();
    g.position.set(s.x, 0, s.z);
    g.rotation.y = s.rotY;

    // Wedge geometry (length 11m, width 9.5m, lip height 2.9m)
    const shape = new THREE.Shape();
    shape.moveTo(-5.5, 0);
    shape.lineTo(5.5, 0);
    shape.lineTo(5.5, 2.9);
    shape.closePath();

    const geom = new THREE.ExtrudeGeometry(shape, { depth: 9.5, bevelEnabled: false });
    geom.translate(0, 0, -4.75);
    geom.rotateY(-Math.PI / 2);
    const mesh = new THREE.Mesh(geom, rampMat);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    g.add(mesh);

    // Glowing lip edge & side rails
    const lip = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.25, 0.35), trimMat);
    lip.position.set(0, 2.95, 5.4);
    g.add(lip);
    for (const sx of [-4.8, 4.8]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 11.2), arrowMat);
      rail.position.set(sx, 1.5, 0);
      rail.rotation.x = -0.255;
      g.add(rail);
    }

    scene.add(g);
    ramps.push({ ...s, radius: 6.2, cooldown: 0 });
  }
  return ramps;
}

// 2. PUBG Shrinking Electric Blue Zone Wall
export function buildBlueZone(scene) {
  const geom = new THREE.CylinderGeometry(1, 1, 150, 48, 1, true);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x0088ff,
    transparent: true,
    opacity: 0.26,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.y = 75;
  mesh.visible = false;
  scene.add(mesh);

  // Bright top rim ring for clear visibility from anywhere
  const rimGeom = new THREE.TorusGeometry(1, 0.015, 8, 64);
  const rim = new THREE.Mesh(
    rimGeom,
    new THREE.MeshBasicMaterial({ color: 0x45d8ff, transparent: true, opacity: 0.85 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.6;
  rim.visible = false;
  scene.add(rim);

  return {
    mesh,
    rim,
    cx: 0,
    cz: 0,
    radius: 440,
    targetCx: 0,
    targetCz: 0,
    targetRadius: 110,
    active: false
  };
}

// 3. PUBG Supply Airdrop Crate (Red Smoke Pillar + Parachute!)
export function spawnAirdropMesh(scene, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 65, z);

  // Classic PUBG blue/red metal supply crate
  const crate = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 2.4, 3.4),
    new THREE.MeshStandardMaterial({ color: 0x1d4e89, roughness: 0.45, metalness: 0.4 })
  );
  crate.castShadow = true;
  g.add(crate);

  const lid = new THREE.Mesh(
    new THREE.BoxGeometry(3.55, 0.45, 3.55),
    new THREE.MeshStandardMaterial({ color: 0xc1121f, roughness: 0.45 })
  );
  lid.position.y = 1.3;
  g.add(lid);

  // Parachute canopy while descending
  const chute = new THREE.Mesh(
    new THREE.SphereGeometry(5.8, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xfff3e0, side: THREE.DoubleSide, roughness: 0.85 })
  );
  chute.position.y = 7.5;
  g.add(chute);

  // Huge rising column of glowing RED smoke visible across the entire city!
  const smoke = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 2.8, 85, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xff2442,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  smoke.position.y = 42;
  g.add(smoke);

  scene.add(g);
  return { group: g, chute, smoke, x, y: 65, z, landed: false, collected: false };
}

// 4. Floating Arcade Power-Up Cubes (EMP / Repair / Overdrive)
export function buildPowerUps(scene) {
  const spots = [
    { x: 208, z: -200, kind: 'emp' },
    { x: 208, z: 220, kind: 'repair' },
    { x: 0, z: 0, kind: 'nos' },
    { x: -104, z: -104, kind: 'emp' },
    { x: -208, z: -160, kind: 'repair' },
    { x: 104, z: 208, kind: 'nos' },
    { x: -104, z: 260, kind: 'emp' },
    { x: 104, z: -260, kind: 'nos' }
  ];
  const colorMap = { emp: 0x00f0ff, repair: 0x39ff14, nos: 0xffb800 };
  const items = [];
  for (const s of spots) {
    const col = colorMap[s.kind];
    const g = new THREE.Group();
    g.position.set(s.x, 1.8, s.z);
    const cube = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.5, 0),
      new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.9,
        roughness: 0.15,
        metalness: 0.5
      })
    );
    g.add(cube);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.12, 8, 24),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7 })
    );
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    scene.add(g);
    items.push({ ...s, group: g, cube, ring, respawn: 0 });
  }
  return items;
}

// 5. Expanding 3D EMP Shockwave Dome
export function spawnEmpWave(scene, x, z) {
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 16),
    new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.52,
      wireframe: true
    })
  );
  sphere.position.set(x, 1.2, z);
  scene.add(sphere);
  return { mesh: sphere, life: 0.7, maxLife: 0.7, maxRadius: 48 };
}
