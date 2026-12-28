import * as THREE from 'three';

export const BRIDGE_X0 = 222;
export const BRIDGE_X1 = 490;
export const ISLAND_X1 = 540;
export const BRIDGE_HALF_W = 11.8;

/**
 * Returns the exact bridge deck elevation (and longitudinal slope!) at world (x, z).
 * Returns { onBridge: false, y: 0, slope: 0 } when off the bridge/island deck.
 */
export function sampleBridgeHeight(x, z) {
  if (x < BRIDGE_X0 || x > ISLAND_X1) return { onBridge: false, y: 0, slope: 0 };
  const inBridgeSpan = x <= BRIDGE_X1 && Math.abs(z) <= BRIDGE_HALF_W + 0.5;
  const inIsland = x > BRIDGE_X1 && Math.abs(z) <= 23.5;
  if (!inBridgeSpan && !inIsland) return { onBridge: false, y: 0, slope: 0 };

  if (x > BRIDGE_X1) {
    return { onBridge: true, y: 3.0, slope: 0 };
  }

  // Smooth cosine arch from 0m (Ocean Drive) up to +7.0m (center span) -> +3.0m (Harbor Island)
  const len = BRIDGE_X1 - BRIDGE_X0;
  const t = (x - BRIDGE_X0) / len;
  const baseRamp = t * 3.0;
  const arch = Math.sin(t * Math.PI) * 5.2;
  const y = Math.max(0, baseRamp + arch);

  const dBase = 3.0 / len;
  const dArch = (Math.PI / len) * Math.cos(t * Math.PI) * 5.2;
  return { onBridge: true, y, slope: dBase + dArch };
}

/**
 * Builds an iconic drivable Miami cable-stayed Suspension Bridge extending East
 * from Ocean Drive (x=222, z=0) across the beach & Atlantic bay to a Harbor Lookout Island!
 * Visible strictly in CITY view; includes 1:1 solid jersey barrier colliders.
 */
