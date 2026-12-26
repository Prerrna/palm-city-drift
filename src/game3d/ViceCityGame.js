import * as THREE from 'three';
import {
  CARS,
  PAINT_SWATCHES,
  ACCESSORY_OPTIONS,
  SPECIAL_PERKS,
  WIDEBODY_PRICE,
  SCOOP_PRICE,
  DEFAULT_CUSTOM,
  resolveCarPaint,
  loadPrefs,
  savePrefs,
  formatTime
} from '../data/catalog.js';
import { drawCarArt } from '../data/carArt2D.js';
import { SoundManager } from '../managers/SoundManager.js';
import { CityBuilder, TIME_PRESETS, OCEAN_X } from './CityBuilder.js';
import { buildCarModel3D, buildTrafficCar } from './CarModel3D.js';
import { DrivingPhysics3D } from './DrivingPhysics3D.js';
import { MultiplayerClient } from './MultiplayerClient.js';
import { CrazyGamesSDK } from './CrazyGamesSDK.js';
import { buildPoliceCar, buildSpeedTraps, buildRainSystem, updateRainSystem } from './NFSFeatures.js';
import {
  buildBlueZone,
  spawnAirdropMesh,
  buildPowerUps,
  spawnEmpWave
} from './CrossGameFX.js';

const CAMERA_MODES = ['CHASE', 'WIDE', 'HOOD'];
const TIME_KEYS = ['sunset', 'night', 'day'];

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function getDistrict(x, z) {
  if (x > OCEAN_X - 18) return 'OCEAN BEACH';
  if (x > 130) return 'OCEAN DRIVE';
  if (z < -210) return 'PALM HEIGHTS';
  if (z > 210) return 'MARINA BAY';
  return 'DOWNTOWN PALM';
}

