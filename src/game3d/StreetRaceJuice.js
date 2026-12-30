import * as THREE from 'three';

/**
 * Generates a soft feathered headlight beam projection texture for asphalt.
 */
function makeHeadlightBeamTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 256);

  const g = ctx.createRadialGradient(64, 240, 8, 64, 150, 160);
  g.addColorStop(0.0, 'rgba(255,255,255,0.62)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.28)');
  g.addColorStop(0.75, 'rgba(255,255,255,0.08)');
  g.addColorStop(1.0, 'rgba(255,255,255,0)');

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(46, 252);
  ctx.lineTo(82, 252);
  ctx.lineTo(126, 8);
  ctx.lineTo(2, 8);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Attaches lightweight zero-shader-cost additive headlight road cones to the player car.
 */
export function buildHeadlightCones(root, colorHex = 0xeef8ff) {
  const tex = makeHeadlightBeamTex();
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    color: colorHex,
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const group = new THREE.Group();
  for (const sx of [-0.68, 0.68]) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 19.5), mat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(sx, 0.08, 11.4);
    group.add(plane);
  }
  root.add(group);
  return { group, mat };
}

/**
 * Builds atmospheric sweeping city searchlights, spectator grandstands (InstancedMesh),
 * and a live Start/Finish Jumbotron screen displaying rank, speed & lap.
 */
