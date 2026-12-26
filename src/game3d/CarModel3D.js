import * as THREE from 'three';
import { ACCESSORY_OPTIONS, DEFAULT_CUSTOM } from '../data/catalog.js';

function findOpt(list, id) {
  return list.find((item) => item.id === id) || list[0];
}

function createWheel(radius, width, rimColor = 0xd4dbe6) {
  const pivot = new THREE.Group();
  const spin = new THREE.Group();
  pivot.add(spin);

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x15171d, roughness: 0.9, metalness: 0.08 });
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 22), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  spin.add(tire);

  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    metalness: 0.92,
    roughness: rimColor === 0xffffff ? 0.08 : 0.22
  });
  const lip = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.62, 0.04, 8, 22), rimMat);
  lip.rotation.y = Math.PI / 2;
  lip.position.x = width / 2 + 0.01;
  spin.add(lip);
  const lipIn = lip.clone();
  lipIn.position.x = -width / 2 - 0.01;
  spin.add(lipIn);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, width + 0.04, 14), rimMat);
  hub.rotation.z = Math.PI / 2;
  spin.add(hub);

  // 5 twin Y-spokes for realistic forged wheel look
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(width + 0.05, radius * 1.12, 0.055), rimMat);
    spoke.rotation.x = (i / 5) * Math.PI;
    spin.add(spoke);
  }

  // Painted brake caliper peeking through rims
  const caliper = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.55, 0.17, 0.13),
    new THREE.MeshBasicMaterial({ color: 0xff2b38 })
  );
  caliper.position.set(0, 0.1, -radius * 0.34);
  pivot.add(caliper);

  return { pivot, spin };
}

/**
 * Builds a sleek sloped cabin canopy using ExtrudeGeometry along the X axis
 * so every car gets a genuine raked windshield & fastback rear glass!
 */
function createSlopedCabin(width, length, height, rakeFront, rakeRear, mat) {
  const shape = new THREE.Shape();
  const half = length / 2;
  shape.moveTo(-half, 0);
  shape.lineTo(half, 0);
  shape.lineTo(half - rakeFront, height);
  shape.lineTo(-half + rakeRear, height);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2
  });
  // Center along Z and orient +Z as forward
  geom.translate(0, 0, -width / 2);
  geom.rotateY(-Math.PI / 2);
  const mesh = new THREE.Mesh(geom, mat);
  mesh.castShadow = true;
  return mesh;
}

function addSpoiler(parent, mode, style, wid, len, baseY, paintMat, carbonMat, secMat) {
  if (mode === 'none') return;
  const effective = mode === 'stock'
    ? (style === 'porsche' || style === 'jesko' ? 'swan'
      : style === 'lambo' || style === 'gtr' || style === 'mclaren' || style === 'amg' ? 'gt'
        : style === 'f40' ? 'f40'
          : style === 'supra' ? 'supra'
            : style === 'mustang' ? 'ducktail'
              : 'none')
    : mode;

  if (effective === 'none') return;
  const wingZ = -len / 2 + 0.24;

  if (effective === 'swan') {
    const wingW = wid + 0.34;
    const wingH = 0.62;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.08, 0.48), carbonMat);
    blade.position.set(0, baseY + wingH, wingZ);
    blade.rotation.x = 0.1;
    blade.castShadow = true;
    parent.add(blade);
    for (const px of [-0.52, 0.52]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.08, wingH + 0.08, 0.26), carbonMat);
      pylon.position.set(px, baseY + wingH / 2 + 0.04, wingZ + 0.09);
      parent.add(pylon);
    }
    for (const ex of [-wingW / 2, wingW / 2]) {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.58), paintMat);
      ep.position.set(ex, baseY + wingH - 0.02, wingZ);
      parent.add(ep);
    }
  } else if (effective === 'gt') {
    const wingW = wid + 0.2;
    const wingH = 0.46;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.08, 0.44), carbonMat);
    blade.position.set(0, baseY + wingH, wingZ);
    blade.castShadow = true;
    parent.add(blade);
    for (const px of [-0.58, 0.58]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, wingH, 0.2), carbonMat);
      strut.position.set(px, baseY + wingH / 2, wingZ + 0.04);
      parent.add(strut);
    }
    for (const ex of [-wingW / 2, wingW / 2]) {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.5), carbonMat);
      ep.position.set(ex, baseY + wingH - 0.02, wingZ);
      parent.add(ep);
    }
  } else if (effective === 'f40') {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(wid, 0.11, 0.38), paintMat);
    blade.position.set(0, baseY + 0.46, wingZ);
    blade.castShadow = true;
    parent.add(blade);
    for (const px of [-wid * 0.46, wid * 0.46]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.5, 0.48), paintMat);
      side.position.set(px, baseY + 0.25, wingZ);
      parent.add(side);
    }
  } else if (effective === 'supra') {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(wid * 0.42, 0.09, 10, 22, Math.PI), paintMat);
    arch.position.set(0, baseY - 0.05, wingZ + 0.06);
    arch.scale.set(1, 0.78, 1.55);
    parent.add(arch);
  } else if (effective === 'ducktail') {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.94, 0.18, 0.28), secMat);
    lip.position.set(0, baseY + 0.1, wingZ + 0.04);
    lip.rotation.x = 0.42;
    parent.add(lip);
  }
}

