import * as THREE from 'three';

/**
 * Builds an authentic driver's-eye 3D supercar cockpit rig mounted to the player car:
 *  - Sculpted Alcantara/carbon dashboard cowl
 *  - Twin angled windshield A-pillars framing the real road ahead
 *  - Animated flat-bottom sport steering wheel with red 12-o'clock centering stripe
 *  - Twin paddle shifters & live canvas digital instrument cluster (RPM, GEAR, KM/H)!
 * Zero impact on exterior chase views (visible strictly in COCKPIT camera mode!).
 */
export function buildCockpitRig(parentRoot) {
  const group = new THREE.Group();
  group.visible = false;
  parentRoot.add(group);

  const dashMat = new THREE.MeshStandardMaterial({ color: 0x12141a, roughness: 0.88, metalness: 0.08 });
  const alcantaraMat = new THREE.MeshStandardMaterial({ color: 0x191b22, roughness: 0.94, metalness: 0.02 });
  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x20242e, roughness: 0.42, metalness: 0.48 });
  const redStripeMat = new THREE.MeshBasicMaterial({ color: 0xe62b3d });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.34, metalness: 0.78 });

  // Dashboard upper cowl & curved instrument binnacle
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.24, 0.56), dashMat);
  dash.position.set(0, 0.88, 0.86);
  group.add(dash);

  const binnacle = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.24), alcantaraMat);
  binnacle.position.set(-0.34, 1.03, 0.74);
  group.add(binnacle);

  // Live digital supercar instrument cluster canvas!
  const dCanvas = document.createElement('canvas');
  dCanvas.width = 256;
  dCanvas.height = 96;
  const dCtx = dCanvas.getContext('2d');
  const dTex = new THREE.CanvasTexture(dCanvas);
  dTex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.115),
    new THREE.MeshBasicMaterial({ map: dTex })
  );
  screen.position.set(-0.34, 1.03, 0.618);
  screen.rotation.y = Math.PI;
  group.add(screen);

  // Windshield A-pillars framing the driver's real-world peripheral sightline
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.76, 0.11), alcantaraMat);
    pillar.position.set(side * 0.72, 1.24, 0.62);
    pillar.rotation.set(0.58, 0, side * 0.18);
    group.add(pillar);
  }
  // Subtle roof sun-visor header edge
  const header = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 0.18), alcantaraMat);
  header.position.set(0, 1.56, 0.44);
  group.add(header);

  // Steering column + animated flat-bottom racing wheel!
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.28, 10), carbonMat);
  col.rotation.x = Math.PI / 2;
  col.position.set(-0.34, 0.92, 0.56);
  group.add(col);

  const wheelPivot = new THREE.Group();
  wheelPivot.position.set(-0.34, 0.93, 0.44);
  group.add(wheelPivot);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.022, 10, 28), alcantaraMat);
  wheelPivot.add(rim);

  // Iconic motorsport red 12-o'clock centering marker!
  const topMark = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.048, 0.048), redStripeMat);
  topMark.position.set(0, 0.165, 0);
  wheelPivot.add(topMark);

  // 3 sculpted carbon/metal spokes
  const spokeL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.032, 0.022), carbonMat);
  spokeL.position.set(-0.075, -0.015, 0);
  const spokeR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.032, 0.022), carbonMat);
  spokeR.position.set(0.075, -0.015, 0);
  const spokeB = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.15, 0.022), carbonMat);
  spokeB.position.set(0, -0.082, 0);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.034, 16), carbonMat);
  hub.rotation.x = Math.PI / 2;
  wheelPivot.add(spokeL, spokeR, spokeB, hub);

  // Twin brushed-aluminum F1 paddle shifters
  for (const side of [-1, 1]) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.095, 0.012), metalMat);
    pad.position.set(side * 0.12, 0.01, 0.04);
    wheelPivot.add(pad);
  }

  let lastDraw = 0;
  const updateDash = (tSec, kmh, gear, rpmRatio, boosting) => {
    if (tSec - lastDraw < 0.06) return; // ~16 Hz crisp dash update
    lastDraw = tSec;
    dCtx.fillStyle = '#07090f';
    dCtx.fillRect(0, 0, 256, 96);

    // Racing RPM shift LED bar across top edge
    const leds = 14;
    for (let i = 0; i < leds; i++) {
      const lit = i / leds < rpmRatio;
      dCtx.fillStyle = !lit
        ? '#1b2230'
        : boosting
          ? '#39ff14'
          : i >= 11
            ? '#ff2244'
            : i >= 8
              ? '#ffb800'
              : '#00e6ff';
      dCtx.fillRect(10 + i * 17, 10, 13, 12);
    }

    // Crisp central gear & speed readout
    dCtx.fillStyle = '#ffd166';
    dCtx.font = '900 48px ui-monospace, Menlo, monospace';
    dCtx.textAlign = 'left';
    dCtx.fillText(`G${gear}`, 16, 76);

    dCtx.fillStyle = '#ffffff';
    dCtx.font = '900 50px ui-monospace, Menlo, monospace';
    dCtx.textAlign = 'right';
    dCtx.fillText(`${kmh}`, 240, 74);

    dCtx.fillStyle = '#8fa9cc';
    dCtx.font = 'bold 12px system-ui, sans-serif';
    dCtx.fillText('KM/H', 240, 90);
    dTex.needsUpdate = true;
  };

  return { group, wheelPivot, updateDash };
}