export function buildAtmosphereFX(scene) {
  const group = new THREE.Group();
  scene.add(group);

  // 1. Sweeping Neon Sky Searchlights (4 beams, additive cones, night/dusk only!)
  const beamGeo = new THREE.CylinderGeometry(1.1, 14, 150, 14, 1, true);
  beamGeo.translate(0, 75, 0);
  const searchlights = [];
  const slSpots = [
    { x: 186, z: -260, color: 0x00f0ff, phase: 0.0 },
    { x: 230, z: -240, color: 0xff2ea6, phase: 1.7 },
    { x: 180, z: 40, color: 0xffd166, phase: 3.1 },
    { x: -160, z: -290, color: 0x00f0ff, phase: 4.5 }
  ];
  for (const s of slSpots) {
    const pivot = new THREE.Group();
    pivot.position.set(s.x, 12, s.z);
    const mat = new THREE.MeshBasicMaterial({
      color: s.color,
      transparent: true,
      opacity: 0.11,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const cone = new THREE.Mesh(beamGeo, mat);
    pivot.add(cone);
    group.add(pivot);
    searchlights.push({ pivot, mat, phase: s.phase });
  }

  // 2. Spectator Grandstands framing the Start/Finish boardwalk (outside road [194..222]!)
  const standMat = new THREE.MeshStandardMaterial({ color: 0x1a1f32, roughness: 0.55, metalness: 0.4 });
  const awningMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });

  const makeStand = (x, z, rotY, neonMat) => {
    const sg = new THREE.Group();
    sg.position.set(x, 0, z);
    sg.rotation.y = rotY;
    for (let row = 0; row < 4; row++) {
      const h = 1.45 + row * 1.35;
      const step = new THREE.Mesh(new THREE.BoxGeometry(22, h, 2.1), standMat);
      step.position.set(0, h * 0.5, row * 2.0);
      sg.add(step);
    }
    // Grounded rear support columns holding up the roof awning!
    for (const px of [-9.8, 0, 9.8]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, 8.8, 0.55), standMat);
      col.position.set(px, 4.4, 6.9);
      sg.add(col);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(23.2, 0.45, 9.2), standMat);
    roof.position.set(0, 8.8, 3.2);
    sg.add(roof);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(23.3, 0.36, 0.4), neonMat);
    strip.position.set(0, 8.62, -1.45);
    sg.add(strip);
    group.add(sg);
    return sg;
  };

  // Clean single hero boardwalk grandstand on the east side facing Ocean Drive (zero building overlap!)
  makeStand(225, -270, Math.PI / 2, awningMat);
  const propColliders = [
    // East boardwalk grandstand footprint (x=[223.8..232.6], z=[-281..-259])
    { minX: 223.8, maxX: 232.6, minZ: -281.5, maxZ: -258.5 },
    // Live Jumbotron steel support pole at (227, -242)
    { minX: 225.8, maxX: 228.2, minZ: -243.2, maxZ: -240.8 }
  ];

  // Instanced cheering crowd silhouettes (1 single draw call!)
  const crowdGeo = new THREE.BoxGeometry(0.65, 1.35, 0.55);
  const crowdMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const crowdCount = 40;
  const crowd = new THREE.InstancedMesh(crowdGeo, crowdMat, crowdCount);
  const dummy = new THREE.Object3D();
  const cCol = new THREE.Color();
  const palette = [0xff4fa3, 0x00f0ff, 0xffd166, 0xffffff, 0x39ff14, 0xff8c42];
  const crowdBase = [];
  let ci = 0;
  for (let row = 0; row < 4; row++) {
    for (let seat = 0; seat < 10; seat++) {
      if (ci >= crowdCount) break;
      const bx = 225 + row * 2.0;
      const by = 2.05 + row * 1.35;
      const bz = -279 + seat * 2.0 + (Math.random() - 0.5) * 0.3;
      const phase = Math.random() * Math.PI * 2;
      crowdBase.push({ x: bx, y: by, z: bz, phase });
      dummy.position.set(bx, by, bz);
      dummy.updateMatrix();
      crowd.setMatrixAt(ci, dummy.matrix);
      cCol.setHex(palette[ci % palette.length]);
      crowd.setColorAt(ci, cCol);
      ci++;
    }
  }
  crowd.instanceMatrix.needsUpdate = true;
  if (crowd.instanceColor) crowd.instanceColor.needsUpdate = true;
  group.add(crowd);

  // 3. Live Trackside Jumbotron Canvas Billboard right beside Start/Finish straight!
  const jCanvas = document.createElement('canvas');
  jCanvas.width = 512;
  jCanvas.height = 192;
  const jCtx = jCanvas.getContext('2d');
  const jTex = new THREE.CanvasTexture(jCanvas);
  jTex.colorSpace = THREE.SRGBColorSpace;
  const jGroup = new THREE.Group();
  jGroup.position.set(227, 0, -242);
  jGroup.rotation.y = -Math.PI * 0.62;
  const pole = new THREE.Mesh(new THREE.BoxGeometry(1.1, 14, 1.1), standMat);
  pole.position.y = 7;
  jGroup.add(pole);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(16.8, 6.8, 0.8), standMat);
  frame.position.y = 14.5;
  jGroup.add(frame);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(15.6, 5.8),
    new THREE.MeshBasicMaterial({ map: jTex })
  );
  screen.position.set(0, 14.5, 0.46);
  jGroup.add(screen);
  group.add(jGroup);

  const drawJumbotron = (rankText, speedKmh, lapText, isBoss) => {
    jCtx.fillStyle = '#070914';
    jCtx.fillRect(0, 0, 512, 192);
    jCtx.strokeStyle = isBoss ? '#ffd166' : '#00f0ff';
    jCtx.lineWidth = 8;
    jCtx.strokeRect(6, 6, 500, 180);

    jCtx.fillStyle = '#ff4fa3';
    jCtx.font = 'bold 26px system-ui, sans-serif';
    jCtx.textAlign = 'left';
    jCtx.fillText(isBoss ? 'BOSS DUEL LIVE' : 'PALM CITY GP · LIVE', 28, 48);

    jCtx.fillStyle = '#ffd166';
    jCtx.font = '900 72px system-ui, sans-serif';
    jCtx.fillText(rankText, 28, 134);

    jCtx.fillStyle = '#00f0ff';
    jCtx.textAlign = 'right';
    jCtx.font = '900 62px ui-monospace, Menlo, monospace';
    jCtx.fillText(`${speedKmh}`, 484, 118);

    jCtx.fillStyle = '#b9d4ff';
    jCtx.font = 'bold 22px system-ui, sans-serif';
    jCtx.fillText(`KM/H · ${lapText}`, 484, 158);
    jTex.needsUpdate = true;
  };
  drawJumbotron('P1', 0, 'READY', false);

  return {
    group,
    searchlights,
    crowd,
    crowdBase,
    dummy,
    drawJumbotron,
    propColliders,
    lastJumboUpdate: 0
  };
}

