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
import { SoundManager } from '../managers/SoundManager.js';
import { CityBuilder, TIME_PRESETS, OCEAN_X } from './CityBuilder.js';
import { buildCarModel3D, buildTrafficCar } from './CarModel3D.js';
import { DrivingPhysics3D, resolveCircleAABB } from './DrivingPhysics3D.js';
import { CrazyGamesSDK } from './CrazyGamesSDK.js';
import { getCarEnvMap } from './EnvMap.js';
import { IntroCutscene } from './IntroCutscene.js';
import { buildShowroomBay, SHOWROOM_POS } from './ShowroomBay.js';
import { DriftSparksFX } from './DriftSparksFX.js';
import { RaceFXPlus, CIRCUITS, BRIDGE_CITY_WAYPOINTS, FLAT_CITY_WAYPOINTS } from './RaceFXPlus.js';
import { buildNFSRaceTrackFX } from './RaceTrackFX.js';
import {
  buildHeadlightCones,
  buildAtmosphereFX,
  updateAtmosphereFX,
  GhostLapSystem
} from './StreetRaceJuice.js';
import {
  BIOMES,
  buildBiomeBackdrops,
  buildPedestrians,
  updatePedestrians,
  MISSION_DEFS
} from './WorldBiomesAndLife.js';
import { createPostFX2026 } from './PostFX2026.js';
import {
  buildCockpitRig,
  buildRealRoadDetails,
  buildSoaringBirds,
  updateSoaringBirds
} from './CockpitAndRealism.js';
import { sampleBridgeHeight, constrainToBridge, sampleBridgeStation } from './CityBridge.js';
import { buildVolumetricHeadlightBeams, getWispySmokeTexture } from './StreetCinemaFX.js';
import { buildPoliceCar, buildSpeedTraps, buildRainSystem, updateRainSystem } from './NFSFeatures.js';
import {
  buildBlueZone,
  spawnAirdropMesh,
  buildPowerUps,
  spawnEmpWave
} from './CrossGameFX.js';

const CAMERA_MODES = ['CHASE', 'WIDE', 'COCKPIT', 'HOOD', 'AERIAL'];
const TIME_KEYS = ['sunset', 'night', 'day'];
const BOSS_DEFS = [
  { name: 'VIPER', speedMult: 1.04 },
  { name: 'PHANTOM', speedMult: 1.07 },
  { name: 'APEX KING', speedMult: 1.1 }
];

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function getDistrict(x, z) {
  if (x > 260) return 'ARABIAN SEA SPAN';
  if (x > 130) return 'BANDRA APPROACH';
  if (z < -210) return 'BANDRA RECLAMATION';
  if (z > 210) return 'WORLI SEA FACE';
  return 'WEST CABLE SPAN';
}