/**
 * Builds a high-end sculpted clearcoat 3D supercar with live customizable accessories.
 */
export function buildCarModel3D(carDef, options = {}) {
  const custom = { ...DEFAULT_CUSTOM, ...(options.custom || {}) };
  const rimOpt = findOpt(ACCESSORY_OPTIONS.rims, custom.rims);
  const glowOpt = findOpt(ACCESSORY_OPTIONS.underglow, custom.underglow);
  const tintOpt = findOpt(ACCESSORY_OPTIONS.tint, custom.tint);
  const headOpt = findOpt(ACCESSORY_OPTIONS.headlights, custom.headlights);
  const flameOpt = findOpt(ACCESSORY_OPTIONS.flames, custom.flames);

  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const style = carDef.style || 'porsche';
  const isLight = (style === 'mustang' || style === 'jesko') && carDef.paintId === 'factory';

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: carDef.primaryColor,
    metalness: isLight ? 0.22 : 0.68,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08
  });
  const secMat = new THREE.MeshPhysicalMaterial({
    color: carDef.secondaryColor,
    metalness: 0.55,
    roughness: 0.26,
    clearcoat: 0.85
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x13161e,
    roughness: 0.42,
    metalness: 0.48
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: tintOpt.color,
    metalness: 0.88,
    roughness: 0.07,
    clearcoat: 1.0,
    transparent: true,
    opacity: tintOpt.opacity
  });

  // Grounded contact shadow directly underneath car
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 64;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d');
  const sgrad = sctx.createRadialGradient(32, 64, 10, 32, 64, 58);
  sgrad.addColorStop(0, 'rgba(0,0,0,0.72)');
  sgrad.addColorStop(0.65, 'rgba(0,0,0,0.34)');
  sgrad.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = sgrad;
  sctx.fillRect(0, 0, 64, 128);
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.15, 5.8),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.06;
  root.add(shadowPlane);

  // Dimensions tuned per real car (+ Widebody stance option!)
  const wideAdd = custom.widebody ? 0.22 : 0;
  const len = style === 'mustang' ? 4.86 : style === 'jesko' ? 4.82 : style === 'lambo' ? 4.78 : style === 'amg' ? 4.68 : 4.58;
  const wid = (style === 'lambo' || style === 'bugatti' || style === 'jesko' ? 2.18 : style === 'f40' ? 2.12 : 2.04) + wideAdd;
  const bodyH = style === 'mustang' ? 0.66 : style === 'gtr' ? 0.62 : 0.52;
  const cabH = style === 'mustang' || style === 'gtr' ? 0.54 : 0.45;
  const cabL = style === 'mustang' ? 2.35 : style === 'gtr' ? 2.35 : style === 'amg' ? 2.15 : 2.25;
  const bodyTopY = 0.34 + bodyH;

  // Carbon aero splitter & lower side skirts
  const tray = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.14, 0.14, len + 0.22), carbonMat);
  tray.position.y = 0.27;
  tray.castShadow = true;
  bodyTilt.add(tray);

  // Main sculpted chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(wid, bodyH, len), paintMat);
  chassis.position.y = 0.34 + bodyH / 2;
  chassis.castShadow = true;
  bodyTilt.add(chassis);

  // Flared wheel arches (extra aggressive when Widebody is enabled!)
  const archW = custom.widebody ? 0.26 : 0.12;
  for (const ax of [-wid / 2, wid / 2]) {
    for (const az of [len * 0.31, -len * 0.31]) {
      const flare = new THREE.Mesh(new THREE.BoxGeometry(archW, bodyH * 0.88, 1.18), paintMat);
      flare.position.set(ax, 0.36 + bodyH * 0.44, az);
      bodyTilt.add(flare);
    }
  }

  // Sloped aerodynamic front hood nose
  const nose = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.08, bodyH * 0.64, 1.4), paintMat);
  nose.position.set(0, 0.34 + bodyH * 0.45, len * 0.36);
  nose.rotation.x = 0.18;
  nose.castShadow = true;
  bodyTilt.add(nose);

  // Rear diffuser with vertical aero fins
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.18, 0.26, 0.24), carbonMat);
  diffuser.position.set(0, 0.32, -len / 2 - 0.04);
  bodyTilt.add(diffuser);
  for (let fx = -0.6; fx <= 0.6; fx += 0.3) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.28), carbonMat);
    fin.position.set(fx, 0.3, -len / 2 - 0.08);
    bodyTilt.add(fin);
  }

  // Distinctive real-world livery & aero details
  if (style === 'mustang') {
    for (const sx of [-0.28, 0.28]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.26, bodyH + 0.03, len + 0.04), secMat);
      stripe.position.set(sx, 0.34 + bodyH / 2, 0);
      bodyTilt.add(stripe);
    }
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.92), carbonMat);
    scoop.position.set(0, bodyTopY + 0.03, 1.25);
    bodyTilt.add(scoop);
  } else if (style === 'bugatti') {
    const rearHalf = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.02, bodyH + 0.02, len * 0.48), secMat);
    rearHalf.position.set(0, 0.34 + bodyH / 2, -len * 0.26);
    bodyTilt.add(rearHalf);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 0.12), carbonMat);
    grille.position.set(0, 0.48, len / 2 + 0.03);
    bodyTilt.add(grille);
  } else if (style === 'gtr') {
    for (const sx of [-0.14, 0.14]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.11, bodyH + 0.02, len + 0.02), secMat);
      stripe.position.set(sx, 0.34 + bodyH / 2, 0);
      bodyTilt.add(stripe);
    }
    for (const vx of [-0.46, 0.46]) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.48), carbonMat);
      vent.position.set(vx, bodyTopY + 0.02, 1.38);
      bodyTilt.add(vent);
    }
  } else if (style === 'f40') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.64, 0.08, 1.22), carbonMat);
    deck.position.set(0, bodyTopY + 0.02, -1.22);
    bodyTilt.add(deck);
    for (let z = -1.65; z <= -0.75; z += 0.22) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.62, 0.05, 0.07), paintMat);
      slat.position.set(0, bodyTopY + 0.05, z);
      bodyTilt.add(slat);
    }
  } else if (style === 'porsche') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.06, 0.72), carbonMat);
    deck.position.set(0, bodyTopY + 0.03, -1.55);
    bodyTilt.add(deck);
  } else if (style === 'lambo' || style === 'jesko') {
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 1.35), carbonMat);
    spine.position.set(0, bodyTopY + 0.03, -1.22);
    bodyTilt.add(spine);
    if (style === 'jesko') {
      // Signature center aero fin & green accent stripe
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 1.15), carbonMat);
      fin.position.set(0, bodyTopY + 0.22, -1.35);
      bodyTilt.add(fin);
      const accentStripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, bodyH + 0.03, len + 0.02),
        new THREE.MeshBasicMaterial({ color: carDef.accentColor })
      );
      accentStripe.position.set(0, 0.34 + bodyH / 2, 0);
      bodyTilt.add(accentStripe);
    }
  } else if (style === 'amg') {
    // Iconic Panamericana wide front grille + long sculpted hood
    const grille = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.62, 0.28, 0.12), carbonMat);
    grille.position.set(0, 0.48, len / 2 + 0.03);
    bodyTilt.add(grille);
    for (let gx = -0.5; gx <= 0.5; gx += 0.16) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.14), new THREE.MeshBasicMaterial({ color: 0xd9e0ea }));
      slat.position.set(gx, 0.48, len / 2 + 0.04);
      bodyTilt.add(slat);
    }
  }

  // Genuine sloped-windshield cabin canopy!
  const cabZ = style === 'mustang' || style === 'amg' ? -0.35 : style === 'gtr' ? -0.18 : 0.06;
  const rakeF = style === 'mustang' || style === 'gtr' ? 0.52 : 0.72;
  const rakeR = style === 'mustang' || style === 'amg' ? 0.72 : 0.64;
  const cabin = createSlopedCabin(wid * 0.74, cabL, cabH, rakeF, rakeR, glassMat);
  cabin.position.set(0, bodyTopY - 0.02, cabZ);
  bodyTilt.add(cabin);

  // Roof cap
  const roofCap = new THREE.Mesh(
    new THREE.BoxGeometry(wid * 0.68, 0.08, cabL - rakeF - rakeR + 0.12),
    style === 'mclaren' || style === 'lambo' || style === 'jesko' || style === 'amg' ? carbonMat : paintMat
  );
  roofCap.position.set(0, bodyTopY + cabH + 0.03, cabZ + (rakeR - rakeF) * 0.5);
  bodyTilt.add(roofCap);

  // Optional Roof Scoop accessory!
  if (custom.roofScoop) {
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.72), carbonMat);
    scoop.position.set(0, bodyTopY + cabH + 0.15, cabZ + 0.02);
    scoop.castShadow = true;
    bodyTilt.add(scoop);
    const inlet = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.13, 0.08), new THREE.MeshBasicMaterial({ color: 0x05070d }));
    inlet.position.set(0, bodyTopY + cabH + 0.16, cabZ + 0.37);
    bodyTilt.add(inlet);
  }

  // Side mirrors
  for (const mx of [-wid * 0.53, wid * 0.53]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.18), paintMat);
    mirror.position.set(mx, bodyTopY + 0.14, cabZ + 0.62);
    bodyTilt.add(mirror);
  }

  // Customizable Rear Spoiler / Wing!
  addSpoiler(bodyTilt, custom.spoiler, style, wid, len, bodyTopY, paintMat, carbonMat, secMat);

  // Headlights with customizable tint (White / GT3 Amber / Ice Blue)
  const headMat = new THREE.MeshBasicMaterial({ color: headOpt.color });
  for (const hx of [-wid * 0.34, wid * 0.34]) {
    const hl = new THREE.Mesh(
      style === 'porsche' ? new THREE.SphereGeometry(0.18, 12, 12) : new THREE.BoxGeometry(0.44, 0.14, 0.14),
      headMat
    );
    hl.position.set(hx, 0.55, len / 2 + 0.02);
    bodyTilt.add(hl);
  }

  // Reactive crimson brake lights!
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff1e42 });
  if (style === 'porsche' || style === 'bugatti' || style === 'jesko') {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.84, 0.12, 0.1), tailMat);
    bar.position.set(0, 0.66, -len / 2 - 0.02);
    bodyTilt.add(bar);
  } else if (style === 'gtr' || style === 'f40') {
    for (const tx of [-0.68, -0.4, 0.4, 0.68]) {
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 12), tailMat);
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(tx, 0.66, -len / 2 - 0.02);
      bodyTilt.add(lamp);
    }
  } else {
    for (const tx of [-wid * 0.32, wid * 0.32]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.1), tailMat);
      lamp.position.set(tx, 0.66, -len / 2 - 0.02);
      bodyTilt.add(lamp);
    }
  }

  // Quad/Dual exhaust tips + customizable flame color!
  const flames = [];
  const exhaustMat = new THREE.MeshStandardMaterial({ color: 0xaab4c2, metalness: 0.92, roughness: 0.18 });
  const flameMat = new THREE.MeshBasicMaterial({
    color: flameOpt.color,
    transparent: true,
    opacity: 0.92
  });
  for (const ex of [-0.46, 0.46]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.3, 12), exhaustMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, 0.33, -len / 2 - 0.06);
    bodyTilt.add(pipe);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.45, 10), flameMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(ex, 0.33, -len / 2 - 0.82);
    flame.visible = false;
    bodyTilt.add(flame);
    flames.push(flame);
  }

  // Custom rear license plate texture
  const plateCanvas = document.createElement('canvas');
  plateCanvas.width = 128;
  plateCanvas.height = 40;
  const pctx = plateCanvas.getContext('2d');
  pctx.fillStyle = '#fff3d6';
  pctx.fillRect(0, 0, 128, 40);
  pctx.strokeStyle = '#ff4fa3';
  pctx.lineWidth = 4;
  pctx.strokeRect(2, 2, 124, 36);
  pctx.fillStyle = '#18142b';
  pctx.font = 'bold 20px system-ui, sans-serif';
  pctx.textAlign = 'center';
  pctx.textBaseline = 'middle';
  pctx.fillText('PALM 305', 64, 21);
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(plateCanvas) })
  );
  plate.rotation.y = Math.PI;
  plate.position.set(0, 0.47, -len / 2 - 0.04);
  bodyTilt.add(plate);

  // Real 3D custom-painted forged wheels
  const wR = 0.38;
  const trackHalf = wid / 2 + (custom.widebody ? 0.06 : 0.01);
  const frontZ = len * 0.31;
  const rearZ = -len * 0.31;
  const fl = createWheel(wR, 0.26, rimOpt.color);
  const fr = createWheel(wR, 0.26, rimOpt.color);
  const rl = createWheel(wR + 0.02, 0.34, rimOpt.color);
  const rr = createWheel(wR + 0.02, 0.34, rimOpt.color);
  fl.pivot.position.set(-trackHalf, wR, frontZ);
  fr.pivot.position.set(trackHalf, wR, frontZ);
  rl.pivot.position.set(-trackHalf - 0.02, wR + 0.02, rearZ);
  rr.pivot.position.set(trackHalf + 0.02, wR + 0.02, rearZ);
  root.add(fl.pivot, fr.pivot, rl.pivot, rr.pivot);

  // Real glowing Underglow Neon Kit!
  if (glowOpt.color !== null) {
    const gCanvas = document.createElement('canvas');
    gCanvas.width = 64;
    gCanvas.height = 128;
    const gctx = gCanvas.getContext('2d');
    const hex = `#${glowOpt.color.toString(16).padStart(6, '0')}`;
    const ggrad = gctx.createRadialGradient(32, 64, 8, 32, 64, 58);
    ggrad.addColorStop(0, hex + 'ee');
    ggrad.addColorStop(0.55, hex + '66');
    ggrad.addColorStop(1, hex + '00');
    gctx.fillStyle = ggrad;
    gctx.fillRect(0, 0, 64, 128);
    const glowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(wid + 1.6, len + 1.4),
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(gCanvas),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    glowPlane.rotation.x = -Math.PI / 2;
    glowPlane.position.y = 0.08;
    root.add(glowPlane);

    if (options.isPlayer) {
      const underLight = new THREE.PointLight(glowOpt.color, 3.2, 9.5);
      underLight.position.set(0, 0.35, 0);
      root.add(underLight);
    }
  }

  // Player dynamic headlight SpotLight
  let headLight = null;
  if (options.isPlayer) {
    headLight = new THREE.SpotLight(headOpt.color, 7.0, 98, Math.PI / 5.5, 0.55, 1.1);
    headLight.position.set(0, 0.9, len / 2);
    headLight.target.position.set(0, 0.2, len / 2 + 34);
    root.add(headLight);
    root.add(headLight.target);
  }

  return {
    root,
    bodyTilt,
    wheels: { fl, fr, rl, rr },
    tailMat,
    flames,
    headLight,
    radius: wid * 0.6
  };
}