export function updateAtmosphereFX(fx, tSec, timeKey, rankText, speedKmh, lapText, isBoss) {
  if (!fx) return;
  const showBeams = timeKey !== 'day';
  for (const s of fx.searchlights) {
    s.pivot.visible = showBeams;
    if (!showBeams) continue;
    s.pivot.rotation.z = Math.sin(tSec * 0.55 + s.phase) * 0.48;
    s.pivot.rotation.x = Math.cos(tSec * 0.38 + s.phase) * 0.32;
    s.mat.opacity = timeKey === 'night' ? 0.14 : 0.08;
  }

  // Cheer bounce animation on crowd seats
  const d = fx.dummy;
  for (let i = 0; i < fx.crowdBase.length; i++) {
    const b = fx.crowdBase[i];
    const bounce = Math.abs(Math.sin(tSec * 5.2 + b.phase)) * 0.32;
    d.position.set(b.x, b.y + bounce, b.z);
    d.updateMatrix();
    fx.crowd.setMatrixAt(i, d.matrix);
  }
  fx.crowd.instanceMatrix.needsUpdate = true;

  // Throttle live canvas jumbotron redraws to ~4 Hz (zero FPS drop!)
  if (tSec - fx.lastJumboUpdate > 0.25) {
    fx.lastJumboUpdate = tSec;
    fx.drawJumbotron(rankText, speedKmh, lapText, isBoss);
  }
}

/**
 * Lightweight holographic cyan ghost car recorder & replayer for chasing your best lap!
 */
export class GhostLapSystem {
  constructor(scene, storage) {
    this.scene = scene;
    this.storage = storage;
    this.currentSamples = [];
    this.sampleTimer = 0;
    this.bestLapMs = Infinity;
    this.bestSamples = [];

    try {
      const raw = this.storage.getItem('palm_best_ghost_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.samples) && parsed.ms > 0) {
          this.bestLapMs = parsed.ms;
          this.bestSamples = parsed.samples;
        }
      }
    } catch {
      // ignore corrupted ghost data
    }

    // Sleek glowing holographic cyan supercar silhouette (2 meshes!)
    this.mesh = new THREE.Group();
    const gMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const wMat = new THREE.MeshBasicMaterial({
      color: 0x9ef9ff,
      wireframe: true,
      transparent: true,
      opacity: 0.62
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.72, 4.45), gMat);
    body.position.y = 0.62;
    const bodyWire = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.74, 4.48), wMat);
    bodyWire.position.y = 0.62;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.48, 2.05), gMat);
    cabin.position.set(0, 1.15, -0.2);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.1, 0.36), wMat);
    wing.position.set(0, 1.16, -2.02);
    this.mesh.add(body, bodyWire, cabin, wing);
    this.mesh.visible = false;
    this.scene.add(this.mesh);
  }

  resetCurrent() {
    this.currentSamples = [];
    this.sampleTimer = 0;
    this.mesh.visible = false;
  }

  record(dt, lapMs, x, z, yaw, y = 0) {
    this.sampleTimer += dt;
    if (this.sampleTimer >= 0.08 && this.currentSamples.length < 1500) {
      this.sampleTimer = 0;
      this.currentSamples.push([
        Math.round(lapMs),
        Number(x.toFixed(1)),
        Number(z.toFixed(1)),
        Number(yaw.toFixed(2)),
        Number(y.toFixed(2))
      ]);
    }
  }

  finishLap(lapMs) {
    let isNewRecord = false;
    if (lapMs > 5000 && lapMs < this.bestLapMs && this.currentSamples.length > 20) {
      this.bestLapMs = lapMs;
      // Downsample slightly if needed so CrazyGames 1MB Data quota stays tiny
      const step = this.currentSamples.length > 650 ? 2 : 1;
      this.bestSamples = this.currentSamples.filter((_, i) => i % step === 0);
      try {
        this.storage.setItem('palm_best_ghost_v1', JSON.stringify({
          ms: Math.round(lapMs),
          samples: this.bestSamples
        }));
      } catch {
        // ignore storage quota errors
      }
      isNewRecord = true;
    }
    this.currentSamples = [];
    this.sampleTimer = 0;
    return isNewRecord;
  }

  updateReplay(lapMs, active) {
    if (!active || this.bestSamples.length < 5) {
      this.mesh.visible = false;
      return;
    }
    const arr = this.bestSamples;
    if (lapMs >= arr[arr.length - 1][0]) {
      this.mesh.visible = false;
      return;
    }
    let idx = 0;
    while (idx < arr.length - 2 && arr[idx + 1][0] < lapMs) idx++;
    const a = arr[idx];
    const b = arr[idx + 1];
    const span = Math.max(1, b[0] - a[0]);
    const t = Math.max(0, Math.min(1, (lapMs - a[0]) / span));
    let dy = b[3] - a[3];
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    const ay = a[4] || 0;
    const by = b[4] || 0;
    this.mesh.position.set(a[1] + (b[1] - a[1]) * t, ay + (by - ay) * t, a[2] + (b[2] - a[2]) * t);
    this.mesh.rotation.y = a[3] + dy * t;
    this.mesh.visible = true;
  }
}