export class ViceCityGame {
  constructor(container) {
    this.container = container;
    this.prefs = loadPrefs();
    this.carIndex = this.prefs.carIndex % CARS.length;
    this.paintIndex = this.prefs.paintIndex % PAINT_SWATCHES.length;
    this.custom = { ...DEFAULT_CUSTOM, ...(this.prefs.custom || {}) };
    this.mode = 'race'; // Primary focus: Street Race circuit!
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

    // Initialize Three.js WebGL renderer (smooth 60 FPS DPR cap + crisp fast PCF shadows!)
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.86;
    this.renderer.domElement.className = 'three-canvas';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.environment = getCarEnvMap(this.renderer, this.timeKey);
    this.camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.4, 2400);
    this.postFX = createPostFX2026(this.renderer, this.scene, this.camera);
    this.shiftKick = 0;
    // Automatic Adaptive Quality Governor: turns off #7 (volumetric beams), #8 (planar reflection),
    // and #10 (background motion blur) smoothly whenever FPS drops on phones/slow devices!
    const isPhone = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '') || window.innerWidth < 720;
    this.heavyFXEnabled = !isPhone;
    this.fpsAccum = 0;
    this.fpsFrames = 0;
    this.highFpsStreak = 0;

    // Build Miami / Vice City 3D world
    this.world = CityBuilder.build(this.scene, this.timeKey);

    // Heroic launch sequence + dedicated luxury 3D Showroom Garage Bay!
    this.intro = new IntroCutscene(this.scene);
    this.showroomBay = buildShowroomBay(this.scene);
    this.driftSparks = new DriftSparksFX(this.scene);
    this.fxPlus = new RaceFXPlus(this.scene);
    this.atmosphereFX = buildAtmosphereFX(this.scene);
    this.roadDetails = buildRealRoadDetails(this.scene, this.world.roadXs, this.world.roadZs);
    this.roadDetails.visible = false;
    this.birds = buildSoaringBirds(this.scene);
    if (this.atmosphereFX?.propColliders) {
      this.world.colliders.push(...this.atmosphereFX.propColliders);
    }
    this.biomeFX = buildBiomeBackdrops(this.scene);
    this.biomeIndex = 0;
    this.pedestrians = buildPedestrians(this.scene, OCEAN_X);
    this.pedestrians.forEach((ped) => { ped.group.visible = false; });
    this.missionIdx = 0;
    this.missionProg = 0;
    this.missionStartDrift = 0;
    this.missionCleanSec = 0;
    this.ghostSystem = new GhostLapSystem(this.scene, CrazyGamesSDK);
    this.mirrorCam = new THREE.PerspectiveCamera(46, 224 / 54, 0.8, 320);
    this.revHolding = false;
    this.revLevel = 0;
    this.revPopCooldown = 0;
    this.camBank = 0;
    this.camDriftSide = 0;
    this.photoFilter = 'raw';
    this.photoDist = 7.4;
    this.photoReturnPhase = 'playing';
    this.lapStartMs = 0;
    this.lapClean = true;
    this.prevRacePos = 1;
    this.overtakeCooldown = 0;
    this.lastDrafting = false;
    this.draftWindow = 0;
    this.circuitIndex = 0; // Single Ocean Drive circuit; DUSK / NIGHT / DAY controls sky & weather!
    this.raceWins = Number(CrazyGamesSDK.getItem('palm_race_wins') || 0);
    this.bossMode = false;
    this.bossDef = null;
    this.bossCarIndex = -1;
    this.slowMoTimer = 0;
    this.fwPulseTimer = 0;
    this.pendingResults = null;
    this.rivalBadges = [];
    this.slipstreamCooldown = 0;
    this.brakeHeat = 0;
    this.lastGear = 1;
    this._projVec = new THREE.Vector3();
    this.orbitDist = 6.75;
    this.targetOrbitDist = 6.75;
    this.targetOrbitAngle = 0.6;
    this.targetOrbitPitch = 0.24;
    this.garageAutoSpin = true;
    this.garageFocusY = 0.72;
    this.garageTargetY = 0.72;

    // Subtle automotive showroom fill lights (active in menu orbit, zero roof glare!)
    this.showroomLights = new THREE.Group();
    const srKey = new THREE.PointLight(0xfff1dc, 5.0, 22, 1.6);
    srKey.position.set(5.6, 5.8, 6.2);
    const srRim = new THREE.PointLight(0x45f2ff, 4.0, 22, 1.6);
    srRim.position.set(-6.0, 4.2, -5.2);
    const srFill = new THREE.PointLight(0xff42b8, 2.5, 20, 1.6);
    srFill.position.set(6.0, 2.8, -4.8);
    this.showroomLights.add(srKey, srRim, srFill);
    this.scene.add(this.showroomLights);

    // Build feathered billboard sprite pool for wispy tyre smoke & nitro dust
    this.smokeParticles = [];
    this.smokeTex = getWispySmokeTexture();

    // Initial hero car parked right on the elevated Start/Finish Sky-Bridge deck!
    const initC = CIRCUITS[0];
    this.playerState = {
      x: initC.startX,
      z: initC.startZ,
      vx: 0,
      vz: 0,
      yaw: initC.startYaw,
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
      y: initC.startY || 0,
      vy: 0,
      airTime: 0,
      hp: 100,
      empCharges: 1
    };
    this.camPos.set(initC.startX - 5, (initC.startY || 0) + 3, initC.startZ - 7);
    this.camLook.set(initC.startX, (initC.startY || 0) + 0.9, initC.startZ);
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

    // Ambient living city traffic (hidden in pure Open-Ocean Bridge View!)
    this.traffic = [];
    this.spawnTraffic();
    this.traffic.forEach((t) => { t.mesh.visible = false; });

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
    const preTrackCount = (this.world.trackColliders || []).length;
    this.speedTraps = buildSpeedTraps(this.scene, this.world.trackColliders || this.world.colliders);
    this.speedTrapColliders = (this.world.trackColliders || []).slice(preTrackCount);
    this.world.colliders = [
      ...(this.world.trackColliders || []),
      ...(this.world.beachColliders || []),
      ...(this.world.cityColliders || []),
      ...(this.atmosphereFX?.propColliders || [])
    ];
    this.cops = [];
    this.spawnPolice();
    this.flashAlpha = 0;
    this.lastThrottle = 0;
    this.backfireTimer = 0;

    // Street Race settings & crisp 3D sky beacon on active checkpoint!
    this.raceTotalLaps = 2;
    this.world.gateGroup.visible = true;
    if (this.atmosphereFX?.group) this.atmosphereFX.group.visible = !this.isFullBridgeActive();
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

    // Driver profile
    this.playerName = CrazyGamesSDK.getItem('vice_driver_name') || `DRIVER ${Math.floor(10 + Math.random() * 89)}`;

    // Build crisp HTML/CSS Showroom Menu + In-Game HUD
    this.buildUI();
    this.bindEvents();

    // Respect CrazyGames platform audio mute setting
    CrazyGamesSDK.onMuteChange((muted) => {
      SoundManager.setMuted(muted);
      const mb = this.hudEl?.querySelector('#btn-hud-mute');
      if (mb) mb.textContent = muted ? '🔇' : '🔊';
      const ab = this.menuEl?.querySelector('#btn-audio');
      if (ab) ab.textContent = muted ? '🔇' : '🔊';
    });

    // Start loop
    this.lastTime = performance.now();
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  spawnPlayerCar() {
    if (this.playerModel && this.playerModel.root) {
      if (this.playerModel.root.parent) {
        this.playerModel.root.parent.remove(this.playerModel.root);
      }
      this.scene.remove(this.playerModel.root);
    }
    if (this.turntableCar && this.turntableCar.parent) {
      this.turntableCar.parent.remove(this.turntableCar);
      this.turntableCar = null;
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
    const headOpt = ACCESSORY_OPTIONS.headlights.find((h) => h.id === this.custom.headlights);
    this.headlightCones = buildHeadlightCones(this.playerModel.root, headOpt?.color ?? 0xeef8ff);
    this.volumetricBeams = buildVolumetricHeadlightBeams(this.playerModel.root, headOpt?.color ?? 0xdbeeff);
    this.cockpit = buildCockpitRig(this.playerModel.root);
    this.playerModel.root.position.set(this.playerState.x, this.playerState.y || 0, this.playerState.z);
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
    const featuredStyles = ['redwing', 'cyber', 'lambo', 'f40', 'mclaren', 'gtr', 'amg'];
    const playerStyle = CARS[this.carIndex]?.style;
    const distinctOthers = CARS.filter((d, i) => i !== this.carIndex && featuredStyles.includes(d.style) && d.style !== playerStyle);
    const pool = distinctOthers.length >= 5
      ? distinctOthers
      : [...distinctOthers, ...CARS.filter((d, i) => i !== this.carIndex && !distinctOthers.includes(d))];
    for (let i = 0; i < Math.min(5, pool.length); i++) {
      const def = pool[i];
      const model = buildCarModel3D(def, { isPlayer: false });
      this.scene.add(model.root);
      this.rivals.push({
        def,
        model,
        x: 204 + (i % 2) * 8,
        z: -250 - i * 10,
        yaw: 0,
        speed: 0,
        maxSpeed: 53 + i * 2.4,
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
      const c = CIRCUITS[this.circuitIndex] || CIRCUITS[0];
      const backX = -Math.sin(c.startYaw);
      const backZ = -Math.cos(c.startYaw);
      const rightX = Math.cos(c.startYaw);
      const rightZ = -Math.sin(c.startYaw);
      const col = gridSlot % 2;
      const row = Math.floor(gridSlot / 2);
      this.playerState.x = c.startX + rightX * (col === 0 ? -2.8 : 2.8) + backX * (row * 10);
      this.playerState.z = c.startZ + rightZ * (col === 0 ? -2.8 : 2.8) + backZ * (row * 10);
      this.playerState.y = this.isFullBridgeActive() ? sampleBridgeHeight(this.playerState.x, this.playerState.z).y : 0;
      this.playerState.yaw = c.startYaw;
      this.camPos.set(this.playerState.x - Math.sin(c.startYaw) * 9, this.playerState.y + 3.4, this.playerState.z - Math.cos(c.startYaw) * 9);
      this.camLook.set(this.playerState.x, this.playerState.y + 1.2, this.playerState.z);
      this.playerState.nextGate = 1;
      this.playerState.lap = 1;
      this.playerState.totalProgress = 0;
      this.playerState.finished = false;
      this.finishCountdown = -1;
      this.winnerName = null;
      this.slowMoTimer = 0;
      this.pendingResults = null;
      this.brakeHeat = 0;
      this.lastGear = 1;
      this.lapStartMs = 0;
      this.lapClean = true;
      this.prevRacePos = 4;
      this.overtakeCooldown = 0;
      this.draftWindow = 0;
      this.ghostSystem?.resetCurrent();
      this.world.gateGroup.visible = true;
    if (this.atmosphereFX?.group) this.atmosphereFX.group.visible = !this.isFullBridgeActive();
      if (this.checkpointBeacon) this.checkpointBeacon.visible = true;

      // Boss "Pink Slip" 1v1 duel every 3 wins (if at least 1 car is unowned!)
      if (this.isBossReady()) {
        this.bossMode = true;
        this.bossCarIndex = CARS.findIndex((_, i) => !this.isCarOwned(i));
        this.bossDef = BOSS_DEFS[(Math.floor(this.raceWins / 3) - 1) % BOSS_DEFS.length];
        for (const r of this.rivals) this.scene.remove(r.model.root);
        this.rivals = [];
        const bCar = CARS[this.bossCarIndex];
        const bModel = buildCarModel3D(bCar, { isPlayer: false });
        this.scene.add(bModel.root);
        const bx = c.startX + rightX * 2.8;
        const bz = c.startZ + rightZ * 2.8;
        const by = this.isFullBridgeActive() ? sampleBridgeHeight(bx, bz).y : 0;
        bModel.root.position.set(bx, by, bz);
        bModel.root.rotation.y = c.startYaw;
        this.rivals.push({
          def: bCar,
          label: `${this.bossDef.name} (${bCar.shortName})`,
          isBoss: true,
          model: bModel,
          x: bx,
          y: by,
          z: bz,
          laneOff: 2.8,
          yaw: c.startYaw,
          speed: 0,
          maxSpeed: Math.max(60, this.playerDef.stats.maxSpeed * 0.9 * this.bossDef.speedMult),
          nextGate: 1,
          lap: 1,
          wheelSpin: 0,
          totalProgress: 0,
          finished: false,
          finishTime: 0
        });
      } else {
        this.bossMode = false;
        this.bossDef = null;
        this.bossCarIndex = -1;
        this.spawnRivals();
        this.setRivalsVisible(true);
        const laneChoices = [-4.2, -2.1, 0, 2.1, 4.2];
        this.rivals.forEach((r, i) => {
          const slot = i + 1;
          const rCol = slot % 2 === 0 ? -2.8 : 2.8;
          const rRow = Math.floor(slot / 2) * 10;
          r.x = c.startX + rightX * rCol + backX * rRow;
          r.z = c.startZ + rightZ * rCol + backZ * rRow;
          r.y = this.isFullBridgeActive() ? sampleBridgeHeight(r.x, r.z).y : 0;
          r.laneOff = laneChoices[i % laneChoices.length];
          r.yaw = c.startYaw;
          r.speed = 0;
          r.nextGate = 1;
          r.lap = 1;
          r.totalProgress = 0;
          r.finished = false;
          r.isBoss = false;
          r.label = r.def.shortName;
          r.model.root.position.set(r.x, r.y, r.z);
          r.model.root.rotation.y = c.startYaw;
        });
        this.prevRacePos = this.rivals.length + 1;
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
    if (this.driftSparks) this.driftSparks.clearSkidmarks();
    this.playerModel.root.position.set(this.playerState.x, this.playerState.y || 0, this.playerState.z);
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
    this.hudEl.classList.add('hidden');
    this.pauseEl.classList.add('hidden');
    if (this.introOverlayEl) this.introOverlayEl.classList.remove('hidden');
    this.phase = 'intro';
    this.intro.start(this.playerState, this.playerModel, {
      onDoorOpen: () => { SoundManager.playClick(); },
      onDoorSlam: () => {
        SoundManager.playBump(0.6);
        this.shake = Math.max(this.shake, 0.35);
      },
      onEngineRoar: () => {
        SoundManager.playBoost();
        this.flashAlpha = 0.25;
        if (this.playerModel?.flames) {
          this.playerModel.flames.forEach((f) => { f.visible = true; f.scale.y = 0.9; });
        }
      },
      onDone: () => {
        if (this.playerModel?.flames) {
          this.playerModel.flames.forEach((f) => { f.visible = false; });
        }
        if (this.introOverlayEl) this.introOverlayEl.classList.add('hidden');
        this.hudEl.classList.remove('hidden');
        if (this.onboardEl) {
          this.onboardEl.classList.toggle('hidden', this.onboardDismissed);
        }
        if (this.mode === 'race') {
          this.phase = 'countdown';
          this.countdownTimer = 3.2;
          this.lastCountNum = 4;
        } else {
          this.phase = 'playing';
          this.countdownEl.textContent = '';
          this.showCallout(this.mode === 'royale' ? 'ROYALE · LAST CAR STANDING!' : 'OCEAN DRIVE · FREE ROAM', 2.2);
        }
      }
    });
  }

  returnToMenu() {
    if (this.intro && this.intro.active) this.intro.finish();
    if (this.introOverlayEl) this.introOverlayEl.classList.add('hidden');
    SoundManager.silenceContinuous();
    SoundManager.stopMusic();
    CrazyGamesSDK.gameplayStop();
    this.phase = 'menu';
    this.slowMoTimer = 0;
    this.pendingResults = null;
    this.hideRivalBadges();
    this.mirrorFrameEl?.classList.add('hidden');
    this.photoEl?.classList.add('hidden');
    this.ghostSystem?.updateReplay(0, false);
    this.pauseEl.classList.add('hidden');
    this.hudEl.classList.add('hidden');
    this.menuEl.classList.remove('hidden');
    this.world.gateGroup.visible = this.mode === 'race';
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
    const c0 = CIRCUITS[this.circuitIndex] || CIRCUITS[0];
    this.playerState.x = c0.startX;
    this.playerState.z = c0.startZ;
    this.playerState.y = this.isFullBridgeActive() ? sampleBridgeHeight(c0.startX, c0.startZ).y : 0;
    this.playerState.yaw = c0.startYaw;
    this.playerModel.root.position.set(c0.startX, this.playerState.y, c0.startZ);
    this.playerModel.root.rotation.y = c0.startYaw;
  }

  togglePause() {
    if (this.phase === 'playing' || this.phase === 'countdown') {
      this.prevPhase = this.phase;
      this.phase = 'paused';
      this.hideRivalBadges();
      this.mirrorFrameEl?.classList.add('hidden');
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

  spawnSmoke(x, z, size = 1.0, y = 0) {
    const spMat = new THREE.SpriteMaterial({
      map: this.smokeTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false
    });
    const m = new THREE.Sprite(spMat);
    m.position.set(x, y + 0.45, z);
    m.scale.setScalar(size * 1.45);
    this.scene.add(m);
    this.smokeParticles.push({ mesh: m, life: 0.72, maxLife: 0.72, vy: 1.65 });
    if (this.smokeParticles.length > 52) {
      const old = this.smokeParticles.shift();
      this.scene.remove(old.mesh);
      if (old.mesh.material) old.mesh.material.dispose();
    }
  }

  cycleTimeOfDay() {
    const idx = (TIME_KEYS.indexOf(this.timeKey) + 1) % TIME_KEYS.length;
    this.timeKey = TIME_KEYS[idx];
    CityBuilder.applyTimePreset(this.scene, this.world, this.timeKey);
    this.scene.environment = getCarEnvMap(this.renderer, this.timeKey);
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
    if (this.mode === 'race') return;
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
          <div class="vc-brand-sub">SEASON 01 · MIAMI STREET SERIES</div>
          <div class="vc-brand-title">PALM CITY DRIFT</div>
          <div class="vc-brand-slash"></div>
          <div class="vc-biome-bar" id="menu-biome-bar">
            <button class="vc-biome-btn active" data-biome="0">CITY</button>
            <button class="vc-biome-btn" data-biome="1">SEA VIEW</button>
            <button class="vc-biome-btn" data-biome="2">MOUNTAIN</button>
            <button class="vc-biome-btn" data-biome="3">HILL</button>
            <button class="vc-biome-btn" data-biome="4">ICE</button>
          </div>
        </div>
        <div class="vc-top-hud">
          <div class="vc-wallet-clean" id="menu-wallet">$${this.cash.toLocaleString()} · ★ ${this.rep.toLocaleString()}</div>
          <div class="vc-sky-tabs">
            <button class="vc-sky-tab" id="btn-tod-sunset">DUSK</button>
            <button class="vc-sky-tab" id="btn-tod-night">NIGHT</button>
            <button class="vc-sky-tab" id="btn-tod-day">DAY</button>
          </div>
          <button class="vc-icon-sq" id="btn-help" title="How to Play">?</button>
          <button class="vc-icon-sq" id="btn-audio" title="Toggle Audio">${this.prefs.muted ? '🔇' : '🔊'}</button>
        </div>
      </div>

      <div class="vc-dock">
        <div class="vc-dock-car">
          <button class="vc-arrow" id="btn-prev-car" title="Previous car">‹</button>
          <div class="vc-dock-info">
            <div class="vc-car-name" id="menu-car-name"></div>
            <div class="vc-car-spec" id="menu-car-spec"></div>
            <div class="vc-stats">
              <div class="vc-stat-row"><span>SPD</span><div class="vc-stat-bar"><div class="vc-stat-fill" id="st-spd"></div></div></div>
              <div class="vc-stat-row"><span>ACC</span><div class="vc-stat-bar"><div class="vc-stat-fill" id="st-acc"></div></div></div>
              <div class="vc-stat-row"><span>DRF</span><div class="vc-stat-bar"><div class="vc-stat-fill" id="st-drf"></div></div></div>
              <div class="vc-stat-row"><span>GRP</span><div class="vc-stat-bar"><div class="vc-stat-fill" id="st-grp"></div></div></div>
            </div>
          </div>
          <button class="vc-arrow" id="btn-next-car" title="Next car">›</button>
        </div>

        <div class="vc-dock-mid">
          <div class="vc-swatch-list" id="menu-swatches"></div>
          <div class="vc-dock-actions">
            <button class="vc-dock-btn cyan" id="btn-all-cars">GARAGE &amp; TUNE</button>
          </div>
        </div>

        <div class="vc-dock-launch">
          <div class="vc-lap-wrap">
            <div class="vc-lap-label">LAPS</div>
            <div class="vc-lap-seg">
              <button class="vc-seg-btn" id="btn-lap-1">1</button>
              <button class="vc-seg-btn active" id="btn-lap-2">2</button>
              <button class="vc-seg-btn" id="btn-lap-3">3</button>
            </div>
          </div>
          <button class="vc-play-btn vc-dock-race" id="btn-play">START RACE</button>
        </div>
      </div>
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

    // 2. Premium AAA Showroom Dealership Modal (Real 3D Studio-Rendered 10-Car Grid!)
    this.introOverlayEl = document.createElement('div');
    this.introOverlayEl.className = 'vc-intro-overlay hidden';
    this.introOverlayEl.innerHTML = `
      <div class="vc-letterbox-top"></div>
      <div class="vc-letterbox-bot">
        <span class="vc-intro-tag">PALM CITY · LAUNCH SEQUENCE</span>
        <button class="vc-intro-skip" id="btn-skip-intro">SKIP INTRO [SPACE] ▸</button>
      </div>
    `;
    this.introOverlayEl.querySelector('#btn-skip-intro').onclick = () => {
      if (this.intro && this.intro.active) this.intro.finish();
    };
    this.container.appendChild(this.introOverlayEl);

    this.garageEl = document.createElement('div');
    this.garageEl.className = 'vc-garage-modal hidden';
    this.garageEl.innerHTML = `
      <div class="vc-bay-topbar">
        <div>
          <div class="vc-garage-eyebrow">PALM CITY STUDIO GARAGE</div>
          <div class="vc-bay-carname" id="bay-car-name">R-34 GT</div>
          <div class="vc-bay-spec" id="bay-car-spec">2.6L RB26 I6 · 0-100 4.1s · AWD</div>
        </div>
        <div class="vc-top-hud">
          <div class="vc-wallet-clean" id="garage-wallet">$3,500 · ★ 0</div>
          <button class="vc-dock-btn cyan" id="btn-close-garage">← BACK</button>
          <button class="vc-play-btn vc-dock-race" id="btn-bay-race">RACE THIS CAR</button>
        </div>
      </div>

      <div class="vc-bay-bottom">
        <div class="vc-bay-tabs-row">
          <div class="vc-bay-tabs" id="bay-cat-tabs">
            <button class="vc-bay-tab active" data-cat="cars">CARS</button>
            <button class="vc-bay-tab" data-cat="paint">PAINT &amp; BODY</button>
            <button class="vc-bay-tab" data-cat="wheels">WHEELS &amp; BRAKES</button>
            <button class="vc-bay-tab" data-cat="rear">SPOILER &amp; REAR</button>
            <button class="vc-bay-tab" data-cat="front">HEADLIGHTS</button>
            <button class="vc-bay-tab" data-cat="perf">PERFORMANCE</button>
          </div>
          <div style="display:flex;gap:8px;flex-shrink:0;">
            <button class="vc-icon-sq vc-rev-pill" id="btn-bay-rev" title="Hold to Rev Engine [SPACE]">🔥 REV</button>
            <button class="vc-icon-sq vc-spin-pill" id="btn-bay-spin" title="Toggle Turntable Auto-Spin">⟳ SPIN</button>
          </div>
        </div>

        <div class="vc-bay-strip-wrap">
          <div class="vc-bay-carousel" id="garage-grid"></div>
        </div>
      </div>
    `;
    this.container.appendChild(this.garageEl);

    // 3. In-Game HUD
    this.hudEl = document.createElement('div');
    this.hudEl.className = 'vc-hud hidden';
    this.hudEl.innerHTML = `
      <canvas class="vc-speed-lines" id="hud-speed-lines"></canvas>
      <div class="vc-tunnel-vignette" id="hud-tunnel"></div>
      <div class="vc-flash" id="hud-flash"></div>
      <div class="vc-zone-warn hidden" id="hud-zone-warn"></div>

      <div class="vc-hud-tl">
        <div class="vc-glass">
          <div class="vc-district" id="hud-district">OCEAN DRIVE</div>
          <div class="vc-badge-line" id="hud-race-info">
            <span class="vc-pos" id="hud-pos"></span>
            <span class="vc-lap" id="hud-lap"></span>
          </div>
        </div>
        <div class="vc-mission-card" id="hud-mission-card">
          <div class="vc-mission-eyebrow">MISSION</div>
          <div class="vc-mission-title" id="hud-mission-title">HIT 200 KM/H</div>
          <div class="vc-mission-bar"><div class="vc-mission-fill" id="hud-mission-fill" style="width:0%;"></div></div>
          <div class="vc-mission-meta"><span id="hud-mission-prog">0 / 200 KM/H</span><span id="hud-mission-reward" style="color:#4dff88;">+$800</span></div>
        </div>
      </div>

      <div class="vc-heat-bar hidden" id="hud-heat-bar">
        <div class="vc-heat-label" id="hud-heat-label">HEAT 1 · EVADING</div>
        <div class="vc-heat-track"><div class="vc-heat-fill" id="hud-heat-fill" style="width:0%;"></div></div>
      </div>

      <div class="vc-mirror-frame hidden" id="hud-mirror-frame">
        <span class="vc-mirror-label">REAR VIEW</span>
      </div>

      <div class="vc-nav-arrow hidden" id="hud-nav-arrow">
        <span id="hud-nav-dir" style="font-size:16px;">↑</span>
        <span id="hud-nav-text">CHECKPOINT 1/9 · 120m</span>
      </div>

      <div class="vc-hud-tr">
        <div class="vc-hud-actions">
          <button class="vc-hud-icon-btn" id="btn-hud-photo" title="Photo Mode [F]">📸</button>
          <button class="vc-hud-icon-btn" id="btn-hud-mute" title="Toggle Audio [M]">${this.prefs.muted ? '🔇' : '🔊'}</button>
          <button class="vc-hud-icon-btn" id="btn-hud-cam" title="Camera [C]">🎥</button>
          <button class="vc-hud-icon-btn" id="btn-hud-pause" title="Pause [P]">⏸</button>
        </div>
        <canvas class="vc-minimap" id="hud-minimap" width="176" height="176"></canvas>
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
    this.tunnelEl = this.hudEl.querySelector('#hud-tunnel');
    this.onboardEl = this.hudEl.querySelector('#hud-onboard');
    this.touchState = { left: false, right: false, gas: false, drift: false, nos: false };
    this.onboardDone = { drive: false, steer: false, drift: false, nos: false };
    this.onboardDismissed = CrazyGamesSDK.getItem('palm_onboard_done') === '1';
    this.speedLinesCanvas.width = window.innerWidth;
    this.speedLinesCanvas.height = window.innerHeight;

    // On-screen HUD buttons (pause without exiting fullscreen, mute, camera, photo mode)
    this.hudEl.querySelector('#btn-hud-pause').onclick = () => this.togglePause();
    this.hudEl.querySelector('#btn-hud-photo').onclick = () => this.togglePhotoMode();
    this.hudEl.querySelector('#btn-hud-cam').onclick = () => this.cycleCamera();
    this.mirrorFrameEl = this.hudEl.querySelector('#hud-mirror-frame');

    // Photo Mode freeze-frame toolbar
    this.photoEl = document.createElement('div');
    this.photoEl.className = 'vc-photo-bar hidden';
    this.photoEl.innerHTML = `
      <span class="vc-photo-badge">PHOTO MODE</span>
      <button class="vc-opt-btn active" data-pf="raw">RAW</button>
      <button class="vc-opt-btn" data-pf="miami">MIAMI</button>
      <button class="vc-opt-btn" data-pf="noir">NOIR</button>
      <button class="vc-opt-btn" data-pf="cyber">CYBER</button>
      <button class="vc-dock-btn cyan" id="btn-photo-save">SAVE PNG</button>
      <button class="vc-dock-btn pink" id="btn-photo-exit">RESUME [F]</button>
    `;
    this.container.appendChild(this.photoEl);
    this.photoEl.querySelectorAll('[data-pf]').forEach((btn) => {
      btn.onclick = () => this.setPhotoFilter(btn.dataset.pf);
    });
    this.photoEl.querySelector('#btn-photo-save').onclick = () => this.savePhotoSnapshot();
    this.photoEl.querySelector('#btn-photo-exit').onclick = () => this.togglePhotoMode();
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
        <div class="vc-pinkslip-win hidden" id="res-pinkslip"></div>
        <div class="vc-standings" id="res-standings"></div>
        <div class="vc-results-rewards">
          <div><span style="color:#9eb5d8;">TIME</span><br/><b id="res-time">00:00.00</b></div>
          <div><span style="color:#9eb5d8;">DRIFT</span><br/><b id="res-drift" style="color:#ffd166;">0</b></div>
          <div><span style="color:#9eb5d8;">CASH</span><br/><b id="res-cash" style="color:#4dff88;">+$0</b></div>
          <div><span style="color:#9eb5d8;">REP</span><br/><b id="res-rep" style="color:#ff4fa3;">+0</b></div>
        </div>
        <div class="vc-results-actions">
          <button class="vc-play-btn" id="btn-res-again" style="font-size:14px;padding:12px 14px;">RACE AGAIN</button>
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
          <b>Auto-adapts to AZERTY / QWERTY layouts!</b> Follow the glowing <b>neon racing chevrons</b> through every portal gate (cyan = flat out, amber/red = drift!). Win races to earn <b>$ Cash &amp; REP</b>, unlock all 10 supercars, and upgrade performance. Press <b>P</b> to pause.
        </div>
        <button class="vc-play-btn" id="btn-help-gotit" style="width:100%;font-size:17px;padding:12px 24px;">GOT IT · LET'S RACE</button>
      </div>
    `;
    this.container.appendChild(this.helpEl);

    // Race Results Modal buttons
    this.resultsEl.querySelector('#btn-res-again').onclick = () => {
      this.resultsEl.classList.add('hidden');
      this.mode = 'race';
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
    this.menuEl.querySelector('#btn-all-cars').onclick = () => this.openGarageModal('cars');
    this.customEl.querySelector('#btn-close-custom').onclick = () => this.customEl.classList.add('hidden');
    this.customEl.querySelector('#tab-styling').onclick = () => {
      this.customTab = 'styling';
      this.renderCustomizer();
    };
    this.customEl.querySelector('#tab-perks').onclick = () => {
      this.customTab = 'perks';
      this.renderCustomizer();
    };
    this.garageEl.querySelector('#btn-close-garage').onclick = () => this.closeGarageBay();
    this.garageEl.querySelector('#btn-bay-race').onclick = () => {
      if (!this.isCarOwned(this.carIndex)) {
        const car = CARS[this.carIndex];
        this.tryPurchase(car.price, car.shortName, () => {
          this.owned.cars.push(car.id);
          this.refreshGarageHeader();
          this.renderGarageStrip();
        });
        return;
      }
      this.closeGarageBay();
      this.startSession();
    };
    this.garageEl.querySelector('#btn-bay-spin').onclick = () => {
      this.garageAutoSpin = !this.garageAutoSpin;
      const b = this.garageEl.querySelector('#btn-bay-spin');
      if (b) b.classList.toggle('active', this.garageAutoSpin);
    };
    const revBtn = this.garageEl.querySelector('#btn-bay-rev');
    if (revBtn) {
      const startRev = (e) => {
        e.preventDefault();
        SoundManager.unlock();
        this.revHolding = true;
        revBtn.classList.add('active');
      };
      const stopRev = () => {
        if (this.revHolding && this.revLevel > 0.35) SoundManager.playBackfire();
        this.revHolding = false;
        revBtn.classList.remove('active');
      };
      revBtn.addEventListener('pointerdown', startRev);
      window.addEventListener('pointerup', stopRev);
      revBtn.addEventListener('pointerleave', stopRev);
    }
    this.garageEl.querySelectorAll('[data-cat]').forEach((btn) => {
      btn.onclick = () => this.setGarageCategory(btn.dataset.cat);
    });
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
    this.menuEl.querySelector('#btn-lap-1').onclick = () => { this.raceTotalLaps = 1; this.refreshMenuUI(); };
    this.menuEl.querySelector('#btn-lap-2').onclick = () => { this.raceTotalLaps = 2; this.refreshMenuUI(); };
    this.menuEl.querySelector('#btn-lap-3').onclick = () => { this.raceTotalLaps = 3; this.refreshMenuUI(); };
    // Create 3 lightweight pooled floating rival badges (#1 / #2 / #3 + gap)
    for (let i = 0; i < 3; i++) {
      const b = document.createElement('div');
      b.className = 'vc-rival-badge hidden';
      this.container.appendChild(b);
      this.rivalBadges.push(b);
    }
    const setSky = (tk) => {
      SoundManager.unlock();
      SoundManager.playClick();
      this.timeKey = tk;
      CityBuilder.applyTimePreset(this.scene, this.world, tk);
      this.scene.environment = getCarEnvMap(this.renderer, tk);
      this.rainEnabled = tk === 'night';
      if (this.rainLines) this.rainLines.visible = this.rainEnabled;
      this.refreshMenuUI();
    };
    this.menuEl.querySelector('#btn-tod-sunset').onclick = () => setSky('sunset');
    this.menuEl.querySelector('#btn-tod-night').onclick = () => setSky('night');
    this.menuEl.querySelector('#btn-tod-day').onclick = () => setSky('day');
    this.menuEl.querySelectorAll('[data-biome]').forEach((btn) => {
      btn.onclick = () => this.selectBiome(Number(btn.dataset.biome));
    });
    this.menuEl.querySelector('#btn-audio').onclick = () => {
      SoundManager.unlock();
      const m = SoundManager.toggleMute();
      this.prefs.muted = m;
      savePrefs(this.prefs);
      this.menuEl.querySelector('#btn-audio').textContent = m ? '🔇' : '🔊';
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

  setCustom(key, value) {
    SoundManager.unlock();
    SoundManager.playClick();
    this.custom[key] = value;
    this.prefs.custom = { ...this.custom };
    savePrefs(this.prefs);
    this.spawnPlayerCar();
    if (this.phase === 'garage') {
      this.placeCarOnTurntable();
      this.renderGarageStrip();
      this.refreshGarageHeader();
    }
    this.refreshMenuUI();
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

    addButtons('PAINT FINISH (REALISTIC PBR)', 'paintFinish', ACCESSORY_OPTIONS.paintFinish);
    addButtons('REAR SPOILER', 'spoiler', ACCESSORY_OPTIONS.spoilers);
    addDots('RIM FINISH ($400–$1400)', 'rims', ACCESSORY_OPTIONS.rims);
    addDots('BRAKE CALIPER PAINT', 'calipers', ACCESSORY_OPTIONS.calipers);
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

  placeCarOnTurntable() {
    if (!this.playerModel || !this.showroomBay) return;
    // Remove ANY previous car sitting on the turntable so cars never stack or mix!
    if (this.turntableCar && this.turntableCar.parent) {
      this.turntableCar.parent.remove(this.turntableCar);
    }
    if (this.playerModel.root.parent) {
      this.playerModel.root.parent.remove(this.playerModel.root);
    }
    this.showroomBay.turntable.add(this.playerModel.root);
    this.turntableCar = this.playerModel.root;
    this.playerModel.root.position.set(0, 0, 0);
    this.playerModel.root.rotation.set(0, 0, 0);
  }

  setGarageCamPreset(preset) {
    this.garageAutoSpin = preset === 'hero';
    const spinBtn = this.garageEl.querySelector('#btn-bay-spin');
    if (spinBtn) spinBtn.classList.toggle('active', this.garageAutoSpin);
    if (preset !== 'hero' && this.showroomBay?.turntable) {
      this.showroomBay.turntable.rotation.y = 0;
    }
    if (preset === 'wheels') {
      this.targetOrbitAngle = Math.PI * 0.5;
      this.targetOrbitPitch = 0.08;
      this.targetOrbitDist = 4.55;
      this.garageTargetY = 0.44;
    } else if (preset === 'side') {
      this.targetOrbitAngle = Math.PI * 0.5;
      this.targetOrbitPitch = 0.14;
      this.targetOrbitDist = 6.15;
      this.garageTargetY = 0.65;
    } else if (preset === 'rear') {
      this.targetOrbitAngle = Math.PI - 0.32;
      this.targetOrbitPitch = 0.2;
      this.targetOrbitDist = 5.25;
      this.garageTargetY = 0.72;
    } else if (preset === 'front') {
      this.targetOrbitAngle = 0.28;
      this.targetOrbitPitch = 0.18;
      this.targetOrbitDist = 5.15;
      this.garageTargetY = 0.58;
    } else {
      this.targetOrbitAngle = 0.62;
      this.targetOrbitPitch = 0.22;
      this.targetOrbitDist = 6.35;
      this.garageTargetY = 0.7;
    }
    this.orbitAngle = this.targetOrbitAngle;
    this.orbitPitch = this.targetOrbitPitch;
  }

  setGarageCategory(cat) {
    SoundManager.unlock();
    SoundManager.playClick();
    this.garageCat = cat || 'cars';
    this.garageEl.querySelectorAll('[data-cat]').forEach((b) => {
      b.classList.toggle('active', b.dataset.cat === this.garageCat);
    });
    const camFor = {
      cars: 'hero',
      paint: 'side',
      wheels: 'wheels',
      rear: 'rear',
      front: 'front',
      perf: 'hero'
    };
    this.setGarageCamPreset(camFor[this.garageCat] || 'hero');
    this.renderGarageStrip();
  }

  renderGarageStrip() {
    const walletEl = this.garageEl.querySelector('#garage-wallet');
    if (walletEl) walletEl.textContent = `$${this.cash.toLocaleString()} · ★ ${this.rep.toLocaleString()}`;
    const strip = this.garageEl.querySelector('#garage-grid');
    if (!strip) return;
    strip.innerHTML = '';

    const buyOrEquip = (key, opt) => {
      const token = `${key}:${opt.id}`;
      if (!opt.price || this.owned.items.includes(token)) {
        this.setCustom(key, opt.id);
        return;
      }
      this.tryPurchase(opt.price, opt.label, () => {
        this.owned.items.push(token);
        this.setCustom(key, opt.id);
      });
    };

    const addSectionLabel = (text) => {
      const lbl = document.createElement('div');
      lbl.className = 'vc-strip-divider';
      lbl.innerHTML = `<span>${text}</span>`;
      strip.appendChild(lbl);
    };

    const addPartCard = (title, sub, active, owned, price, swatchHex, onClick) => {
      const card = document.createElement('button');
      card.className = `vc-part-card clickable ${active ? 'active' : ''}`;
      const swatchHtml = swatchHex !== undefined
        ? `<span class="vc-part-orb" style="background:${swatchHex === null ? '#1a1e2c' : swatchHex}">${swatchHex === null ? '×' : ''}</span>`
        : '';
      const badgeText = active ? 'EQUIPPED' : owned ? 'OWNED' : `$${price.toLocaleString()}`;
      const badgeCls = active ? 'equipped' : owned ? '' : 'locked';
      card.innerHTML = `
        <div class="vc-part-top">${swatchHtml}<span class="vc-price-tag ${badgeCls}">${badgeText}</span></div>
        <div class="vc-part-title">${title}</div>
        <div class="vc-part-sub">${sub}</div>
      `;
      card.onclick = onClick;
      strip.appendChild(card);
    };

    const cat = this.garageCat || 'cars';

    if (cat === 'cars') {
      const tierFor = (c) => {
        if (['jesko', 'bugatti', 'mclaren'].includes(c.style)) return 'HYPER';
        if (['lambo', 'f40'].includes(c.style)) return 'EXOTIC';
        if (['porsche', 'amg'].includes(c.style)) return 'TRACK';
        if (c.style === 'mustang') return 'MUSCLE';
        return 'JDM';
      };
      CARS.forEach((raw, idx) => {
        const car = resolveCarPaint(raw, idx === this.carIndex ? this.paintIndex : 0);
        const isOwned = this.isCarOwned(idx);
        const isActive = idx === this.carIndex;
        const tile = document.createElement('div');
        tile.className = `vc-car-tile vc-carousel-card clickable ${isActive ? 'active' : ''}`;
        tile.style.setProperty('--accent', car.glowColor);
        const stage = document.createElement('div');
        stage.className = 'vc-tile-stage';
        const tier = document.createElement('span');
        tier.className = 'vc-tile-tier';
        tier.textContent = tierFor(raw);
        stage.appendChild(tier);
        const img = document.createElement('img');
        img.className = 'vc-tile-photo';
        img.alt = raw.shortName;
        img.src = this.renderGarageThumb(car, isActive ? this.custom : DEFAULT_CUSTOM);
        stage.appendChild(img);
        tile.appendChild(stage);
        const meta = document.createElement('div');
        meta.className = 'vc-tile-meta';
        meta.innerHTML = `
          <div class="vc-tile-toprow">
            <div class="vc-tile-title" style="color:${car.glowColor}">${raw.shortName}</div>
            <div class="vc-price-tag ${isActive ? 'equipped' : isOwned ? '' : 'locked'}">
              ${isActive ? 'EQUIPPED' : isOwned ? 'OWNED' : `$${raw.price.toLocaleString()}`}
            </div>
          </div>
          <div class="vc-tile-sub">${raw.engine} · ${raw.drivetrain}</div>
        `;
        tile.appendChild(meta);
        tile.onclick = () => {
          this.selectCar(idx);
          this.renderGarageStrip();
        };
        strip.appendChild(tile);
      });
      return;
    }

    if (cat === 'paint') {
      addSectionLabel('FINISH');
      ACCESSORY_OPTIONS.paintFinish.forEach((opt) => {
        const owned = !opt.price || this.owned.items.includes(`paintFinish:${opt.id}`);
        addPartCard(opt.label, 'PBR Coat', this.custom.paintFinish === opt.id, owned, opt.price, undefined, () => buyOrEquip('paintFinish', opt));
      });
      addSectionLabel('COLOR');
      const raw = CARS[this.carIndex];
      PAINT_SWATCHES.forEach((sw, idx) => {
        const hex = `#${(sw.primary === null ? raw.primaryColor : sw.primary).toString(16).padStart(6, '0')}`;
        addPartCard(sw.name, 'Body Paint', this.paintIndex === idx, true, 0, hex, () => {
          SoundManager.unlock();
          SoundManager.playClick();
          this.paintIndex = idx;
          this.prefs.paintIndex = idx;
          savePrefs(this.prefs);
          this.spawnPlayerCar();
          this.placeCarOnTurntable();
          this.refreshGarageHeader();
          this.renderGarageStrip();
          this.refreshMenuUI();
        });
      });
      addSectionLabel('BODY KIT');
      const hasWb = this.owned.items.includes('kit:widebody');
      addPartCard('WIDEBODY', 'Flared Arches', this.custom.widebody, hasWb, WIDEBODY_PRICE, undefined, () => {
        if (hasWb) this.setCustom('widebody', !this.custom.widebody);
        else this.tryPurchase(WIDEBODY_PRICE, 'WIDEBODY KIT', () => { this.owned.items.push('kit:widebody'); this.setCustom('widebody', true); });
      });
      const hasSc = this.owned.items.includes('kit:scoop');
      addPartCard('ROOF SCOOP', 'Carbon Intake', this.custom.roofScoop, hasSc, SCOOP_PRICE, undefined, () => {
        if (hasSc) this.setCustom('roofScoop', !this.custom.roofScoop);
        else this.tryPurchase(SCOOP_PRICE, 'ROOF SCOOP', () => { this.owned.items.push('kit:scoop'); this.setCustom('roofScoop', true); });
      });
      addSectionLabel('TINT');
      ACCESSORY_OPTIONS.tint.forEach((opt) => {
        const owned = !opt.price || this.owned.items.includes(`tint:${opt.id}`);
        addPartCard(opt.label, 'Glass Shade', this.custom.tint === opt.id, owned, opt.price, undefined, () => buyOrEquip('tint', opt));
      });
      return;
    }

    if (cat === 'wheels') {
      addSectionLabel('RIM FINISH');
      ACCESSORY_OPTIONS.rims.forEach((opt) => {
        const owned = !opt.price || this.owned.items.includes(`rims:${opt.id}`);
        const hex = `#${opt.color.toString(16).padStart(6, '0')}`;
        addPartCard(opt.label, 'Forged Alloy', this.custom.rims === opt.id, owned, opt.price, hex, () => buyOrEquip('rims', opt));
      });
      addSectionLabel('CALIPERS');
      ACCESSORY_OPTIONS.calipers.forEach((opt) => {
        const owned = !opt.price || this.owned.items.includes(`calipers:${opt.id}`);
        const hex = `#${opt.color.toString(16).padStart(6, '0')}`;
        addPartCard(opt.label, '6-Piston Brake', this.custom.calipers === opt.id, owned, opt.price, hex, () => buyOrEquip('calipers', opt));
      });
      return;
    }

    if (cat === 'rear') {
      addSectionLabel('SPOILER');
      ACCESSORY_OPTIONS.spoilers.forEach((opt) => {
        const owned = !opt.price || this.owned.items.includes(`spoiler:${opt.id}`);
        addPartCard(opt.label, 'Downforce Wing', this.custom.spoiler === opt.id, owned, opt.price, undefined, () => buyOrEquip('spoiler', opt));
      });
      addSectionLabel('EXHAUST FLAMES');
      ACCESSORY_OPTIONS.flames.forEach((opt) => {
        const owned = !opt.price || this.owned.items.includes(`flames:${opt.id}`);
        const hex = `#${opt.color.toString(16).padStart(6, '0')}`;
        addPartCard(opt.label, 'Nitro Pop', this.custom.flames === opt.id, owned, opt.price, hex, () => buyOrEquip('flames', opt));
      });
      addSectionLabel('UNDERGLOW');
      ACCESSORY_OPTIONS.underglow.forEach((opt) => {
        const owned = !opt.price || this.owned.items.includes(`underglow:${opt.id}`);
        const hex = opt.color === null ? null : `#${opt.color.toString(16).padStart(6, '0')}`;
        addPartCard(opt.label, 'Neon Kit', this.custom.underglow === opt.id, owned, opt.price, hex, () => buyOrEquip('underglow', opt));
      });
      return;
    }

    if (cat === 'front') {
      addSectionLabel('LED HEADLIGHTS');
      ACCESSORY_OPTIONS.headlights.forEach((opt) => {
        const owned = !opt.price || this.owned.items.includes(`headlights:${opt.id}`);
        const hex = `#${opt.color.toString(16).padStart(6, '0')}`;
        addPartCard(opt.label, 'Projector Beam', this.custom.headlights === opt.id, owned, opt.price, hex, () => buyOrEquip('headlights', opt));
      });
      addSectionLabel('UNDERGLOW');
      ACCESSORY_OPTIONS.underglow.forEach((opt) => {
        const owned = !opt.price || this.owned.items.includes(`underglow:${opt.id}`);
        const hex = opt.color === null ? null : `#${opt.color.toString(16).padStart(6, '0')}`;
        addPartCard(opt.label, 'Neon Kit', this.custom.underglow === opt.id, owned, opt.price, hex, () => buyOrEquip('underglow', opt));
      });
      addSectionLabel('GLASS TINT');
      ACCESSORY_OPTIONS.tint.forEach((opt) => {
        const owned = !opt.price || this.owned.items.includes(`tint:${opt.id}`);
        addPartCard(opt.label, 'Windshield', this.custom.tint === opt.id, owned, opt.price, undefined, () => buyOrEquip('tint', opt));
      });
      return;
    }

    if (cat === 'perf') {
      addSectionLabel('ENGINE TUNE');
      ACCESSORY_OPTIONS.tune.forEach((opt) => {
        const owned = !opt.price || this.owned.items.includes(`tune:${opt.id}`);
        addPartCard(opt.label, `${Math.round((opt.mult - 1) * 100)}% Top Speed`, this.custom.tune === opt.id, owned, opt.price, undefined, () => buyOrEquip('tune', opt));
      });
      addSectionLabel('PRO PERKS');
      SPECIAL_PERKS.forEach((perk) => {
        const owned = this.hasPerk(perk.id);
        addPartCard(`${perk.icon} ${perk.name}`, perk.desc, owned, owned, perk.price, undefined, () => {
          if (owned) return;
          this.tryPurchase(perk.price, perk.name, () => {
            this.owned.perks.push(perk.id);
            this.renderGarageStrip();
          });
        });
      });
    }
  }

  closeGarageBay() {
    this.revHolding = false;
    this.revLevel = 0;
    this.garageEl.querySelector('#btn-bay-rev')?.classList.remove('active');
    SoundManager.silenceContinuous();
    this.garageEl.classList.add('hidden');
    this.customEl.classList.add('hidden');
    this.menuEl.classList.remove('hidden');
    this.showroomBay.group.visible = false;
    if (this.turntableCar && this.turntableCar.parent) {
      this.turntableCar.parent.remove(this.turntableCar);
      this.turntableCar = null;
    }
    this.scene.add(this.playerModel.root);
    this.playerModel.root.position.set(this.playerState.x, this.playerState.y || 0, this.playerState.z);
    this.playerModel.root.rotation.set(0, this.playerState.yaw, 0);
    this.phase = 'menu';
    this.refreshMenuUI();
  }

  selectCar(idx) {
    SoundManager.unlock();
    SoundManager.playClick();
    this.carIndex = idx;
    this.prefs.carIndex = idx;
    savePrefs(this.prefs);
    this.spawnPlayerCar();
    if (this.phase === 'garage') {
      this.placeCarOnTurntable();
      this.refreshGarageHeader();
    }
    this.refreshMenuUI();
  }

  refreshGarageHeader() {
    const raw = CARS[this.carIndex];
    const car = resolveCarPaint(raw, this.paintIndex);
    const nameEl = this.garageEl.querySelector('#bay-car-name');
    if (nameEl) {
      nameEl.textContent = car.shortName;
      nameEl.style.color = car.glowColor;
    }
    const specEl = this.garageEl.querySelector('#bay-car-spec');
    if (specEl) specEl.textContent = `${raw.engine} · 0-100 ${raw.zeroTo100} · ${raw.drivetrain}`;
    const raceBtn = this.garageEl.querySelector('#btn-bay-race');
    if (raceBtn) {
      raceBtn.textContent = this.isCarOwned(this.carIndex)
        ? 'RACE THIS CAR'
        : `BUY $${raw.price.toLocaleString()}`;
    }
  }

  renderGarageThumb(carDef, customCfg) {
    const key = `${carDef.id}:${carDef.primaryColor}:${customCfg.spoiler}:${customCfg.rims}:${customCfg.widebody}`;
    if (!this.garageThumbs) this.garageThumbs = new Map();
    if (this.garageThumbs.has(key)) return this.garageThumbs.get(key);

    const w = 360;
    const h = 200;
    if (!this.thumbRT) {
      this.thumbRT = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      this.thumbScene = new THREE.Scene();
      this.thumbScene.environment = getCarEnvMap(this.renderer, 'sunset');
      this.thumbScene.background = new THREE.Color(0x0b0e1c);

      // Glossy dark dealership floor disc
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(9, 40),
        new THREE.MeshPhysicalMaterial({ color: 0x0d1222, metalness: 0.65, roughness: 0.2, clearcoat: 0.9 })
      );
      floor.rotation.x = -Math.PI / 2;
      this.thumbScene.add(floor);

      // Crisp 3-point automotive studio lighting
      this.thumbScene.add(new THREE.AmbientLight(0x8899cc, 0.9));
      const keyL = new THREE.DirectionalLight(0xfff1dc, 2.2);
      keyL.position.set(5, 7, 6);
      const rimL = new THREE.PointLight(0x00f0ff, 28, 18, 1.3);
      rimL.position.set(-5.2, 3.2, -3.8);
      const pinkL = new THREE.PointLight(0xff2ea6, 22, 16, 1.3);
      pinkL.position.set(5.2, 2.4, -4.0);
      this.thumbScene.add(keyL, rimL, pinkL);

      this.thumbCam = new THREE.PerspectiveCamera(34, w / h, 0.5, 40);
      this.thumbCam.position.set(4.9, 2.05, 5.4);
      this.thumbCam.lookAt(0, 0.62, 0.1);
      this.thumbPixels = new Uint8Array(w * h * 4);
      this.thumbCanvas = document.createElement('canvas');
      this.thumbCanvas.width = w;
      this.thumbCanvas.height = h;
      this.thumbCtx = this.thumbCanvas.getContext('2d');
      this.thumbTmpCanvas = document.createElement('canvas');
      this.thumbTmpCanvas.width = w;
      this.thumbTmpCanvas.height = h;
      this.thumbTmpCtx = this.thumbTmpCanvas.getContext('2d');
    }

    const model = buildCarModel3D(carDef, { isPlayer: false, custom: customCfg });
    model.root.rotation.y = 0.24;
    this.thumbScene.add(model.root);

    const prevTarget = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.thumbRT);
    this.renderer.render(this.thumbScene, this.thumbCam);
    this.renderer.readRenderTargetPixels(this.thumbRT, 0, 0, w, h, this.thumbPixels);
    this.renderer.setRenderTarget(prevTarget);
    this.thumbScene.remove(model.root);

    const imgData = this.thumbTmpCtx.createImageData(w, h);
    imgData.data.set(this.thumbPixels);
    this.thumbTmpCtx.putImageData(imgData, 0, 0);
    this.thumbCtx.save();
    this.thumbCtx.setTransform(1, 0, 0, -1, 0, h);
    this.thumbCtx.drawImage(this.thumbTmpCanvas, 0, 0);
    this.thumbCtx.restore();

    const url = this.thumbCanvas.toDataURL('image/jpeg', 0.88);
    this.garageThumbs.set(key, url);
    return url;
  }

  openGarageModal(initialCat = 'cars') {
    this.phase = 'garage';
    this.menuEl.classList.add('hidden');
    this.customEl.classList.add('hidden');
    this.showroomBay.group.visible = true;
    this.placeCarOnTurntable();
    this.refreshGarageHeader();
    this.setGarageCategory(initialCat);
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

    this.menuEl.querySelector('#btn-lap-1').classList.toggle('active', this.raceTotalLaps === 1);
    this.menuEl.querySelector('#btn-lap-2').classList.toggle('active', this.raceTotalLaps === 2);
    this.menuEl.querySelector('#btn-lap-3').classList.toggle('active', this.raceTotalLaps === 3);
    this.world.gateGroup.visible = true;
    if (this.atmosphereFX?.group) this.atmosphereFX.group.visible = !this.isFullBridgeActive();
    const ownedCar = this.isCarOwned(this.carIndex);
    const bossReady = ownedCar && this.isBossReady();
    const playBtn = this.menuEl.querySelector('#btn-play');
    playBtn.textContent = !ownedCar
      ? `BUY $${raw.price.toLocaleString()}`
      : bossReady
        ? 'BOSS DUEL · PINK SLIP'
        : 'START RACE';
    playBtn.classList.toggle('boss-mode', bossReady);
    const dockEl = this.menuEl.querySelector('.vc-dock');
    if (dockEl) dockEl.style.setProperty('--car-accent', car.glowColor);

    for (const tk of TIME_KEYS) {
      this.menuEl.querySelector(`#btn-tod-${tk}`).classList.toggle('active', this.timeKey === tk);
    }
  }

  bindEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.postFX?.resize(window.innerWidth, window.innerHeight);
      if (this.speedLinesCanvas) {
        this.speedLinesCanvas.width = window.innerWidth;
        this.speedLinesCanvas.height = window.innerHeight;
      }
    });

    // Interactive showroom & 3D garage mouse drag orbit + scroll zoom
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', (e) => {
      if (this.phase !== 'menu' && this.phase !== 'garage' && this.phase !== 'photo') return;
      this.draggingOrbit = true;
      this.dragLastX = e.clientX;
      this.dragLastY = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.draggingOrbit || (this.phase !== 'menu' && this.phase !== 'garage' && this.phase !== 'photo')) return;
      const dx = e.clientX - this.dragLastX;
      const dy = e.clientY - this.dragLastY;
      this.dragLastX = e.clientX;
      this.dragLastY = e.clientY;
      this.orbitAngle -= dx * 0.009;
      this.orbitPitch = Math.max(0.06, Math.min(0.7, this.orbitPitch + dy * 0.005));
    });
    window.addEventListener('pointerup', () => {
      this.draggingOrbit = false;
    });
    canvas.addEventListener('wheel', (e) => {
      if (this.phase !== 'menu' && this.phase !== 'garage' && this.phase !== 'photo') return;
      e.preventDefault();
      if (this.phase === 'photo') {
        this.photoDist = Math.max(2.55, Math.min(13.5, this.photoDist + e.deltaY * 0.006));
      } else {
        this.targetOrbitDist = Math.max(2.55, Math.min(10.5, this.targetOrbitDist + e.deltaY * 0.004));
      }
    }, { passive: false });

    // Unlock Web Audio cleanly on first pointer/click gesture anywhere in the app
    window.addEventListener('pointerdown', () => {
      SoundManager.unlock();
      if (this.phase === 'playing' && !SoundManager.musicActive) {
        SoundManager.startMusic();
      }
    }, { passive: true });

    window.addEventListener('keydown', (e) => {
      // Never intercept browser shortcuts like Ctrl/Cmd+W or Ctrl/Cmd+R
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      SoundManager.unlock();
      const code = e.code;
      const k = e.key.toLowerCase();
      this.keys[code] = true;
      this.keys[k] = true;

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (this.phase === 'intro' && (code === 'Space' || code === 'Enter' || code === 'Escape')) {
        if (this.intro && this.intro.active) this.intro.finish();
        return;
      }
      if (this.phase === 'garage') {
        if (code === 'Escape') this.closeGarageBay();
        if (code === 'Space') { this.revHolding = true; this.garageEl.querySelector('#btn-bay-rev')?.classList.add('active'); }
        return;
      }
      if (this.phase === 'photo') {
        if (code === 'KeyF' || code === 'Escape') this.togglePhotoMode();
        return;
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
      else if (code === 'KeyF' && this.phase === 'playing') this.togglePhotoMode();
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
        SoundManager.unlock();
        const m = SoundManager.toggleMute();
        this.prefs.muted = m;
        savePrefs(this.prefs);
        if (!m && this.phase === 'playing') SoundManager.startMusic();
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
      if (e.code === 'Space' && this.phase === 'garage') {
        if (this.revHolding && this.revLevel > 0.35) SoundManager.playBackfire();
        this.revHolding = false;
        this.garageEl.querySelector('#btn-bay-rev')?.classList.remove('active');
      }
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
        // Smooth lane turnaround at avenue ends — traffic cars NEVER vanish into thin air!
        if (t.z > 410) {
          t.z = 410;
          t.dir = -1;
          t.x += 13;
          t.mesh.rotation.y = Math.PI;
        } else if (t.z < -410) {
          t.z = -410;
          t.dir = 1;
          t.x -= 13;
          t.mesh.rotation.y = 0;
        }
      } else {
        t.x += t.dir * t.speed * dt;
        if (t.x > 206) {
          t.x = 206;
          t.dir = -1;
          t.z -= 13;
          t.mesh.rotation.y = -Math.PI / 2;
        } else if (t.x < -308) {
          t.x = -308;
          t.dir = 1;
          t.z += 13;
          t.mesh.rotation.y = Math.PI / 2;
        }
      }
      t.mesh.visible = !this.isFullBridgeActive();
      t.mesh.position.set(t.x, 0, t.z);

      // Ground traffic stays hidden on the open ocean in pure Bridge View!
      if (this.phase === 'playing' && !this.isFullBridgeActive()) {
        const dx = p.x - t.x;
        const dz = p.z - t.z;
        const dist = Math.hypot(dx, dz);
        const minDist = 3.85;
        if (dist < minDist) {
          const nx = dx / (dist || 0.001);
          const nz = dz / (dist || 0.001);
          const overlap = minDist - dist;
          p.x += nx * overlap * 0.65;
          p.z += nz * overlap * 0.65;
          if (t.axis === 'z') t.z = Math.max(-406, Math.min(406, t.z - nz * overlap * 0.65));
          else t.x = Math.max(-304, Math.min(202, t.x - nx * overlap * 0.65));
          const vn = p.vx * nx + p.vz * nz;
          if (vn < 0) {
            p.vx -= nx * vn * 1.4;
            p.vz -= nz * vn * 1.4;
          }
          p.vx *= 0.72;
          p.vz *= 0.72;
          this.shake = Math.max(this.shake, 0.62);
          SoundManager.playBump(0.88);
          this.driftSparks?.emitSparks((p.x + t.x) * 0.5, (p.z + t.z) * 0.5, nx, nz, 18);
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
        // Solid building/wall collision for Royale rivals!
        const rTmp = { x: r.x, z: r.z, vx: Math.sin(r.yaw) * 28, vz: Math.cos(r.yaw) * 28 };
        for (const col of this.world.colliders) {
          resolveCircleAABB(rTmp, 1.95, col);
        }
        if (Math.hypot(rTmp.x - r.x, rTmp.z - r.z) > 0.05) {
          r.x = rTmp.x;
          r.z = rTmp.z;
          r.yaw = normalizeAngle(r.yaw + 0.55);
        }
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
    const onFullBridge = this.isFullBridgeActive();
    for (const r of this.rivals) {
      if (this.phase !== 'playing') continue;
      const target = wps[r.nextGate];
      let tx = target.x;
      let tz = target.z;
      if (onFullBridge) {
        // Exact spline-station lookahead steering with lane offset so rivals race side-by-side cleanly!
        const info = sampleBridgeHeight(r.x, r.z);
        const look = sampleBridgeStation(info.idx + 12);
        const lane = r.laneOff || 0;
        tx = look.x + look.nx * lane;
        tz = look.z + look.nz * lane;
      }
      const dx = tx - r.x;
      const dz = tz - r.z;
      const dist = Math.hypot(target.x - r.x, target.z - r.z);
      const desiredYaw = Math.atan2(dx, dz);
      const err = normalizeAngle(desiredYaw - r.yaw);
      r.yaw = normalizeAngle(r.yaw + Math.max(-2.8, Math.min(2.8, err * 3.4)) * dt);
      const targetSpd = r.maxSpeed * (Math.abs(err) > 0.45 ? 0.68 : 1.0);
      r.speed += (targetSpd - r.speed) * Math.min(1, dt * 1.8);
      r.x += Math.sin(r.yaw) * r.speed * dt;
      r.z += Math.cos(r.yaw) * r.speed * dt;
      if (onFullBridge) {
        const rTmp = { x: r.x, z: r.z, vx: Math.sin(r.yaw) * r.speed, vz: Math.cos(r.yaw) * r.speed };
        const info = constrainToBridge(rTmp, 1.95);
        r.x = rTmp.x;
        r.z = rTmp.z;
        r.y = info.y;
      } else {
        // Solid building/wall collision for Street Race AI rivals on flat tracks!
        const raceTmp = { x: r.x, z: r.z, vx: Math.sin(r.yaw) * r.speed, vz: Math.cos(r.yaw) * r.speed };
        for (const col of this.world.colliders) {
          resolveCircleAABB(raceTmp, 1.95, col);
        }
        if (Math.hypot(raceTmp.x - r.x, raceTmp.z - r.z) > 0.05) {
          r.x = raceTmp.x;
          r.z = raceTmp.z;
          r.speed *= 0.65;
        }
        r.y = 0;
      }
      r.wheelSpin += (r.speed / 0.37) * dt;
      const rPitch = onFullBridge ? -Math.atan(sampleBridgeHeight(r.x, r.z).slope) : 0;
      r.model.root.position.set(r.x, r.y, r.z);
      r.model.root.rotation.y = r.yaw;
      if (r.model.bodyTilt) r.model.bodyTilt.rotation.x = rPitch;
      r.model.wheels.fl.spin.rotation.x = r.wheelSpin;
      r.model.wheels.fr.spin.rotation.x = r.wheelSpin;
      r.model.wheels.rl.spin.rotation.x = r.wheelSpin;
      r.model.wheels.rr.spin.rotation.x = r.wheelSpin;

      // Real solid car-vs-car rubbing & collision with AI Street Race rivals!
      const p = this.playerState;
      const rdx = p.x - r.x;
      const rdz = p.z - r.z;
      const rdist = Math.hypot(rdx, rdz);
      const minRDist = 3.85;
      if (rdist < minRDist) {
        const nx = rdx / (rdist || 0.001);
        const nz = rdz / (rdist || 0.001);
        const overlap = minRDist - rdist;
        p.x += nx * overlap * 0.55;
        p.z += nz * overlap * 0.55;
        r.x -= nx * overlap * 0.55;
        r.z -= nz * overlap * 0.55;
        const vn = p.vx * nx + p.vz * nz;
        if (vn < 0) {
          p.vx -= nx * vn * 1.25;
          p.vz -= nz * vn * 1.25;
        }
        p.vx *= 0.88;
        p.vz *= 0.88;
        this.shake = Math.max(this.shake, 0.42);
        SoundManager.playBump(0.7);
        this.driftSparks?.emitSparks((p.x + r.x) * 0.5, (p.z + r.z) * 0.5, nx, nz, 14, (p.y || 0) + 0.55);
      }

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

    // Move tall golden 3D sky beacon straight onto the active checkpoint (elevated on bridge)!
    if (this.checkpointBeacon) {
      const curB = BIOMES[this.biomeIndex] || BIOMES[0];
      const bY = curB.id === 'city' ? sampleBridgeHeight(target.x, target.z).y : 0;
      this.checkpointBeacon.visible = true;
      this.checkpointBeacon.position.set(target.x, 60 + bY, target.z);
    }

    // Active gate highlighting is handled smoothly by updateNFSRaceTrackFX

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
        const lapMs = this.raceElapsedMs - this.lapStartMs;
        const newBest = this.ghostSystem?.finishLap(lapMs);
        this.lapStartMs = this.raceElapsedMs;
        if (this.lapClean) {
          this.addReward(500, 200);
          this.showCallout(newBest ? 'NEW GHOST RECORD + CLEAN LAP! +$500' : 'CLEAN LAP! +$500', 1.8);
        } else if (newBest) {
          this.showCallout('NEW GHOST LAP RECORD!', 1.8);
        }
        this.lapClean = true;
        if (p.lap >= this.raceTotalLaps) {
          this.endRaceWithResults(true);
          return;
        }
        p.lap++;
        SoundManager.playLap(p.lap === this.raceTotalLaps);
        if (!newBest) {
          this.showCallout(p.lap === this.raceTotalLaps ? 'FINAL LAP!' : `LAP ${p.lap} / ${this.raceTotalLaps}`, 1.8);
        }
      } else {
        this.showCallout(`CHECKPOINT ${p.nextGate}/${wps.length}`, 0.75);
      }
    }
    p.totalProgress = (p.lap - 1) + p.nextGate / wps.length + (1 - Math.min(1, dist / 280)) * (1 / wps.length);
  }

  togglePhotoMode() {
    if (this.phase === 'playing') {
      this.photoReturnPhase = 'playing';
      this.phase = 'photo';
      this.orbitAngle = this.playerState.yaw + 0.65;
      this.orbitPitch = 0.2;
      this.photoDist = 7.4;
      this.hideRivalBadges();
      this.mirrorFrameEl?.classList.add('hidden');
      this.hudEl.classList.add('hidden');
      this.photoEl.classList.remove('hidden');
      SoundManager.silenceContinuous();
      CrazyGamesSDK.gameplayStop();
    } else if (this.phase === 'photo') {
      this.phase = this.photoReturnPhase || 'playing';
      this.setPhotoFilter('raw');
      this.photoEl.classList.add('hidden');
      this.hudEl.classList.remove('hidden');
      CrazyGamesSDK.gameplayStart();
    }
  }

  setPhotoFilter(filter) {
    this.photoFilter = filter;
    const cv = this.renderer.domElement;
    cv.classList.remove('vc-photo-filter-miami', 'vc-photo-filter-noir', 'vc-photo-filter-cyber');
    if (filter !== 'raw') cv.classList.add(`vc-photo-filter-${filter}`);
    this.photoEl.querySelectorAll('[data-pf]').forEach((b) => {
      b.classList.toggle('active', b.dataset.pf === filter);
    });
  }

  savePhotoSnapshot() {
    if (this.postFX) this.postFX.render();
    else this.renderer.render(this.scene, this.camera);
    const src = this.renderer.domElement;
    const out = document.createElement('canvas');
    out.width = src.width;
    out.height = src.height;
    const ctx = out.getContext('2d');
    const filterMap = {
      raw: 'none',
      miami: 'contrast(1.12) saturate(1.45) hue-rotate(-8deg)',
      noir: 'grayscale(1) contrast(1.38) brightness(0.95)',
      cyber: 'contrast(1.22) saturate(1.6) hue-rotate(18deg)'
    };
    ctx.filter = filterMap[this.photoFilter] || 'none';
    ctx.drawImage(src, 0, 0);
    ctx.filter = 'none';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `900 ${Math.round(src.height * 0.032)}px system-ui, sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText('PALM CITY DRIFT', src.width - 28, src.height - 24);
    const link = document.createElement('a');
    link.download = `palm-city-drift-${this.photoFilter}.png`;
    link.href = out.toDataURL('image/png');
    link.click();
    this.showShopToast('SAVED SNAPSHOT!');
  }

  isFullBridgeActive() {
    const curB = BIOMES[this.biomeIndex] || BIOMES[0];
    return curB.id === 'city' && this.circuitIndex === 0 && this.mode === 'race';
  }

  selectBiome(idx) {
    SoundManager.unlock();
    SoundManager.playClick();
    this.biomeIndex = Math.max(0, Math.min(BIOMES.length - 1, idx));
    const b = BIOMES[this.biomeIndex];
    const isCity = b.id === 'city';
    const isCoastal = b.id === 'city' || b.id === 'sea';

    // Pure Open-Ocean Bridge View vs Nature Biomes: ZERO cluttered city boxes under the bridge!
    const fullBridge = isCity && this.circuitIndex === 0;
    if (this.world.bridgeGroup) this.world.bridgeGroup.visible = fullBridge;
    if (this.world.bridgeWorld?.group) this.world.bridgeWorld.group.visible = fullBridge;
    if (this.world.legacyGroundGroup) this.world.legacyGroundGroup.visible = !fullBridge;
    if (this.world.cityGroup) this.world.cityGroup.visible = isCity && !fullBridge;
    if (this.world.beachGroup) this.world.beachGroup.visible = !fullBridge && isCoastal;
    if (this.roadDetails) this.roadDetails.visible = !fullBridge;
    if (this.atmosphereFX?.group) this.atmosphereFX.group.visible = isCity && !fullBridge;
    if (this.pedestrians) {
      this.pedestrians.forEach((ped) => { ped.group.visible = isCity && !fullBridge; });
    }
    if (this.traffic) {
      this.traffic.forEach((t) => { t.mesh.visible = !fullBridge; });
    }
    if (this.biomeFX?.groups) {
      Object.entries(this.biomeFX.groups).forEach(([id, grp]) => {
        grp.visible = id === b.id;
      });
    }

    // Swap track layout seamlessly: BRIDGE gets the full elevated Sky-Bridge; other biomes stay flat!
    const rawWps = isCity
      ? (CIRCUITS[this.circuitIndex]?.waypoints || BRIDGE_CITY_WAYPOINTS)
      : FLAT_CITY_WAYPOINTS;
    if (this.world.raceTrackFX?.group) {
      this.scene.remove(this.world.raceTrackFX.group);
    }
    this.world.raceWaypoints = rawWps.map(([x, z, y = 0]) => new THREE.Vector3(x, fullBridge ? y : 0, z));
    this.world.raceTrackFX = buildNFSRaceTrackFX(this.scene, this.world.raceWaypoints, { fullBridge });
    this.world.gateGroup = this.world.raceTrackFX.group;
    this.world.gateMeshes = this.world.raceTrackFX.gates;
    this.world.gateGroup.visible = this.mode === 'race';
    this.world.trackColliders = [
      ...(this.speedTrapColliders || []),
      ...(this.world.raceTrackFX.pillarColliders || [])
    ];

    // Update hero preview car height onto the active track surface cleanly
    const c0 = CIRCUITS[this.circuitIndex] || CIRCUITS[0];
    this.playerState.x = fullBridge ? c0.startX : 208;
    this.playerState.z = fullBridge ? c0.startZ : -298;
    this.playerState.yaw = fullBridge ? c0.startYaw : 0;
    this.playerState.y = fullBridge ? sampleBridgeHeight(this.playerState.x, this.playerState.z).y : 0;
    this.playerModel.root.position.set(this.playerState.x, this.playerState.y, this.playerState.z);
    this.playerModel.root.rotation.y = this.playerState.yaw;

    // Rebuild active solid colliders EXACTLY 1:1 to what is visible (zero ghost hits!)
    const activeColliders = [...(this.world.trackColliders || [])];
    if (isCoastal) activeColliders.push(...(this.world.beachColliders || []));
    if (isCity) {
      activeColliders.push(...(this.world.cityColliders || []), ...(this.atmosphereFX?.propColliders || []));
    } else {
      activeColliders.push(...(this.biomeFX?.biomeColliders?.[b.id] || []));
    }
    this.world.colliders = activeColliders;

    if (this.world.groundMat) this.world.groundMat.color.setHex(b.groundColor);
    if (this.world.roadMat) this.world.roadMat.color.setHex(b.roadTint);
    this.timeKey = b.timeKey;
    CityBuilder.applyTimePreset(this.scene, this.world, b.timeKey);
    this.scene.environment = getCarEnvMap(this.renderer, b.timeKey);
    this.rainEnabled = Boolean(b.rain);
    if (this.rainLines) this.rainLines.visible = this.rainEnabled;
    if (this.postFX?.bloomPass) {
      this.postFX.bloomPass.strength = isCity ? 0.06 : 0.03;
    }
    this.menuEl.querySelectorAll('[data-biome]').forEach((el) => {
      el.classList.toggle('active', Number(el.dataset.biome) === this.biomeIndex);
    });
    this.refreshMenuUI();
  }

  updateMission(dt) {
    const m = MISSION_DEFS[this.missionIdx % MISSION_DEFS.length];
    const p = this.playerState;
    if (m.id === 'speed_200') {
      this.missionProg = Math.max(this.missionProg, Math.round(p.speed * 3.6));
    } else if (m.id === 'drift_1000') {
      this.missionProg = Math.max(0, Math.floor(this.driftScore - this.missionStartDrift));
    } else if (m.id === 'clean_18') {
      this.missionCleanSec += dt;
      this.missionProg = Math.floor(this.missionCleanSec);
    }

    const pct = Math.min(100, (this.missionProg / m.target) * 100);
    const tEl = this.hudEl?.querySelector('#hud-mission-title');
    const fEl = this.hudEl?.querySelector('#hud-mission-fill');
    const pEl = this.hudEl?.querySelector('#hud-mission-prog');
    const rEl = this.hudEl?.querySelector('#hud-mission-reward');
    if (tEl) tEl.textContent = m.title;
    if (fEl) fEl.style.width = `${pct}%`;
    if (pEl) pEl.textContent = `${Math.min(m.target, this.missionProg)} / ${m.target} ${m.unit}`;
    if (rEl) rEl.textContent = `+$${m.cash}`;

    if (this.missionProg >= m.target) {
      this.addReward(m.cash, m.rep);
      SoundManager.playLap(false);
      this.showCallout(`MISSION DONE: ${m.title}! +$${m.cash}`, 2.1);
      this.missionIdx = (this.missionIdx + 1) % MISSION_DEFS.length;
      this.missionProg = 0;
      this.missionStartDrift = this.driftScore;
      this.missionCleanSec = 0;
    }
  }

  isBossReady() {
    return this.raceWins > 0 && this.raceWins % 3 === 0 && CARS.some((_, i) => !this.isCarOwned(i));
  }

  selectCircuit(idx, silent = false) {
    if (!silent) {
      SoundManager.unlock();
      SoundManager.playClick();
    }
    this.circuitIndex = Math.max(0, Math.min(CIRCUITS.length - 1, idx));
    CrazyGamesSDK.setItem('palm_circuit', String(this.circuitIndex));
    const c = CIRCUITS[this.circuitIndex];

    // Swap NFS racing line ribbon & gantry checkpoints cleanly!
    if (this.world.raceTrackFX?.group) {
      this.scene.remove(this.world.raceTrackFX.group);
    }
    this.world.raceWaypoints = c.waypoints.map(([x, z, y = 0]) => new THREE.Vector3(x, c.fullBridge ? y : 0, z));
    this.world.raceTrackFX = buildNFSRaceTrackFX(this.scene, this.world.raceWaypoints, { fullBridge: Boolean(c.fullBridge) });
    this.world.gateGroup = this.world.raceTrackFX.group;
    this.world.gateMeshes = this.world.raceTrackFX.gates;
    this.world.gateGroup.visible = true;
    if (this.atmosphereFX?.group) this.atmosphereFX.group.visible = !this.isFullBridgeActive();
    this.world.trackColliders = [
      ...(this.speedTrapColliders || []),
      ...(this.world.raceTrackFX.pillarColliders || [])
    ];

    // Apply circuit signature lighting & weather
    this.timeKey = c.timeKey;
    CityBuilder.applyTimePreset(this.scene, this.world, c.timeKey);
    this.scene.environment = getCarEnvMap(this.renderer, c.timeKey);
    this.rainEnabled = Boolean(c.rain);
    if (this.rainLines) this.rainLines.visible = this.rainEnabled;

    // Position hero preview car on the new circuit's start straight
    this.playerState.x = c.startX;
    this.playerState.z = c.startZ;
    this.playerState.y = c.fullBridge ? sampleBridgeHeight(c.startX, c.startZ).y : 0;
    this.playerState.yaw = c.startYaw;
    this.playerModel.root.position.set(c.startX, this.playerState.y, c.startZ);
    this.playerModel.root.rotation.y = c.startYaw;
    this.refreshMenuUI();
  }

  hideRivalBadges() {
    if (!this.rivalBadges) return;
    for (const b of this.rivalBadges) b.classList.add('hidden');
  }

  updateRivalBadges() {
    if (this.mode !== 'race' || this.phase !== 'playing') {
      this.hideRivalBadges();
      return;
    }
    const p = this.playerState;
    const all = [
      { ref: null, prog: p.totalProgress, isMe: true },
      ...this.rivals.map((r) => ({ ref: r, prog: r.totalProgress, isMe: false }))
    ].sort((a, b) => (b.prog === a.prog ? (a.isMe ? -1 : 1) : b.prog - a.prog));
    const rankOf = new Map();
    all.forEach((e, i) => {
      if (e.isMe) this.playerPosCached = i + 1;
      else rankOf.set(e.ref, i + 1);
    });

    const w = window.innerWidth;
    const h = window.innerHeight;
    const approxSpd = Math.max(25, p.speed);
    const items = [];
    this.rivalBadges.forEach((badge, idx) => {
      const r = this.rivals[idx];
      if (!r || !r.model.root.visible) {
        badge.classList.add('hidden');
        return;
      }
      this._projVec.set(r.x, (r.y || 0) + 2.75, r.z).project(this.camera);
      if (this._projVec.z > 1 || this._projVec.z < -1 || Math.abs(this._projVec.x) > 0.98 || Math.abs(this._projVec.y) > 0.95) {
        badge.classList.add('hidden');
        return;
      }
      const dist = Math.hypot(r.x - p.x, r.z - p.z);
      if (dist > 220) {
        badge.classList.add('hidden');
        return;
      }
      const rawX = (this._projVec.x * 0.5 + 0.5) * w;
      const rawY = (-this._projVec.y * 0.5 + 0.5) * h;
      items.push({ badge, r, dist, sx: Math.max(76, Math.min(w - 76, rawX)), sy: Math.max(66, Math.min(h - 110, rawY)) });
    });

    // Stack overlapping projected badges cleanly upward so none collide!
    items.sort((a, b) => a.dist - b.dist);
    const placed = [];
    items.forEach((it) => {
      for (let pass = 0; pass < 3; pass++) {
        const hit = placed.some((q) => Math.abs(it.sx - q.sx) < 126 && Math.abs(it.sy - q.sy) < 22);
        if (!hit) break;
        it.sy = Math.max(66, it.sy - 24);
      }
      placed.push(it);
      const rank = rankOf.get(it.r) || 1;
      const ahead = it.r.totalProgress >= p.totalProgress;
      const gapSec = (it.dist / approxSpd).toFixed(1);
      const shortLabel = it.r.isBoss ? `BOSS ${this.bossDef?.name || 'RIVAL'}` : it.r.def.shortName.split(' ')[0];
      it.badge.textContent = `#${rank} ${shortLabel} · ${ahead ? '-' : '+'}${gapSec}s`;
      it.badge.className = `vc-rival-badge${rank === 1 ? ' leader' : ''}${it.r.isBoss ? ' boss' : ''}`;
      it.badge.style.zIndex = String(Math.max(14, 30 - Math.round(it.dist * 0.05)));
      it.badge.style.transform = `translate3d(${it.sx.toFixed(1)}px, ${it.sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    });
  }

  endRaceWithResults(completedCourse = true) {
    const p = this.playerState;
    p.finished = true;
    p.finishTime = this.raceElapsedMs;
    if (this.checkpointBeacon) this.checkpointBeacon.visible = false;
    this.hideRivalBadges();

    // Build full standings list (player + AI rivals / Boss)
    const entries = [
      {
        name: `YOU (${this.playerDef.shortName})`,
        car: this.playerDef.shortName,
        isMe: true,
        finished: completedCourse,
        finishTime: p.finishTime,
        progress: p.totalProgress + (completedCourse ? 0.5 : 0)
      }
    ];

    for (const r of this.rivals) {
      entries.push({
        name: r.label || r.def.shortName,
        car: r.def.engine,
        isMe: false,
        finished: r.finished,
        finishTime: r.finishTime,
        progress: r.totalProgress
      });
    }

    entries.sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });

    const myRank = entries.findIndex((e) => e.isMe) + 1;
    // Dramatic finish-line slow-mo + neon fireworks celebration when winning 1st!
    if (myRank === 1 && !this.pendingResults && completedCourse) {
      this.phase = 'slowmo';
      this.slowMoTimer = 1.25;
      this.fwPulseTimer = 0.01;
      this.pendingResults = { entries, myRank, completedCourse };
      this.showCallout(this.bossMode ? 'PINK SLIP VICTORY!' : 'WINNER!', 1.2);
      SoundManager.playFinish(true);
      return;
    }
    this.finalizeRaceResults(entries, myRank);
  }

  finalizeRaceResults(entries, myRank) {
    const p = this.playerState;
    this.phase = 'finished';
    this.pendingResults = null;
    this.slowMoTimer = 0;
    this.hideRivalBadges();
    this.mirrorFrameEl?.classList.add('hidden');
    this.ghostSystem?.updateReplay(0, false);
    SoundManager.silenceContinuous();
    CrazyGamesSDK.gameplayStop();

    const winner = entries[0];
    const prize = myRank === 1 ? (this.bossMode ? 12000 : 5000) : myRank === 2 ? 2500 : myRank === 3 ? 1200 : 500;
    const repGain = Math.round(prize * 0.4);
    this.addReward(prize, repGain);
    if (myRank === 1) {
      this.raceWins++;
      CrazyGamesSDK.setItem('palm_race_wins', String(this.raceWins));
    }

    // Pink Slip car unlock reward if player beat the Boss!
    const slipEl = this.resultsEl.querySelector('#res-pinkslip');
    if (this.bossMode && myRank === 1 && this.bossCarIndex >= 0) {
      const wonCar = CARS[this.bossCarIndex];
      if (wonCar && !this.owned.cars.includes(wonCar.id)) {
        this.owned.cars.push(wonCar.id);
        this.saveOwnership();
      }
      if (slipEl) {
        slipEl.textContent = `🔑 PINK SLIP WON: ${wonCar.shortName} UNLOCKED FREE IN GARAGE!`;
        slipEl.classList.remove('hidden');
      }
    } else if (slipEl) {
      slipEl.classList.add('hidden');
    }
    this.bossMode = false;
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
    // Ground-level police stay parked off the elevated Sky-Bridge during bridge races!
    if (this.isFullBridgeActive()) {
      for (const c of this.cops) c.model.root.visible = false;
      return;
    }
    for (const c of this.cops) c.model.root.visible = true;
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
      if (!c.chasing && this.phase === 'playing' && this.mode !== 'race' && dist < 34 && p.speed > 38) {
        this.triggerPursuit(1);
      }

      if (c.chasing && this.phase === 'playing') {
        const desiredYaw = Math.atan2(dx, dz);
        const err = normalizeAngle(desiredYaw - c.yaw);
        c.yaw = normalizeAngle(c.yaw + Math.max(-2.6, Math.min(2.6, err * 3.0)) * dt);
        const targetSpd = Math.min(68, 38 + this.heatLevel * 6.5);
        c.speed += (targetSpd - c.speed) * Math.min(1, dt * 1.8);

        // Sub-stepped police movement with solid building/wall collision + steer around!
        const cVx = Math.sin(c.yaw) * c.speed;
        const cVz = Math.cos(c.yaw) * c.speed;
        const cState = { x: c.x, z: c.z, vx: cVx, vz: cVz };
        const steps = Math.max(1, Math.min(4, Math.ceil((c.speed * dt) / 0.9)));
        const sDt = dt / steps;
        let hitWall = false;
        const maxBeachX = OCEAN_X + 104;
        for (let s = 0; s < steps; s++) {
          cState.x += cState.vx * sDt;
          cState.z += cState.vz * sDt;
          if (cState.x > maxBeachX) { cState.x = maxBeachX; cState.vx *= -0.3; hitWall = true; }
          if (cState.x < -344) { cState.x = -344; cState.vx *= -0.3; hitWall = true; }
          if (cState.z > 448) { cState.z = 448; cState.vz *= -0.3; hitWall = true; }
          if (cState.z < -448) { cState.z = -448; cState.vz *= -0.3; hitWall = true; }
          for (let pass = 0; pass < 2; pass++) {
            for (const col of this.world.colliders) {
              const bx = cState.x;
              const bz = cState.z;
              resolveCircleAABB(cState, 2.0, col);
              if (Math.hypot(cState.x - bx, cState.z - bz) > 0.01) hitWall = true;
            }
          }
        }
        c.x = cState.x;
        c.z = cState.z;
        if (hitWall) {
          c.speed *= 0.62;
          // Slide & steer smoothly along bounced vector so cops go AROUND buildings!
          if (Math.hypot(cState.vx, cState.vz) > 2) {
            c.yaw = Math.atan2(cState.vx, cState.vz);
          } else {
            c.yaw = normalizeAngle(c.yaw + Math.PI * 0.45);
          }
        }

        // Solid ram collision with player (mutual separation!)
        const ndx = p.x - c.x;
        const ndz = p.z - c.z;
        const ndist = Math.hypot(ndx, ndz);
        if (ndist < 3.9) {
          const nx = ndx / (ndist || 0.001);
          const nz = ndz / (ndist || 0.001);
          const push = (3.9 - ndist) * 0.55;
          p.x += nx * push;
          p.z += nz * push;
          c.x -= nx * push;
          c.z -= nz * push;
          p.vx += nx * 10;
          p.vz += nz * 10;
          c.speed *= 0.72;
          this.shake = Math.max(this.shake, 0.65);
          SoundManager.playBump(0.85);
          this.driftSparks?.emitSparks((p.x + c.x) * 0.5, (p.z + c.z) * 0.5, nx, nz, 18);
          this.showCallout('COP HIT!', 0.8);
        }
      } else {
        // Calm avenue patrol (also collision-safe!)
        c.z += Math.cos(c.yaw) * 14 * dt;
        const pat = { x: c.x, z: c.z, vx: 0, vz: Math.cos(c.yaw) * 14 };
        for (const col of this.world.colliders) {
          resolveCircleAABB(pat, 2.0, col);
        }
        c.x = pat.x;
        c.z = pat.z;
        if (c.z > 390) c.yaw = Math.PI;
        if (c.z < -390) c.yaw = 0;
      }

      // Cop-vs-Cop separation so police cruisers never overlap each other
      for (const other of this.cops) {
        if (other === c) continue;
        const odx = c.x - other.x;
        const odz = c.z - other.z;
        const od = Math.hypot(odx, odz);
        if (od > 0 && od < 4.2) {
          const push = (4.2 - od) * 0.5;
          c.x += (odx / od) * push;
          c.z += (odz / od) * push;
          other.x -= (odx / od) * push;
          other.z -= (odz / od) * push;
        }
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
          if (kmh >= 210 && this.mode !== 'race') {
            this.triggerPursuit(Math.min(5, this.heatLevel + 1));
          }
        }
      }
    }
  }

  getPlayerPosition() {
    let pos = 1;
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
    const carPos = new THREE.Vector3(p.x, p.y || 0, p.z);

    // Update world shader time, swaying palms, NFS racing line & sun shadow center
    CityBuilder.update(this.world, tSec, carPos, dt, p.nextGate);

    // Show player dynamic SpotLight, ground light cones & #7 volumetric headlight beams in DUSK/NIGHT/Rain!
    const conesOn = this.phase === 'playing' || this.phase === 'photo' || this.phase === 'menu';
    if (this.playerModel?.headLight) {
      this.playerModel.headLight.visible = this.phase === 'playing' && (this.timeKey === 'night' || this.rainEnabled);
    }
    if (this.headlightCones?.group) {
      const showCones = conesOn && this.timeKey !== 'day';
      this.headlightCones.group.visible = showCones;
      if (showCones) {
        this.headlightCones.mat.opacity = this.timeKey === 'night' ? 0.52 : 0.28;
      }
    }
    if (this.volumetricBeams?.group) {
      const showVol = this.heavyFXEnabled && conesOn && this.timeKey !== 'day';
      this.volumetricBeams.group.visible = showVol;
      if (showVol) {
        this.volumetricBeams.mat.uniforms.uOpacity.value = this.timeKey === 'night' ? 0.17 : 0.08;
      }
    }
    // #8 Planar wet-road reflection: active on flat CITY dusk/night roads when FPS governor allows!
    if (this.world.wetReflector) {
      const curBiome = BIOMES[this.biomeIndex] || BIOMES[0];
      this.world.wetReflector.visible = this.heavyFXEnabled && curBiome.id === 'city' && !this.isFullBridgeActive() && this.timeKey !== 'day';
    }
    // #10 Background-only radial motion blur: ramps gently above 145 KM/H when FPS governor allows!
    if (this.postFX?.blurPass) {
      const kmhBlur = p.speed * 3.6;
      const targetBlur = (this.heavyFXEnabled && this.phase === 'playing' && kmhBlur > 145)
        ? Math.min(0.011, ((kmhBlur - 145) / 160) * 0.008 + (p.boostActive ? 0.003 : 0))
        : 0;
      this.postFX.blurPass.uniforms.uBlurAmount.value = targetBlur;
    }

    // Automatic rolling-FPS governor (turns OFF #7, #8, #10 if FPS drops below 42!)
    this.fpsAccum += dt;
    this.fpsFrames++;
    if (this.fpsAccum >= 1.2) {
      const fps = this.fpsFrames / this.fpsAccum;
      this.fpsAccum = 0;
      this.fpsFrames = 0;
      if (fps < 42 && this.heavyFXEnabled) {
        this.heavyFXEnabled = false;
        this.highFpsStreak = 0;
      } else if (fps > 55 && !this.heavyFXEnabled) {
        this.highFpsStreak++;
        if (this.highFpsStreak >= 3) {
          this.heavyFXEnabled = true;
          this.highFpsStreak = 0;
        }
      } else {
        this.highFpsStreak = 0;
      }
    }

    // Update city searchlights, cheering crowds & live Start/Finish jumbotron!
    const rankNow = this.playerPosCached || this.getPlayerPosition();
    updateAtmosphereFX(
      this.atmosphereFX,
      tSec,
      this.timeKey,
      `P${rankNow}`,
      Math.round(p.speed * 3.6),
      this.phase === 'playing' ? `LAP ${Math.min(p.lap, this.raceTotalLaps)}/${this.raceTotalLaps}` : 'READY',
      this.bossMode
    );

    if (this.phase === 'photo') {
      const horiz = Math.cos(this.orbitPitch) * this.photoDist;
      const camY = (p.y || 0) + Math.max(0.55, Math.sin(this.orbitPitch) * this.photoDist + 0.5);
      this.camera.position.set(
        p.x + Math.sin(this.orbitAngle) * horiz,
        camY,
        p.z + Math.cos(this.orbitAngle) * horiz
      );
      this.camera.lookAt(p.x, (p.y || 0) + 0.85, p.z);
      this.postFX.render();
      return;
    }

    if (this.phase === 'garage') {
      // Dedicated luxury dark-studio 3D rotating turntable bay!
      this.showroomLights.visible = false;
      this.showroomBay.group.visible = true;
      if (this.garageAutoSpin && !this.draggingOrbit) {
        this.showroomBay.turntable.rotation.y += dt * 0.34;
      }
      // Garage interactive "REV ENGINE" physics, exhaust flames & sound!
      this.revLevel = Math.max(0, Math.min(1, this.revLevel + (this.revHolding ? dt * 2.4 : -dt * 1.9)));
      if (this.playerModel) {
        const vib = this.revLevel * 0.012;
        this.playerModel.bodyTilt.rotation.z = (Math.random() - 0.5) * vib;
        this.playerModel.bodyTilt.rotation.x = -this.revLevel * 0.018;
        if (this.playerModel.flames) {
          const showPop = this.revLevel > 0.72 || (!this.revHolding && this.revLevel > 0.25 && Math.random() < 0.22);
          this.playerModel.flames.forEach((f) => {
            f.visible = showPop;
            if (showPop) f.scale.y = 0.4 + Math.random() * 0.65 * this.revLevel;
          });
        }
        if (this.playerModel.tailMat) {
          this.playerModel.tailMat.color.setHex(this.revHolding ? 0xff4d6d : 0xd91032);
        }
        if (this.playerModel.wingBlade) {
          this.playerModel.wingBlade.rotation.x = this.revHolding ? -0.06 : 0.09;
        }
      }
      if (this.revLevel > 0.04) {
        SoundManager.updateContinuous(this.revLevel * 0.92, false, this.revLevel > 0.85);
      } else {
        SoundManager.silenceContinuous();
      }
      this.orbitDist += (this.targetOrbitDist - this.orbitDist) * Math.min(1, dt * 7);
      this.garageFocusY += (this.garageTargetY - this.garageFocusY) * Math.min(1, dt * 7);
      const horiz = Math.cos(this.orbitPitch) * this.orbitDist;
      const camY = Math.max(0.55, Math.sin(this.orbitPitch) * this.orbitDist + 0.25);
      this.camera.position.set(
        SHOWROOM_POS.x + Math.sin(this.orbitAngle) * horiz,
        SHOWROOM_POS.y + camY,
        SHOWROOM_POS.z + Math.cos(this.orbitAngle) * horiz
      );
      this.camera.lookAt(SHOWROOM_POS.x, SHOWROOM_POS.y + this.garageFocusY, SHOWROOM_POS.z);
      this.postFX.render();
      return;
    }

    if (this.phase === 'menu') {
      // Interactive NFS/Vice City showroom hero orbit on the elevated Sky-Bridge!
      if (!this.draggingOrbit) this.orbitAngle += dt * 0.24;
      const baseY = p.y || 0;
      this.showroomLights.visible = true;
      this.showroomLights.position.set(p.x, baseY, p.z);
      this.showroomLights.rotation.y = this.orbitAngle * 0.35;
      this.orbitDist += (this.targetOrbitDist - this.orbitDist) * Math.min(1, dt * 7);
      const dist = this.orbitDist;
      const horiz = Math.cos(this.orbitPitch) * dist;
      const camY = baseY + Math.max(0.55, Math.sin(this.orbitPitch) * dist + 0.35);
      this.camera.position.set(
        p.x + Math.sin(this.orbitAngle) * horiz,
        camY,
        p.z + Math.cos(this.orbitAngle) * horiz
      );
      this.camera.lookAt(p.x, baseY + 0.72, p.z);
      this.updateTraffic(dt);
      updateSoaringBirds(this.birds, dt, tSec, this.timeKey !== 'night');
      updatePedestrians(this.pedestrians, dt, tSec);
      // Lightweight pedestrian dodge reaction when player car drives close!
      if (this.phase === 'playing' && this.pedestrians) {
        for (const ped of this.pedestrians) {
          const pdx = ped.x - p.x;
          const pdz = ped.z - p.z;
          const pdist = Math.hypot(pdx, pdz);
          if (pdist < 3.4) {
            const nx = pdx / (pdist || 0.001);
            ped.x += (nx >= 0 ? 1 : -1) * 1.8 * dt;
            ped.group.position.x = ped.x;
          }
        }
      }
      if (this.rainEnabled) updateRainSystem(this.rainLines, dt, carPos, 18);
      this.postFX.render();
      return;
    }
    this.showroomLights.visible = false;

    if (this.phase === 'intro') {
      this.showroomLights.visible = true;
      this.showroomLights.position.set(p.x, p.y || 0, p.z);
      this.intro.update(dt, this.camera);
      this.updateTraffic(dt);
      updateSoaringBirds(this.birds, dt, tSec, this.timeKey !== 'night');
      updatePedestrians(this.pedestrians, dt, tSec);
      // Lightweight pedestrian dodge reaction when player car drives close!
      if (this.phase === 'playing' && this.pedestrians) {
        for (const ped of this.pedestrians) {
          const pdx = ped.x - p.x;
          const pdz = ped.z - p.z;
          const pdist = Math.hypot(pdx, pdz);
          if (pdist < 3.4) {
            const nx = pdx / (pdist || 0.001);
            ped.x += (nx >= 0 ? 1 : -1) * 1.8 * dt;
            ped.group.position.x = ped.x;
          }
        }
      }
      if (this.rainEnabled) updateRainSystem(this.rainLines, dt, carPos, 18);
      this.postFX.render();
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
        const inp = this.readInput();
        if (inp.throttle > 0) {
          // PERFECT LAUNCH rocket boost when holding throttle on GO!
          p.boostActive = true;
          p.boostTimer = 1.15;
          p.vx += Math.sin(p.yaw) * 18;
          p.vz += Math.cos(p.yaw) * 18;
          this.shake = Math.max(this.shake, 0.52);
          this.flashAlpha = 0.24;
          SoundManager.playBoost();
          this.countdownEl.textContent = 'PERFECT!';
          this.showCallout('PERFECT LAUNCH! +BOOST', 1.4);
        } else {
          this.countdownEl.textContent = 'GO!';
        }
        SoundManager.playCountdown(true);
        setTimeout(() => { this.countdownEl.textContent = ''; }, 750);
      }
    }

    if (this.phase === 'slowmo') {
      const slowDt = dt * 0.28;
      this.slowMoTimer -= dt;
      this.fwPulseTimer -= dt;
      if (this.fwPulseTimer <= 0) {
        this.fwPulseTimer = 0.28;
        const g = this.world.raceWaypoints[0];
        this.fxPlus?.burstFireworks(g.x + (Math.random() - 0.5) * 26, (g.y || 0) + 12 + Math.random() * 8, g.z + (Math.random() - 0.5) * 18, 46);
        this.fxPlus?.burstFireworks(p.x + (Math.random() - 0.5) * 14, (p.y || 0) + 9 + Math.random() * 6, p.z + (Math.random() - 0.5) * 14, 34);
      }
      p.x += p.vx * slowDt;
      p.z += p.vz * slowDt;
      const winY = this.isFullBridgeActive() ? sampleBridgeHeight(p.x, p.z).y : 0;
      p.y = winY;
      this.playerModel.root.position.set(p.x, winY, p.z);
      this.fxPlus?.update(dt, this.rainEnabled);
      // Hero slow-mo victory crane orbit camera!
      const ang = p.yaw + 0.55 + (1.25 - this.slowMoTimer) * 1.15;
      this.camera.position.set(p.x + Math.sin(ang) * 7.6, winY + 2.55, p.z + Math.cos(ang) * 7.6);
      this.camera.lookAt(p.x, winY + 0.9, p.z);
      this.updateHUD(dt);
      this.postFX.render();
      if (this.slowMoTimer <= 0 && this.pendingResults) {
        this.finalizeRaceResults(this.pendingResults.entries, this.pendingResults.myRank);
      }
      return;
    }

    if (this.phase === 'playing') {
      if (this.mode === 'race') this.raceElapsedMs += dt * 1000;
      const input = this.readInput();
      if (p.boostActive && this.hasPerk('twin_nos')) {
        p.boostCharge = Math.min(100, p.boostCharge + 10 * dt);
      } else if (this.hasPerk('twin_nos')) {
        p.boostCharge = Math.min(100, p.boostCharge + 8 * dt);
      }
      const curBiome = BIOMES[this.biomeIndex] || BIOMES[0];
      const onFullBridge = this.isFullBridgeActive();
      DrivingPhysics3D.step(dt, p, input, this.playerDef.stats, this.world.colliders, {
        gripMult: curBiome.gripMult || 1.0,
        openCoast: curBiome.id === 'city' || curBiome.id === 'sea',
        bridgeConstrain: onFullBridge ? constrainToBridge : null,
        onBoost: () => {
          if (MISSION_DEFS[this.missionIdx % MISSION_DEFS.length].id === 'nitro_3') this.missionProg++;
          if (this.hasPerk('twin_nos')) p.boostTimer *= 1.45;
          SoundManager.playBoost();
          this.shake = Math.max(this.shake, 0.35);
          this.showCallout('NITRO!', 0.9);
        },
        onHit: (intensity) => {
          if (intensity > 0.32) {
            this.lapClean = false;
            this.missionCleanSec = 0;
            if (MISSION_DEFS[this.missionIdx % MISSION_DEFS.length].id === 'clean_18') this.missionProg = 0;
          }
          if (this.hasPerk('armor')) {
            p.vx *= 1.08;
            p.vz *= 1.08;
          }
          SoundManager.playBump(intensity);
          this.shake = Math.max(this.shake, intensity * (this.hasPerk('armor') ? 0.3 : 0.65));
          this.driftSparks?.emitSparks(p.x, p.z, -Math.sin(p.yaw), -Math.cos(p.yaw), Math.round(10 + intensity * 14), (p.y || 0) + 0.55);
        }
      });

      // Persistent twin tire skidmarks directly on the active road/bridge deck!
      const underOpt = ACCESSORY_OPTIONS.underglow.find((u) => u.id === this.custom.underglow);
      const layingRubber = (p.isDrifting || (input.throttle < 0 && p.forwardSpeed > 18)) && p.speed > 10;
      const bNow = onFullBridge ? sampleBridgeHeight(p.x, p.z) : null;
      p.y = bNow ? bNow.y : 0;
      this.driftSparks?.recordTireMarks(p.x, p.z, p.yaw, layingRubber, p.isDrifting ? (underOpt?.color ?? null) : null, p.y);

      if (p.isDrifting) {
        const dPts = p.speed * dt * (this.hasPerk('drift_pro') ? 3.0 : 2.2);
        this.driftScore += dPts;
        this.addReward(dPts * 0.15, dPts * 0.08);
        if (Math.random() < 0.55) {
          const rx = p.x - Math.sin(p.yaw) * 1.9 + Math.cos(p.yaw) * 0.9;
          const rz = p.z - Math.cos(p.yaw) * 1.9 - Math.sin(p.yaw) * 0.9;
          const lx = p.x - Math.sin(p.yaw) * 1.9 - Math.cos(p.yaw) * 0.9;
          const lz = p.z - Math.cos(p.yaw) * 1.9 + Math.sin(p.yaw) * 0.9;
          this.spawnSmoke(rx, rz, 0.9, p.y);
          this.spawnSmoke(lx, lz, 0.9, p.y);
        }
      }

      // Sync 3D car model position + smooth Sky-Bridge slope pitch!
      const bridgePitch = bNow ? -Math.atan(bNow.slope) : 0;
      const m = this.playerModel;
      m.root.position.set(p.x, p.y, p.z);
      m.root.rotation.y = p.yaw;
      m.bodyTilt.rotation.z = -p.roll; // realistic outward lean in corners
      m.bodyTilt.rotation.x = p.pitch + bridgePitch;
      m.wheels.fl.pivot.rotation.y = -p.steerAngle;
      m.wheels.fr.pivot.rotation.y = -p.steerAngle;
      m.wheels.fl.spin.rotation.x = p.wheelSpin;
      m.wheels.fr.spin.rotation.x = p.wheelSpin;
      m.wheels.rl.spin.rotation.x = p.wheelSpin;
      m.wheels.rr.spin.rotation.x = p.wheelSpin;

      // Exhaust backfire pop & tactile mechanical shift-kick impulse!
      const curGear = SoundManager.getGearFromRatio(p.speed / 82);
      if (curGear !== this.lastGear && p.speed > 18) {
        this.shiftKick = curGear > this.lastGear ? 0.036 : -0.028;
      }
      if ((this.lastThrottle > 0 && input.throttle <= 0 && p.speed > 34) || (curGear < this.lastGear && p.speed > 26)) {
        this.backfireTimer = 0.16;
        SoundManager.playBackfire();
      }
      this.shiftKick *= Math.exp(-12 * dt);
      this.lastGear = curGear;
      this.lastThrottle = input.throttle;
      if (this.backfireTimer > 0) this.backfireTimer -= dt;

      // Active DRS Rear Wing (flat above 220 km/h / NOS, upright air-brake when braking!)
      if (m.wingBlade) {
        const kmhNow = p.speed * 3.6;
        const targetWing = input.throttle < 0 && p.forwardSpeed > 20
          ? 0.52
          : (kmhNow > 220 || p.boostActive)
            ? -0.06
            : 0.09;
        m.wingBlade.rotation.x += (targetWing - m.wingBlade.rotation.x) * Math.min(1, dt * 10);
      }

      // Cherry-red glowing cross-drilled brake rotors under hard braking!
      const hardBrake = input.throttle < 0 && p.forwardSpeed > 18;
      this.brakeHeat = Math.max(0, Math.min(1, this.brakeHeat + (hardBrake ? dt * 2.8 : -dt * 0.65)));
      if (m.rotors) {
        for (const rm of m.rotors) rm.emissiveIntensity = this.brakeHeat * 2.5;
      }

      // Slipstream Drafting behind a rival car (free NOS charge + pull boost!)
      if (this.slipstreamCooldown > 0) this.slipstreamCooldown -= dt;
      if (this.mode === 'race' && p.speed > 24) {
        const fwdX = Math.sin(p.yaw);
        const fwdZ = Math.cos(p.yaw);
        const rX = Math.cos(p.yaw);
        const rZ = -Math.sin(p.yaw);
        let drafting = false;
        for (const r of this.rivals) {
          const dx = r.x - p.x;
          const dz = r.z - p.z;
          const fwdDist = dx * fwdX + dz * fwdZ;
          const latDist = Math.abs(dx * rX + dz * rZ);
          if (fwdDist > 4 && fwdDist < 28 && latDist < 4.2) {
            drafting = true;
            break;
          }
        }
        if (drafting) {
          p.boostCharge = Math.min(100, p.boostCharge + 24 * dt);
          p.vx += fwdX * 10 * dt;
          p.vz += fwdZ * 10 * dt;
          this.draftWindow = 3.0;
          if (this.slipstreamCooldown <= 0) {
            this.slipstreamCooldown = 2.0;
            this.showCallout('SLIPSTREAM! +NOS', 0.9);
          }
        }
        this.lastDrafting = drafting;
        if (this.draftWindow > 0) this.draftWindow -= dt;
      }

      // Live Overtake & Draft-Pass Streak rewards!
      if (this.overtakeCooldown > 0) this.overtakeCooldown -= dt;
      if (this.mode === 'race' && this.raceElapsedMs > 2500) {
        const curPos = this.getPlayerPosition();
        if (curPos < this.prevRacePos && this.overtakeCooldown <= 0) {
          this.overtakeCooldown = 1.8;
          const isDraftPass = this.draftWindow > 0;
          const reward = isDraftPass ? 350 : 250;
          if (MISSION_DEFS[this.missionIdx % MISSION_DEFS.length].id === 'overtake_2') this.missionProg++;
          this.addReward(reward, isDraftPass ? 160 : 110);
          SoundManager.playNearMiss();
          this.showCallout(isDraftPass ? `DRAFT PASS! +$${reward}` : `OVERTAKE! +$${reward}`, 1.25);
        }
        this.prevRacePos = curPos;
      }

      // Record & replay holographic Ghost Car of your best lap!
      if (this.mode === 'race' && this.ghostSystem) {
        const lapMs = this.raceElapsedMs - this.lapStartMs;
        this.ghostSystem.record(dt, lapMs, p.x, p.z, p.yaw, p.y || 0);
        this.ghostSystem.updateReplay(lapMs, true);
      } else {
        this.ghostSystem?.updateReplay(0, false);
      }

      // Wet-road rooster-tail water spray in Night/Rain mode
      if (this.rainEnabled && p.speed > 18) {
        this.fxPlus?.emitWaterSpray(p.x, p.z, p.yaw, p.speed, p.y || 0);
      }

      // Brake light flare & nitro/backfire flames
      const braking = input.throttle < 0 || p.isDrifting;
      m.tailMat.color.setHex(braking ? 0xff4d6d : 0xd91032);
      if (m.tailGlowMat) m.tailGlowMat.opacity = braking ? 0.92 : 0.42;
      const showFlame = p.boostActive || this.backfireTimer > 0;
      for (const fl of m.flames) {
        fl.visible = showFlame;
        if (showFlame) fl.scale.y = p.boostActive ? 0.85 + Math.random() * 0.8 : 0.45 + Math.random() * 0.35;
      }

      // Engine + tire audio
      SoundManager.updateContinuous(p.speed / 82, p.isDrifting, p.boostActive);

      this.checkPlayerRaceProgress(dt);
      this.updateMission(dt);
    }

    if (this.phase !== 'paused') {
      this.driftSparks?.update(dt);
      const lightning = this.fxPlus ? this.fxPlus.update(dt, this.rainEnabled) : 0;
      const baseAmb = (TIME_PRESETS[this.timeKey] || TIME_PRESETS.sunset).ambientIntensity;
      this.world.ambientLight.intensity = baseAmb + lightning * 1.45;
      this.updateTraffic(dt);
      updateSoaringBirds(this.birds, dt, tSec, this.timeKey !== 'night');
      updatePedestrians(this.pedestrians, dt, tSec);
      // Lightweight pedestrian dodge reaction when player car drives close!
      if (this.phase === 'playing' && this.pedestrians) {
        for (const ped of this.pedestrians) {
          const pdx = ped.x - p.x;
          const pdz = ped.z - p.z;
          const pdist = Math.hypot(pdx, pdz);
          if (pdist < 3.4) {
            const nx = pdx / (pdist || 0.001);
            ped.x += (nx >= 0 ? 1 : -1) * 1.8 * dt;
            ped.group.position.x = ped.x;
          }
        }
      }
      if (this.biomeFX?.aurora) {
        this.biomeFX.aurora.position.x = -100 + Math.sin(tSec * 0.25) * 40;
      }
      this.updatePoliceAndTraps(dt, tSec);
      this.updateCrossGameSystems(dt, tSec);
      updateRainSystem(this.rainLines, dt, carPos, p.speed);
      this.updateRivals(dt);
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
        sp.mesh.scale.setScalar(1.4 + (1 - a) * 3.6);
        sp.mesh.material.opacity = a * 0.44;
      }
    }

    // Dynamic 3D Camera (Vice City chase / wide / hood!)
    this.updateCamera(dt);
    this.updateRivalBadges();
    this.updateHUD(dt);
    this.postFX.render();

    // Live Rear-View Mirror inset rendered straight to top-center WebGL scissor box (zero stall!)
    const showMirror = this.phase === 'playing' && this.mode === 'race';
    if (this.mirrorFrameEl) this.mirrorFrameEl.classList.toggle('hidden', !showMirror);
    if (showMirror && this.mirrorCam) {
      const mw = 220;
      const mh = 50;
      const mx = Math.round((window.innerWidth - mw) * 0.5);
      const my = window.innerHeight - 14 - mh;
      const bx = -Math.sin(p.yaw);
      const bz = -Math.cos(p.yaw);
      this.mirrorCam.position.set(p.x + bx * 1.4, p.y + 2.05, p.z + bz * 1.4);
      this.mirrorCam.lookAt(p.x + bx * 40, p.y + 1.45, p.z + bz * 40);
      this.renderer.setScissorTest(true);
      this.renderer.setViewport(mx, my, mw, mh);
      this.renderer.setScissor(mx, my, mw, mh);
      this.renderer.render(this.scene, this.mirrorCam);
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
    }
  }

  updateCamera(dt) {
    const p = this.playerState;
    const mode = CAMERA_MODES[this.cameraModeIdx];
    const fwdX = Math.sin(p.yaw);
    const fwdZ = Math.cos(p.yaw);

    // Natural human-eye camera FOV (52° base — eliminates warped 2000s fisheye distortion!)
    const targetFov = mode === 'HOOD'
      ? 58 + (p.boostActive ? 8 : p.speed * 0.1)
      : 52 + (p.boostActive ? 10 : p.speed * 0.12);
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
    this.camera.updateProjectionMatrix();

    // Toggle first-person 3D Cockpit rig & update live dash instruments!
    const inCockpit = this.phase === 'playing' && CAMERA_MODES[this.cameraModeIdx] === 'COCKPIT';
    if (this.cockpit?.group) {
      this.cockpit.group.visible = inCockpit;
      if (inCockpit) {
        this.cockpit.wheelPivot.rotation.z = p.steerAngle * 3.8;
        const ratio = p.speed / 82;
        const gear = SoundManager.getGearFromRatio(ratio);
        const gearSpan = 1 / 4.5;
        const rpmProg = Math.max(0.08, Math.min(1, (ratio - (gear - 1) * gearSpan) / gearSpan));
        this.cockpit.updateDash(performance.now() * 0.001, Math.round(p.speed * 3.6), gear, rpmProg, p.boostActive);
      }
    }

    if (mode === 'COCKPIT') {
      // Driver's eyes anchored precisely behind the steering wheel with real head-nod, rumble & lean!
      const rightX = Math.cos(p.yaw);
      const rightZ = -Math.sin(p.yaw);
      const vib = p.speed > 12 ? (Math.random() - 0.5) * Math.min(0.012, p.speed * 0.00018) : 0;
      const headPitch = p.pitch * 0.65 + this.shiftKick;
      const eyeX = p.x - rightX * 0.34 + fwdX * 0.18;
      const eyeZ = p.z - rightZ * 0.34 + fwdZ * 0.18;
      const eyeY = p.y + 1.15 + vib;
      this.camera.position.set(eyeX, eyeY, eyeZ);
      this.camera.lookAt(eyeX + fwdX * 42, eyeY - 0.08 - headPitch * 4.5, eyeZ + fwdZ * 42);
      this.camera.rotateZ((p.steerAngle || 0) * Math.min(1, p.speed / 50) * 0.085);
    } else if (mode === 'HOOD') {
      this.camera.position.set(p.x + fwdX * 0.65, p.y + 1.48, p.z + fwdZ * 0.65);
      this.camera.lookAt(p.x + fwdX * 40, p.y + 1.35, p.z + fwdZ * 40);
    } else if (mode === 'AERIAL') {
      // Impressive wide-angle aerial showcase framing Bandra-Worli Sea Link, Arabian Sea & Mumbai skyline!
      const desiredX = p.x - fwdX * 72 + 46;
      const desiredY = p.y + 48;
      const desiredZ = p.z - fwdZ * 72;
      const follow = Math.min(1, dt * 3.5);
      this.camPos.x += (desiredX - this.camPos.x) * follow;
      this.camPos.y += (desiredY - this.camPos.y) * follow;
      this.camPos.z += (desiredZ - this.camPos.z) * follow;
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(p.x * 0.65 - 120, p.y + 10, p.z * 0.75);
    } else {
      const backDist = mode === 'WIDE' ? 12.2 : 8.6;
      const height = p.y + (mode === 'WIDE' ? 5.2 : 3.2);
      const rightX = Math.cos(p.yaw);
      const rightZ = -Math.sin(p.yaw);
      // Dynamic G-force drift camera swing (frames car's 3/4 rear angle mid-slide!)
      const driftTarget = p.isDrifting ? Math.max(-2.1, Math.min(2.1, -p.slipAngle * 2.2)) : 0;
      this.camDriftSide += (driftTarget - this.camDriftSide) * Math.min(1, dt * 4.5);
      const desiredX = p.x - fwdX * backDist + rightX * this.camDriftSide;
      const desiredZ = p.z - fwdZ * backDist + rightZ * this.camDriftSide;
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
      this.camera.lookAt(this.camLook.x, p.y + 1.35, this.camLook.z);

      // Subtle G-force horizon bank in high-speed corners!
      const bankTarget = Math.max(-0.052, Math.min(0.052, (p.steerAngle || 0) * Math.min(1, p.speed / 55) * 0.14));
      this.camBank += (bankTarget - this.camBank) * Math.min(1, dt * 6);
      this.camera.rotateZ(this.camBank);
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

    // Real human peripheral tunnel-vision darkening above 165 KM/H!
    if (this.tunnelEl) {
      const tAlpha = Math.max(0, Math.min(0.85, (kmh - 165) / 150));
      this.tunnelEl.style.opacity = tAlpha.toFixed(2);
    }

    // Curved NFS RPM Arc Tachometer + Speed Lines!
    const gearSpan = 1 / 4.5;
    const gearProg = Math.min(1, ((ratio - (gear - 1) * gearSpan) / gearSpan));
    this.drawTachometer(gearProg, p.boostActive);
    this.drawSpeedLines(ratio, p.boostActive);

    const navArrow = this.hudEl.querySelector('#hud-nav-arrow');
    if (this.mode === 'race') {
      const pos = this.playerPosCached || this.getPlayerPosition();
      const ord = pos === 1 ? '1ST' : pos === 2 ? '2ND' : pos === 3 ? '3RD' : `${pos}TH`;
      const total = this.rivals.length + 1;
      const bossTag = this.bossMode ? ` · BOSS DUEL` : '';
      this.hudEl.querySelector('#hud-pos').textContent = `${ord}/${total}`;
      this.hudEl.querySelector('#hud-lap').textContent = `LAP ${Math.min(p.lap, this.raceTotalLaps)}/${this.raceTotalLaps}  ·  ${formatTime(this.raceElapsedMs)}${bossTag}`;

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

    // ─── BEAUTIFUL ROTATING CIRCULAR GPS NAVIGATION RADAR (PLAYER ALWAYS POINTS UP!) ───
    const ctx = this.minimapCtx;
    const w = 176;
    const h = 176;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const rad = w * 0.5 - 2;
    const scale = 0.24; // meters -> radar pixels (shows ~360m ahead clearly!)
    const biome = BIOMES[this.biomeIndex] || BIOMES[0];

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.clip();

    // Rich dark GPS map base background
    ctx.fillStyle = biome.mapBg;
    ctx.fillRect(0, 0, w, h);

    // Transform world coords relative to player, rotating so car forward (+sin yaw, +cos yaw) points UP (-Y)!
    ctx.save();
    ctx.translate(cx, cy + 12);
    ctx.rotate(p.yaw - Math.PI);
    ctx.translate(-p.x * scale, -p.z * scale);

    // Ocean & beach coastline strip
    ctx.fillStyle = biome.id === 'ice' ? '#2c6896' : '#0d5685';
    // Clean Open-Ocean Bridge Radar (or road grid for nature biomes!)
    if (this.isFullBridgeActive()) {
      ctx.fillStyle = biome.mapBg;
      ctx.fillRect(-700 * scale, -700 * scale, 1400 * scale, 1400 * scale);
      // Distant bay islands on radar
      ctx.fillStyle = 'rgba(72, 106, 98, 0.42)';
      ctx.beginPath(); ctx.ellipse(-760 * scale, -20 * scale, 290 * scale, 560 * scale, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-10 * scale, -830 * scale, 560 * scale, 220 * scale, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(520 * scale, 125 * scale, 62 * scale, 72 * scale, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = biome.id === 'ice' ? '#6faed9' : biome.id === 'hill' ? '#1c6d8a' : '#0a4a75';
      ctx.fillRect((OCEAN_X + 100) * scale, -600 * scale, 400 * scale, 1200 * scale);
      ctx.fillStyle = biome.id === 'ice' ? '#a7d8f5' : biome.id === 'hill' ? '#589e4e' : '#c9a675';
      ctx.fillRect(OCEAN_X * scale, -600 * scale, 102 * scale, 1200 * scale);

      // Subtle block building footprints on flat maps
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      for (const c of this.world.colliders) {
        if (c.maxX - c.minX > 120) continue;
        ctx.fillRect(c.minX * scale, c.minZ * scale, (c.maxX - c.minX) * scale, (c.maxZ - c.minZ) * scale);
      }

      // Crisp flat road grid
      ctx.strokeStyle = biome.mapRoad;
      ctx.lineWidth = 6.5;
      for (const rx of this.world.roadXs) {
        ctx.beginPath();
        ctx.moveTo(rx * scale, -440 * scale);
        ctx.lineTo(rx * scale, 440 * scale);
        ctx.stroke();
      }
      for (const rz of this.world.roadZs) {
        ctx.beginPath();
        ctx.moveTo(-320 * scale, rz * scale);
        ctx.lineTo(222 * scale, rz * scale);
        ctx.stroke();
      }
    }

    // Draw elevated Sky-Bridge deck outline cleanly right on GPS radar!
    if (this.isFullBridgeActive() && this.world.raceTrackFX?.curve) {
      const bPts = this.world.raceTrackFX.curve.getPoints(120);
      ctx.save();
      ctx.strokeStyle = 'rgba(205,216,232,0.75)';
      ctx.lineWidth = 10;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      bPts.forEach((pt, i) => {
        if (i === 0) ctx.moveTo(pt.x * scale, pt.z * scale);
        else ctx.lineTo(pt.x * scale, pt.z * scale);
      });
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // Glowing GPS route ribbon & pulsing active checkpoint ring
    if (this.mode === 'race') {
      if (this.world.raceTrackFX && this.world.raceTrackFX.curve) {
        const pts = this.world.raceTrackFX.curve.getPoints(120);
        ctx.save();
        ctx.strokeStyle = biome.mapAccent;
        ctx.shadowColor = biome.mapAccent;
        ctx.shadowBlur = 8;
        ctx.lineWidth = 4;
        ctx.beginPath();
        pts.forEach((pt, i) => {
          const mx = pt.x * scale;
          const mz = pt.z * scale;
          if (i === 0) ctx.moveTo(mx, mz);
          else ctx.lineTo(mx, mz);
        });
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
      const wp = this.world.raceWaypoints[p.nextGate];
      const pulseR = 6 + Math.sin(performance.now() * 0.008) * 2.5;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(wp.x * scale, wp.z * scale, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(wp.x * scale, wp.z * scale, 4, 0, Math.PI * 2);
      ctx.fill();

      for (const r of this.rivals) {
        ctx.fillStyle = r.isBoss ? '#ff2ea6' : r.def.glowColor;
        ctx.beginPath();
        ctx.arc(r.x * scale, r.z * scale, r.isBoss ? 5 : 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Police interceptors pulsing red/blue on GPS!
    const blinkRed = Math.sin(performance.now() * 0.016) > 0;
    for (const c of this.cops) {
      ctx.fillStyle = c.chasing ? (blinkRed ? '#ff2442' : '#1e8cff') : 'rgba(130,185,255,0.75)';
      ctx.beginPath();
      ctx.arc(c.x * scale, c.z * scale, c.chasing ? 4.8 : 3.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // PUBG Blue Zone storm ring on radar
    if (this.blueZone.active) {
      ctx.strokeStyle = '#00a2ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(this.blueZone.cx * scale, this.blueZone.cz * scale, this.blueZone.radius * scale, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Traffic blips
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (const t of this.traffic) {
      ctx.fillRect(t.x * scale - 1.5, t.z * scale - 1.5, 3, 3);
    }

    ctx.restore(); // end rotating world

    // Subtle radar sweep cone & center player chevron pointing straight UP!
    const coneGrad = ctx.createRadialGradient(cx, cy + 12, 4, cx, cy + 12, 68);
    coneGrad.addColorStop(0, 'rgba(0,240,255,0.22)');
    coneGrad.addColorStop(1, 'rgba(0,240,255,0)');
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 12);
    ctx.arc(cx, cy + 12, 68, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#00f0ff';
    ctx.strokeStyle = '#071222';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 3);
    ctx.lineTo(cx + 6.5, cy + 18);
    ctx.lineTo(cx, cy + 14.5);
    ctx.lineTo(cx - 6.5, cy + 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Orbiting North ('N') compass marker around radar rim!
    const nAng = p.yaw - Math.PI;
    const nx = cx + Math.sin(nAng) * (rad - 11);
    const ny = cy - Math.cos(nAng) * (rad - 11);
    ctx.fillStyle = '#ffd166';
    ctx.font = '900 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny);

    ctx.restore(); // end circular clip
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
