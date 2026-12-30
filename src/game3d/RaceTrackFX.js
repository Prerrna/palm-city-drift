import * as THREE from 'three';
import { sampleBridgeHeight, BRIDGE_X0, BRIDGE_X1, BRIDGE_HALF_W } from './CityBridge.js';

/**
 * Generates an animated scrolling neon chevron texture for the NFS ground racing line.
 * Red/Green/Blue channels stay white so vertex colors smoothly tint straightaways (cyan)
 * into braking/drift zones (amber -> crimson)!
 */
function makeChevronRibbonTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  // Subtle translucent edge guide rails (like Forza / NFS Unbound projection)
  const railL = ctx.createLinearGradient(0, 0, 32, 0);
  railL.addColorStop(0, 'rgba(255,255,255,0)');
  railL.addColorStop(0.5, 'rgba(255,255,255,0.85)');
  railL.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = railL;
  ctx.fillRect(4, 0, 28, 256);

  const railR = ctx.createLinearGradient(224, 0, 256, 0);
  railR.addColorStop(0, 'rgba(255,255,255,0)');
  railR.addColorStop(0.5, 'rgba(255,255,255,0.85)');
  railR.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = railR;
  ctx.fillRect(224, 0, 28, 256);

  // Crisp glowing forward chevron arrows (pointing UP on canvas = +V = forward along race path!)
  const drawChevron = (cy, alpha) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(128, cy - 44);
    ctx.lineTo(208, cy + 18);
    ctx.lineTo(182, cy + 18);
    ctx.lineTo(128, cy - 20);
    ctx.lineTo(74, cy + 18);
    ctx.lineTo(48, cy + 18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  drawChevron(54, 0.92);
  drawChevron(182, 0.92);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 56);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an illuminated NFS corner barrier board texture with bold diagonal chevrons.
 */
function makeCornerChevronBoardTexture(colorHex = '#ff2ea6') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0e101c';
  ctx.fillRect(0, 0, 256, 64);

  // Top & bottom neon accent borders
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, 256, 5);
  ctx.fillRect(0, 59, 256, 5);

  // Bold repeating >>> arrows
  ctx.fillStyle = colorHex;
  ctx.shadowColor = colorHex;
  ctx.shadowBlur = 10;
  for (let x = -16; x < 260; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 12);
    ctx.lineTo(x + 22, 12);
    ctx.lineTo(x + 38, 32);
    ctx.lineTo(x + 22, 52);
    ctx.lineTo(x, 52);
    ctx.lineTo(x + 16, 32);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an iconic Start/Finish checkered illuminated gantry banner texture.
 */
function makeStartBannerTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0a0c16';
  ctx.fillRect(0, 0, 512, 96);

  // Checkered left & right end blocks
  const sq = 16;
  for (let y = 0; y < 96; y += sq) {
    for (let x = 0; x < 96; x += sq) {
      if (((x / sq) + (y / sq)) % 2 === 0) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y, sq, sq);
        ctx.fillRect(512 - 96 + x, y, sq, sq);
      }
    }
  }

  ctx.fillStyle = '#39ff14';
  ctx.shadowColor = '#39ff14';
  ctx.shadowBlur = 14;
  ctx.font = '900 36px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('START  /  FINISH', 256, 48);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#00f0ff';
  ctx.fillRect(96, 0, 320, 5);
  ctx.fillRect(96, 91, 320, 5);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCheckpointBannerTexture(label, colorHex) {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(10, 12, 24, 0.9)';
  ctx.fillRect(0, 0, 384, 64);
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, 384, 5);
  ctx.fillRect(0, 59, 384, 5);
  ctx.shadowColor = colorHex;
  ctx.shadowBlur = 12;
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`»  ${label}  »`, 192, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFlareGlowTexture(hex) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.28, hex);
  g.addColorStop(0.7, hex + '44');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/**
 * Builds the complete Need for Speed Heat × Unbound style street-race path:
 *  - Smoothly curved closed Catmull-Rom racing circuit
 *  - Animated scrolling neon chevron ground ribbon with vertex-colored braking zones!
 *  - Ground-anchored glowing street-race portal gantries (Start/Finish checkered arch + active gates)
 *  - Curved outside-corner glowing chevron barrier boards (>>>)
 *  - Glowing red/pink inner-apex street road flares
 */