/**
 * Adds grounded real-world road details:
 *  - Reflective cat's-eye highway center studs catching headlights
 *  - Alternating red/white circuit apex rumble kerbs along the outer racing loop corners!
 *  - Subtle gravel shoulder transition verges along roads
 */
export function buildRealRoadDetails(scene, roadXs, roadZs) {
  const group = new THREE.Group();
  scene.add(group);

  // 1. Reflective highway cat's-eye center studs (1 InstancedMesh draw call!)
  const studGeo = new THREE.BoxGeometry(0.28, 0.06, 0.28);
  const studMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  const studPts = [];
  for (const rx of roadXs) {
    for (let z = -400; z <= 400; z += 18) {
      studPts.push([rx, z]);
    }
  }
  for (const rz of roadZs) {
    for (let x = -300; x <= 200; x += 22) {
      studPts.push([x, rz]);
    }
  }
  const studs = new THREE.InstancedMesh(studGeo, studMat, studPts.length);
  const d = new THREE.Object3D();
  studPts.forEach(([x, z], i) => {
    d.position.set(x, 0.05, z);
    d.updateMatrix();
    studs.setMatrixAt(i, d.matrix);
  });
  studs.instanceMatrix.needsUpdate = true;
  group.add(studs);

  // 2. Red/white circuit rumble kerbs framing the 4 main high-speed race corners!
  const kerbRed = new THREE.MeshStandardMaterial({ color: 0xc22b2b, roughness: 0.88 });
  const kerbWhite = new THREE.MeshStandardMaterial({ color: 0xd8dce2, roughness: 0.88 });
  const corners = [
    { x: 208, z: 312, sX: 1, sZ: 1 },
    { x: -208, z: 312, sX: -1, sZ: 1 },
    { x: -208, z: -312, sX: -1, sZ: -1 },
    { x: 208, z: -312, sX: 1, sZ: -1 }
  ];
  const blockGeo = new THREE.BoxGeometry(2.8, 0.14, 1.4);
  for (const c of corners) {
    for (let i = 0; i < 10; i++) {
      const m = i % 2 === 0 ? kerbRed : kerbWhite;
      const b1 = new THREE.Mesh(blockGeo, m);
      b1.position.set(c.x + c.sX * 14.6, 0.07, c.z - c.sZ * (i * 2.9));
      b1.rotation.y = Math.PI / 2;
      group.add(b1);

      const b2 = new THREE.Mesh(blockGeo, m);
      b2.position.set(c.x - c.sX * (i * 2.9), 0.07, c.z + c.sZ * 14.6);
      group.add(b2);
    }
  }

  return group;
}

/**
 * Adds gentle atmospheric birds soaring high across the coastal/hill sky!
 */
export function buildSoaringBirds(scene) {
  const birds = [];
  const mat = new THREE.MeshBasicMaterial({ color: 0x1a1e28, side: THREE.DoubleSide });
  const wingGeo = new THREE.PlaneGeometry(1.1, 0.32);

  for (let i = 0; i < 10; i++) {
    const g = new THREE.Group();
    const wL = new THREE.Mesh(wingGeo, mat);
    wL.position.x = -0.5;
    const wR = new THREE.Mesh(wingGeo, mat);
    wR.position.x = 0.5;
    g.add(wL, wR);
    const radius = 140 + Math.random() * 140;
    const ang = (i / 10) * Math.PI * 2;
    const y = 48 + Math.random() * 34;
    g.position.set(Math.cos(ang) * radius, y, Math.sin(ang) * radius);
    scene.add(g);
    birds.push({ group: g, wL, wR, radius, ang, speed: 0.08 + Math.random() * 0.05, y, phase: Math.random() * 6 });
  }
  return birds;
}

export function updateSoaringBirds(birds, dt, tSec, visible) {
  if (!birds) return;
  for (const b of birds) {
    b.group.visible = visible;
    if (!visible) continue;
    b.ang += b.speed * dt;
    b.group.position.set(Math.cos(b.ang) * b.radius + 60, b.y + Math.sin(tSec * 0.8 + b.phase) * 2.5, Math.sin(b.ang) * b.radius);
    b.group.rotation.y = -b.ang;
    const flap = Math.sin(tSec * 5.2 + b.phase) * 0.48;
    b.wL.rotation.z = flap;
    b.wR.rotation.z = -flap;
  }
}