export function buildCityBridge(cityGroup, cityColliders, lampBulbMaterials, preset) {
  const group = new THREE.Group();
  cityGroup.add(group);

  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x262932,
    roughness: 0.86,
    metalness: 0.06,
    envMapIntensity: 0.16
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xc8cdd4,
    roughness: 0.9,
    metalness: 0.04,
    envMapIntensity: 0.18
  });
  const barrierMat = new THREE.MeshStandardMaterial({
    color: 0xadb4be,
    roughness: 0.88,
    metalness: 0.05
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x2b3240,
    roughness: 0.52,
    metalness: 0.55
  });
  const cableMat = new THREE.MeshStandardMaterial({
    color: 0xe6ebf2,
    roughness: 0.4,
    metalness: 0.45
  });
  const yellowMat = new THREE.MeshBasicMaterial({ color: 0xe6be4c });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xe4e8ef });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b0,
    emissive: 0xffc66d,
    emissiveIntensity: preset.lampGlow
  });
  lampBulbMaterials.push(lampMat);

  // 1. Arched roadway deck segments matching sampleBridgeHeight() EXACTLY!
  const segs = 36;
  const segLen = (BRIDGE_X1 - BRIDGE_X0) / segs;
  for (let i = 0; i < segs; i++) {
    const xA = BRIDGE_X0 + i * segLen;
    const xB = xA + segLen;
    const xM = (xA + xB) * 0.5;
    const yA = sampleBridgeHeight(xA, 0).y;
    const yB = sampleBridgeHeight(xB, 0).y;
    const yM = (yA + yB) * 0.5;
    const dx = xB - xA;
    const dy = yB - yA;
    const pitch = Math.atan2(dy, dx);
    const hyp = Math.hypot(dx, dy) + 0.18;

    const slab = new THREE.Mesh(new THREE.BoxGeometry(hyp, 1.35, BRIDGE_HALF_W * 2), deckMat);
    slab.position.set(xM, yM - 0.67, 0);
    slab.rotation.z = pitch;
    slab.receiveShadow = true;
    group.add(slab);

    // Concrete underside apron fascia beam
    const apron = new THREE.Mesh(new THREE.BoxGeometry(hyp, 0.55, BRIDGE_HALF_W * 2 + 0.9), concreteMat);
    apron.position.set(xM, yM - 0.85, 0);
    apron.rotation.z = pitch;
    group.add(apron);

    // Double yellow centerline & dashed edge lane stripes following the arch
    for (const oz of [-0.36, 0.36]) {
      const cLine = new THREE.Mesh(new THREE.PlaneGeometry(hyp, 0.24), yellowMat);
      cLine.rotation.x = -Math.PI / 2;
      cLine.rotation.y = 0;
      cLine.rotation.order = 'ZYX';
      cLine.rotation.z = pitch;
      cLine.position.set(xM, yM + 0.04, oz);
      group.add(cLine);
    }
    if (i % 2 === 0) {
      for (const lz of [-5.8, 5.8]) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(hyp * 0.72, 0.2), whiteMat);
        dash.rotation.x = -Math.PI / 2;
        dash.rotation.order = 'ZYX';
        dash.rotation.z = pitch;
        dash.position.set(xM, yM + 0.04, lz);
        group.add(dash);
      }
    }

    // Left & Right concrete jersey barriers + steel top handrails
    for (const side of [-1, 1]) {
      const bz = side * (BRIDGE_HALF_W - 0.35);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(hyp, 1.05, 0.72), barrierMat);
      wall.position.set(xM, yM + 0.52, bz);
      wall.rotation.z = pitch;
      group.add(wall);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(hyp, 0.14, 0.16), steelMat);
      rail.position.set(xM, yM + 1.28, bz);
      rail.rotation.z = pitch;
      group.add(rail);
    }

    // Overhead bridge streetlamps every 4 segments
    if (i % 4 === 2) {
      for (const side of [-1, 1]) {
        const lz = side * (BRIDGE_HALF_W - 0.35);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 7.6, 6), steelMat);
        pole.position.set(xM, yM + 3.8, lz);
        group.add(pole);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 2.2), steelMat);
        arm.position.set(xM, yM + 7.55, lz - side * 1.0);
        group.add(arm);
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 1.1), lampMat);
        bulb.position.set(xM, yM + 7.42, lz - side * 1.9);
        group.add(bulb);
      }
    }
  }

  // 2. Twin Iconic Tapered Concrete Cable-Stayed Pylons + Diagonal Stay Cables!
  const pylonXs = [322, 412];
  for (const px of pylonXs) {
    const py = sampleBridgeHeight(px, 0).y;
    // Deep water concrete foundation piers plunging below bay surface
    for (const side of [-1, 1]) {
      const pz = side * (BRIDGE_HALF_W + 0.2);
      const col = new THREE.Mesh(new THREE.BoxGeometry(4.4, py + 10, 2.8), concreteMat);
      col.position.set(px, (py - 10) * 0.5, pz);
      group.add(col);

      // Tapered upward architectural pylon tower
      const mastH = 40;
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 2.2, mastH, 4),
        concreteMat
      );
      mast.rotation.y = Math.PI / 4;
      mast.position.set(px, py + mastH * 0.5, pz);
      mast.castShadow = true;
      group.add(mast);

      // Subtle warm aviation beacon cap at pylon peak
      const peakCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.48, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xff3a4c })
      );
      peakCap.position.set(px, py + mastH + 0.4, pz);
      group.add(peakCap);

      // Fan of 6 crisp steel stay cables descending left & right to the deck edge!
      for (const dir of [-1, 1]) {
        for (let ci = 1; ci <= 5; ci++) {
          const anchorX = px + dir * (ci * 11.5);
          if (anchorX < BRIDGE_X0 + 8 || anchorX > BRIDGE_X1 - 8) continue;
          const anchorY = sampleBridgeHeight(anchorX, 0).y + 0.8;
          const topX = px;
          const topY = py + mastH - 2.0 - (5 - ci) * 2.6;
          const dx = anchorX - topX;
          const dy = anchorY - topY;
          const len = Math.hypot(dx, dy);
          const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, len, 5), cableMat);
          cable.position.set((topX + anchorX) * 0.5, (topY + anchorY) * 0.5, pz);
          cable.rotation.z = -Math.atan2(dx, dy);
          group.add(cable);
        }
      }
    }

    // Crossbeam portal connecting twin pylon masts high above the traffic lane
    const cross = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, BRIDGE_HALF_W * 2 + 1.4), concreteMat);
    cross.position.set(px, py + 24, 0);
    group.add(cross);
  }

  // 3. Support concrete columns beneath approach & bay spans
  for (let x = 258; x <= 478; x += 36) {
    if (pylonXs.some((px) => Math.abs(px - x) < 16)) continue;
    const y = sampleBridgeHeight(x, 0).y;
    for (const side of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, y + 8, 8), concreteMat);
      pier.position.set(x, (y - 8) * 0.5, side * 8.2);
      group.add(pier);
    }
  }

  // 4. Scenic Harbor Lookout Turnaround Island at the East end (x=490..540, z=-24..24)!
  const islandDeck = new THREE.Mesh(new THREE.BoxGeometry(ISLAND_X1 - BRIDGE_X1, 11, 48), concreteMat);
  islandDeck.position.set((BRIDGE_X1 + ISLAND_X1) * 0.5, 3.0 - 5.5, 0);
  islandDeck.receiveShadow = true;
  group.add(islandDeck);

  const islandTop = new THREE.Mesh(new THREE.BoxGeometry(ISLAND_X1 - BRIDGE_X1 - 2, 0.24, 46), deckMat);
  islandTop.position.set((BRIDGE_X1 + ISLAND_X1) * 0.5, 3.0, 0);
  islandTop.receiveShadow = true;
  group.add(islandTop);

  // Island perimeter jersey walls (east, north, south)
  const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.25, 48), barrierMat);
  eastWall.position.set(ISLAND_X1 - 0.45, 3.62, 0);
  group.add(eastWall);
  for (const side of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(ISLAND_X1 - BRIDGE_X1, 1.25, 0.9), barrierMat);
    sideWall.position.set((BRIDGE_X1 + ISLAND_X1) * 0.5, 3.62, side * 23.55);
    group.add(sideWall);
    // Short wing walls closing gap between bridge edge & island side walls
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.25, 12.2), barrierMat);
    wing.position.set(BRIDGE_X1, 3.62, side * 17.6);
    group.add(wing);
  }

  // 5. Exact 1:1 solid jersey barrier colliders so cars NEVER fall into the bay!
  cityColliders.push(
    { minX: BRIDGE_X0, maxX: BRIDGE_X1, minZ: BRIDGE_HALF_W - 0.2, maxZ: BRIDGE_HALF_W + 1.4 },
    { minX: BRIDGE_X0, maxX: BRIDGE_X1, minZ: -BRIDGE_HALF_W - 1.4, maxZ: -BRIDGE_HALF_W + 0.2 },
    // Island outer walls
    { minX: ISLAND_X1 - 1.2, maxX: ISLAND_X1 + 1.2, minZ: -24.5, maxZ: 24.5 },
    { minX: BRIDGE_X1, maxX: ISLAND_X1, minZ: 23.0, maxZ: 24.8 },
    { minX: BRIDGE_X1, maxX: ISLAND_X1, minZ: -24.8, maxZ: -23.0 },
    { minX: BRIDGE_X1 - 0.9, maxX: BRIDGE_X1 + 0.9, minZ: BRIDGE_HALF_W, maxZ: 24.0 },
    { minX: BRIDGE_X1 - 0.9, maxX: BRIDGE_X1 + 0.9, minZ: -24.0, maxZ: -BRIDGE_HALF_W }
  );

  return group;
}