export function buildNFSRaceTrackFX(scene, waypoints, opts = {}) {
  const useBridge = Boolean(opts.useBridge);
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  // 1. Build smoothly rounded circuit curve (with tight lane-hugging bridge shaping when enabled!)
  let curvePts;
  if (useBridge) {
    curvePts = [];
    for (let i = 0; i < waypoints.length; i++) {
      const wp = waypoints[i];
      if (wp.x > 495) {
        // Sweeping Harbor Island Lighthouse turnaround U-turn!
        curvePts.push(
          new THREE.Vector3(492, 3.24, -6.2),
          new THREE.Vector3(518, 3.24, -12.0),
          new THREE.Vector3(528, 3.24, 0),
          new THREE.Vector3(518, 3.24, 12.0),
          new THREE.Vector3(492, 3.24, 6.2)
        );
      } else if (wp.x > 300 && wp.z < 0) {
        const bh = sampleBridgeHeight(wp.x, wp.z).y;
        curvePts.push(
          new THREE.Vector3(236, sampleBridgeHeight(236, -5.8).y + 0.24, -5.8),
          new THREE.Vector3(wp.x, bh + 0.24, -5.8)
        );
      } else if (wp.x > 300 && wp.z > 0) {
        const bh = sampleBridgeHeight(wp.x, wp.z).y;
        curvePts.push(
          new THREE.Vector3(wp.x, bh + 0.24, 5.8),
          new THREE.Vector3(236, sampleBridgeHeight(236, 5.8).y + 0.24, 5.8)
        );
      } else {
        curvePts.push(new THREE.Vector3(wp.x, 0.14, wp.z));
      }
    }
  } else {
    curvePts = waypoints.map((wp) => new THREE.Vector3(wp.x, 0.14, wp.z));
  }
  const curve = new THREE.CatmullRomCurve3(curvePts, true, 'catmullrom', useBridge ? 0.25 : 0.35);
  const samples = useBridge ? 340 : 260;
  const ribbonHalfW = 3.2;

  // Build flat road-hugging racing ribbon with vertex colors encoding curvature (straight=cyan, turn=amber->red)
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  const colStraight = new THREE.Color(0x00f0ff);
  const colDrift = new THREE.Color(0xffb800);
  const colBrake = new THREE.Color(0xff2255);
  const tmpColor = new THREE.Color();

  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const p = curve.getPointAt(u);
    if (useBridge) {
      if (p.x >= BRIDGE_X0 && p.x <= BRIDGE_X1) {
        p.z = Math.max(-BRIDGE_HALF_W + 2.6, Math.min(BRIDGE_HALF_W - 2.6, p.z));
      }
      const bh = sampleBridgeHeight(p.x, p.z);
      if (bh.onBridge) p.y = bh.y + 0.24;
    }
    const tangent = curve.getTangentAt(u).normalize();
    const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

    // Measure upcoming curvature to color braking/drift zones authentically!
    const tAhead = curve.getTangentAt((u + 0.025) % 1).normalize();
    const bend = 1 - Math.max(-1, Math.min(1, tangent.dot(tAhead)));
    if (bend < 0.025) {
      tmpColor.copy(colStraight);
    } else if (bend < 0.09) {
      tmpColor.lerpColors(colStraight, colDrift, (bend - 0.025) / 0.065);
    } else {
      tmpColor.lerpColors(colDrift, colBrake, Math.min(1, (bend - 0.09) / 0.14));
    }

    const leftP = p.clone().addScaledVector(right, -ribbonHalfW);
    const rightP = p.clone().addScaledVector(right, ribbonHalfW);

    positions.push(leftP.x, leftP.y, leftP.z, rightP.x, rightP.y, rightP.z);
    uvs.push(0, u, 1, u);
    colors.push(tmpColor.r, tmpColor.g, tmpColor.b, tmpColor.r, tmpColor.g, tmpColor.b);

    if (i < samples) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const ribbonGeom = new THREE.BufferGeometry();
  ribbonGeom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  ribbonGeom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  ribbonGeom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  ribbonGeom.setIndex(indices);

  const ribbonTex = makeChevronRibbonTexture();
  const ribbonMat = new THREE.MeshBasicMaterial({
    map: ribbonTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.56,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const ribbonMesh = new THREE.Mesh(ribbonGeom, ribbonMat);
  group.add(ribbonMesh);

  // 2. Sculpted NFS Portal Checkpoint Gantries (Start/Finish checkered arch + sleek neon gates!)
  const trussMat = new THREE.MeshStandardMaterial({ color: 0x161a26, metalness: 0.85, roughness: 0.28 });
  const startBannerTex = makeStartBannerTexture();
  const gateTexCache = makeCheckpointBannerTexture('CHECKPOINT', '#00f0ff');
  const activeTexCache = makeCheckpointBannerTexture('NEXT GATE', '#ffd166');
  const flareRedTex = makeFlareGlowTexture('#ff2266');
  const flareGoldTex = makeFlareGlowTexture('#ffd166');

  const gates = [];
  const flares = [];
  const pillarColliders = [];
  const gateSpan = 14.5;
  const gateH = 9.2;

  waypoints.forEach((wp, idx) => {
    const next = waypoints[(idx + 1) % waypoints.length];
    const angle = Math.atan2(next.x - wp.x, next.z - wp.z);
    const isStart = idx === 0;
    const baseCol = isStart ? 0x39ff14 : 0x00f0ff;
    const onBridgeSpan = useBridge && wp.x >= BRIDGE_X0 + 4 && wp.x <= BRIDGE_X1 - 4;
    const onIsland = useBridge && wp.x > BRIDGE_X1 - 4;
    const gateY = useBridge ? sampleBridgeHeight(wp.x, wp.z).y : 0;
    const curSpan = onBridgeSpan ? BRIDGE_HALF_W * 2 + 0.6 : gateSpan;

    const g = new THREE.Group();
    g.position.set(wp.x, gateY, (onBridgeSpan || onIsland) ? 0 : wp.z);
    g.rotation.y = (onBridgeSpan || onIsland) ? Math.PI / 2 : angle;

    const stripMat = new THREE.MeshBasicMaterial({ color: baseCol });
    const glowSprites = [];

    // Left & Right sleek dark steel gantry pillars + HIGH-VISIBILITY neon laser beacons!
    const beacons = [];
    for (const side of [-1, 1]) {
      const px = side * (curSpan * 0.5);
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, gateH, 1.1), trussMat);
      pillar.position.set(px, gateH * 0.5, 0);
      g.add(pillar);
      // Only add street-level steel pillar colliders off the bridge/island so lanes stay clear!
      if (!onBridgeSpan && !onIsland) {
        const wx = wp.x + Math.cos(angle) * px;
        const wz = wp.z - Math.sin(angle) * px;
        pillarColliders.push({ minX: wx - 0.85, maxX: wx + 0.85, minZ: wz - 0.85, maxZ: wz + 0.85 });
      }

      const led = new THREE.Mesh(new THREE.BoxGeometry(0.55, gateH, 1.25), stripMat);
      led.position.set(px - side * 0.42, gateH * 0.5, 0);
      g.add(led);

      // Towering glowing vertical sky-laser beam so gates pop from 500m away!
      const beamMat = new THREE.MeshBasicMaterial({
        color: baseCol,
        transparent: true,
        opacity: isStart ? 0.45 : 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const skyBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.95, 32, 10, 1, true), beamMat);
      skyBeam.position.set(px, 16, 0);
      g.add(skyBeam);
      beacons.push(beamMat);

      // Angled top gusset bracket
      const gusset = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 0.7), trussMat);
      gusset.position.set(px - side * 1.15, gateH - 1.1, 0);
      gusset.rotation.z = side * 0.6;
      g.add(gusset);

      // Ground flare canister + pulsing glow sprite at base of each pillar
      const fSprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: isStart ? flareGoldTex : flareRedTex,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }));
      fSprite.scale.set(6.4, 6.4, 1);
      fSprite.position.set(px - side * 1.2, 1.1, 0);
      g.add(fSprite);
      glowSprites.push(fSprite);
      flares.push(fSprite);
    }

    // Translucent holographic portal curtain inside the archway!
    const curtainMat = new THREE.MeshBasicMaterial({
      color: baseCol,
      transparent: true,
      opacity: isStart ? 0.18 : 0.11,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const curtain = new THREE.Mesh(new THREE.PlaneGeometry(curSpan - 1.2, gateH - 1.4), curtainMat);
    curtain.position.set(0, gateH * 0.45, 0);
    g.add(curtain);

    // Big bouncing holographic diamond marker above active gate
    const marker = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.7, 0),
      new THREE.MeshBasicMaterial({ color: 0xffd166 })
    );
    marker.position.set(0, gateH + 3.8, 0);
    marker.visible = false;
    g.add(marker);

    // Overhead illuminated truss beam + banner sign
    const beam = new THREE.Mesh(new THREE.BoxGeometry(curSpan + 1.2, 0.85, 0.95), trussMat);
    beam.position.set(0, gateH, 0);
    g.add(beam);

    const bannerMat = new THREE.MeshBasicMaterial({
      map: isStart ? startBannerTex : gateTexCache,
      transparent: !isStart
    });
    const banner = new THREE.Mesh(new THREE.BoxGeometry(Math.min(gateSpan - 1.2, curSpan - 1.2), isStart ? 2.2 : 1.55, 0.34), bannerMat);
    banner.position.set(0, gateH - (isStart ? 1.55 : 1.22), 0);
    g.add(banner);

    // Thin pulsing ground gate line strip across the asphalt
    const floorLine = new THREE.Mesh(
      new THREE.PlaneGeometry(curSpan - 1.0, 1.3),
      new THREE.MeshBasicMaterial({
        color: baseCol,
        transparent: true,
        opacity: isStart ? 0.8 : 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    floorLine.rotation.x = -Math.PI / 2;
    floorLine.position.y = 0.17;
    g.add(floorLine);

    group.add(g);
    gates.push({
      group: g,
      pos: wp,
      isStart,
      stripMat,
      bannerMat,
      floorLine,
      glowSprites,
      beacons,
      curtainMat,
      marker,
      defaultTex: isStart ? startBannerTex : gateTexCache,
      activeTex: isStart ? startBannerTex : activeTexCache
    });
  });

  // 3. Curved NFS Corner Chevron Barrier Boards (>>>) & Apex Road Flares at every sharp bend!
  const boardTexPink = makeCornerChevronBoardTexture('#ff2ea6');
  const boardTexGold = makeCornerChevronBoardTexture('#ffb800');
  const boardMatPink = new THREE.MeshBasicMaterial({ map: boardTexPink, side: THREE.DoubleSide });
  const boardMatGold = new THREE.MeshBasicMaterial({ map: boardTexGold, side: THREE.DoubleSide });

  const cornerSamples = 64;
  for (let i = 0; i < cornerSamples; i++) {
    const u = i / cornerSamples;
    const tPrev = curve.getTangentAt((u - 0.015 + 1) % 1).normalize();
    const tNext = curve.getTangentAt((u + 0.015) % 1).normalize();
    const crossY = tPrev.z * tNext.x - tPrev.x * tNext.z;
    const bend = 1 - Math.max(-1, Math.min(1, tPrev.dot(tNext)));

    if (bend > 0.055) {
      const p = curve.getPointAt(u);
      // Skip floating corner boards along the narrow open-water cable-stayed bridge deck
      if (useBridge && p.x > BRIDGE_X0 + 2 && p.x < BRIDGE_X1 - 2) continue;
      const py = useBridge ? sampleBridgeHeight(p.x, p.z).y : 0;
      const tan = curve.getTangentAt(u).normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      // Place chevron barrier wall along the OUTSIDE edge of the curve
      const outsideDir = crossY > 0 ? -1 : 1;
      const bPos = p.clone().addScaledVector(right, outsideDir * 13.5);

      const board = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 1.85, 0.25),
        i % 2 === 0 ? boardMatPink : boardMatGold
      );
      board.position.set(bPos.x, py + 1.15, bPos.z);
      board.lookAt(p.x, py + 1.15, p.z);
      group.add(board);

      // Glowing red/pink inner apex road flare right along the curb edge
      const flarePos = p.clone().addScaledVector(right, -outsideDir * 10.5);
      const fSp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: flareRedTex,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }));
      fSp.scale.set(2.8, 2.8, 1);
      fSp.position.set(flarePos.x, py + 0.55, flarePos.z);
      group.add(fSp);
      flares.push(fSp);
    }
  }

  return {
    group,
    curve,
    ribbonTex,
    gates,
    flares,
    pillarColliders
  };
}

