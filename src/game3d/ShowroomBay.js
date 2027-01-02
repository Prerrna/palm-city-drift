import * as THREE from 'three';

export const SHOWROOM_POS = new THREE.Vector3(0, 140, 0);

/**
 * Generates a subtle glossy radial floor grid texture for the luxury showroom turntable.
 */
function makeTurntableTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
  g.addColorStop(0, '#182034');
  g.addColorStop(0.6, '#0d1222');
  g.addColorStop(0.95, '#090b16');
  g.addColorStop(1, '#00f0ff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle architectural radial rings & brushed ticks
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.16)';
  ctx.lineWidth = 2;
  for (const r of [90, 150, 210, 244]) {
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * 90, 256 + Math.sin(a) * 90);
    ctx.lineTo(256 + Math.cos(a) * 244, 256 + Math.sin(a) * 244);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Dedicated dark-luxury NFS Heat / Porsche Studio style 3D Showroom Garage Bay
 * mounted cleanly at SHOWROOM_POS (isolated from city traffic & buildings).
 */
export function buildShowroomBay(scene) {
  const group = new THREE.Group();
  group.position.copy(SHOWROOM_POS);
  group.visible = false;
  scene.add(group);

  // Rotating glossy obsidian turntable platform
  const turntable = new THREE.Group();
  group.add(turntable);

  const deck = new THREE.Mesh(
    new THREE.CylinderGeometry(4.15, 4.35, 0.24, 64),
    new THREE.MeshPhysicalMaterial({
      map: makeTurntableTexture(),
      color: 0xffffff,
      metalness: 0.5,
      roughness: 0.34,
      clearcoat: 0.45,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.42
    })
  );
  deck.position.y = -0.12;
  deck.receiveShadow = true;
  turntable.add(deck);

  // Glowing electric-blue outer LED turntable ring + hot-pink inner pulse ring
  const outerLed = new THREE.Mesh(
    new THREE.TorusGeometry(4.24, 0.04, 10, 72),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  outerLed.rotation.x = Math.PI / 2;
  outerLed.position.y = -0.02;
  turntable.add(outerLed);

  const innerLed = new THREE.Mesh(
    new THREE.TorusGeometry(3.48, 0.024, 8, 64),
    new THREE.MeshBasicMaterial({ color: 0xff2ea6 })
  );
  innerLed.rotation.x = Math.PI / 2;
  innerLed.position.y = 0.01;
  turntable.add(innerLed);

  // Wide seamless dark studio floor surrounding the turntable
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(22, 48),
    new THREE.MeshPhysicalMaterial({
      color: 0x070912,
      metalness: 0.55,
      roughness: 0.26,
      clearcoat: 0.6
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.24;
  group.add(floor);

  // Enclosed dark cyclorama studio dome walls with vertical glowing neon light ribs
  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(14.5, 14.5, 11.5, 40, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x0c1020,
      roughness: 0.82,
      metalness: 0.2,
      side: THREE.BackSide
    })
  );
  wall.position.y = 5.4;
  group.add(wall);

  const ribCount = 12;
  for (let i = 0; i < ribCount; i++) {
    const a = (i / ribCount) * Math.PI * 2;
    const isAccent = i % 3 === 0 ? 0xff2ea6 : i % 3 === 1 ? 0x38bdf8 : 0x9b5de5;
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 7.6, 0.11),
      new THREE.MeshBasicMaterial({ color: isAccent })
    );
    rib.position.set(Math.cos(a) * 14.1, 3.6, Math.sin(a) * 14.1);
    rib.lookAt(0, 3.6, 0);
    group.add(rib);
  }

  // Overhead sleek glowing rectangular LED softbox lightbank canopy
  const softboxMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x101320, metalness: 0.8, roughness: 0.3 });
  for (const [bx, bz, bw, bd] of [
    [0, 0, 5.4, 2.2],
    [-2.4, -2.5, 3.6, 0.65],
    [2.4, 2.5, 3.6, 0.65]
  ]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.3, 0.16, bd + 0.3), frameMat);
    frame.position.set(bx, 5.1, bz);
    group.add(frame);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(bw, bd), softboxMat);
    panel.rotation.x = Math.PI / 2;
    panel.position.set(bx, 5.01, bz);
    group.add(panel);
  }

  // Underground workshop props tucked safely at perimeter (tool cabinets, tire racks, illuminated signage, industrial bay door)
  const cabMat = new THREE.MeshStandardMaterial({ color: 0x1e2432, metalness: 0.65, roughness: 0.38 });
  const redCabMat = new THREE.MeshStandardMaterial({ color: 0x8f1d3a, metalness: 0.55, roughness: 0.36 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x12151b, roughness: 0.88, metalness: 0.08 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x2a3140, metalness: 0.78, roughness: 0.28 });

  // Illuminated workshop sign panel behind the turntable
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 128;
  const sCtx = signCanvas.getContext('2d');
  sCtx.fillStyle = '#090b14';
  sCtx.fillRect(0, 0, 512, 128);
  sCtx.strokeStyle = '#ff2ea6';
  sCtx.lineWidth = 5;
  sCtx.strokeRect(8, 8, 496, 112);
  sCtx.fillStyle = '#f8fafc';
  sCtx.font = 'bold 42px Inter, Arial, sans-serif';
  sCtx.textAlign = 'center';
  sCtx.fillText('PALM CITY TUNING', 256, 62);
  sCtx.fillStyle = '#38bdf8';
  sCtx.font = 'bold 20px Inter, Arial, sans-serif';
  sCtx.fillText('UNDERGROUND PERFORMANCE BAY', 256, 98);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.4),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  signMesh.position.set(0, 3.6, -11.4);
  group.add(signMesh);

  // Industrial roll-up bay door frame behind signage
  const bayDoor = new THREE.Mesh(new THREE.BoxGeometry(6.2, 4.2, 0.22), steelMat);
  bayDoor.position.set(0, 1.85, -11.8);
  group.add(bayDoor);

  // Rolling tool cabinets & workbenches flanking rear bay
  for (const side of [-1, 1]) {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.15, 0.72), side === -1 ? redCabMat : cabMat);
    cab.position.set(side * 5.2, 0.34, -9.6);
    cab.rotation.y = side * -0.25;
    group.add(cab);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.92, 0.8), cabMat);
    bench.position.set(side * 7.8, 0.22, -7.8);
    bench.rotation.y = side * -0.45;
    group.add(bench);
    // Performance tire stack
    const tireGeo = new THREE.TorusGeometry(0.32, 0.14, 10, 18);
    for (let t = 0; t < 3; t++) {
      const tire = new THREE.Mesh(tireGeo, rubberMat);
      tire.rotation.x = Math.PI / 2;
      tire.position.set(side * 6.4, -0.06 + t * 0.28, -9.2);
      group.add(tire);
    }
  }

  // Subtle floor neon strip accents framing workshop bay
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xff2ea6 });
  for (const sx of [-4.6, 4.6]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 5.2), stripMat);
    strip.position.set(sx, -0.22, -6.2);
    group.add(strip);
  }

  // Balanced studio 3-point automotive lighting rig (2 PointLights total — zero scene-wide shader bloat!)
  const key = new THREE.PointLight(0xfff5ea, 18, 28, 1.45);
  key.position.set(5.4, 5.4, 5.8);
  const blueRim = new THREE.PointLight(0x38bdf8, 14, 26, 1.45);
  blueRim.position.set(-6.2, 3.8, -4.6);
  group.add(key, blueRim);

  return { group, turntable, outerLed, innerLed };
}
