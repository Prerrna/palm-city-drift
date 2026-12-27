import * as THREE from 'three';

/**
 * Builds a menacing black-and-white 3D Police Interceptor with
 * flashing red/blue rooftop lightbar casting real dynamic glare.
 */
export function buildPoliceCar() {
  const root = new THREE.Group();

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

  // Sculpted beveled interceptor body (+Z forward)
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
    bevelSegments: 3
  });
  baseGeom.translate(0, 0, -0.91);
  baseGeom.rotateY(-Math.PI / 2);
  baseGeom.computeVertexNormals();
  const base = new THREE.Mesh(baseGeom, blackMat);
  base.castShadow = true;
  root.add(base);

  // Crisp white cruiser door panel band
  const doors = new THREE.Mesh(new THREE.BoxGeometry(2.13, 0.56, 2.02), whiteMat);
  doors.position.set(0, 0.68, -0.06);
  root.add(doors);

  // Aggressive front push-bar bull bumper
  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(1.48, 0.44, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x1e222b, metalness: 0.85, roughness: 0.3 })
  );
  bar.position.set(0, 0.54, 2.48);
  root.add(bar);

  // Sloped glass cabin + white roof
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
    bevelSegments: 3
  });
  cabGeom.translate(0, 0, -0.78);
  cabGeom.rotateY(-Math.PI / 2);
  cabGeom.computeVertexNormals();
  const cabin = new THREE.Mesh(cabGeom, glassMat);
  root.add(cabin);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.07, 1.18), whiteMat);
  roof.position.set(0, 1.5, -0.38);
  root.add(roof);

  // Rooftop lightbar mount
  const barBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 0.12, 0.34),
    new THREE.MeshStandardMaterial({ color: 0x11151d })
  );
  barBase.position.set(0, 1.64, -0.05);
  root.add(barBase);

  const redMat = new THREE.MeshBasicMaterial({ color: 0xff1e3c });
  const blueMat = new THREE.MeshBasicMaterial({ color: 0x1e8cff });
  const redBulb = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.32), redMat);
  redBulb.position.set(-0.36, 1.68, -0.05);
  const blueBulb = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.32), blueMat);
  blueBulb.position.set(0.36, 1.68, -0.05);
  root.add(redBulb, blueBulb);

  // Real alternating red & blue light casting glow on the street!
  const redLight = new THREE.PointLight(0xff1e3c, 0, 22);
  redLight.position.set(-0.8, 2.1, -0.05);
  const blueLight = new THREE.PointLight(0x1e8cff, 0, 22);
  blueLight.position.set(0.8, 2.1, -0.05);
  root.add(redLight, blueLight);

  // Wheels
  const wm = new THREE.MeshStandardMaterial({ color: 0x14171e, roughness: 0.9 });
  const wheels = [];
  for (const [wx, wz] of [[-1.06, 1.48], [1.06, 1.48], [-1.06, -1.48], [1.06, -1.48]]) {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 14), wm);
    wh.rotation.z = Math.PI / 2;
    wh.position.set(wx, 0.38, wz);
    root.add(wh);
    wheels.push(wh);
  }

  // Headlights & Taillights
  const hm = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const tm = new THREE.MeshBasicMaterial({ color: 0xff2244 });
  for (const lx of [-0.68, 0.68]) {
    const hMesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 0.12), hm);
    hMesh.position.set(lx, 0.68, 2.42);
    root.add(hMesh);
    const tMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.15, 0.12), tm);
    tMesh.position.set(lx, 0.68, -2.42);
    root.add(tMesh);
  }

  return { root, redBulb, blueBulb, redLight, blueLight, wheels };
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