/**
 * Builds a clean civilian traffic vehicle (sedan or SUV) for living Vice City streets.
 */
export function buildTrafficCar(colorHex, isSuv = false) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.45 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x101828, roughness: 0.12, metalness: 0.85 });
  const w = isSuv ? 2.12 : 1.95;
  const h = isSuv ? 0.92 : 0.68;
  const l = isSuv ? 4.8 : 4.5;

  const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), bodyMat);
  base.position.y = 0.36 + h / 2;
  base.castShadow = true;
  g.add(base);

  const cab = createSlopedCabin(w * 0.82, isSuv ? 2.9 : 2.35, isSuv ? 0.72 : 0.58, 0.42, isSuv ? 0.2 : 0.48, glassMat);
  cab.position.set(0, 0.36 + h - 0.02, -0.1);
  g.add(cab);

  const wm = new THREE.MeshStandardMaterial({ color: 0x151820, roughness: 0.9 });
  for (const [wx, wz] of [[-w / 2, 1.4], [w / 2, 1.4], [-w / 2, -1.4], [w / 2, -1.4]]) {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12), wm);
    wh.rotation.z = Math.PI / 2;
    wh.position.set(wx, 0.36, wz);
    g.add(wh);
  }

  const hm = new THREE.MeshBasicMaterial({ color: 0xfff6dd });
  const tm = new THREE.MeshBasicMaterial({ color: 0xff2244 });
  for (const lx of [-0.66, 0.66]) {
    const hMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.1), hm);
    hMesh.position.set(lx, 0.62, l / 2 + 0.03);
    g.add(hMesh);
    const tMesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.1), tm);
    tMesh.position.set(lx, 0.62, -l / 2 - 0.03);
    g.add(tMesh);
  }
  return g;
}