/**
 * Animates the scrolling chevron racing ribbon, pulsing road flares,
 * and highlights the active next checkpoint gate bright gold.
 */
export function updateNFSRaceTrackFX(fx, dt, tSec, activeGateIdx) {
  if (!fx || !fx.group.visible) return;
  // Scroll chevrons smoothly forward along the circuit
  fx.ribbonTex.offset.y -= dt * 1.45;

  // Pulse corner & pillar flares organically like real burning road flares
  for (let i = 0; i < fx.flares.length; i++) {
    const f = fx.flares[i];
    const pulse = 0.72 + Math.sin(tSec * 7.5 + i * 1.7) * 0.28;
    f.material.opacity = pulse * 0.85;
  }

  // Highlight active gate brightly with pulsing golden laser beams & bouncing diamond!
  fx.gates.forEach((g, idx) => {
    const isActive = idx === activeGateIdx;
    if (isActive) {
      g.stripMat.color.setHex(0xffd166);
      g.bannerMat.map = g.activeTex;
      g.floorLine.material.color.setHex(0xffd166);
      g.floorLine.material.opacity = 0.72 + Math.sin(tSec * 8) * 0.25;
      g.curtainMat.color.setHex(0xffd166);
      g.curtainMat.opacity = 0.18 + Math.sin(tSec * 6) * 0.08;
      g.beacons.forEach((bm) => { bm.color.setHex(0xffd166); bm.opacity = 0.5 + Math.sin(tSec * 5) * 0.18; });
      g.marker.visible = true;
      g.marker.position.y = 13.0 + Math.sin(tSec * 4.5) * 1.2;
      g.marker.rotation.y = tSec * 2.8;
      g.group.scale.setScalar(1.0 + Math.sin(tSec * 5) * 0.012);
    } else {
      const col = g.isStart ? 0x39ff14 : 0x00f0ff;
      g.stripMat.color.setHex(col);
      g.bannerMat.map = g.defaultTex;
      g.floorLine.material.color.setHex(col);
      g.floorLine.material.opacity = g.isStart ? 0.78 : 0.42;
      g.curtainMat.color.setHex(col);
      g.curtainMat.opacity = g.isStart ? 0.16 : 0.09;
      g.beacons.forEach((bm) => { bm.color.setHex(col); bm.opacity = g.isStart ? 0.34 : 0.16; });
      g.marker.visible = false;
      g.group.scale.setScalar(1);
    }
  });
}