export class ViceCityGame {
  constructor(container) {
    this.container = container;
    this.prefs = loadPrefs();
    this.carIndex = this.prefs.carIndex % CARS.length;
    this.paintIndex = this.prefs.paintIndex % PAINT_SWATCHES.length;
    this.custom = { ...DEFAULT_CUSTOM, ...(this.prefs.custom || {}) };
    this.mode = 'freeroam'; // 'freeroam' | 'race'
    this.timeKey = 'sunset';
    this.cameraModeIdx = 0;
    this.phase = 'menu'; // 'menu' | 'countdown' | 'playing' | 'paused' | 'finished'
    this.countdownTimer = 0;
    this.lastCountNum = 4;
    this.raceElapsedMs = 0;
    this.driftScore = 0;
    this.nearMissCooldown = 0;
    this.calloutTimer = 0;
    this.orbitAngle = 0.6;
    this.orbitPitch = 0.24;
    this.draggingOrbit = false;
    this.dragLastX = 0;
    this.dragLastY = 0;
    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3();
    this.shake = 0;

    // Input state
    this.keys = {};

    // Initialize Three.js WebGL renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.domElement.className = 'three-canvas';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.4, 2200);

    // Build Miami / Vice City 3D world
    this.world = CityBuilder.build(this.scene, this.timeKey);

    // Build particle pool for tire smoke & nitro dust
    this.smokeParticles = [];
    this.smokeGeo = new THREE.SphereGeometry(0.45, 7, 7);
    this.smokeMat = new THREE.MeshBasicMaterial({ color: 0xeaf0f7, transparent: true, opacity: 0.42 });

    // Player car state on Ocean Drive facing North (-Z -> yaw = Math.PI)
    this.playerState = {
      x: 208,
      z: 60,
      vx: 0,
      vz: 0,
      yaw: Math.PI,
      speed: 0,
      forwardSpeed: 0,
      steerAngle: 0,
      roll: 0,
      pitch: 0,
      wheelSpin: 0,
      boostCharge: 65,
      boostActive: false,
      boostTimer: 0,
      isDrifting: false,
      slipAngle: 0,
      lap: 1,
      nextGate: 0,
      totalProgress: 0,
      finished: false,
      finishTime: 0,
      y: 0,
      vy: 0,
      airTime: 0,
      hp: 100,
      empCharges: 1
    };
    // Load cash, REP, owned cars & perks BEFORE spawning player car!
    const savedCash = CrazyGamesSDK.getItem('vice_cash');
    this.cash = savedCash === null ? 3500 : Number(savedCash);
    this.rep = Number(CrazyGamesSDK.getItem('vice_rep') || 0);
    this.owned = this.loadOwnership();
    this.customTab = 'styling'; // 'styling' | 'perks'
    if (!this.isCarOwned(this.carIndex)) {
      const freeIdx = CARS.findIndex((c) => !c.price);
      this.carIndex = freeIdx >= 0 ? freeIdx : 0;
    }

    this.spawnPlayerCar();

    // Ambient living city traffic
    this.traffic = [];
    this.spawnTraffic();

    // AI Street Race rivals
    this.rivals = [];
    this.spawnRivals();
    this.setRivalsVisible(false);

    // ─── NFS Features: Police Pursuits, Speed Traps, Rain ───
    this.heatLevel = 0; // 0 = clean, 1..5 = active police pursuit
    this.escapeTimer = 0;
    this.sirenTimer = 0;
    this.sirenHigh = true;
    this.rainEnabled = false;
    this.rainLines = buildRainSystem(this.scene, 480);
    this.speedTraps = buildSpeedTraps(this.scene);
    this.cops = [];
    this.spawnPolice();
    this.flashAlpha = 0;
    this.lastThrottle = 0;
    this.backfireTimer = 0;

    // Street Race settings & crisp 3D sky beacon on active checkpoint!
    this.raceTotalLaps = 2;
    this.finishCountdown = -1; // ticks down if someone else wins first
    this.winnerName = null;
    this.checkpointBeacon = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 3.6, 120, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    this.checkpointBeacon.visible = false;
    this.scene.add(this.checkpointBeacon);

    // ─── Cross-Game Fusion: PUBG Blue Zone, Airdrops, Power-Ups, EMP & Combo ───
    this.blueZone = buildBlueZone(this.scene);
    this.powerUps = buildPowerUps(this.scene);
    this.airdrops = [];
    this.airdropTimer = 10;
    this.empWaves = [];
    this.stuntCombo = 1;
    this.stuntComboTimer = 0;
    this.takedowns = 0;

    // Real-time Multiplayer state
    this.playerName = CrazyGamesSDK.getItem('vice_driver_name') || `DRIVER ${Math.floor(10 + Math.random() * 89)}`;
    this.onlineActive = false;
    this.onlineMode = 'race'; // 'race' | 'roam'
    this.onlineRoomCode = null;
    this.onlinePlayers = [];
    this.remoteCars = new Map(); // id -> { model, tagEl, x, z, yaw, tx, tz, tyaw, speed, steer, boost, drift, braking, wheelSpin, lap, totalProgress, finished, finishTime, sig }
    this.mp = new MultiplayerClient({
      onJoined: (msg) => {
        this.onlineRoomCode = msg.roomCode;
        this.refreshOnlineLobby();
      },
      onLobby: (msg) => {
        this.onlineRoomCode = msg.roomCode;
        this.onlinePlayers = msg.players || [];
        this.refreshOnlineLobby();
      },
      onSessionStart: (msg) => this.handleOnlineSessionStart(msg),
      onRemoteState: (msg) => this.handleRemoteState(msg),
      onLeave: (id) => this.removeRemoteCar(id),
      onPing: () => {},
      onClose: () => {
        this.onlineActive = false;
        this.clearRemoteCars();
      }
    });

    // Build crisp HTML/CSS Showroom Menu + In-Game HUD
    this.buildUI();
    this.bindEvents();

    // Respect CrazyGames platform audio mute setting
    CrazyGamesSDK.onMuteChange((muted) => {
      SoundManager.setMuted(muted);
      const mb = this.hudEl?.querySelector('#btn-hud-mute');
      if (mb) mb.textContent = muted ? '🔇' : '🔊';
      const ab = this.menuEl?.querySelector('#btn-audio');
      if (ab) ab.textContent = muted ? 'SOUND OFF' : 'SOUND ON';
    });

    // Auto-open room if URL includes ?room=XXXX invite link
    const urlRoom = new URLSearchParams(window.location.search).get('room');
    if (urlRoom) {
      this.openOnlineModal(urlRoom.toUpperCase());
    }

    // Start loop
    this.lastTime = performance.now();
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  spawnPlayerCar() {
    if (this.playerModel) {
      this.scene.remove(this.playerModel.root);
    }
    const base = resolveCarPaint(CARS[this.carIndex], this.paintIndex);
    const tuneObj = ACCESSORY_OPTIONS.tune.find((t) => t.id === this.custom.tune) || ACCESSORY_OPTIONS.tune[0];
    const tunedStats = {
      ...base.stats,
      maxSpeed: base.stats.maxSpeed * tuneObj.mult,
      accel: base.stats.accel * (1 + (tuneObj.mult - 1) * 0.85)
    };
    this.playerDef = { ...base, stats: tunedStats };
    this.playerModel = buildCarModel3D(base, { isPlayer: true, custom: this.custom });
    this.playerModel.root.position.set(this.playerState.x, 0, this.playerState.z);
    this.playerModel.root.rotation.y = this.playerState.yaw;
    this.scene.add(this.playerModel.root);
    SoundManager.setEnginePitch(base.pitchMult || 1.0);
  }

  spawnTraffic() {
    const colors = [0xd9e0eb, 0x2b3446, 0x9b2226, 0x1d7a8a, 0xdda15e, 0xe9ecef, 0x3b4d78, 0x55a630];
    const roadXs = this.world.roadXs;
    const roadZs = this.world.roadZs;

    // 10 North-South cruisers
    for (let i = 0; i < 10; i++) {
      const rx = roadXs[i % roadXs.length];
      const dir = i % 2 === 0 ? 1 : -1;
      const laneX = rx + (dir === 1 ? -6.5 : 6.5);
      const z = -340 + (i * 75) % 680;
      const mesh = buildTrafficCar(colors[i % colors.length], i % 3 === 0);
      mesh.position.set(laneX, 0, z);
      mesh.rotation.y = dir === 1 ? 0 : Math.PI;
      this.scene.add(mesh);
      this.traffic.push({
        mesh,
        axis: 'z',
        dir,
        speed: 14 + Math.random() * 8,
        x: laneX,
        z
      });
    }

    // 8 East-West cruisers
    for (let i = 0; i < 8; i++) {
      const rz = roadZs[(i + 1) % (roadZs.length - 1)];
      const dir = i % 2 === 0 ? 1 : -1;
      const laneZ = rz + (dir === 1 ? 6.5 : -6.5);
      const x = -280 + (i * 70) % 460;
      const mesh = buildTrafficCar(colors[(i + 3) % colors.length], i % 4 === 0);
      mesh.position.set(x, 0, laneZ);
      mesh.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      this.scene.add(mesh);
      this.traffic.push({
        mesh,
        axis: 'x',
        dir,
        speed: 13 + Math.random() * 7,
        x,
        z: laneZ
      });
    }
  }

  spawnRivals() {
    for (const r of this.rivals) {
      this.scene.remove(r.model.root);
    }
    this.rivals = [];
    const others = CARS.filter((_, i) => i !== this.carIndex);
    for (let i = 0; i < 3; i++) {
      const def = others[i % others.length];
      const model = buildCarModel3D(def, { isPlayer: false });
      this.scene.add(model.root);
      this.rivals.push({
        def,
        model,
        x: 204 + (i % 2) * 8,
        z: -250 - i * 10,
        yaw: 0,
        speed: 0,
        maxSpeed: 54 + i * 3.5,
        nextGate: 1,
        lap: 1,
        wheelSpin: 0,
        totalProgress: 0,
        finished: false,
        finishTime: 0
      });
    }
  }

  setRivalsVisible(vis) {
    for (const r of this.rivals) r.model.root.visible = vis;
  }

  resetPlayerAtStart(gridSlot = 0) {
    if (this.mode === 'race') {
      const col = gridSlot % 2;
      const row = Math.floor(gridSlot / 2);
      this.playerState.x = 204 + col * 8;
      this.playerState.z = -298 + row * 12;
      this.playerState.yaw = 0; // heading South (+Z) along Ocean Drive
      this.playerState.nextGate = 1;
      this.playerState.lap = 1;
      this.playerState.totalProgress = 0;
      this.playerState.finished = false;
      this.finishCountdown = -1;
      this.winnerName = null;
      this.world.gateGroup.visible = true;
      if (this.checkpointBeacon) this.checkpointBeacon.visible = true;
      if (this.onlineActive) {
        this.setRivalsVisible(false);
      } else {
        this.spawnRivals();
        this.setRivalsVisible(true);
        this.rivals.forEach((r, i) => {
          r.x = i === 0 ? 212 : i === 1 ? 204 : 212;
          r.z = i === 0 ? -298 : -286;
          r.yaw = 0;
          r.speed = 0;
          r.nextGate = 1;
          r.lap = 1;
          r.totalProgress = 0;
          r.finished = false;
          r.model.root.position.set(r.x, 0, r.z);
          r.model.root.rotation.y = 0;
        });
      }
    } else if (this.mode === 'royale') {
      // PUBG × Burnout Battle Royale drop!
      this.playerState.x = 208;
      this.playerState.z = 80;
      this.playerState.yaw = Math.PI;
      this.playerState.hp = 100;
      this.playerState.empCharges = 2;
      this.world.gateGroup.visible = false;
      if (this.checkpointBeacon) this.checkpointBeacon.visible = false;
      this.takedowns = 0;
      this.spawnRoyaleRivals();
      this.blueZone.active = true;
      this.blueZone.cx = -40;
      this.blueZone.cz = 0;
      this.blueZone.radius = 440;
      this.blueZone.targetCx = -180 + Math.random() * 340;
      this.blueZone.targetCz = -220 + Math.random() * 440;
      this.blueZone.targetRadius = 90;
      this.blueZone.mesh.visible = true;
      this.blueZone.rim.visible = true;
      this.spawnAirdrop();
    } else {
      this.playerState.x = 208 + (gridSlot % 2 === 0 ? -4 : 4);
      this.playerState.z = 80 + Math.floor(gridSlot / 2) * 10;
      this.playerState.yaw = Math.PI; // cruising North along palm-lined Ocean Drive sunset!
      this.playerState.hp = 100;
      this.playerState.empCharges = 1;
      this.world.gateGroup.visible = false;
      if (this.checkpointBeacon) this.checkpointBeacon.visible = false;
      this.blueZone.active = false;
      this.blueZone.mesh.visible = false;
      this.blueZone.rim.visible = false;
      this.setRivalsVisible(false);
    }
    this.playerState.y = 0;
    this.playerState.vy = 0;
    this.playerState.airTime = 0;
    this.playerState.vx = 0;
    this.playerState.vz = 0;
    this.playerState.speed = 0;
    this.playerState.boostCharge = 70;
    this.playerState.boostActive = false;
    this.playerState.boostTimer = 0;
    this.driftScore = 0;
    this.raceElapsedMs = 0;
    this.playerModel.root.position.set(this.playerState.x, 0, this.playerState.z);
    this.playerModel.root.rotation.y = this.playerState.yaw;
  }

  startSession() {
    SoundManager.unlock();
    SoundManager.setMuted(this.prefs.muted);
    SoundManager.playClick();
    SoundManager.startMusic();
    CrazyGamesSDK.gameplayStart();
    this.resetPlayerAtStart();
    this.menuEl.classList.add('hidden');
    if (this.customEl) this.customEl.classList.add('hidden');
    this.hudEl.classList.remove('hidden');
    if (this.onboardEl) {
      this.onboardEl.classList.toggle('hidden', this.onboardDismissed);
    }
    this.pauseEl.classList.add('hidden');
    if (this.mode === 'race') {
      this.phase = 'countdown';
      this.countdownTimer = 3.2;
      this.lastCountNum = 4;
    } else {
      this.phase = 'playing';
      this.countdownEl.textContent = '';
      this.showCallout('OCEAN DRIVE · FREE ROAM', 2.2);
    }
  }

  returnToMenu() {
    SoundManager.silenceContinuous();
    SoundManager.stopMusic();
    CrazyGamesSDK.gameplayStop();
    this.phase = 'menu';
    this.onlineActive = false;
    this.clearRemoteCars();
    this.pauseEl.classList.add('hidden');
    this.hudEl.classList.add('hidden');
    this.menuEl.classList.remove('hidden');
    this.world.gateGroup.visible = false;
    if (this.checkpointBeacon) this.checkpointBeacon.visible = false;
    if (this.blueZone) {
      this.blueZone.active = false;
      this.blueZone.mesh.visible = false;
      this.blueZone.rim.visible = false;
    }
    if (this.resultsEl) this.resultsEl.classList.add('hidden');
    this.setRivalsVisible(false);
    this.playerState.vx = 0;
    this.playerState.vz = 0;
    this.playerState.speed = 0;
    this.playerState.x = 208;
    this.playerState.z = 60;
    this.playerState.yaw = Math.PI;
    this.playerModel.root.position.set(208, 0, 60);
    this.playerModel.root.rotation.y = Math.PI;
  }

  togglePause() {
    if (this.phase === 'playing' || this.phase === 'countdown') {
      this.prevPhase = this.phase;
      this.phase = 'paused';
      SoundManager.silenceContinuous();
      CrazyGamesSDK.gameplayStop();
      this.pauseEl.classList.remove('hidden');
    } else if (this.phase === 'paused') {
      this.phase = this.prevPhase || 'playing';
      CrazyGamesSDK.gameplayStart();
      this.pauseEl.classList.add('hidden');
    }
  }

  showCallout(text, duration = 1.4) {
    this.calloutEl.textContent = text;
    this.calloutEl.style.opacity = '1';
    this.calloutTimer = duration;
  }

  spawnSmoke(x, z, size = 1.0) {
    const m = new THREE.Mesh(this.smokeGeo, this.smokeMat.clone());
    m.position.set(x, 0.35, z);
    m.scale.setScalar(size * 0.7);
    this.scene.add(m);
    this.smokeParticles.push({ mesh: m, life: 0.65, maxLife: 0.65, vy: 1.5 });
    if (this.smokeParticles.length > 55) {
      const old = this.smokeParticles.shift();
      this.scene.remove(old.mesh);
      if (old.mesh.material) old.mesh.material.dispose();
    }
  }

  cycleTimeOfDay() {
    const idx = (TIME_KEYS.indexOf(this.timeKey) + 1) % TIME_KEYS.length;
    this.timeKey = TIME_KEYS[idx];
    CityBuilder.applyTimePreset(this.scene, this.world, this.timeKey);
    // Auto-enable atmospheric rain in Night mode (still toggleable with G!)
    this.rainEnabled = this.timeKey === 'night';
    if (this.rainLines) this.rainLines.visible = this.rainEnabled;
    this.refreshMenuUI();
    if (this.phase === 'playing') {
      this.showCallout(`${TIME_PRESETS[this.timeKey].label} MODE`, 1.2);
    }
  }

  spawnPolice() {
    const patrolSpots = [
      { x: 202, z: -180, yaw: 0 },
      { x: -104, z: 60, yaw: Math.PI },
      { x: 0, z: 240, yaw: Math.PI }
    ];
    for (const s of patrolSpots) {
      const model = buildPoliceCar();
      model.root.position.set(s.x, 0, s.z);
      model.root.rotation.y = s.yaw;
      this.scene.add(model.root);
      this.cops.push({
        model,
        x: s.x,
        z: s.z,
        yaw: s.yaw,
        speed: 18,
        chasing: false,
        wheelSpin: 0
      });
    }
  }

  triggerPursuit(heat = 1) {
    if (this.onlineActive || this.mode === 'race') return;
    if (this.heatLevel === 0) {
      SoundManager.playPursuitStart();
      this.showCallout('PURSUIT INITIATED! ESCAPE!', 1.8);
    }
    this.heatLevel = Math.min(5, Math.max(this.heatLevel, heat));
    this.escapeTimer = 0;
    for (const c of this.cops) c.chasing = true;
  }

  loadOwnership() {
    const starterCars = CARS.filter((c) => !c.price).map((c) => c.id);
    const defaults = {
      cars: starterCars,
      items: ['spoiler:stock', 'spoiler:none', 'rims:silver', 'underglow:off', 'tint:clear', 'headlights:white', 'flames:blue', 'tune:stock'],
      perks: []
    };
    try {
      const raw = CrazyGamesSDK.getItem('vice_owned_v1');
      if (!raw) return defaults;
      const p = JSON.parse(raw);
      return {
        cars: [...new Set([...starterCars, ...(p.cars || [])])],
        items: [...new Set([...defaults.items, ...(p.items || [])])],
        perks: [...new Set(p.perks || [])]
      };
    } catch {
      return defaults;
    }
  }

  saveOwnership() {
    try {
      CrazyGamesSDK.setItem('vice_owned_v1', JSON.stringify(this.owned));
    } catch {
      // ignore
    }
  }

  isCarOwned(idx) {
    const c = CARS[idx % CARS.length];
    return !c.price || this.owned.cars.includes(c.id);
  }

  hasPerk(id) {
    return this.owned.perks.includes(id);
  }

  showShopToast(msg, isError = false) {
    if (!this.toastEl) {
      this.toastEl = document.createElement('div');
      this.toastEl.className = 'vc-buy-toast';
      this.container.appendChild(this.toastEl);
    }
    this.toastEl.textContent = msg;
    this.toastEl.className = `vc-buy-toast ${isError ? 'error' : ''}`;
    this.toastEl.style.display = 'block';
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      if (this.toastEl) this.toastEl.style.display = 'none';
    }, 2200);
  }

  tryPurchase(price, label, onSuccess) {
    if (price <= 0) {
      onSuccess();
      return true;
    }
    if (this.cash < price) {
      SoundManager.playBump(0.5);
      this.showShopToast(`Need $${price.toLocaleString()} for ${label} (earn more Cash racing/drifting!)`, true);
      return false;
    }
    this.cash -= price;
    CrazyGamesSDK.setItem('vice_cash', String(this.cash));
    onSuccess();
    this.saveOwnership();
    SoundManager.playLap(true);
    this.showShopToast(`PURCHASED ${label}!`);
    this.refreshMenuUI();
    return true;
  }

  addReward(cashDelta, repDelta) {
    const mult = this.hasPerk('cash_magnet') ? 1.5 : 1.0;
    this.cash += Math.round(cashDelta * mult);
    this.rep += Math.round(repDelta * mult);
    CrazyGamesSDK.setItem('vice_cash', String(this.cash));
    CrazyGamesSDK.setItem('vice_rep', String(this.rep));
    const w = this.menuEl?.querySelector('#menu-wallet');
    if (w) w.textContent = `$${this.cash.toLocaleString()} · ★ ${this.rep.toLocaleString()}`;
  }

  cycleCamera() {
    this.cameraModeIdx = (this.cameraModeIdx + 1) % CAMERA_MODES.length;
    this.showCallout(`CAMERA: ${CAMERA_MODES[this.cameraModeIdx]}`, 1.1);
  }

  buildUI() {
    // 1. Showroom Menu
    this.menuEl = document.createElement('div');
    this.menuEl.className = 'vc-menu';
    this.menuEl.innerHTML = `
      <div class="vc-menu-top">
        <div class="vc-brand">
          <div class="vc-brand-sub">MIAMI · COASTAL OPEN WORLD</div>
          <div class="vc-brand-title">PALM CITY DRIFT</div>
        </div>
        <div class="vc-top-pills">
          <div class="vc-wallet-pill" id="menu-wallet">$${this.cash.toLocaleString()} · ★ ${this.rep.toLocaleString()}</div>
          <button class="vc-chip" id="btn-help">? HOW TO PLAY</button>
          <button class="vc-chip" id="btn-tod-sunset">PALM DUSK</button>
          <button class="vc-chip" id="btn-tod-night">HEAT NIGHT</button>
          <button class="vc-chip" id="btn-tod-day">PALM DAY</button>
          <button class="vc-chip" id="btn-audio">${this.prefs.muted ? 'SOUND OFF' : 'SOUND ON'}</button>
        </div>
      </div>

      <div class="vc-menu-bottom">
        <div class="vc-car-card">
          <div class="vc-car-head">
            <button class="vc-arrow" id="btn-prev-car">‹</button>
            <div class="vc-car-name" id="menu-car-name"></div>
            <button class="vc-arrow" id="btn-next-car">›</button>
          </div>
          <div class="vc-car-spec" id="menu-car-spec"></div>
          <div class="vc-stats">
            <div class="vc-stat-row"><span>SPD</span><div class="vc-stat-bar"><div class="vc-stat-fill" id="st-spd"></div></div></div>
            <div class="vc-stat-row"><span>ACC</span><div class="vc-stat-bar"><div class="vc-stat-fill" id="st-acc"></div></div></div>
            <div class="vc-stat-row"><span>DRF</span><div class="vc-stat-bar"><div class="vc-stat-fill" id="st-drf"></div></div></div>
            <div class="vc-stat-row"><span>GRP</span><div class="vc-stat-bar"><div class="vc-stat-fill" id="st-grp"></div></div></div>
          </div>
          <div class="vc-paints">
            <div class="vc-swatch-list" id="menu-swatches"></div>
            <div style="display:flex;gap:6px;">
              <button class="vc-all-btn" id="btn-customize" style="background:rgba(255,79,163,0.2);border-color:#ff4fa3;color:#ffcce6;">CUSTOMIZE</button>
              <button class="vc-all-btn" id="btn-all-cars">ALL 10</button>
            </div>
          </div>
        </div>

        <div class="vc-launch-panel">
          <div class="vc-mode-row">
            <button class="vc-chip" id="btn-mode-roam">FREE ROAM</button>
            <button class="vc-chip" id="btn-mode-race">STREET RACE</button>
            <button class="vc-chip" id="btn-mode-royale" style="border-color:#00a2ff;color:#99e0ff;">ROYALE</button>
            <button class="vc-chip" id="btn-mode-online" style="border-color:#39ff14;color:#b8ffad;">ONLINE LIVE</button>
          </div>
          <button class="vc-play-btn" id="btn-play">DRIVE NOW</button>
          <div class="vc-controls-hint">W/↑ Drive · S/↓ Brake · A/D Steer · Space Drift · Shift Nitro · C Camera · T Time · H Horn</div>
        </div>
      </div>
      <div class="vc-drag-hint">Drag to inspect 3D car</div>
    `;
    this.container.appendChild(this.menuEl);

    // 1b. Live 3D Accessory Customizer & Upgrades Shop Drawer
    this.customEl = document.createElement('div');
    this.customEl.className = 'vc-custom-drawer hidden';
    this.customEl.innerHTML = `
      <div class="vc-custom-title">
        <span>GARAGE &amp; SHOP</span>
        <button class="vc-opt-btn" id="btn-close-custom">DONE</button>
      </div>
      <div class="vc-tabs">
        <button class="vc-tab active" id="tab-styling">STYLING</button>
        <button class="vc-tab" id="tab-perks">UPGRADES &amp; PERKS</button>
      </div>
      <div id="custom-body"></div>
    `;
    this.container.appendChild(this.customEl);

    // 2. All 10 Cars Modal
    this.garageEl = document.createElement('div');
    this.garageEl.className = 'vc-garage-modal hidden';
    this.garageEl.innerHTML = `
      <div class="vc-garage-inner">
        <div class="vc-garage-head">
          <div style="font-size:24px;font-weight:900;color:#00f0ff;letter-spacing:1px;">SELECT YOUR SUPERCAR (10 LEGENDS)</div>
          <button class="vc-chip" id="btn-close-garage">CLOSE ✕</button>
        </div>
        <div class="vc-garage-grid cols-5" id="garage-grid"></div>
      </div>
    `;
    this.container.appendChild(this.garageEl);

    // 2b. Real-Time Multiplayer Lobby Modal
    this.mpEl = document.createElement('div');
    this.mpEl.className = 'vc-mp-modal hidden';
    this.mpEl.innerHTML = `
      <div class="vc-mp-card">
        <div class="vc-mp-head">
          <div class="vc-mp-title">ONLINE MULTIPLAYER</div>
          <button class="vc-chip" id="btn-mp-close">CLOSE ✕</button>
        </div>
        <input class="vc-mp-input" id="mp-name" maxlength="16" placeholder="Your driver name" value="${this.playerName}" />
        <div class="vc-mp-actions">
          <button class="vc-opt-btn active" id="btn-mp-quick">QUICK MATCH</button>
          <button class="vc-opt-btn" id="btn-mp-create">CREATE ROOM</button>
        </div>
        <div class="vc-mp-join-row">
          <input class="vc-mp-input" id="mp-code-input" maxlength="8" placeholder="Room code (e.g. A7K9)" style="text-transform:uppercase;" />
          <button class="vc-opt-btn" id="btn-mp-join" style="white-space:nowrap;">JOIN CODE</button>
        </div>
        <div class="vc-mp-room-badge hidden" id="mp-room-badge">
          <span id="mp-room-text">ROOM: GLOBAL</span>
          <button class="vc-opt-btn" id="btn-mp-copy">COPY LINK</button>
        </div>
        <div class="vc-mp-players" id="mp-players-list">
          <div style="font-size:12px;color:#9ab0cf;text-align:center;">Join Quick Match or Create a Room to race real people!</div>
        </div>
        <div class="vc-mp-status" id="mp-status"></div>
        <div class="vc-mp-actions">
          <button class="vc-play-btn" id="btn-mp-start-race" style="flex:1;font-size:15px;padding:12px 16px;" disabled>START ONLINE RACE</button>
          <button class="vc-modal-btn" id="btn-mp-start-roam" style="flex:1;" disabled>CRUISE TOGETHER</button>
        </div>
      </div>
    `;
    this.container.appendChild(this.mpEl);

    // 3. In-Game HUD
    this.hudEl = document.createElement('div');
    this.hudEl.className = 'vc-hud hidden';
    this.hudEl.innerHTML = `
      <canvas class="vc-speed-lines" id="hud-speed-lines"></canvas>
      <div class="vc-flash" id="hud-flash"></div>
      <div class="vc-zone-warn hidden" id="hud-zone-warn"></div>

      <div class="vc-hud-tl">
        <div class="vc-glass">
          <div class="vc-district" id="hud-district">OCEAN DRIVE</div>
          <div class="vc-badge-line" id="hud-race-info">
            <span class="vc-pos" id="hud-pos"></span>
            <span class="vc-lap" id="hud-lap"></span>
          </div>
          <div class="vc-mp-hud-pill hidden" id="hud-mp-pill"></div>
        </div>
      </div>

      <div class="vc-heat-bar hidden" id="hud-heat-bar">
        <div class="vc-heat-label" id="hud-heat-label">HEAT 1 · EVADING</div>
        <div class="vc-heat-track"><div class="vc-heat-fill" id="hud-heat-fill" style="width:0%;"></div></div>
      </div>

      <div class="vc-nav-arrow hidden" id="hud-nav-arrow">
        <span id="hud-nav-dir" style="font-size:16px;">↑</span>
        <span id="hud-nav-text">CHECKPOINT 1/9 · 120m</span>
      </div>

      <div class="vc-hud-tr">
        <div class="vc-hud-actions">
          <button class="vc-hud-icon-btn" id="btn-hud-mute" title="Toggle Audio [M]">${this.prefs.muted ? '🔇' : '🔊'}</button>
          <button class="vc-hud-icon-btn" id="btn-hud-cam" title="Camera [C]">🎥</button>
          <button class="vc-hud-icon-btn" id="btn-hud-pause" title="Pause [P]">⏸</button>
        </div>
        <canvas class="vc-minimap" id="hud-minimap" width="170" height="170"></canvas>
        <div class="vc-hud-hint">P: Pause · C: Cam · T: Sky · G: Rain</div>
      </div>

      <div class="vc-onboard-hud hidden" id="hud-onboard">
        <div class="vc-onboard-step" id="ob-drive"><kbd class="vc-kbd">W</kbd><span>DRIVE</span></div>
        <div class="vc-onboard-step" id="ob-steer"><kbd class="vc-kbd">A / D</kbd><span>STEER</span></div>
        <div class="vc-onboard-step" id="ob-drift"><kbd class="vc-kbd">SPACE</kbd><span>DRIFT</span></div>
        <div class="vc-onboard-step" id="ob-nos"><kbd class="vc-kbd">SHIFT</kbd><span>NOS</span></div>
        <button class="vc-onboard-skip" id="btn-ob-skip">SKIP ✕</button>
      </div>

      <div class="vc-touch-pad" id="hud-touch-pad">
        <div class="vc-touch-left">
          <button class="vc-tbtn" id="t-left">◀</button>
          <button class="vc-tbtn" id="t-right">▶</button>
        </div>
        <div class="vc-touch-right">
          <button class="vc-tbtn accent" id="t-drift">DRF</button>
          <button class="vc-tbtn primary" id="t-nos">NOS</button>
          <button class="vc-tbtn" id="t-gas">GAS</button>
        </div>
      </div>

      <div class="vc-hud-bl">
        <div class="vc-glass" style="display:flex;flex-direction:column;gap:4px;min-width:190px;">
          <div class="vc-nfs-stats">
            <span class="vc-cash" id="hud-cash">$0</span>
            <span class="vc-rep" id="hud-rep">★ 0 REP</span>
          </div>
          <div style="font-size:12px;font-weight:800;color:#ffd166;"><span id="hud-score">DRIFT 0</span><span class="vc-combo-badge hidden" id="hud-combo">x2</span></div>
          <div class="vc-hp-wrap">
            <div class="vc-nitro-label"><span>ARMOR HP</span><span id="hud-hp-pct">100%</span></div>
            <div class="vc-hp-bar"><div class="vc-hp-fill" id="hud-hp-fill" style="width:100%;"></div></div>
          </div>
          <div class="vc-emp-pill" id="hud-emp-pill">⚡ EMP [E]: 1</div>
        </div>
      </div>

      <div class="vc-hud-br">
        <div class="vc-glass">
          <div class="vc-tach-wrap">
            <canvas class="vc-tach-canvas" id="hud-tach" width="110" height="72"></canvas>
            <div style="flex:1;text-align:right;">
              <div style="display:flex;justify-content:flex-end;align-items:baseline;gap:6px;">
                <span class="vc-gear" id="hud-gear">G1</span>
                <span class="vc-speed-val" id="hud-speed">0</span>
              </div>
              <div class="vc-speed-unit">KM/H</div>
            </div>
          </div>
          <div class="vc-nitro-wrap">
            <div class="vc-nitro-label"><span>NOS [SHIFT]</span><span id="hud-nitro-pct">70%</span></div>
            <div class="vc-nitro-bar"><div class="vc-nitro-fill" id="hud-nitro-fill"></div></div>
          </div>
        </div>
      </div>

      <div class="vc-callout" id="hud-callout" style="opacity:0;"></div>
      <div class="vc-countdown" id="hud-countdown"></div>
    `;
    this.container.appendChild(this.hudEl);

    // 4. Pause / Finish Modal
    this.pauseEl = document.createElement('div');
    this.pauseEl.className = 'vc-pause-modal hidden';
    this.pauseEl.innerHTML = `
      <div class="vc-pause-card">
        <h2 id="pause-title">PAUSED</h2>
        <div id="pause-stats" style="font-size:14px;color:#d6e4ff;line-height:1.6;"></div>
        <button class="vc-modal-btn primary" id="btn-resume">RESUME</button>
        <button class="vc-modal-btn" id="btn-restart">RESTART</button>
        <button class="vc-modal-btn" id="btn-menu">BACK TO GARAGE</button>
      </div>
    `;
    this.container.appendChild(this.pauseEl);

    // Cache DOM refs
    this.calloutEl = this.hudEl.querySelector('#hud-callout');
    this.countdownEl = this.hudEl.querySelector('#hud-countdown');
    this.minimapCtx = this.hudEl.querySelector('#hud-minimap').getContext('2d');
    this.tachCtx = this.hudEl.querySelector('#hud-tach').getContext('2d');
    this.speedLinesCanvas = this.hudEl.querySelector('#hud-speed-lines');
    this.speedLinesCtx = this.speedLinesCanvas.getContext('2d');
    this.flashEl = this.hudEl.querySelector('#hud-flash');
    this.onboardEl = this.hudEl.querySelector('#hud-onboard');
    this.touchState = { left: false, right: false, gas: false, drift: false, nos: false };
    this.onboardDone = { drive: false, steer: false, drift: false, nos: false };
    this.onboardDismissed = CrazyGamesSDK.getItem('palm_onboard_done') === '1';
    this.speedLinesCanvas.width = window.innerWidth;
    this.speedLinesCanvas.height = window.innerHeight;

    // On-screen HUD buttons (pause without exiting fullscreen, mute, camera)
    this.hudEl.querySelector('#btn-hud-pause').onclick = () => this.togglePause();
    this.hudEl.querySelector('#btn-hud-cam').onclick = () => this.cycleCamera();
    this.hudEl.querySelector('#btn-hud-mute').onclick = () => {
      SoundManager.unlock();
      const m = SoundManager.toggleMute();
      this.prefs.muted = m;
      savePrefs(this.prefs);
      this.hudEl.querySelector('#btn-hud-mute').textContent = m ? '🔇' : '🔊';
    };
    this.hudEl.querySelector('#btn-ob-skip').onclick = () => {
      this.onboardDismissed = true;
      this.onboardEl.classList.add('hidden');
      CrazyGamesSDK.setItem('palm_onboard_done', '1');
    };

    // Mobile / tablet touch controls
    const bindTouch = (id, key) => {
      const btn = this.hudEl.querySelector(id);
      if (!btn) return;
      const on = (e) => { e.preventDefault(); this.touchState[key] = true; };
      const off = (e) => { e.preventDefault(); this.touchState[key] = false; };
      btn.addEventListener('pointerdown', on);
      btn.addEventListener('pointerup', off);
      btn.addEventListener('pointercancel', off);
      btn.addEventListener('pointerleave', off);
    };
    bindTouch('#t-left', 'left');
    bindTouch('#t-right', 'right');
    bindTouch('#t-gas', 'gas');
    bindTouch('#t-drift', 'drift');
    bindTouch('#t-nos', 'nos');
    this.hudEl.querySelector('#hud-touch-pad').classList.add('active');

    // 4b. Dedicated Race Winner & Full Standings Podium Modal
    this.resultsEl = document.createElement('div');
    this.resultsEl.className = 'vc-results-modal hidden';
    this.resultsEl.innerHTML = `
      <div class="vc-results-card">
        <div class="vc-results-title" id="res-title">🏆 VICTORY!</div>
        <div class="vc-results-sub" id="res-sub">WINNER: YOU</div>
        <div class="vc-standings" id="res-standings"></div>
        <div class="vc-results-rewards">
          <div><span style="color:#9eb5d8;">TIME</span><br/><b id="res-time">00:00.00</b></div>
          <div><span style="color:#9eb5d8;">DRIFT</span><br/><b id="res-drift" style="color:#ffd166;">0</b></div>
          <div><span style="color:#9eb5d8;">CASH</span><br/><b id="res-cash" style="color:#4dff88;">+$0</b></div>
          <div><span style="color:#9eb5d8;">REP</span><br/><b id="res-rep" style="color:#ff4fa3;">+0</b></div>
        </div>
        <div class="vc-results-actions">
          <button class="vc-play-btn" id="btn-res-again" style="font-size:14px;padding:12px 14px;">RACE AGAIN</button>
          <button class="vc-modal-btn" id="btn-res-roam">FREE ROAM</button>
          <button class="vc-modal-btn" id="btn-res-menu">GARAGE</button>
        </div>
      </div>
    `;
    this.container.appendChild(this.resultsEl);

    // 5. How to Play Guide Modal (available anytime via ? button; no blocking wall on first visit!)
    this.helpEl = document.createElement('div');
    this.helpEl.className = 'vc-help-modal hidden';
    this.helpEl.innerHTML = `
      <div class="vc-help-card">
        <div class="vc-help-head">
          <div class="vc-help-title">HOW TO PLAY · PALM CITY DRIFT</div>
          <button class="vc-help-close" id="btn-help-close" title="Close">✕</button>
        </div>
        <div class="vc-help-grid">
          <div class="vc-help-section">
            <h3>Driving &amp; Stunts</h3>
            <div class="vc-key-row"><span>Accelerate / Reverse</span><span><kbd class="vc-kbd">W</kbd> <kbd class="vc-kbd">S</kbd> or <kbd class="vc-kbd">↑</kbd> <kbd class="vc-kbd">↓</kbd></span></div>
            <div class="vc-key-row"><span>Steer Left / Right</span><span><kbd class="vc-kbd">A</kbd> <kbd class="vc-kbd">D</kbd> or <kbd class="vc-kbd">←</kbd> <kbd class="vc-kbd">→</kbd></span></div>
            <div class="vc-key-row"><span>Handbrake Drift</span><kbd class="vc-kbd">SPACE</kbd></div>
            <div class="vc-key-row"><span>NOS Nitro Boost</span><kbd class="vc-kbd">SHIFT</kbd></div>
            <div class="vc-key-row"><span>Car Horn</span><kbd class="vc-kbd">H</kbd></div>
          </div>
          <div class="vc-help-section">
            <h3>World, Police &amp; Modes</h3>
            <div class="vc-key-row"><span>Camera (Chase/Wide/Hood)</span><kbd class="vc-kbd">C</kbd></div>
            <div class="vc-key-row"><span>Sky (Dusk / Night / Day)</span><kbd class="vc-kbd">T</kbd></div>
            <div class="vc-key-row"><span>Toggle 3D Rain</span><kbd class="vc-kbd">G</kbd></div>
            <div class="vc-key-row"><span>Trigger Police Pursuit</span><kbd class="vc-kbd">B</kbd></div>
            <div class="vc-key-row"><span>EMP Shockwave Blast</span><kbd class="vc-kbd">E</kbd></div>
            <div class="vc-key-row"><span>Audio / Pause / Reset</span><span><kbd class="vc-kbd">M</kbd> <kbd class="vc-kbd">P</kbd> <kbd class="vc-kbd">R</kbd></span></div>
          </div>
        </div>
        <div class="vc-help-tip">
          <b>Auto-adapts to AZERTY / QWERTY layouts!</b> Press <b>P</b> (or click ⏸) to pause without exiting fullscreen. Play solo in <b>Free Roam / Street Race / Royale</b> or click <b>ONLINE LIVE</b> to race friends!
        </div>
        <button class="vc-play-btn" id="btn-help-gotit" style="width:100%;font-size:17px;padding:12px 24px;">GOT IT · LET'S DRIVE</button>
      </div>
    `;
    this.container.appendChild(this.helpEl);

    // Race Results Modal buttons
    this.resultsEl.querySelector('#btn-res-again').onclick = () => {
      this.resultsEl.classList.add('hidden');
      this.startSession();
    };
    this.resultsEl.querySelector('#btn-res-roam').onclick = () => {
      this.resultsEl.classList.add('hidden');
      this.mode = 'freeroam';
      this.onlineActive = false;
      this.startSession();
    };
    this.resultsEl.querySelector('#btn-res-menu').onclick = () => {
      this.resultsEl.classList.add('hidden');
      this.returnToMenu();
    };

    // How to Play modal actions
    const closeHelp = () => {
      this.helpEl.classList.add('hidden');
      try { localStorage.setItem('vice_seen_help_v1', '1'); } catch { /* ignore */ }
    };
    this.menuEl.querySelector('#btn-help').onclick = () => {
      SoundManager.unlock();
      SoundManager.playClick();
      this.helpEl.classList.remove('hidden');
    };
    this.helpEl.querySelector('#btn-help-close').onclick = closeHelp;
    this.helpEl.querySelector('#btn-help-gotit').onclick = closeHelp;

    // Menu actions
    this.menuEl.querySelector('#btn-prev-car').onclick = () => this.selectCar((this.carIndex - 1 + CARS.length) % CARS.length);
    this.menuEl.querySelector('#btn-next-car').onclick = () => this.selectCar((this.carIndex + 1) % CARS.length);
    this.menuEl.querySelector('#btn-all-cars').onclick = () => this.openGarageModal();
    this.menuEl.querySelector('#btn-customize').onclick = () => {
      SoundManager.unlock();
      SoundManager.playClick();
      this.customEl.classList.toggle('hidden');
      this.renderCustomizer();
    };
    this.customEl.querySelector('#btn-close-custom').onclick = () => this.customEl.classList.add('hidden');
    this.customEl.querySelector('#tab-styling').onclick = () => {
      this.customTab = 'styling';
      this.renderCustomizer();
    };
    this.customEl.querySelector('#tab-perks').onclick = () => {
      this.customTab = 'perks';
      this.renderCustomizer();
    };
    this.garageEl.querySelector('#btn-close-garage').onclick = () => this.garageEl.classList.add('hidden');
    this.menuEl.querySelector('#btn-play').onclick = () => {
      if (!this.isCarOwned(this.carIndex)) {
        const car = CARS[this.carIndex];
        this.tryPurchase(car.price, car.shortName, () => {
          this.owned.cars.push(car.id);
        });
        return;
      }
      this.customEl.classList.add('hidden');
      this.startSession();
    };
    this.menuEl.querySelector('#btn-mode-roam').onclick = () => { this.mode = 'freeroam'; this.refreshMenuUI(); };
    this.menuEl.querySelector('#btn-mode-race').onclick = () => { this.mode = 'race'; this.refreshMenuUI(); };
    this.menuEl.querySelector('#btn-mode-royale').onclick = () => { this.mode = 'royale'; this.refreshMenuUI(); };
    this.menuEl.querySelector('#btn-mode-online').onclick = () => this.openOnlineModal();
    // Hide self-hosted Online Live button on static portals (CrazyGames, GitHub Pages) so players never hit an offline server
    const host = window.location.hostname || '';
    const isStaticPortal = host.includes('crazygames') || host.includes('1001juegos') || host.includes('game-files') || host.includes('github.io');
    const onlineBtn = this.menuEl.querySelector('#btn-mode-online');
    if (onlineBtn && isStaticPortal) {
      onlineBtn.style.display = 'none';
    }

    // Online Lobby actions
    this.mpEl.querySelector('#btn-mp-close').onclick = () => this.mpEl.classList.add('hidden');
    this.mpEl.querySelector('#mp-name').oninput = (e) => {
      this.playerName = e.target.value.trim() || 'DRIVER';
      CrazyGamesSDK.setItem('vice_driver_name', this.playerName);
      if (this.mp.connected) this.mp.updateProfile(this.getMyProfile());
    };
    this.mpEl.querySelector('#btn-mp-quick').onclick = () => this.joinOnlineRoom('GLOBAL');
    this.mpEl.querySelector('#btn-mp-create').onclick = () => this.joinOnlineRoom('CREATE');
    this.mpEl.querySelector('#btn-mp-join').onclick = () => {
      const code = this.mpEl.querySelector('#mp-code-input').value.trim().toUpperCase();
      if (code) this.joinOnlineRoom(code);
    };
    this.mpEl.querySelector('#btn-mp-copy').onclick = () => {
      if (!this.onlineRoomCode) return;
      const url = `${window.location.origin}/?room=${this.onlineRoomCode}`;
      navigator.clipboard?.writeText(url).catch(() => {});
      this.mpEl.querySelector('#mp-status').textContent = `Copied invite link! ${url}`;
    };
    this.mpEl.querySelector('#btn-mp-start-race').onclick = () => {
      SoundManager.unlock();
      this.mp.startRace();
    };
    this.mpEl.querySelector('#btn-mp-start-roam').onclick = () => {
      SoundManager.unlock();
      this.mp.startRoam();
    };
    this.menuEl.querySelector('#btn-tod-sunset').onclick = () => { this.timeKey = 'sunset'; CityBuilder.applyTimePreset(this.scene, this.world, 'sunset'); this.refreshMenuUI(); };
    this.menuEl.querySelector('#btn-tod-night').onclick = () => { this.timeKey = 'night'; CityBuilder.applyTimePreset(this.scene, this.world, 'night'); this.refreshMenuUI(); };
    this.menuEl.querySelector('#btn-tod-day').onclick = () => { this.timeKey = 'day'; CityBuilder.applyTimePreset(this.scene, this.world, 'day'); this.refreshMenuUI(); };
    this.menuEl.querySelector('#btn-audio').onclick = () => {
      SoundManager.unlock();
      const m = SoundManager.toggleMute();
      this.prefs.muted = m;
      savePrefs(this.prefs);
      this.menuEl.querySelector('#btn-audio').textContent = m ? 'SOUND OFF' : 'SOUND ON';
    };

    // Pause actions
    this.pauseEl.querySelector('#btn-resume').onclick = () => {
      if (this.phase === 'finished') this.startSession();
      else this.togglePause();
    };
    this.pauseEl.querySelector('#btn-restart').onclick = () => this.startSession();
    this.pauseEl.querySelector('#btn-menu').onclick = () => this.returnToMenu();

    // Paint swatches
    const swWrap = this.menuEl.querySelector('#menu-swatches');
    PAINT_SWATCHES.forEach((sw, idx) => {
      const btn = document.createElement('button');
      btn.className = 'vc-swatch clickable';
      btn.title = sw.name;
      btn.onclick = () => {
        SoundManager.unlock();
        SoundManager.playClick();
        this.paintIndex = idx;
        this.prefs.paintIndex = idx;
        savePrefs(this.prefs);
        this.spawnPlayerCar();
        this.refreshMenuUI();
      };
      swWrap.appendChild(btn);
    });

    this.refreshMenuUI();
  }

  getMyProfile() {
    return {
      name: this.playerName,
      carIndex: this.carIndex,
      paintIndex: this.paintIndex,
      custom: this.custom
    };
  }

  openOnlineModal(autoJoinCode = null) {
    SoundManager.unlock();
    SoundManager.playClick();
    this.customEl.classList.add('hidden');
    this.mpEl.classList.remove('hidden');
    if (autoJoinCode) {
      this.joinOnlineRoom(autoJoinCode);
    }
  }

  async joinOnlineRoom(roomCode) {
    const statusEl = this.mpEl.querySelector('#mp-status');
    statusEl.textContent = 'Connecting to live server...';
    try {
      await this.mp.connect();
      this.mp.join(roomCode, this.getMyProfile());
      statusEl.textContent = 'Connected! Waiting for players or hit Start.';
    } catch (err) {
      statusEl.textContent = err.message || 'Could not reach multiplayer server.';
    }
  }

  refreshOnlineLobby() {
    const badge = this.mpEl.querySelector('#mp-room-badge');
    const roomTxt = this.mpEl.querySelector('#mp-room-text');
    const listEl = this.mpEl.querySelector('#mp-players-list');
    const startRaceBtn = this.mpEl.querySelector('#btn-mp-start-race');
    const startRoamBtn = this.mpEl.querySelector('#btn-mp-start-roam');

    if (this.onlineRoomCode) {
      badge.classList.remove('hidden');
      roomTxt.textContent = `ROOM: ${this.onlineRoomCode}  (${this.onlinePlayers.length} ONLINE)`;
      startRaceBtn.disabled = false;
      startRoamBtn.disabled = false;
    }

    listEl.innerHTML = '';
    this.onlinePlayers.forEach((pl) => {
      const carDef = CARS[pl.carIndex % CARS.length];
      const row = document.createElement('div');
      row.className = 'vc-mp-player-row';
      const isMe = pl.id === this.mp.id;
      row.innerHTML = `
        <span style="color:${isMe ? '#00f0ff' : '#ffffff'}">${pl.name}${isMe ? ' (YOU)' : ''}</span>
        <span style="color:${carDef.glowColor};font-size:11px;">${carDef.shortName}</span>
      `;
      listEl.appendChild(row);
    });
  }

  handleOnlineSessionStart(msg) {
    this.onlineActive = true;
    this.mode = msg.mode === 'racing' ? 'race' : 'freeroam';
    const mySlot = (msg.slots && typeof msg.slots[this.mp.id] === 'number') ? msg.slots[this.mp.id] : 0;

    this.mpEl.classList.add('hidden');
    this.menuEl.classList.add('hidden');
    this.customEl.classList.add('hidden');
    this.pauseEl.classList.add('hidden');
    if (this.resultsEl) this.resultsEl.classList.add('hidden');
    this.hudEl.classList.remove('hidden');
    if (this.onboardEl) {
      this.onboardEl.classList.toggle('hidden', this.onboardDismissed);
    }

    SoundManager.unlock();
    SoundManager.setMuted(this.prefs.muted);
    SoundManager.startMusic();

    this.resetPlayerAtStart(mySlot);

    if (this.mode === 'race') {
      this.phase = 'countdown';
      this.countdownTimer = 3.2;
      this.lastCountNum = 4;
      this.showCallout(`ONLINE RACE · ROOM ${this.onlineRoomCode}`, 2.0);
    } else {
      this.phase = 'playing';
      this.countdownEl.textContent = '';
      this.showCallout(`ONLINE ROAM · ROOM ${this.onlineRoomCode}`, 2.0);
    }
  }

  handleRemoteState(msg) {
    if (!this.onlineActive && this.phase === 'menu') return;
    if (msg.id === this.mp.id) return;
    const sig = `${msg.carIndex}-${msg.paintIndex}-${JSON.stringify(msg.custom || {})}`;
    let rc = this.remoteCars.get(msg.id);

    if (!rc || rc.sig !== sig) {
      if (rc) {
        this.scene.remove(rc.model.root);
        if (rc.tagEl) rc.tagEl.remove();
      }
      const baseDef = resolveCarPaint(CARS[(msg.carIndex || 0) % CARS.length], msg.paintIndex || 0);
      const model = buildCarModel3D(baseDef, { isPlayer: false, custom: msg.custom || {} });
      model.root.position.set(msg.x, 0, msg.z);
      model.root.rotation.y = msg.yaw;
      this.scene.add(model.root);

      const tagEl = document.createElement('div');
      tagEl.className = 'vc-name-tag';
      tagEl.textContent = msg.name || 'PLAYER';
      tagEl.style.borderColor = baseDef.glowColor;
      this.container.appendChild(tagEl);

      rc = {
        id: msg.id,
        name: msg.name || 'PLAYER',
        color: baseDef.glowColor,
        model,
        tagEl,
        sig,
        x: msg.x,
        z: msg.z,
        yaw: msg.yaw,
        tx: msg.x,
        tz: msg.z,
        tyaw: msg.yaw,
        speed: msg.speed || 0,
        steer: msg.steer || 0,
        boost: Boolean(msg.boost),
        drift: Boolean(msg.drift),
        braking: Boolean(msg.braking),
        wheelSpin: 0,
        lap: msg.lap || 1,
        totalProgress: msg.totalProgress || 0,
        finished: Boolean(msg.finished),
        finishTime: msg.finishTime || 0
      };
      this.remoteCars.set(msg.id, rc);
      return;
    }

    rc.name = msg.name || rc.name;
    rc.tx = msg.x;
    rc.tz = msg.z;
    rc.tyaw = msg.yaw;
    rc.speed = msg.speed || 0;
    rc.steer = msg.steer || 0;
    rc.boost = Boolean(msg.boost);
    rc.drift = Boolean(msg.drift);
    rc.braking = Boolean(msg.braking);
    rc.lap = msg.lap || 1;
    rc.totalProgress = msg.totalProgress || 0;
    const justFinished = !rc.finished && Boolean(msg.finished);
    rc.finished = Boolean(msg.finished);
    rc.finishTime = msg.finishTime || 0;
    if (justFinished && this.mode === 'race' && this.phase === 'playing' && this.finishCountdown < 0) {
      this.winnerName = rc.name;
      this.finishCountdown = 10;
      this.showCallout(`${rc.name} FINISHED! 10s LEFT!`, 2.4);
    }
  }

  updateRemoteCars(dt) {
    const smooth = Math.min(1, dt * 12);
    const proj = new THREE.Vector3();
    for (const [, rc] of this.remoteCars) {
      rc.x += (rc.tx - rc.x) * smooth;
      rc.z += (rc.tz - rc.z) * smooth;
      const dyaw = normalizeAngle(rc.tyaw - rc.yaw);
      rc.yaw = normalizeAngle(rc.yaw + dyaw * smooth);
      rc.wheelSpin += (rc.speed / 0.37) * dt;

      const m = rc.model;
      m.root.position.set(rc.x, 0, rc.z);
      m.root.rotation.y = rc.yaw;
      m.wheels.fl.pivot.rotation.y = -rc.steer * 0.4;
      m.wheels.fr.pivot.rotation.y = -rc.steer * 0.4;
      m.wheels.fl.spin.rotation.x = rc.wheelSpin;
      m.wheels.fr.spin.rotation.x = rc.wheelSpin;
      m.wheels.rl.spin.rotation.x = rc.wheelSpin;
      m.wheels.rr.spin.rotation.x = rc.wheelSpin;
      m.tailMat.color.setHex(rc.braking || rc.drift ? 0xff4d6d : 0xaa0022);
      for (const fl of m.flames) {
        fl.visible = rc.boost;
        if (rc.boost) fl.scale.y = 0.75 + Math.random() * 0.7;
      }

      if (rc.drift && rc.speed > 12 && Math.random() < 0.35) {
        this.spawnSmoke(rc.x, rc.z, 0.8);
      }

      // Project crisp floating 2D name tag above roof
      if (rc.tagEl) {
        proj.set(rc.x, 2.35, rc.z).project(this.camera);
        if (proj.z > -1 && proj.z < 1) {
          const sx = (proj.x * 0.5 + 0.5) * window.innerWidth;
          const sy = (-proj.y * 0.5 + 0.5) * window.innerHeight;
          rc.tagEl.style.left = `${sx}px`;
          rc.tagEl.style.top = `${sy}px`;
          rc.tagEl.style.display = 'block';
          rc.tagEl.textContent = rc.name;
        } else {
          rc.tagEl.style.display = 'none';
        }
      }
    }
  }

  removeRemoteCar(id) {
    const rc = this.remoteCars.get(id);
    if (!rc) return;
    this.scene.remove(rc.model.root);
    if (rc.tagEl) rc.tagEl.remove();
    this.remoteCars.delete(id);
  }

  clearRemoteCars() {
    for (const id of [...this.remoteCars.keys()]) {
      this.removeRemoteCar(id);
    }
  }

  setCustom(key, value) {
    SoundManager.unlock();
    SoundManager.playClick();
    this.custom[key] = value;
    this.prefs.custom = { ...this.custom };
    savePrefs(this.prefs);
    this.spawnPlayerCar();
    this.renderCustomizer();
    this.refreshMenuUI();
    if (this.mp && this.mp.connected) this.mp.updateProfile(this.getMyProfile());
  }

  renderCustomizer() {
    const body = this.customEl.querySelector('#custom-body');
    this.customEl.querySelector('#tab-styling').classList.toggle('active', this.customTab === 'styling');
    this.customEl.querySelector('#tab-perks').classList.toggle('active', this.customTab === 'perks');
    body.innerHTML = '';

    const buyOrEquip = (key, opt) => {
      const token = `${key}:${opt.id}`;
      if (!opt.price || this.owned.items.includes(token)) {
        this.setCustom(key, opt.id);
        return;
      }
      this.tryPurchase(opt.price, opt.label, () => {
        this.owned.items.push(token);
        this.custom[key] = opt.id;
        this.prefs.custom = { ...this.custom };
        savePrefs(this.prefs);
        this.spawnPlayerCar();
        this.renderCustomizer();
      });
    };

    const addButtons = (label, key, options) => {
      const grp = document.createElement('div');
      grp.className = 'vc-opt-group';
      const lbl = document.createElement('div');
      lbl.className = 'vc-opt-label';
      lbl.textContent = label;
      const row = document.createElement('div');
      row.className = 'vc-opt-row';
      options.forEach((opt) => {
        const owned = !opt.price || this.owned.items.includes(`${key}:${opt.id}`);
        const b = document.createElement('button');
        b.className = `vc-opt-btn ${this.custom[key] === opt.id ? 'active' : ''}`;
        b.textContent = owned ? opt.label : `${opt.label} ($${opt.price})`;
        b.onclick = () => buyOrEquip(key, opt);
        row.appendChild(b);
      });
      grp.append(lbl, row);
      body.appendChild(grp);
    };

    const addDots = (label, key, options) => {
      const grp = document.createElement('div');
      grp.className = 'vc-opt-group';
      const lbl = document.createElement('div');
      lbl.className = 'vc-opt-label';
      lbl.textContent = label;
      const row = document.createElement('div');
      row.className = 'vc-opt-row';
      options.forEach((opt) => {
        const owned = !opt.price || this.owned.items.includes(`${key}:${opt.id}`);
        const b = document.createElement('button');
        b.className = `vc-dot-btn ${this.custom[key] === opt.id ? 'active' : ''}`;
        b.title = owned ? opt.label : `${opt.label} — $${opt.price}`;
        b.style.background = opt.color === null ? '#222638' : `#${opt.color.toString(16).padStart(6, '0')}`;
        b.style.opacity = owned ? '1' : '0.62';
        if (opt.color === null) b.textContent = '×';
        b.style.color = '#9aa8c4';
        b.style.fontSize = '12px';
        b.onclick = () => buyOrEquip(key, opt);
        row.appendChild(b);
      });
      grp.append(lbl, row);
      body.appendChild(grp);
    };

    if (this.customTab === 'perks') {
      addButtons('ENGINE TUNE STAGES', 'tune', ACCESSORY_OPTIONS.tune);

      const pLbl = document.createElement('div');
      pLbl.className = 'vc-opt-label';
      pLbl.style.marginTop = '12px';
      pLbl.textContent = 'SPECIAL CAR FEATURES & PERKS';
      body.appendChild(pLbl);

      SPECIAL_PERKS.forEach((perk) => {
        const owned = this.hasPerk(perk.id);
        const card = document.createElement('div');
        card.className = `vc-perk-card ${owned ? 'owned' : ''}`;
        card.innerHTML = `
          <div class="vc-perk-info">
            <div class="vc-perk-name">${perk.icon} ${perk.name}</div>
            <div class="vc-perk-desc">${perk.desc}</div>
          </div>
        `;
        const btn = document.createElement('button');
        btn.className = `vc-opt-btn ${owned ? 'active' : ''}`;
        btn.textContent = owned ? 'ACTIVE' : `$${perk.price.toLocaleString()}`;
        btn.onclick = () => {
          if (owned) return;
          this.tryPurchase(perk.price, perk.name, () => {
            this.owned.perks.push(perk.id);
            this.renderCustomizer();
          });
        };
        card.appendChild(btn);
        body.appendChild(card);
      });
      return;
    }

    addButtons('REAR SPOILER', 'spoiler', ACCESSORY_OPTIONS.spoilers);
    addDots('RIM FINISH ($400–$1400)', 'rims', ACCESSORY_OPTIONS.rims);
    addDots('NEON UNDERGLOW ($800)', 'underglow', ACCESSORY_OPTIONS.underglow);
    addButtons('WINDOW TINT', 'tint', ACCESSORY_OPTIONS.tint);
    addButtons('HEADLIGHTS', 'headlights', ACCESSORY_OPTIONS.headlights);
    addDots('EXHAUST FLAMES', 'flames', ACCESSORY_OPTIONS.flames);

    const kitGrp = document.createElement('div');
    kitGrp.className = 'vc-opt-group';
    const kitLbl = document.createElement('div');
    kitLbl.className = 'vc-opt-label';
    kitLbl.textContent = 'BODY KITS';
    const kitRow = document.createElement('div');
    kitRow.className = 'vc-opt-row';
    const hasWb = this.owned.items.includes('kit:widebody');
    const wb = document.createElement('button');
    wb.className = `vc-opt-btn ${this.custom.widebody ? 'active' : ''}`;
    wb.textContent = hasWb ? (this.custom.widebody ? 'WIDEBODY: ON' : 'WIDEBODY: OFF') : `WIDEBODY ($${WIDEBODY_PRICE})`;
    wb.onclick = () => {
      if (hasWb) { this.setCustom('widebody', !this.custom.widebody); return; }
      this.tryPurchase(WIDEBODY_PRICE, 'WIDEBODY KIT', () => {
        this.owned.items.push('kit:widebody');
        this.setCustom('widebody', true);
      });
    };
    const hasSc = this.owned.items.includes('kit:scoop');
    const sc = document.createElement('button');
    sc.className = `vc-opt-btn ${this.custom.roofScoop ? 'active' : ''}`;
    sc.textContent = hasSc ? (this.custom.roofScoop ? 'ROOF SCOOP: ON' : 'ROOF SCOOP: OFF') : `ROOF SCOOP ($${SCOOP_PRICE})`;
    sc.onclick = () => {
      if (hasSc) { this.setCustom('roofScoop', !this.custom.roofScoop); return; }
      this.tryPurchase(SCOOP_PRICE, 'ROOF SCOOP', () => {
        this.owned.items.push('kit:scoop');
        this.setCustom('roofScoop', true);
      });
    };
    kitRow.append(wb, sc);
    kitGrp.append(kitLbl, kitRow);
    body.appendChild(kitGrp);
  }

  selectCar(idx) {
    SoundManager.unlock();
    SoundManager.playClick();
    this.carIndex = idx;
    this.prefs.carIndex = idx;
    savePrefs(this.prefs);
    this.spawnPlayerCar();
    this.refreshMenuUI();
    if (this.mp && this.mp.connected) this.mp.updateProfile(this.getMyProfile());
  }

  openGarageModal() {
    const grid = this.garageEl.querySelector('#garage-grid');
    grid.innerHTML = '';
    CARS.forEach((raw, idx) => {
      const car = resolveCarPaint(raw, this.paintIndex);
      const tile = document.createElement('div');
      tile.className = `vc-car-tile clickable ${idx === this.carIndex ? 'active' : ''}`;
      const c = document.createElement('canvas');
      c.width = 180;
      c.height = 86;
      c.style.width = '100%';
      c.style.height = 'auto';
      drawCarArt(c.getContext('2d'), car, 90, 43, 1.65, 0);
      tile.appendChild(c);
      const title = document.createElement('div');
      title.className = 'vc-tile-title';
      title.style.color = car.glowColor;
      title.textContent = raw.shortName;
      const sub = document.createElement('div');
      sub.className = 'vc-tile-sub';
      sub.textContent = `${raw.engine} · ${raw.drivetrain}`;
      const badge = document.createElement('div');
      const isOwned = this.isCarOwned(idx);
      badge.className = `vc-price-tag ${isOwned ? '' : 'locked'}`;
      badge.textContent = isOwned ? 'OWNED' : `BUY $${raw.price.toLocaleString()}`;
      tile.appendChild(title);
      tile.appendChild(sub);
      tile.appendChild(badge);
      tile.onclick = () => {
        this.selectCar(idx);
        this.garageEl.classList.add('hidden');
      };
      grid.appendChild(tile);
    });
    this.garageEl.classList.remove('hidden');
  }

  refreshMenuUI() {
    const raw = CARS[this.carIndex];
    const car = resolveCarPaint(raw, this.paintIndex);
    this.menuEl.querySelector('#menu-car-name').textContent = car.shortName;
    this.menuEl.querySelector('#menu-car-name').style.color = car.glowColor;
    this.menuEl.querySelector('#menu-car-spec').textContent = `${car.engine}  ·  0-100 ${car.zeroTo100}  ·  ${car.drivetrain}`;
    this.menuEl.querySelector('#st-spd').style.width = `${car.ratings.speed}%`;
    this.menuEl.querySelector('#st-acc').style.width = `${car.ratings.accel}%`;
    this.menuEl.querySelector('#st-drf').style.width = `${car.ratings.drift}%`;
    this.menuEl.querySelector('#st-grp').style.width = `${car.ratings.grip}%`;

    const swatches = this.menuEl.querySelectorAll('.vc-swatch');
    swatches.forEach((el, idx) => {
      const sw = PAINT_SWATCHES[idx];
      const hex = `#${(sw.primary === null ? raw.primaryColor : sw.primary).toString(16).padStart(6, '0')}`;
      el.style.background = hex;
      el.classList.toggle('active', idx === this.paintIndex);
    });

    const walletEl = this.menuEl.querySelector('#menu-wallet');
    if (walletEl) walletEl.textContent = `$${this.cash.toLocaleString()} · ★ ${this.rep.toLocaleString()}`;

    this.menuEl.querySelector('#btn-mode-roam').classList.toggle('active', this.mode === 'freeroam');
    this.menuEl.querySelector('#btn-mode-race').classList.toggle('active', this.mode === 'race');
    this.menuEl.querySelector('#btn-mode-royale').classList.toggle('active', this.mode === 'royale');
    const ownedCar = this.isCarOwned(this.carIndex);
    this.menuEl.querySelector('#btn-play').textContent = ownedCar
      ? (this.mode === 'race' ? 'START STREET RACE' : this.mode === 'royale' ? 'DROP INTO ROYALE' : 'DRIVE NOW')
      : `BUY $${raw.price.toLocaleString()}`;

    for (const tk of TIME_KEYS) {
      this.menuEl.querySelector(`#btn-tod-${tk}`).classList.toggle('active', this.timeKey === tk);
    }
  }

  bindEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      if (this.speedLinesCanvas) {
        this.speedLinesCanvas.width = window.innerWidth;
        this.speedLinesCanvas.height = window.innerHeight;
      }
    });

    // Interactive showroom mouse drag orbit
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', (e) => {
      if (this.phase !== 'menu') return;
      this.draggingOrbit = true;
      this.dragLastX = e.clientX;
      this.dragLastY = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.draggingOrbit || this.phase !== 'menu') return;
      const dx = e.clientX - this.dragLastX;
      const dy = e.clientY - this.dragLastY;
      this.dragLastX = e.clientX;
      this.dragLastY = e.clientY;
      this.orbitAngle -= dx * 0.008;
      this.orbitPitch = Math.max(0.12, Math.min(0.65, this.orbitPitch + dy * 0.004));
    });
    window.addEventListener('pointerup', () => {
      this.draggingOrbit = false;
    });

    window.addEventListener('keydown', (e) => {
      // Never intercept browser shortcuts like Ctrl/Cmd+W or Ctrl/Cmd+R
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const code = e.code;
      const k = e.key.toLowerCase();
      this.keys[code] = true;
      this.keys[k] = true;

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (this.phase === 'menu') {
        if (code === 'Escape' && this.helpEl && !this.helpEl.classList.contains('hidden')) {
          this.helpEl.classList.add('hidden');
          return;
        }
        if (code === 'Enter' && (!this.helpEl || this.helpEl.classList.contains('hidden'))) this.startSession();
        return;
      }
      if (code === 'KeyC') this.cycleCamera();
      else if (code === 'KeyT') this.cycleTimeOfDay();
      else if (code === 'KeyG') {
        this.rainEnabled = !this.rainEnabled;
        if (this.rainLines) this.rainLines.visible = this.rainEnabled;
        this.showCallout(this.rainEnabled ? 'RAIN ON' : 'RAIN OFF', 1.0);
      } else if (code === 'KeyB') {
        this.triggerPursuit(Math.min(5, this.heatLevel + 1));
      } else if (code === 'KeyE') {
        this.fireEmpBlast();
      } else if (code === 'KeyR' && this.phase !== 'finished') this.startSession();
      else if (code === 'KeyP') this.togglePause();
      else if (code === 'KeyM') {
        const m = SoundManager.toggleMute();
        this.prefs.muted = m;
        savePrefs(this.prefs);
        const mb = this.hudEl?.querySelector('#btn-hud-mute');
        if (mb) mb.textContent = m ? '🔇' : '🔊';
        this.showCallout(m ? 'AUDIO OFF' : 'AUDIO ON', 1.0);
      } else if (code === 'KeyH') {
        SoundManager.unlock();
        SoundManager.playTone(340, 0.24, 'sawtooth', 0.14);
        SoundManager.playTone(425, 0.24, 'sawtooth', 0.12);
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
      this.keys[e.key.toLowerCase()] = false;
    });

    // Silence audio cleanly when user switches browser tabs
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        SoundManager.silenceContinuous();
      }
    });
  }

  readInput() {
    // Physical event.code bindings auto-adapt to QWERTY, AZERTY (ZQSD), QWERTZ!
    const left = this.keys.KeyA || this.keys.ArrowLeft || this.touchState.left;
    const right = this.keys.KeyD || this.keys.ArrowRight || this.touchState.right;
    const up = this.keys.KeyW || this.keys.ArrowUp || this.touchState.gas;
    const down = this.keys.KeyS || this.keys.ArrowDown;
    const handbrake = Boolean(this.keys.Space || this.touchState.drift);
    const boost = Boolean(this.keys.ShiftLeft || this.keys.ShiftRight || this.touchState.nos);

    // Track in-gameplay skippable onboarding steps
    if (this.phase === 'playing' && !this.onboardDismissed && this.onboardEl) {
      if (up) this.onboardDone.drive = true;
      if (left || right) this.onboardDone.steer = true;
      if (handbrake) this.onboardDone.drift = true;
      if (boost) this.onboardDone.nos = true;

      this.hudEl.querySelector('#ob-drive')?.classList.toggle('done', this.onboardDone.drive);
      this.hudEl.querySelector('#ob-steer')?.classList.toggle('done', this.onboardDone.steer);
      this.hudEl.querySelector('#ob-drift')?.classList.toggle('done', this.onboardDone.drift);
      this.hudEl.querySelector('#ob-nos')?.classList.toggle('done', this.onboardDone.nos);

      if (this.onboardDone.drive && this.onboardDone.steer && this.onboardDone.drift && this.onboardDone.nos) {
        this.onboardDismissed = true;
        CrazyGamesSDK.setItem('palm_onboard_done', '1');
        setTimeout(() => this.onboardEl.classList.add('hidden'), 600);
      }
    }

    return {
      steer: left && !right ? -1 : right && !left ? 1 : 0,
      throttle: up ? 1 : down ? -1 : 0,
      handbrake,
      boost
    };
  }

  updateTraffic(dt) {
    const p = this.playerState;
    for (const t of this.traffic) {
      if (t.axis === 'z') {
        t.z += t.dir * t.speed * dt;
        if (t.z > 430) t.z = -430;
        if (t.z < -430) t.z = 430;
      } else {
        t.x += t.dir * t.speed * dt;
        if (t.x > 218) t.x = -318;
        if (t.x < -318) t.x = 218;
      }
      t.mesh.position.set(t.x, 0, t.z);

      // Collision / Near-miss with player car
      if (this.phase === 'playing') {
        const dx = p.x - t.x;
        const dz = p.z - t.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 3.4) {
          const nx = dx / (dist || 1);
          const nz = dz / (dist || 1);
          p.x += nx * (3.4 - dist);
          p.z += nz * (3.4 - dist);
          p.vx *= 0.68;
          p.vz *= 0.68;
          p.vx += nx * 12;
          p.vz += nz * 12;
          this.shake = Math.max(this.shake, 0.55);
          SoundManager.playBump(0.8);
        } else if (dist < 6.4 && p.speed > 38 && this.nearMissCooldown <= 0) {
          this.nearMissCooldown = 1.1;
          this.driftScore += 350;
          this.addReward(250, 120);
          p.boostCharge = Math.min(100, p.boostCharge + 10);
          SoundManager.playNearMiss();
          this.showCallout('NEAR MISS! +$250', 1.1);
        }
      }
    }
    if (this.nearMissCooldown > 0) this.nearMissCooldown -= dt;
  }

  updateRivals(dt) {
    if (this.mode === 'royale') {
      const p = this.playerState;
      const bz = this.blueZone;
      for (const r of this.rivals) {
        if (!r.alive || this.phase !== 'playing') continue;
        if (r.stunned > 0) {
          r.stunned -= dt;
          r.yaw += dt * 4.5;
          r.model.root.rotation.y = r.yaw;
          continue;
        }
        // Drive inside safe zone & weave around
        const dx = bz.cx - r.x;
        const dz = bz.cz - r.z;
        const distSafe = Math.hypot(dx, dz);
        const desiredYaw = distSafe > bz.radius * 0.72
          ? Math.atan2(dx, dz)
          : r.yaw + Math.sin(performance.now() * 0.001 + r.maxSpeed) * 0.4;
        const err = normalizeAngle(desiredYaw - r.yaw);
        r.yaw = normalizeAngle(r.yaw + Math.max(-2.0, Math.min(2.0, err * 2.2)) * dt);
        r.x = Math.max(-320, Math.min(218, r.x + Math.sin(r.yaw) * 28 * dt));
        r.z = Math.max(-420, Math.min(420, r.z + Math.cos(r.yaw) * 28 * dt));
        r.wheelSpin += (28 / 0.37) * dt;
        r.model.root.position.set(r.x, 0, r.z);
        r.model.root.rotation.y = r.yaw;
        r.model.wheels.fl.spin.rotation.x = r.wheelSpin;
        r.model.wheels.fr.spin.rotation.x = r.wheelSpin;

        // Blue zone eliminates rivals outside!
        if (distSafe > bz.radius + 10) {
          r.hp -= 10 * dt;
          if (r.hp <= 0) this.eliminateRival(r);
        }

        // Burnout Takedown collision!
        const pdx = p.x - r.x;
        const pdz = p.z - r.z;
        const pdist = Math.hypot(pdx, pdz);
        if (pdist < 3.8) {
          if (p.speed > 32) {
            r.hp -= 60;
            r.stunned = 1.2;
            this.shake = Math.max(this.shake, 0.55);
            SoundManager.playBump(0.95);
            if (r.hp <= 0) this.eliminateRival(r);
            else this.showCallout(`SLAM! -60 HP`, 0.9);
          } else {
            p.hp = Math.max(0, p.hp - 10);
          }
        }
      }
      return;
    }
    if (this.mode !== 'race') return;
    const wps = this.world.raceWaypoints;
    for (const r of this.rivals) {
      if (this.phase !== 'playing') continue;
      const target = wps[r.nextGate];
      const dx = target.x - r.x;
      const dz = target.z - r.z;
      const dist = Math.hypot(dx, dz);
      const desiredYaw = Math.atan2(dx, dz);
      const err = normalizeAngle(desiredYaw - r.yaw);
      r.yaw = normalizeAngle(r.yaw + Math.max(-2.2, Math.min(2.2, err * 2.8)) * dt);
      const targetSpd = r.maxSpeed * (Math.abs(err) > 0.45 ? 0.62 : 1.0);
      r.speed += (targetSpd - r.speed) * Math.min(1, dt * 1.8);
      r.x += Math.sin(r.yaw) * r.speed * dt;
      r.z += Math.cos(r.yaw) * r.speed * dt;
      r.wheelSpin += (r.speed / 0.37) * dt;
      r.model.root.position.set(r.x, 0, r.z);
      r.model.root.rotation.y = r.yaw;
      r.model.wheels.fl.spin.rotation.x = r.wheelSpin;
      r.model.wheels.fr.spin.rotation.x = r.wheelSpin;
      r.model.wheels.rl.spin.rotation.x = r.wheelSpin;
      r.model.wheels.rr.spin.rotation.x = r.wheelSpin;

      if (dist < 26) {
        if (r.finished) {
          r.speed *= 0.94;
          continue;
        }
        r.nextGate = (r.nextGate + 1) % wps.length;
        if (r.nextGate === 0) {
          if (r.lap >= this.raceTotalLaps) {
            r.finished = true;
            r.finishTime = this.raceElapsedMs;
            if (!this.winnerName) {
              this.winnerName = r.def.shortName;
              this.showCallout(`${this.winnerName} FINISHED 1ST! 10s LEFT!`, 2.6);
              if (this.finishCountdown < 0) this.finishCountdown = 10;
            }
          } else {
            r.lap++;
          }
        }
      }
      if (!r.finished) {
        r.totalProgress = (r.lap - 1) + r.nextGate / wps.length + (1 - Math.min(1, dist / 280)) * (1 / wps.length);
      } else {
        r.speed = Math.max(0, r.speed * 0.96);
        r.totalProgress = this.raceTotalLaps + 1;
      }
    }
  }

  checkPlayerRaceProgress(dt = 0.016) {
    if (this.mode !== 'race' || this.phase !== 'playing') return;
    const wps = this.world.raceWaypoints;
    const p = this.playerState;
    const target = wps[p.nextGate];
    const dist = Math.hypot(target.x - p.x, target.z - p.z);

    // Move tall golden 3D sky beacon straight onto the active checkpoint!
    if (this.checkpointBeacon) {
      this.checkpointBeacon.visible = true;
      this.checkpointBeacon.position.set(target.x, 60, target.z);
    }

    // Highlight active gate brightly & dim others
    this.world.gateMeshes.forEach((g, idx) => {
      g.mesh.material.color.setHex(idx === p.nextGate ? 0xffd166 : 0x00f0ff);
      g.mesh.material.opacity = idx === p.nextGate ? 0.98 : 0.25;
    });

    // If another racer already finished, count down 10s so race always ends cleanly!
    if (this.finishCountdown > 0) {
      this.finishCountdown -= dt;
      if (this.finishCountdown <= 0) {
        this.endRaceWithResults(false);
        return;
      }
    }

    // Generous forgiving trigger radius (32m) so high-speed drifts never miss a gate
    if (dist < 32) {
      SoundManager.playSectorSplit(true);
      p.nextGate = (p.nextGate + 1) % wps.length;
      if (p.nextGate === 0) {
        if (p.lap >= this.raceTotalLaps) {
          this.endRaceWithResults(true);
          return;
        }
        p.lap++;
        SoundManager.playLap(p.lap === this.raceTotalLaps);
        this.showCallout(p.lap === this.raceTotalLaps ? 'FINAL LAP!' : `LAP ${p.lap} / ${this.raceTotalLaps}`, 1.8);
      } else {
        this.showCallout(`CHECKPOINT ${p.nextGate}/${wps.length}`, 0.75);
      }
    }
    p.totalProgress = (p.lap - 1) + p.nextGate / wps.length + (1 - Math.min(1, dist / 280)) * (1 / wps.length);
  }

  endRaceWithResults(completedCourse = true) {
    const p = this.playerState;
    p.finished = true;
    p.finishTime = this.raceElapsedMs;
    this.phase = 'finished';
    if (this.checkpointBeacon) this.checkpointBeacon.visible = false;
    SoundManager.silenceContinuous();
    CrazyGamesSDK.gameplayStop();

    // Build full standings list (real players online, or player + 3 AI rivals)
    const entries = [
      {
        name: this.onlineActive ? `${this.playerName} (YOU)` : `YOU (${this.playerDef.shortName})`,
        car: this.playerDef.shortName,
        isMe: true,
        finished: completedCourse,
        finishTime: p.finishTime,
        progress: p.totalProgress + (completedCourse ? 0.5 : 0)
      }
    ];

    if (this.onlineActive) {
      for (const [, rc] of this.remoteCars) {
        entries.push({
          name: rc.name,
          car: CARS[0].shortName,
          isMe: false,
          finished: rc.finished,
          finishTime: rc.finishTime,
          progress: rc.totalProgress
        });
      }
      if (this.mp.connected) this.mp.sendFinish(p.finishTime);
    } else {
      for (const r of this.rivals) {
        entries.push({
          name: r.def.shortName,
          car: r.def.engine,
          isMe: false,
          finished: r.finished,
          finishTime: r.finishTime,
          progress: r.totalProgress
        });
      }
    }

    entries.sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });

    const myRank = entries.findIndex((e) => e.isMe) + 1;
    const winner = entries[0];
    const prize = myRank === 1 ? 5000 : myRank === 2 ? 2500 : myRank === 3 ? 1200 : 500;
    const repGain = Math.round(prize * 0.4);
    this.addReward(prize, repGain);
    SoundManager.playFinish(myRank === 1);

    const ord = (n) => (n === 1 ? '1ST' : n === 2 ? '2ND' : n === 3 ? '3RD' : `${n}TH`);
    this.resultsEl.querySelector('#res-title').textContent =
      myRank === 1 ? '🏆 VICTORY!' : `FINISHED ${ord(myRank)}`;
    this.resultsEl.querySelector('#res-sub').textContent =
      `WINNER: ${winner.name}`;

    const listEl = this.resultsEl.querySelector('#res-standings');
    listEl.innerHTML = '';
    entries.forEach((e, idx) => {
      const row = document.createElement('div');
      row.className = `vc-standing-row ${e.isMe ? 'me' : ''} ${idx === 0 ? 'winner' : ''}`;
      const status = e.finished ? formatTime(e.finishTime) : 'DNF';
      row.innerHTML = `
        <span>${idx === 0 ? '👑' : `${idx + 1}.`} ${e.name}</span>
        <span style="color:${e.finished ? '#4dff88' : '#ff6b81'};font-family:ui-monospace,Menlo,monospace;">${status}</span>
      `;
      listEl.appendChild(row);
    });

    this.resultsEl.querySelector('#res-time').textContent = formatTime(p.finishTime);
    this.resultsEl.querySelector('#res-drift').textContent = Math.floor(this.driftScore).toLocaleString();
    this.resultsEl.querySelector('#res-cash').textContent = `+$${prize.toLocaleString()}`;
    this.resultsEl.querySelector('#res-rep').textContent = `+${repGain.toLocaleString()}`;
    this.resultsEl.classList.remove('hidden');
  }

  spawnRoyaleRivals() {
    for (const r of this.rivals) this.scene.remove(r.model.root);
    this.rivals = [];
    const others = CARS.filter((_, i) => i !== this.carIndex);
    const spots = [
      [104, -220], [-104, -260], [-208, -40],
      [-208, 220], [0, 260], [104, 180]
    ];
    for (let i = 0; i < 6; i++) {
      const def = others[i % others.length];
      const model = buildCarModel3D(def, { isPlayer: false });
      const [sx, sz] = spots[i];
      model.root.position.set(sx, 0, sz);
      this.scene.add(model.root);
      this.rivals.push({
        def, model, x: sx, z: sz, yaw: Math.random() * Math.PI * 2,
        speed: 22, maxSpeed: 42 + i * 2, wheelSpin: 0,
        hp: 100, alive: true, stunned: 0, totalProgress: 0, finished: false, finishTime: 0, nextGate: 0, lap: 1
      });
    }
  }

  spawnAirdrop() {
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * Math.min(180, this.blueZone.active ? this.blueZone.radius * 0.65 : 220);
    const cx = this.blueZone.active ? this.blueZone.cx : 0;
    const cz = this.blueZone.active ? this.blueZone.cz : 0;
    const x = Math.max(-280, Math.min(210, cx + Math.cos(angle) * rad));
    const z = Math.max(-360, Math.min(360, cz + Math.sin(angle) * rad));
    this.airdrops.push(spawnAirdropMesh(this.scene, x, z));
    if (this.phase === 'playing') {
      this.showCallout('AIRDROP INCOMING! FOLLOW RED SMOKE', 2.2);
    }
  }

  triggerStuntCombo(label, cash, rep) {
    this.stuntCombo = Math.min(5, this.stuntCombo + (this.stuntComboTimer > 0 ? 1 : 0));
    this.stuntComboTimer = 4.2;
    const bonusCash = Math.round(cash * this.stuntCombo);
    const bonusRep = Math.round(rep * this.stuntCombo);
    this.addReward(bonusCash, bonusRep);
    this.showCallout(`${label}${this.stuntCombo > 1 ? ` x${this.stuntCombo}` : ''}  +$${bonusCash}`, 1.6);
  }

  fireEmpBlast() {
    if (this.phase !== 'playing') return;
    const p = this.playerState;
    if (p.empCharges <= 0) {
      this.showCallout('NO EMP! GRAB CYAN CUBE', 1.1);
      return;
    }
    p.empCharges--;
    this.empWaves.push(spawnEmpWave(this.scene, p.x, p.z));
    SoundManager.playBoost();
    this.shake = Math.max(this.shake, 0.55);
    let hits = 0;
    for (const r of this.rivals) {
      if (this.mode === 'royale' && r.alive && Math.hypot(r.x - p.x, r.z - p.z) < 48) {
        r.stunned = 3.0;
        r.hp -= 55;
        r.speed *= 0.2;
        hits++;
        if (r.hp <= 0) this.eliminateRival(r);
      }
    }
    for (const c of this.cops) {
      if (Math.hypot(c.x - p.x, c.z - p.z) < 48) {
        c.speed = 0;
        c.chasing = false;
        hits++;
      }
    }
    if (hits > 0) this.triggerStuntCombo(`EMP ZAP x${hits}!`, 500, 220);
    else this.showCallout('EMP BLAST!', 0.9);
  }

  eliminateRival(r) {
    if (!r.alive) return;
    r.alive = false;
    r.hp = 0;
    r.model.root.visible = false;
    this.takedowns++;
    this.flashAlpha = 0.45;
    SoundManager.playBump(1.0);
    this.triggerStuntCombo(`TAKEDOWN! ${r.def.shortName}`, 1000, 450);

    if (this.mode === 'royale') {
      const aliveCount = this.rivals.filter((x) => x.alive).length;
      if (aliveCount === 0) {
        this.endRoyale(true);
      }
    }
  }

  endRoyale(won) {
    this.phase = 'finished';
    this.blueZone.active = false;
    this.blueZone.mesh.visible = false;
    this.blueZone.rim.visible = false;
    SoundManager.silenceContinuous();
    CrazyGamesSDK.gameplayStop();
    SoundManager.playFinish(won);
    const aliveRivals = this.rivals.filter((x) => x.alive).length;
    const prize = won ? 10000 : Math.max(500, 4000 - aliveRivals * 600);
    const repGain = won ? 4000 : 1200;
    this.addReward(prize, repGain);

    this.resultsEl.querySelector('#res-title').textContent = won ? '🏆 APEX CHAMPION!' : `ELIMINATED #${aliveRivals + 1}`;
    this.resultsEl.querySelector('#res-sub').textContent = won ? 'LAST CAR STANDING!' : `TAKEDOWNS: ${this.takedowns}`;
    const listEl = this.resultsEl.querySelector('#res-standings');
    listEl.innerHTML = `<div class="vc-standing-row ${won ? 'winner' : 'me'}"><span>${won ? '👑' : '💀'} YOU (${this.playerDef.shortName})</span><span>${this.takedowns} KO</span></div>`;
    this.resultsEl.querySelector('#res-time').textContent = formatTime(this.raceElapsedMs);
    this.resultsEl.querySelector('#res-drift').textContent = Math.floor(this.driftScore).toLocaleString();
    this.resultsEl.querySelector('#res-cash').textContent = `+$${prize.toLocaleString()}`;
    this.resultsEl.querySelector('#res-rep').textContent = `+${repGain.toLocaleString()}`;
    this.resultsEl.classList.remove('hidden');
  }

  updateCrossGameSystems(dt, tSec) {
    const p = this.playerState;

    // Combo decay timer
    if (this.stuntComboTimer > 0) {
      this.stuntComboTimer -= dt;
      if (this.stuntComboTimer <= 0) this.stuntCombo = 1;
    }

    // 1. PUBG Shrinking Electric Blue Zone
    const bz = this.blueZone;
    const warnEl = this.hudEl.querySelector('#hud-zone-warn');
    if (bz.active && this.phase === 'playing') {
      bz.radius += (bz.targetRadius - bz.radius) * dt * 0.045;
      bz.cx += (bz.targetCx - bz.cx) * dt * 0.045;
      bz.cz += (bz.targetCz - bz.cz) * dt * 0.045;
      bz.mesh.position.set(bz.cx, 75, bz.cz);
      bz.mesh.scale.set(bz.radius, 1, bz.radius);
      bz.rim.position.set(bz.cx, 1.8, bz.cz);
      bz.rim.scale.set(bz.radius, bz.radius, 1);

      const dPlayer = Math.hypot(p.x - bz.cx, p.z - bz.cz);
      const outside = dPlayer > bz.radius;
      if (outside) {
        warnEl.classList.remove('hidden');
        p.hp = Math.max(0, p.hp - 8.5 * dt);
        if (p.hp <= 0) this.endRoyale(false);
      } else {
        warnEl.classList.add('hidden');
      }
    } else if (warnEl) {
      warnEl.classList.add('hidden');
    }

    // 3. PUBG Supply Airdrops (parachute down + loot!)
    if (this.phase === 'playing') {
      this.airdropTimer -= dt;
      if (this.airdropTimer <= 0 && this.airdrops.length < 2) {
        this.airdropTimer = 28;
        this.spawnAirdrop();
      }
    }
    for (let i = this.airdrops.length - 1; i >= 0; i--) {
      const ad = this.airdrops[i];
      if (!ad.landed) {
        ad.y -= 10 * dt;
        if (ad.y <= 1.2) {
          ad.y = 1.2;
          ad.landed = true;
          ad.chute.visible = false;
        }
        ad.group.position.y = ad.y;
      }
      if (this.phase === 'playing' && ad.landed && Math.hypot(p.x - ad.x, p.z - ad.z) < 6.5) {
        this.scene.remove(ad.group);
        this.airdrops.splice(i, 1);
        p.hp = 100;
        p.boostCharge = 100;
        p.empCharges = Math.min(3, p.empCharges + 1);
        this.flashAlpha = 0.35;
        SoundManager.playLap(true);
        this.triggerStuntCombo('AIRDROP LOOTED! FULL HP + EMP', 2000, 700);
      }
    }

    // 4. Floating Arcade Power-Up Cubes
    for (const pu of this.powerUps) {
      if (pu.respawn > 0) {
        pu.respawn -= dt;
        pu.group.visible = pu.respawn <= 0;
        continue;
      }
      pu.cube.rotation.y = tSec * 2.2;
      pu.cube.rotation.x = tSec * 1.4;
      pu.group.position.y = 1.8 + Math.sin(tSec * 3.0 + pu.x) * 0.38;

      if (this.phase === 'playing' && Math.hypot(p.x - pu.x, p.z - pu.z) < 4.5) {
        pu.respawn = 16;
        pu.group.visible = false;
        SoundManager.playBoostPad();
        if (pu.kind === 'emp') {
          p.empCharges = Math.min(3, p.empCharges + 1);
          this.showCallout('+1 EMP BLAST [E]', 1.2);
        } else if (pu.kind === 'repair') {
          p.hp = Math.min(100, p.hp + 50);
          this.showCallout('REPAIRED +50% HP', 1.2);
        } else {
          p.boostCharge = 100;
          p.boostActive = true;
          p.boostTimer = 2.0;
          this.showCallout('OVERDRIVE NOS!', 1.2);
        }
      }
    }

    // 5. Expanding 3D EMP Shockwave Domes
    for (let i = this.empWaves.length - 1; i >= 0; i--) {
      const ew = this.empWaves[i];
      ew.life -= dt;
      if (ew.life <= 0) {
        this.scene.remove(ew.mesh);
        this.empWaves.splice(i, 1);
        continue;
      }
      const prog = 1 - ew.life / ew.maxLife;
      ew.mesh.scale.setScalar(1 + prog * ew.maxRadius);
      ew.mesh.material.opacity = (1 - prog) * 0.55;
    }
  }

  updatePoliceAndTraps(dt, tSec) {
    const p = this.playerState;
    const flash = Math.sin(tSec * 16) > 0;
    let closestCop = Infinity;

    for (const c of this.cops) {
      // Flashing red/blue rooftop lightbars & street glare!
      c.model.redBulb.material.color.setHex(flash ? 0xff1e3c : 0x3a0812);
      c.model.blueBulb.material.color.setHex(flash ? 0x091c3a : 0x1e8cff);
      c.model.redLight.intensity = c.chasing && flash ? 4.8 : flash ? 1.8 : 0;
      c.model.blueLight.intensity = c.chasing && !flash ? 4.8 : !flash ? 1.8 : 0;

      const dx = p.x - c.x;
      const dz = p.z - c.z;
      const dist = Math.hypot(dx, dz);
      if (dist < closestCop) closestCop = dist;

      // Trigger pursuit automatically if blowing past a cop at > 140 KM/H!
      if (!c.chasing && this.phase === 'playing' && !this.onlineActive && this.mode !== 'race' && dist < 34 && p.speed > 38) {
        this.triggerPursuit(1);
      }

      if (c.chasing && this.phase === 'playing') {
        const desiredYaw = Math.atan2(dx, dz);
        const err = normalizeAngle(desiredYaw - c.yaw);
        c.yaw = normalizeAngle(c.yaw + Math.max(-2.6, Math.min(2.6, err * 3.0)) * dt);
        const targetSpd = Math.min(68, 38 + this.heatLevel * 6.5);
        c.speed += (targetSpd - c.speed) * Math.min(1, dt * 1.8);
        c.x += Math.sin(c.yaw) * c.speed * dt;
        c.z += Math.cos(c.yaw) * c.speed * dt;

        // Ram collision with player
        if (dist < 3.6) {
          const nx = dx / (dist || 1);
          const nz = dz / (dist || 1);
          p.x += nx * (3.6 - dist);
          p.z += nz * (3.6 - dist);
          p.vx += nx * 10;
          p.vz += nz * 10;
          this.shake = Math.max(this.shake, 0.65);
          SoundManager.playBump(0.85);
          this.showCallout('COP HIT!', 0.8);
        }
      } else {
        // Calm avenue patrol
        c.z += Math.cos(c.yaw) * 14 * dt;
        if (c.z > 390) c.yaw = Math.PI;
        if (c.z < -390) c.yaw = 0;
      }

      c.wheelSpin += (c.speed / 0.38) * dt;
      c.model.root.position.set(c.x, 0, c.z);
      c.model.root.rotation.y = c.yaw;
      for (const w of c.model.wheels) w.rotation.x = c.wheelSpin;
    }

    // Active pursuit escape countdown & sirens
    if (this.heatLevel > 0 && this.phase === 'playing') {
      this.sirenTimer -= dt;
      if (this.sirenTimer <= 0 && closestCop < 120) {
        this.sirenTimer = 0.42;
        this.sirenHigh = !this.sirenHigh;
        SoundManager.playSirenBlip(this.sirenHigh);
      }

      const escapeGoal = this.hasPerk('jammer') ? 4.5 : 9.0;
      if (closestCop > 88) {
        this.escapeTimer += dt;
        if (this.escapeTimer >= escapeGoal) {
          const bounty = 1500 + this.heatLevel * 1000;
          this.addReward(bounty, 400 + this.heatLevel * 250);
          this.heatLevel = 0;
          this.escapeTimer = 0;
          for (const c of this.cops) c.chasing = false;
          SoundManager.playLap(true);
          this.showCallout(`ESCAPED! +$${bounty.toLocaleString()}`, 2.4);
        }
      } else {
        this.escapeTimer = Math.max(0, this.escapeTimer - dt * 0.8);
      }
    }

    // Speed Trap Camera Gates!
    if (this.phase === 'playing') {
      for (const trap of this.speedTraps) {
        if (trap.cooldown > 0) {
          trap.cooldown -= dt;
          continue;
        }
        const dist = Math.hypot(p.x - trap.x, p.z - trap.z);
        if (dist < 13 && p.speed > 26) {
          trap.cooldown = 8.0;
          const kmh = Math.round(p.speed * 3.6);
          const cashBonus = Math.round(kmh * 2);
          this.addReward(cashBonus, Math.round(kmh * 0.8));
          this.flashAlpha = 0.72;
          SoundManager.playSpeedTrap();
          this.showCallout(`SPEED TRAP: ${kmh} KM/H  +$${cashBonus}`, 2.0);
          if (kmh >= 210 && !this.onlineActive && this.mode !== 'race') {
            this.triggerPursuit(Math.min(5, this.heatLevel + 1));
          }
        }
      }
    }
  }

  getPlayerPosition() {
    let pos = 1;
    if (this.onlineActive) {
      for (const [, rc] of this.remoteCars) {
        if (rc.totalProgress > this.playerState.totalProgress) pos++;
      }
      return pos;
    }
    for (const r of this.rivals) {
      if (r.totalProgress > this.playerState.totalProgress) pos++;
    }
    return pos;
  }

  animate(now) {
    requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    const tSec = now * 0.001;

    const p = this.playerState;
    const carPos = new THREE.Vector3(p.x, 0, p.z);

    // Update world shader time, swaying palms & sun shadow center
    CityBuilder.update(this.world, tSec, carPos);

    if (this.phase === 'menu') {
      // Interactive Vice City showroom orbit (gentle auto-spin when not dragging!)
      if (!this.draggingOrbit) this.orbitAngle += dt * 0.22;
      const dist = 9.0;
      const horiz = Math.cos(this.orbitPitch) * dist;
      const camY = Math.max(1.3, Math.sin(this.orbitPitch) * dist + 0.85);
      this.camera.position.set(
        p.x + Math.sin(this.orbitAngle) * horiz,
        camY,
        p.z + Math.cos(this.orbitAngle) * horiz
      );
      this.camera.lookAt(p.x, 0.95, p.z);
      this.updateTraffic(dt);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const num = Math.ceil(this.countdownTimer);
      if (num !== this.lastCountNum && num >= 1 && num <= 3) {
        this.lastCountNum = num;
        this.countdownEl.textContent = String(num);
        SoundManager.playCountdown(false);
      }
      if (this.countdownTimer <= 0) {
        this.phase = 'playing';
        this.countdownEl.textContent = 'GO!';
        SoundManager.playCountdown(true);
        setTimeout(() => { this.countdownEl.textContent = ''; }, 750);
      }
    }

    if (this.phase === 'playing') {
      if (this.mode === 'race') this.raceElapsedMs += dt * 1000;
      const input = this.readInput();
      if (p.boostActive && this.hasPerk('twin_nos')) {
        p.boostCharge = Math.min(100, p.boostCharge + 10 * dt);
      } else if (this.hasPerk('twin_nos')) {
        p.boostCharge = Math.min(100, p.boostCharge + 8 * dt);
      }
      DrivingPhysics3D.step(dt, p, input, this.playerDef.stats, this.world.colliders, {
        onBoost: () => {
          if (this.hasPerk('twin_nos')) p.boostTimer *= 1.45;
          SoundManager.playBoost();
          this.shake = Math.max(this.shake, 0.35);
          this.showCallout('NITRO!', 0.9);
        },
        onHit: (intensity) => {
          if (this.hasPerk('armor')) {
            p.vx *= 1.08;
            p.vz *= 1.08;
          }
          SoundManager.playBump(intensity);
          this.shake = Math.max(this.shake, intensity * (this.hasPerk('armor') ? 0.3 : 0.65));
        }
      });

      if (p.isDrifting) {
        const dPts = p.speed * dt * (this.hasPerk('drift_pro') ? 3.0 : 2.2);
        this.driftScore += dPts;
        this.addReward(dPts * 0.15, dPts * 0.08);
        if (Math.random() < 0.55) {
          const rx = p.x - Math.sin(p.yaw) * 1.9 + Math.cos(p.yaw) * 0.9;
          const rz = p.z - Math.cos(p.yaw) * 1.9 - Math.sin(p.yaw) * 0.9;
          const lx = p.x - Math.sin(p.yaw) * 1.9 - Math.cos(p.yaw) * 0.9;
          const lz = p.z - Math.cos(p.yaw) * 1.9 + Math.sin(p.yaw) * 0.9;
          this.spawnSmoke(rx, rz, 0.9);
          this.spawnSmoke(lx, lz, 0.9);
        }
      }

      // Sync 3D car model animations
      const m = this.playerModel;
      m.root.position.set(p.x, 0, p.z);
      m.root.rotation.y = p.yaw;
      m.bodyTilt.rotation.z = -p.roll; // realistic outward lean in corners
      m.bodyTilt.rotation.x = p.pitch;
      m.wheels.fl.pivot.rotation.y = -p.steerAngle;
      m.wheels.fr.pivot.rotation.y = -p.steerAngle;
      m.wheels.fl.spin.rotation.x = p.wheelSpin;
      m.wheels.fr.spin.rotation.x = p.wheelSpin;
      m.wheels.rl.spin.rotation.x = p.wheelSpin;
      m.wheels.rr.spin.rotation.x = p.wheelSpin;

      // Exhaust backfire pop when lifting off throttle at high speed!
      if (this.lastThrottle > 0 && input.throttle <= 0 && p.speed > 34) {
        this.backfireTimer = 0.14;
        SoundManager.playBackfire();
      }
      this.lastThrottle = input.throttle;
      if (this.backfireTimer > 0) this.backfireTimer -= dt;

      // Brake light flare & nitro/backfire flames
      m.tailMat.color.setHex(input.throttle < 0 || p.isDrifting ? 0xff4d6d : 0xaa0022);
      const showFlame = p.boostActive || this.backfireTimer > 0;
      for (const fl of m.flames) {
        fl.visible = showFlame;
        if (showFlame) fl.scale.y = p.boostActive ? 0.85 + Math.random() * 0.8 : 0.45 + Math.random() * 0.35;
      }

      // Engine + tire audio
      SoundManager.updateContinuous(p.speed / 82, p.isDrifting, p.boostActive);

      this.checkPlayerRaceProgress(dt);

      // Broadcast real-time state to room players (20 Hz)
      if (this.onlineActive && this.mp.connected) {
        this.mp.sendState({
          x: Math.round(p.x * 100) / 100,
          z: Math.round(p.z * 100) / 100,
          yaw: Math.round(p.yaw * 1000) / 1000,
          speed: Math.round(p.speed * 10) / 10,
          steer: input.steer,
          boost: p.boostActive,
          drift: p.isDrifting,
          braking: input.throttle < 0,
          lap: p.lap,
          totalProgress: p.totalProgress,
          finished: p.finished,
          finishTime: p.finishTime
        });
      }
    }

    if (this.phase !== 'paused') {
      this.updateTraffic(dt);
      this.updatePoliceAndTraps(dt, tSec);
      this.updateCrossGameSystems(dt, tSec);
      updateRainSystem(this.rainLines, dt, carPos, p.speed);
      if (!this.onlineActive) this.updateRivals(dt);
      if (this.onlineActive) this.updateRemoteCars(dt);
    }

    // Smoke fade update
    for (let i = this.smokeParticles.length - 1; i >= 0; i--) {
      const sp = this.smokeParticles[i];
      sp.life -= dt;
      if (sp.life <= 0) {
        this.scene.remove(sp.mesh);
        if (sp.mesh.material) sp.mesh.material.dispose();
        this.smokeParticles.splice(i, 1);
      } else {
        sp.mesh.position.y += sp.vy * dt;
        const a = sp.life / sp.maxLife;
        sp.mesh.scale.setScalar(0.8 + (1 - a) * 2.1);
        sp.mesh.material.opacity = a * 0.36;
      }
    }

    // Dynamic 3D Camera (Vice City chase / wide / hood!)
    this.updateCamera(dt);
    this.updateHUD(dt);
    this.renderer.render(this.scene, this.camera);
  }

  updateCamera(dt) {
    const p = this.playerState;
    const mode = CAMERA_MODES[this.cameraModeIdx];
    const fwdX = Math.sin(p.yaw);
    const fwdZ = Math.cos(p.yaw);

    // Subtle dynamic FOV warp with speed & boost
    const targetFov = mode === 'HOOD'
      ? 68 + (p.boostActive ? 10 : p.speed * 0.14)
      : 60 + (p.boostActive ? 14 : p.speed * 0.18);
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
    this.camera.updateProjectionMatrix();

    if (mode === 'HOOD') {
      this.camera.position.set(p.x + fwdX * 0.65, 1.48, p.z + fwdZ * 0.65);
      this.camera.lookAt(p.x + fwdX * 40, 1.35, p.z + fwdZ * 40);
    } else {
      const backDist = mode === 'WIDE' ? 12.2 : 8.6;
      const height = mode === 'WIDE' ? 5.2 : 3.2;
      const desiredX = p.x - fwdX * backDist;
      const desiredZ = p.z - fwdZ * backDist;
      const desiredY = height;
      const follow = Math.min(1, dt * 7.5);
      this.camPos.x += (desiredX - this.camPos.x) * follow;
      this.camPos.y += (desiredY - this.camPos.y) * follow;
      this.camPos.z += (desiredZ - this.camPos.z) * follow;

      const shakeX = this.shake > 0.01 ? (Math.random() - 0.5) * this.shake : 0;
      const shakeY = this.shake > 0.01 ? (Math.random() - 0.5) * this.shake * 0.7 : 0;
      this.shake = Math.max(0, this.shake - dt * 2.5);

      this.camera.position.set(this.camPos.x + shakeX, this.camPos.y + shakeY, this.camPos.z);

      const lx = p.x + fwdX * 14;
      const lz = p.z + fwdZ * 14;
      this.camLook.x += (lx - this.camLook.x) * Math.min(1, dt * 10);
      this.camLook.z += (lz - this.camLook.z) * Math.min(1, dt * 10);
      this.camera.lookAt(this.camLook.x, 1.35, this.camLook.z);
    }
  }

  updateHUD(dt) {
    const p = this.playerState;
    const kmh = Math.round(p.speed * 3.6);
    const ratio = p.speed / 82;
    const gear = SoundManager.getGearFromRatio(ratio);

    this.hudEl.querySelector('#hud-district').textContent = getDistrict(p.x, p.z);
    this.hudEl.querySelector('#hud-speed').textContent = String(kmh);
    this.hudEl.querySelector('#hud-gear').textContent = `G${gear}`;
    this.hudEl.querySelector('#hud-nitro-pct').textContent = `${Math.floor(p.boostCharge)}%`;
    this.hudEl.querySelector('#hud-nitro-fill').style.width = `${p.boostCharge}%`;
    this.hudEl.querySelector('#hud-cash').textContent = `$${this.cash.toLocaleString()}`;
    this.hudEl.querySelector('#hud-rep').textContent = `★ ${this.rep.toLocaleString()} REP`;
    this.hudEl.querySelector('#hud-score').textContent = `DRIFT ${Math.floor(this.driftScore).toLocaleString()}`;
    const comboEl = this.hudEl.querySelector('#hud-combo');
    if (this.stuntCombo > 1 && this.stuntComboTimer > 0) {
      comboEl.classList.remove('hidden');
      comboEl.textContent = `x${this.stuntCombo}`;
    } else {
      comboEl.classList.add('hidden');
    }
    this.hudEl.querySelector('#hud-hp-pct').textContent = `${Math.round(p.hp)}%`;
    this.hudEl.querySelector('#hud-hp-fill').style.width = `${p.hp}%`;
    this.hudEl.querySelector('#hud-emp-pill').textContent = `⚡ EMP [E]: ${p.empCharges}`;

    // Heat pursuit HUD bar
    const heatBar = this.hudEl.querySelector('#hud-heat-bar');
    if (this.heatLevel > 0) {
      heatBar.classList.remove('hidden');
      const escapeGoal = this.hasPerk('jammer') ? 4.5 : 9.0;
      const pct = Math.min(100, (this.escapeTimer / escapeGoal) * 100);
      this.hudEl.querySelector('#hud-heat-label').textContent =
        pct > 2 ? `HEAT ${this.heatLevel} · EVADING` : `HEAT ${this.heatLevel} · PURSUIT`;
      this.hudEl.querySelector('#hud-heat-fill').style.width = `${pct}%`;
    } else {
      heatBar.classList.add('hidden');
    }

    // Strobe camera flash decay
    if (this.flashAlpha > 0.01) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.6);
      this.flashEl.style.opacity = String(this.flashAlpha);
    } else if (this.flashEl.style.opacity !== '0') {
      this.flashEl.style.opacity = '0';
    }

    // Curved NFS RPM Arc Tachometer + Speed Lines!
    const gearSpan = 1 / 4.5;
    const gearProg = Math.min(1, ((ratio - (gear - 1) * gearSpan) / gearSpan));
    this.drawTachometer(gearProg, p.boostActive);
    this.drawSpeedLines(ratio, p.boostActive);

    const mpPill = this.hudEl.querySelector('#hud-mp-pill');
    if (this.onlineActive) {
      mpPill.classList.remove('hidden');
      const count = this.remoteCars.size + 1;
      mpPill.textContent = `● LIVE · ${this.onlineRoomCode} · ${count} PLAYER${count === 1 ? '' : 'S'} · ${this.mp.pingMs}ms`;
    } else {
      mpPill.classList.add('hidden');
    }

    const navArrow = this.hudEl.querySelector('#hud-nav-arrow');
    if (this.mode === 'race') {
      const pos = this.getPlayerPosition();
      const ord = pos === 1 ? '1ST' : pos === 2 ? '2ND' : pos === 3 ? '3RD' : `${pos}TH`;
      const total = this.onlineActive ? this.remoteCars.size + 1 : 4;
      this.hudEl.querySelector('#hud-pos').textContent = `${ord}/${total}`;
      this.hudEl.querySelector('#hud-lap').textContent = `LAP ${Math.min(p.lap, this.raceTotalLaps)}/${this.raceTotalLaps}  ·  ${formatTime(this.raceElapsedMs)}`;

      // Live directional checkpoint arrow + exact distance in meters!
      const wps = this.world.raceWaypoints;
      const target = wps[p.nextGate];
      const dx = target.x - p.x;
      const dz = target.z - p.z;
      const distM = Math.round(Math.hypot(dx, dz));
      const relYaw = normalizeAngle(Math.atan2(dx, dz) - p.yaw);
      const dirSym = relYaw > 0.45 ? '↰' : relYaw < -0.45 ? '↱' : '↑';
      navArrow.classList.remove('hidden');
      this.hudEl.querySelector('#hud-nav-dir').textContent = dirSym;
      const cdTxt = this.finishCountdown > 0 ? ` · ${Math.ceil(this.finishCountdown)}s LEFT` : '';
      this.hudEl.querySelector('#hud-nav-text').textContent =
        `GATE ${p.nextGate + 1}/${wps.length} · ${distM}m${cdTxt}`;
    } else if (this.mode === 'royale') {
      navArrow.classList.add('hidden');
      const alive = this.rivals.filter((r) => r.alive).length + 1;
      this.hudEl.querySelector('#hud-pos').textContent = `ALIVE ${alive}`;
      this.hudEl.querySelector('#hud-lap').textContent = `KO: ${this.takedowns}`;
    } else {
      navArrow.classList.add('hidden');
      this.hudEl.querySelector('#hud-pos').textContent = 'CRUISE';
      this.hudEl.querySelector('#hud-lap').textContent = this.playerDef.shortName;
    }

    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) this.calloutEl.style.opacity = '0';
    }

    // Draw live minimap
    const ctx = this.minimapCtx;
    const w = 170;
    const h = 170;
    ctx.clearRect(0, 0, w, h);

    // Ocean & Beach strip
    const toMapX = (wx) => ((wx + 370) / 760) * w;
    const toMapZ = (wz) => ((wz + 460) / 920) * h;

    ctx.fillStyle = '#1b4f72';
    ctx.fillRect(toMapX(OCEAN_X + 100), 0, w, h);
    ctx.fillStyle = '#d9b382';
    ctx.fillRect(toMapX(OCEAN_X), 0, toMapX(OCEAN_X + 105) - toMapX(OCEAN_X), h);

    // Streets
    ctx.strokeStyle = 'rgba(220,230,255,0.45)';
    ctx.lineWidth = 3;
    for (const rx of this.world.roadXs) {
      ctx.beginPath();
      ctx.moveTo(toMapX(rx), toMapZ(-440));
      ctx.lineTo(toMapX(rx), toMapZ(440));
      ctx.stroke();
    }
    for (const rz of this.world.roadZs) {
      ctx.beginPath();
      ctx.moveTo(toMapX(-320), toMapZ(rz));
      ctx.lineTo(toMapX(218), toMapZ(rz));
      ctx.stroke();
    }

    // Next checkpoint marker in Race mode
    if (this.mode === 'race') {
      const wp = this.world.raceWaypoints[p.nextGate];
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(toMapX(wp.x), toMapZ(wp.z), 5, 0, Math.PI * 2);
      ctx.fill();

      for (const r of this.rivals) {
        if (this.onlineActive) break;
        ctx.fillStyle = r.def.glowColor;
        ctx.beginPath();
        ctx.arc(toMapX(r.x), toMapZ(r.z), 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Real-time online players on minimap
    for (const [, rc] of this.remoteCars) {
      ctx.fillStyle = rc.color || '#39ff14';
      ctx.beginPath();
      ctx.arc(toMapX(rc.x), toMapZ(rc.z), 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Police interceptors pulsing red/blue on radar!
    const blinkRed = Math.sin(performance.now() * 0.016) > 0;
    for (const c of this.cops) {
      ctx.fillStyle = c.chasing ? (blinkRed ? '#ff2442' : '#1e8cff') : 'rgba(130,180,255,0.6)';
      ctx.beginPath();
      ctx.arc(toMapX(c.x), toMapZ(c.z), c.chasing ? 4.4 : 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // PUBG Blue Zone storm ring on minimap!
    if (this.blueZone.active) {
      ctx.strokeStyle = '#00a2ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(toMapX(this.blueZone.cx), toMapZ(this.blueZone.cz), (this.blueZone.radius / 760) * w, 0, Math.PI * 2);
      ctx.stroke();

      for (const r of this.rivals) {
        if (!r.alive) continue;
        ctx.fillStyle = '#ff7a18';
        ctx.beginPath();
        ctx.arc(toMapX(r.x), toMapZ(r.z), 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Red-smoke supply airdrops on minimap!
    for (const ad of this.airdrops) {
      ctx.fillStyle = '#ff2442';
      ctx.fillRect(toMapX(ad.x) - 3.5, toMapZ(ad.z) - 3.5, 7, 7);
    }

    // Traffic dots
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (const t of this.traffic) {
      ctx.fillRect(toMapX(t.x) - 1, toMapZ(t.z) - 1, 2, 2);
    }

    // Player directional triangle
    const px = toMapX(p.x);
    const pz = toMapZ(p.z);
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-p.yaw + Math.PI);
    ctx.fillStyle = '#00f0ff';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawTachometer(rpmRatio, boosting) {
    const ctx = this.tachCtx;
    if (!ctx) return;
    ctx.clearRect(0, 0, 110, 72);
    const cx = 52;
    const cy = 58;
    const r = 42;
    const start = Math.PI * 0.92;
    const end = Math.PI * 2.08;

    ctx.lineCap = 'round';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, end);
    ctx.stroke();

    const clamped = Math.max(0.03, Math.min(1, rpmRatio));
    const curEnd = start + (end - start) * clamped;
    const col = boosting ? '#39ff14' : clamped > 0.85 ? '#ff2442' : clamped > 0.65 ? '#ffb800' : '#00e6ff';
    ctx.strokeStyle = col;
    ctx.shadowColor = col;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, curEnd);
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = clamped > 0.88 ? '#ff2442' : '#c8dfff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(clamped > 0.88 ? 'SHIFT!' : 'RPM', cx, cy - 8);
  }

  drawSpeedLines(ratio, boosting) {
    const ctx = this.speedLinesCtx;
    const cv = this.speedLinesCanvas;
    if (!ctx || !cv) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (ratio < 0.72 && !boosting) return;

    const cx = cv.width / 2;
    const cy = cv.height / 2;
    const count = boosting ? 28 : 14;
    const alpha = boosting ? 0.34 : (ratio - 0.72) * 0.85;
    ctx.strokeStyle = boosting ? `rgba(0, 240, 255, ${alpha})` : `rgba(255, 255, 255, ${alpha})`;
    ctx.lineWidth = boosting ? 2.4 : 1.5;

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.25;
      const r1 = Math.min(cx, cy) * (0.62 + Math.random() * 0.2);
      const r2 = r1 + 90 + Math.random() * 140;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
      ctx.stroke();
    }
  }
}
