import * as THREE from 'three';
import {
  CARS,
  PAINT_SWATCHES,
  ACCESSORY_OPTIONS,
  UPGRADE_CATEGORIES,
  DEFAULT_UPGRADES,
  applyUpgradesToStats,
  SPECIAL_PERKS,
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
import { MobileControls } from './MobileControls.js';
import { CrazyGamesSDK } from './CrazyGamesSDK.js';
import { getCarEnvMap } from './EnvMap.js';
import { IntroCutscene } from './IntroCutscene.js';
import {
  MISSIONS,
  CHAMPIONSHIP_POINTS,
  getMissionById,
  loadMissionProgress,
  getPlayerLevelInfo,
  isMissionUnlocked,
  evaluateMissionResult,
  recordMissionResult
} from './MissionSystem.js';
import { PalmRadio, RADIO_STATIONS, formatTrackTime } from './PalmRadio.js';
import { ICON } from './Icons.js';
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
  buildPowerUps,
  spawnEmpWave
} from './CrossGameFX.js';

const CAMERA_MODES = ['CHASE', 'WIDE', 'COCKPIT', 'HOOD', 'AERIAL'];
const TIME_KEYS = ['sunset', 'night', 'day'];
const BOSS_DEFS = [
  { name: 'VIPER', speedMult: 0.96 },
  { name: 'PHANTOM', speedMult: 1.0 },
  { name: 'APEX KING', speedMult: 1.04 }
];
const RIVAL_DRIVER_NAMES = ['ROHAN', 'KABIR', 'ZARA', 'ARJUN', 'VIKRAM', 'MIRA', 'DEV', 'AARAV'];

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

    // Initialize Three.js WebGL renderer (smart DPR cap per device tier + fast crisp PCF shadows)
    const isPhone = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '') || window.innerWidth < 720;
    this.isPhone = isPhone;
    this.renderer = new THREE.WebGLRenderer({ antialias: !isPhone, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isPhone ? 1.25 : 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.86;
    this.renderer.domElement.className = 'three-canvas';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.environment = getCarEnvMap(this.renderer, this.timeKey);
    this.camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.4, 2800);
    this.postFX = createPostFX2026(this.renderer, this.scene, this.camera);
    this.shiftKick = 0;
    // Automatic Adaptive Quality Governor: turns off #7 (volumetric beams), #8 (planar reflection),
    // and #10 (background motion blur) smoothly whenever FPS drops on phones/slow devices!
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
    const srKey = new THREE.PointLight(0xe8f1ff, 3.2, 22, 1.6);
    srKey.position.set(5.6, 5.8, 6.2);
    const srRim = new THREE.PointLight(0x6ab4ff, 2.6, 22, 1.6);
    srRim.position.set(-6.0, 4.2, -5.2);
    const srFill = new THREE.PointLight(0xc2d8ff, 1.8, 20, 1.6);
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

    // ─── Cross-Game Fusion: PUBG Blue Zone, Power-Ups, EMP & Combo ───
    this.blueZone = buildBlueZone(this.scene);
    this.powerUps = buildPowerUps(this.scene);
    this.empWaves = [];
    this.stuntCombo = 1;
    this.stuntComboTimer = 0;
    this.takedowns = 0;

    // Driver profile
    this.playerName = CrazyGamesSDK.getItem('vice_driver_name') || `DRIVER ${Math.floor(10 + Math.random() * 89)}`;
    this.missionProgress = loadMissionProgress();
    this.activeMission = null;
    this.missionCollisions = 0;
    this.missionCollisionCooldown = 0;
    this.missionIntegrity = 100;
    this.missionTimerRemaining = 0;
    this.missionTokens = [];
    this.missionTokensCollected = 0;
    this.missionTraffic = [];
    this.missionPropsGroup = new THREE.Group();
    this.scene.add(this.missionPropsGroup);
    this.championshipState = null;

    // Build crisp HTML/CSS Showroom Menu + In-Game HUD
    this.buildUI();
    this.bindEvents();

    // Respect CrazyGames platform audio mute setting
    CrazyGamesSDK.onMuteChange((muted) => {
      SoundManager.setMuted(muted);
      const mb = this.hudEl?.querySelector('#btn-hud-mute');
      if (mb) mb.innerHTML = muted ? ICON.volumeOff(15) : ICON.volumeOn(15);
      const ab = this.menuEl?.querySelector('#btn-audio');
      if (ab) ab.innerHTML = muted ? ICON.volumeOff(15) : ICON.volumeOn(15);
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
    const upgraded = applyUpgradesToStats(base.stats, base.ratings, this.owned?.upgrades, tuneObj.mult);
    this.playerDef = { ...base, stats: upgraded.stats, ratings: upgraded.ratings };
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
    const otherIdx = (this.carIndex + 1) % CARS.length;
    const rivalColors = [0xf2b705, 0x0f75d6, 0xe6e9ef, 0x1a1e26, 0x1d8a4b];
    for (let i = 0; i < 5; i++) {
      const base = CARS[(i % 2 === 0 ? otherIdx : this.carIndex) % CARS.length];
      const def = base.style === 'redwing'
        ? { ...base, primaryColor: rivalColors[i % rivalColors.length], paintId: 'rival' }
        : base;
      const model = buildCarModel3D(def, { isPlayer: false });
      this.scene.add(model.root);
      this.rivals.push({
        def,
        model,
        x: 204 + (i % 2) * 8,
        z: -250 - i * 10,
        yaw: 0,
        speed: 0,
        maxSpeed: 39 + i * 2.1,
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
          r.label = RIVAL_DRIVER_NAMES[i % RIVAL_DRIVER_NAMES.length];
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
    this.playerState.y = this.isFullBridgeActive() ? sampleBridgeHeight(this.playerState.x, this.playerState.z).y : 0;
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
    PalmRadio.applyContext({ phase: 'playing', mode: this.mode, timeKey: this.timeKey, missionType: this.activeMission?.type });
    SoundManager.startMusic();
    CrazyGamesSDK.gameplayStart();
    this.mobileControls?.tryLockLandscape();
    this.playerState.gearMode = 'D';
    this.playerState.reverseHoldTimer = 0;
    this.playerState.yawVel = 0;
    this.playerState.smoothSteer = 0;
    this.playerState.smoothThrottle = 0;
    this.playerState.smoothBrake = 0;
    this.playerState.driftBlend = 0;
    this.resetPlayerAtStart();
    this.menuEl.classList.add('hidden');
    this.hudEl.classList.add('hidden');
    this.pauseEl.classList.add('hidden');
    this.mobileControls?.setVisible(false);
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
        this.mobileControls?.setVisible(true);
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
    PalmRadio.setDialogueDucking(false);
    PalmRadio.applyContext({ phase: 'menu', mode: this.mode, timeKey: this.timeKey, missionType: null });
    CrazyGamesSDK.gameplayStop();
    this.phase = 'menu';
    this.slowMoTimer = 0;
    this.pendingResults = null;
    this.hideRivalBadges();
    this.mobileControls?.setVisible(false);
    this.mobileControls?.clearInputs();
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
      this.mobileControls?.clearInputs();
      this.mirrorFrameEl?.classList.add('hidden');
      SoundManager.silenceContinuous();
      CrazyGamesSDK.gameplayStop();
      this.pauseEl.classList.remove('hidden');
    } else if (this.phase === 'paused') {
      this.phase = this.prevPhase || 'playing';
      CrazyGamesSDK.gameplayStart();
      this.pauseEl.classList.add('hidden');
      this.mobileControls?.setVisible(true);
    }
  }

  showCallout(text, duration = 1.4) {
    this.calloutEl.textContent = text;
    this.calloutEl.style.opacity = '1';
    this.calloutTimer = duration;
    // Duck music gently during important mission instructions / longer callouts
    if (duration >= 1.6) {
      PalmRadio.setDialogueDucking(true);
      clearTimeout(this._duckCalloutTimer);
      this._duckCalloutTimer = setTimeout(() => {
        if (this.missionsEl?.classList.contains('hidden')) {
          PalmRadio.setDialogueDucking(false);
        }
      }, Math.round(duration * 1000));
    }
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
      items: ['spoiler:stock', 'spoiler:none', 'rims:factory', 'rims:silver', 'calipers:factory', 'paintFinish:metallic', 'underglow:off', 'tint:clear', 'headlights:white', 'flames:blue', 'tune:stock'],
      perks: [],
      upgrades: { ...DEFAULT_UPGRADES }
    };
    try {
      const raw = CrazyGamesSDK.getItem('vice_owned_v1');
      if (!raw) return defaults;
      const p = JSON.parse(raw);
      return {
        cars: [...new Set([...starterCars, ...(p.cars || [])])],
        items: [...new Set([...defaults.items, ...(p.items || [])])],
        perks: [...new Set(p.perks || [])],
        upgrades: { ...DEFAULT_UPGRADES, ...(p.upgrades || {}) }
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
    this.refreshGarageHeader();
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
    if (w) w.innerHTML = `<span class="vc-w-cash">$${this.cash.toLocaleString()}</span><span class="vc-w-sep"></span><span class="vc-w-rep">${ICON.star(12)} ${this.rep.toLocaleString()}</span>`;
    const gw = this.garageEl?.querySelector('#garage-wallet');
    if (gw) gw.innerHTML = `<span class="vc-w-cash">$${this.cash.toLocaleString()}</span><span class="vc-w-sep"></span><span class="vc-w-rep">${ICON.star(12)} ${this.rep.toLocaleString()}</span>`;
  }

  cycleCamera() {
    this.cameraModeIdx = (this.cameraModeIdx + 1) % CAMERA_MODES.length;
    this.showCallout(`CAMERA: ${CAMERA_MODES[this.cameraModeIdx]}`, 1.1);
  }

  buildUI() {
    // 1. Reference-Matched AAA Showroom Menu (Left Graphite Sidebar + Profile Pill + Bottom Carousel Dock)
    const initChar = String(this.playerName || 'P').trim().charAt(0).toUpperCase() || 'P';
    this.menuEl = document.createElement('div');
    this.menuEl.className = 'vc-menu';
    this.menuEl.innerHTML = `
      <aside class="vc-sidebar" aria-label="Main navigation">
        <div class="vc-sb-brand">
          <span class="vc-sb-slashes"><i></i><i></i></span>
          <div class="vc-sb-mark"><b>PALM CITY</b><em>DRIFT</em></div>
        </div>
        <nav class="vc-sb-nav">
          <button class="vc-sb-item active" id="sb-home" title="Home">${ICON.home(17)}<span>Home</span></button>
          <button class="vc-sb-item" id="sb-missions" title="Missions">${ICON.missions(17)}<span>Missions</span></button>
          <button class="vc-sb-item" id="sb-garage" title="Garage">${ICON.car(17)}<span>Garage</span></button>
          <button class="vc-sb-item" id="sb-settings" title="Controls & Settings">${ICON.settings(17)}<span>Settings</span></button>
        </nav>
        <div class="vc-sb-foot">
          <div class="vc-sb-skyline" aria-hidden="true"></div>
          <div class="vc-sb-tagline">DRIVE · EXPLORE · UNLOCK</div>
        </div>
      </aside>

      <div class="vc-main-shell">
        <div class="vc-menu-top">
          <div class="vc-hero-brand">
            <div class="vc-hero-wordmark"><span>PALM CITY</span><em>DRIFT</em></div>
            <div class="vc-hero-sub">Feel the freedom. Race without limits.</div>
          </div>

          <div class="vc-top-right-stack">
            <div class="vc-profile-pill">
              <div class="vc-avatar" id="menu-avatar">${initChar}</div>
              <div class="vc-prof-meta">
                <input
                  type="text"
                  class="vc-driver-input"
                  id="input-driver-name"
                  maxlength="14"
                  placeholder="DRIVER NAME"
                  aria-label="Driver name"
                  value="${String(this.playerName || '').replace(/"/g, '&quot;')}"
                />
                <div class="vc-prof-lvrow">
                  <span id="menu-lvl-pill">LV. 1</span>
                  <div class="vc-xp-bar"><div class="vc-xp-fill" id="menu-xp-fill" style="width:12%"></div></div>
                </div>
              </div>
              <span class="vc-prof-div"></span>
              <div class="vc-wallet-clean" id="menu-wallet"><span class="vc-w-cash">$${this.cash.toLocaleString()}</span><span class="vc-w-sep"></span><span class="vc-w-rep">${ICON.star(12)} ${this.rep.toLocaleString()}</span></div>
              <button class="vc-icon-sq" id="btn-audio" title="Toggle Audio">${this.prefs.muted ? ICON.volumeOff(15) : ICON.volumeOn(15)}</button>
              <button class="vc-icon-sq" id="btn-help" title="Controls & Help">${ICON.settings(15)}</button>
            </div>

            <div class="vc-sky-tabs" role="group" aria-label="Time of day">
              <button class="vc-sky-tab" id="btn-tod-day">${ICON.sun(14)}<span>DAY</span></button>
              <button class="vc-sky-tab" id="btn-tod-night">${ICON.moon(14)}<span>NIGHT</span></button>
              <button class="vc-sky-tab" id="btn-tod-sunset">${ICON.cloudSun(14)}<span>DUSK</span></button>
            </div>
          </div>
        </div>

        <div class="vc-dock">
          <div class="vc-dock-upper">
            <div class="vc-dock-car">
              <div class="vc-car-head">
                <div class="vc-car-badge" aria-hidden="true">${ICON.shield(18)}</div>
                <div>
                  <div class="vc-car-name" id="menu-car-name"></div>
                  <div class="vc-car-spec" id="menu-car-spec"></div>
                </div>
              </div>
              <div class="vc-stats">
                <div class="vc-stat-row"><span>SPEED</span><div class="vc-stat-bar"><div class="vc-stat-fill" id="st-spd"></div></div><b id="st-spd-v">0</b></div>
                <div class="vc-stat-row"><span>ACCELERATION</span><div class="vc-stat-bar"><div class="vc-stat-fill" id="st-acc"></div></div><b id="st-acc-v">0</b></div>
                <div class="vc-stat-row"><span>DRIFT</span><div class="vc-stat-bar"><div class="vc-stat-fill" id="st-drf"></div></div><b id="st-drf-v">0</b></div>
                <div class="vc-stat-row"><span>GRIP</span><div class="vc-stat-bar"><div class="vc-stat-fill" id="st-grp"></div></div><b id="st-grp-v">0</b></div>
              </div>
            </div>

            <div class="vc-carousel-wrap">
              <button class="vc-arrow" id="btn-prev-car" title="Previous car">${ICON.prev(16)}</button>
              <div class="vc-menu-carousel" id="menu-carousel"></div>
              <button class="vc-arrow" id="btn-next-car" title="Next car">${ICON.next(16)}</button>
            </div>
          </div>

          <div class="vc-dock-lower">
            <div class="vc-dock-colors">
              <span class="vc-colors-lbl" id="menu-colors-lbl">COLORS:</span>
              <div class="vc-swatch-list" id="menu-swatches"></div>
            </div>

            <div class="vc-dock-actions">
              <div class="vc-lap-seg" aria-label="Race laps">
                <span class="vc-lap-lbl">LAPS</span>
                <button class="vc-seg-btn" id="btn-lap-1">1</button>
                <button class="vc-seg-btn active" id="btn-lap-2">2</button>
                <button class="vc-seg-btn" id="btn-lap-3">3</button>
              </div>
              <button class="vc-dock-btn" id="btn-open-missions">${ICON.missions(13)}<span>MISSIONS</span></button>
              <button class="vc-dock-btn" id="btn-all-cars">${ICON.wrench(13)}<span>CUSTOMIZE</span></button>
              <button class="vc-dock-btn" id="btn-open-upgrade">${ICON.chevUp(13)}<span>UPGRADE</span></button>
              <button class="vc-play-btn vc-dock-race" id="btn-play"><span>START RACE</span>${ICON.next(16)}</button>
            </div>
          </div>
        </div>
      </div>
    `;
    this.container.appendChild(this.menuEl);

    // 2. Launch Intro Overlay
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
      <aside class="vc-sidebar" aria-label="Garage navigation">
        <div class="vc-sb-brand">
          <span class="vc-sb-slashes"><i></i><i></i></span>
          <div class="vc-sb-mark"><b>PALM CITY</b><em>DRIFT</em></div>
        </div>
        <nav class="vc-sb-nav">
          <button class="vc-sb-item" id="gsb-home" title="Home">${ICON.home(17)}<span>Home</span></button>
          <button class="vc-sb-item" id="gsb-missions" title="Missions">${ICON.missions(17)}<span>Missions</span></button>
          <button class="vc-sb-item active-blue" id="gsb-garage" title="Garage">${ICON.car(17)}<span>Garage</span></button>
          <button class="vc-sb-item" id="gsb-settings" title="Controls & Settings">${ICON.settings(17)}<span>Settings</span></button>
        </nav>
        <div class="vc-sb-foot">
          <div class="vc-sb-skyline" aria-hidden="true"></div>
          <div class="vc-sb-tagline">BUILD · TUNE · DOMINATE</div>
        </div>
      </aside>

      <div class="vc-bay-shell">
        <div class="vc-bay-topbar">
          <div>
            <div class="vc-garage-eyebrow">SHOWROOM GARAGE</div>
            <div class="vc-bay-carname" id="bay-car-name">RED WING RS</div>
            <div class="vc-bay-spec" id="bay-car-spec">4.0L FLAT-6 · 518 HP · RWD</div>
          </div>
          <div class="vc-top-hud">
            <div class="vc-profile-pill compact">
              <div class="vc-wallet-clean" id="garage-wallet"><span class="vc-w-cash">$${this.cash.toLocaleString()}</span><span class="vc-w-sep"></span><span class="vc-w-rep">${ICON.star(12)} ${this.rep.toLocaleString()}</span></div>
            </div>
            <button class="vc-icon-sq vc-rev-pill" id="btn-bay-rev" title="Hold to Rev Engine [SPACE]">${ICON.flame(13)}<span>REV</span></button>
            <button class="vc-icon-sq vc-spin-pill active" id="btn-bay-spin" title="Toggle Turntable Auto-Spin">${ICON.spin(14)}</button>
            <button class="vc-dock-btn" id="btn-close-garage">${ICON.back(13)}<span>BACK</span></button>
            <button class="vc-play-btn vc-dock-race" id="btn-bay-race"><span>SELECT CAR</span>${ICON.next(15)}</button>
          </div>
        </div>

        <div class="vc-bay-stat-float" id="bay-stat-float">
          <div class="vc-stats">
            <div class="vc-stat-row"><span>SPEED</span><div class="vc-stat-bar"><div class="vc-stat-fill" id="gst-spd"></div></div><b id="gst-spd-v">0</b></div>
            <div class="vc-stat-row"><span>ACCELERATION</span><div class="vc-stat-bar"><div class="vc-stat-fill" id="gst-acc"></div></div><b id="gst-acc-v">0</b></div>
            <div class="vc-stat-row"><span>DRIFT</span><div class="vc-stat-bar"><div class="vc-stat-fill" id="gst-drf"></div></div><b id="gst-drf-v">0</b></div>
            <div class="vc-stat-row"><span>GRIP</span><div class="vc-stat-bar"><div class="vc-stat-fill" id="gst-grp"></div></div><b id="gst-grp-v">0</b></div>
          </div>
        </div>

        <div class="vc-bay-bottom">
          <div class="vc-bay-tabs-row">
            <div class="vc-bay-tabs" id="bay-cat-tabs">
              <button class="vc-bay-tab active" data-cat="cars">${ICON.car(13)}<span>CARS</span></button>
              <button class="vc-bay-tab" data-cat="customize">${ICON.wrench(13)}<span>CUSTOMIZE</span></button>
              <button class="vc-bay-tab" data-cat="upgrade">${ICON.chevUp(13)}<span>UPGRADE</span></button>
            </div>
            <div class="vc-bay-subtabs hidden" id="bay-subtabs"></div>
          </div>

          <div class="vc-bay-strip-wrap">
            <div class="vc-bay-carousel" id="garage-grid"></div>
          </div>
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
        <div class="vc-radio-widget vc-infotainment" id="hud-radio">
          <div class="vc-radio-row">
            <button class="vc-radio-info" id="btn-radio-expand" title="Open Car Infotainment Radio">
              <span class="vc-radio-art" id="radio-art"></span>
              <span class="vc-radio-meta">
                <strong id="radio-station">Punjabi Beats</strong>
                <span id="radio-track">Midnight Dhol</span>
              </span>
            </button>
            <div class="vc-radio-btns">
              <button class="vc-radio-btn" id="btn-radio-prev" title="Previous Track">${ICON.prev(12)}</button>
              <button class="vc-radio-btn" id="btn-radio-play" title="Play / Pause [U]">${ICON.pause(11)}</button>
              <button class="vc-radio-btn" id="btn-radio-next" title="Next Track [N]">${ICON.next(12)}</button>
            </div>
          </div>
          <div class="vc-radio-minibar"><div class="vc-radio-minifill" id="radio-mini-fill"></div></div>
          <div class="vc-radio-drawer hidden" id="radio-drawer">
            <div class="vc-radio-stations" id="radio-stations"></div>
            <div class="vc-radio-seek-row">
              <span id="radio-time-cur">0:00</span>
              <input type="range" class="vc-radio-seek" id="radio-seek" min="0" max="100" value="0" aria-label="Track progress" />
              <span id="radio-time-dur">2:08</span>
            </div>
            <div class="vc-radio-ctrl-row">
              <button class="vc-radio-btn" id="btn-radio-shuffle" title="Shuffle">${ICON.shuffle(12)}</button>
              <button class="vc-radio-btn" id="btn-radio-repeat" title="Repeat Track">${ICON.repeat(12)}</button>
              <button class="vc-radio-btn" id="btn-radio-fav" title="Favourite Track">${ICON.heart(12)}</button>
              <button class="vc-radio-btn" id="btn-radio-mute" title="Music ON / OFF">${ICON.volumeOn(12)}</button>
              <input type="range" class="vc-radio-slider" id="radio-vol" min="0" max="100" value="65" aria-label="Music Volume" />
            </div>
            <div class="vc-radio-custom-row">
              <label class="vc-radio-upload" title="Import a licensed MP3/WAV/OGG into this station">
                <span>+ ADD LICENSED TRACK</span>
                <input type="file" id="radio-file-input" accept="audio/*" hidden />
              </label>
            </div>
          </div>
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
          <button class="vc-hud-icon-btn" id="btn-hud-weather" title="Sky / Weather [T]">${ICON.sun(15)}</button>
          <button class="vc-hud-icon-btn" id="btn-hud-photo" title="Photo Mode [F]">${ICON.camera(15)}</button>
          <button class="vc-hud-icon-btn" id="btn-hud-mute" title="Toggle Audio [M]">${this.prefs.muted ? ICON.volumeOff(15) : ICON.volumeOn(15)}</button>
          <button class="vc-hud-icon-btn" id="btn-hud-cam" title="Camera [C]">${ICON.video(15)}</button>
          <button class="vc-hud-icon-btn vc-mob-only" id="btn-hud-mobset" title="Touch Controls">${ICON.settings(15)}</button>
          <button class="vc-hud-icon-btn" id="btn-hud-pause" title="Pause [P]">${ICON.pause(14)}</button>
        </div>
        <canvas class="vc-minimap" id="hud-minimap" width="176" height="176"></canvas>
        <div class="vc-hud-hint">P: Pause · C: Cam · T: Sky · G: Rain</div>
      </div>

      <div class="vc-onboard-hud hidden" id="hud-onboard">
        <div class="vc-onboard-step" id="ob-drive"><kbd class="vc-kbd">W</kbd><span>DRIVE</span></div>
        <div class="vc-onboard-step" id="ob-steer"><kbd class="vc-kbd">A / D</kbd><span>STEER</span></div>
        <div class="vc-onboard-step" id="ob-drift"><kbd class="vc-kbd">SPACE</kbd><span>DRIFT</span></div>
        <div class="vc-onboard-step" id="ob-nos"><kbd class="vc-kbd">SHIFT</kbd><span>NOS</span></div>
        <button class="vc-onboard-skip" id="btn-ob-skip">SKIP ${ICON.close(11)}</button>
      </div>

      <div class="vc-hud-bl">
        <div class="vc-glass vc-tel-card">
          <div class="vc-tel-top">
            <span class="vc-cash" id="hud-cash">$0</span>
            <span class="vc-rep" id="hud-rep">0 REP</span>
          </div>
          <div class="vc-tel-drift">
            <span class="vc-tel-label">DRIFT</span>
            <span class="vc-tel-drift-right"><span id="hud-score">0</span><span class="vc-combo-badge hidden" id="hud-combo">x2</span></span>
          </div>
          <div class="vc-hp-wrap">
            <div class="vc-tel-meta"><span>ARMOR</span><span id="hud-hp-pct">100%</span></div>
            <div class="vc-hp-bar"><div class="vc-hp-fill" id="hud-hp-fill" style="width:100%;"></div></div>
          </div>
          <div class="vc-emp-pill" id="hud-emp-pill">
            <span class="vc-emp-left"><span class="vc-emp-dot"></span><span>EMP</span><kbd class="vc-emp-key">E</kbd></span>
            <span class="vc-emp-count" id="hud-emp-count">1</span>
          </div>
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
        <button class="vc-modal-btn" id="btn-mob-settings">TOUCH &amp; CONTROLS</button>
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
      this.hudEl.querySelector('#btn-hud-mute').innerHTML = m ? ICON.volumeOff(15) : ICON.volumeOn(15);
    };
    this.hudEl.querySelector('#btn-ob-skip').onclick = () => {
      this.onboardDismissed = true;
      this.onboardEl.classList.add('hidden');
      CrazyGamesSDK.setItem('palm_onboard_done', '1');
    };

    // Dedicated Mobile Controls System (orientation guard + analog joystick + multitouch pedals + settings)
    this.mobileControls = new MobileControls(this.hudEl, {
      onCamera: () => this.cycleCamera(),
      onToggleReverse: () => {
        if (Math.abs(this.playerState.forwardSpeed || 0) < 2.5) {
          this.playerState.gearMode = this.playerState.gearMode === 'R' ? 'D' : 'R';
          this.playerState.reverseHoldTimer = 0;
          this.showCallout(this.playerState.gearMode === 'R' ? 'REVERSE · PRESS GAS' : 'DRIVE GEAR', 0.9);
        } else {
          this.showCallout('STOP TO SHIFT R', 0.8);
        }
      },
      onOrientationChange: (isPortrait) => {
        if (isPortrait && this.phase === 'playing') {
          this.togglePause();
        }
        setTimeout(() => this.handleViewportResize(), 120);
      }
    });
    // Also keep rotate overlay mounted on body-level container so it works on menu/garage too
    if (this.mobileControls.rotateEl) {
      this.container.appendChild(this.mobileControls.rotateEl);
    }
    if (this.mobileControls.settingsEl) {
      this.container.appendChild(this.mobileControls.settingsEl);
    }

    // Wire Indian Car Infotainment Radio (Punjabi Beats · Bollywood Hits · Haryanvi Swag)
    const radioEl = this.hudEl.querySelector('#hud-radio');
    if (radioEl) {
      const rArt = radioEl.querySelector('#radio-art');
      const rSt = radioEl.querySelector('#radio-station');
      const rTr = radioEl.querySelector('#radio-track');
      const rMini = radioEl.querySelector('#radio-mini-fill');
      const rSeek = radioEl.querySelector('#radio-seek');
      const rCur = radioEl.querySelector('#radio-time-cur');
      const rDur = radioEl.querySelector('#radio-time-dur');
      const rPlay = radioEl.querySelector('#btn-radio-play');
      const rShuf = radioEl.querySelector('#btn-radio-shuffle');
      const rRep = radioEl.querySelector('#btn-radio-repeat');
      const rFav = radioEl.querySelector('#btn-radio-fav');
      const rMute = radioEl.querySelector('#btn-radio-mute');
      const rVol = radioEl.querySelector('#radio-vol');
      const rDrawer = radioEl.querySelector('#radio-drawer');
      const rList = radioEl.querySelector('#radio-stations');
      const rFileInput = radioEl.querySelector('#radio-file-input');

      rList.innerHTML = '';
      RADIO_STATIONS.forEach((st, idx) => {
        const b = document.createElement('button');
        b.className = 'vc-radio-chip';
        b.dataset.idx = String(idx);
        b.textContent = st.shortName;
        b.title = `${st.name} · ${st.tagline}`;
        b.onclick = () => { SoundManager.unlock(); PalmRadio.setStation(idx, 0); };
        rList.appendChild(b);
      });

      const syncRadio = (info) => {
        const st = info.station;
        const tr = info.track;
        if (rArt && rArt.dataset.st !== st.id) {
          rArt.innerHTML = st.artSvg;
          rArt.dataset.st = st.id;
        }
        if (rSt) rSt.textContent = st.name;
        if (rTr && tr) rTr.textContent = tr.title;
        if (rPlay) rPlay.innerHTML = info.paused ? ICON.play(11) : ICON.pause(11);
        if (rShuf) rShuf.classList.toggle('active', info.shuffle);
        if (rRep) rRep.classList.toggle('active', info.repeat);
        if (rFav) {
          rFav.classList.toggle('fav-on', info.isFavorite);
          rFav.innerHTML = info.isFavorite ? ICON.heartFill(12) : ICON.heart(12);
        }
        if (rMute) rMute.innerHTML = info.muted || info.volume <= 0 ? ICON.volumeOff(12) : ICON.volumeOn(12);
        if (rVol) rVol.value = String(Math.round(info.volume * 100));
        if (info.progress) {
          if (rMini) {
            rMini.style.width = `${info.progress.pct}%`;
            rMini.style.background = st.accent;
          }
          if (rSeek) rSeek.value = String(Math.round(info.progress.pct));
          if (rCur) rCur.textContent = formatTrackTime(info.progress.current);
          if (rDur) rDur.textContent = formatTrackTime(info.progress.duration);
        }
        rList.querySelectorAll('.vc-radio-chip').forEach((c) => {
          c.classList.toggle('active', Number(c.dataset.idx) === info.stationIdx);
        });
        this._syncMusicSettingsUI?.(info);
      };
      PalmRadio.onChange(syncRadio);
      PalmRadio._emit();

      radioEl.querySelector('#btn-radio-expand').onclick = () => rDrawer.classList.toggle('hidden');
      radioEl.querySelector('#btn-radio-prev').onclick = () => { SoundManager.unlock(); PalmRadio.prevTrack(); };
      radioEl.querySelector('#btn-radio-next').onclick = () => { SoundManager.unlock(); PalmRadio.nextTrack(); };
      rPlay.onclick = () => { SoundManager.unlock(); PalmRadio.togglePause(); };
      rShuf.onclick = () => { SoundManager.unlock(); PalmRadio.toggleShuffle(); };
      rRep.onclick = () => { SoundManager.unlock(); PalmRadio.toggleRepeat(); };
      rFav.onclick = () => { SoundManager.unlock(); PalmRadio.toggleFavorite(); };
      rMute.onclick = () => { SoundManager.unlock(); PalmRadio.toggleMute(); };
      rVol.oninput = () => { SoundManager.unlock(); PalmRadio.setVolume(Number(rVol.value) / 100); };
      rSeek.oninput = () => { SoundManager.unlock(); PalmRadio.seek(Number(rSeek.value) / 100); };
      if (rFileInput) {
        rFileInput.onchange = async () => {
          const f = rFileInput.files?.[0];
          if (!f) return;
          SoundManager.unlock();
          const tr = await PalmRadio.addLicensedTrack(f, PalmRadio.prefs.stationIdx);
          if (tr) this.showCallout(`♪ ADDED TO ${PalmRadio.getStation().name.toUpperCase()}`, 1.8);
          rFileInput.value = '';
        };
      }
    }

    this.hudEl.querySelector('#btn-hud-weather').onclick = () => this.cycleTimeOfDay();
    this.hudEl.querySelector('#btn-hud-mobset').onclick = () => this.mobileControls.openSettings();
    this.pauseEl.querySelector('#btn-mob-settings').onclick = () => this.mobileControls.openSettings();
    // Tapping gear badge toggles D <-> R cleanly when nearly stopped
    const gearBtn = this.hudEl.querySelector('#hud-gear');
    if (gearBtn) {
      gearBtn.title = 'Tap to toggle D / R when stopped';
      gearBtn.style.cursor = 'pointer';
      gearBtn.onclick = () => {
        if (Math.abs(this.playerState.forwardSpeed || 0) < 2.5) {
          this.playerState.gearMode = this.playerState.gearMode === 'R' ? 'D' : 'R';
          this.showCallout(this.playerState.gearMode === 'R' ? 'REVERSE GEAR' : 'DRIVE GEAR', 0.8);
        }
      };
    }

    // 4b. Dedicated Race Winner & Full Standings Podium Modal
    this.resultsEl = document.createElement('div');
    this.resultsEl.className = 'vc-results-modal hidden';
    this.resultsEl.innerHTML = `
      <div class="vc-results-card">
        <div class="vc-results-eyebrow" id="res-eyebrow">RACE COMPLETE</div>
        <div class="vc-medal-pill hidden" id="res-medal">GOLD</div>
        <div class="vc-results-title" id="res-title">VICTORY</div>
        <div class="vc-results-sub" id="res-sub">WINNER · YOU</div>
        <div class="vc-pinkslip-win hidden" id="res-pinkslip"></div>
        <div class="vc-standings" id="res-standings"></div>
        <div class="vc-results-rewards">
          <div class="vc-res-stat"><span class="vc-res-stat-lbl">TIME</span><b class="vc-res-stat-val" id="res-time">00:00.00</b></div>
          <div class="vc-res-stat"><span class="vc-res-stat-lbl" id="res-s2-lbl">DRIFT</span><b class="vc-res-stat-val is-gold" id="res-drift">0</b></div>
          <div class="vc-res-stat"><span class="vc-res-stat-lbl">CASH</span><b class="vc-res-stat-val is-green" id="res-cash">+$0</b></div>
          <div class="vc-res-stat"><span class="vc-res-stat-lbl" id="res-s4-lbl">REP</span><b class="vc-res-stat-val is-cyan" id="res-rep">+0</b></div>
        </div>
        <div class="vc-results-actions is-three">
          <button class="vc-res-btn primary" id="btn-res-again">RACE AGAIN</button>
          <button class="vc-res-btn secondary" id="btn-res-next">MISSIONS</button>
          <button class="vc-res-btn secondary" id="btn-res-menu">GARAGE</button>
        </div>
        <button class="vc-res-btn vc-res-reward hidden" id="btn-res-double">▶ WATCH AD · 2× CASH</button>
        <div class="vc-res-ad-note hidden" id="res-ad-note"></div>
      </div>
    `;
    this.container.appendChild(this.resultsEl);

    // 4c. Luxury Mission Select Modal (8 playable missions + Level/XP/Medals/Trophies!)
    this.missionsEl = document.createElement('div');
    this.missionsEl.className = 'vc-missions-modal hidden';
    this.missionsEl.innerHTML = `
      <div class="vc-missions-card">
        <div class="vc-missions-head">
          <div>
            <div class="vc-garage-eyebrow">OPEN-WORLD CAREER</div>
            <div class="vc-missions-title">COASTAL MISSIONS</div>
          </div>
          <div class="vc-missions-stats" id="missions-profile-bar"></div>
          <button class="vc-help-close" id="btn-missions-close" title="Close">${ICON.close(15)}</button>
        </div>
        <div class="vc-missions-grid" id="missions-grid"></div>
      </div>
    `;
    this.container.appendChild(this.missionsEl);
    this.missionsEl.querySelector('#btn-missions-close').onclick = () => {
      SoundManager.playClick();
      this.missionsEl.classList.add('hidden');
      PalmRadio.setDialogueDucking(false);
    };

    // 5. Settings & How to Play Modal (with live Music ON/OFF, Volume & Licensed Track Loader!)
    this.helpEl = document.createElement('div');
    this.helpEl.className = 'vc-help-modal hidden';
    this.helpEl.innerHTML = `
      <div class="vc-help-card">
        <div class="vc-help-head">
          <div class="vc-help-title">SETTINGS &amp; CONTROLS · PALM CITY DRIFT</div>
          <button class="vc-help-close" id="btn-help-close" title="Close">${ICON.close(15)}</button>
        </div>
        <div class="vc-music-settings-card vc-info-deck">
          <div class="vc-info-head">
            <div class="vc-info-now">
              <div class="vc-info-art" id="set-music-art"></div>
              <div class="vc-info-meta">
                <div class="vc-info-eyebrow" id="set-music-stname">PUNJABI BEATS</div>
                <div class="vc-info-title" id="set-music-title">Midnight Dhol</div>
                <div class="vc-info-artist" id="set-music-artist">Palm City Studio · Original Instrumental</div>
              </div>
            </div>
            <button class="vc-ms-toggle active" id="btn-set-music-toggle">MUSIC ON</button>
          </div>

          <div class="vc-radio-seek-row">
            <span id="set-music-cur">0:00</span>
            <input type="range" class="vc-radio-seek" id="set-music-seek" min="0" max="100" value="0" aria-label="Track seek" />
            <span id="set-music-dur">2:08</span>
          </div>

          <div class="vc-info-transport">
            <button class="vc-radio-btn" id="btn-set-shuffle" title="Shuffle">${ICON.shuffle(13)}</button>
            <button class="vc-radio-btn" id="btn-set-prev" title="Previous Track">${ICON.prev(14)}</button>
            <button class="vc-info-playbtn" id="btn-set-play" title="Play / Pause">${ICON.pause(14)}</button>
            <button class="vc-radio-btn" id="btn-set-next" title="Next Track">${ICON.next(14)}</button>
            <button class="vc-radio-btn" id="btn-set-repeat" title="Repeat Track">${ICON.repeat(13)}</button>
            <button class="vc-radio-btn" id="btn-set-fav" title="Favourite">${ICON.heart(13)}</button>
            <div class="vc-ms-vol">
              ${ICON.volumeOn(13)}
              <input type="range" class="vc-radio-slider" id="set-music-vol" min="0" max="100" value="65" aria-label="Music Volume" />
              <b id="set-music-vol-lbl">65%</b>
            </div>
          </div>

          <div class="vc-info-stations" id="set-music-stations"></div>

          <div class="vc-info-tabs">
            <button class="vc-info-tab active" data-rtab="tracks">STATION TRACKS</button>
            <button class="vc-info-tab" data-rtab="favs">${ICON.heart(11)} FAVOURITES</button>
            <button class="vc-info-tab" data-rtab="recent">${ICON.clock(11)} RECENT</button>
            <label class="vc-radio-upload" style="margin-left:auto;" title="Import licensed MP3/WAV/OGG into the active Indian station">
              <span>+ ADD LICENSED AUDIO</span>
              <input type="file" id="set-music-file" accept="audio/*" hidden />
            </label>
          </div>
          <div class="vc-info-list" id="set-music-list"></div>
          <div class="vc-ms-note">Strictly <b>Punjabi Beats</b>, <b>Bollywood Hits</b> &amp; <b>Haryanvi Swag</b>. Built-in tracks are 100% original instrumentals; commercial songs require a licence and can be imported locally only if you hold rights.</div>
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
            <h3>World, Radio &amp; Modes</h3>
            <div class="vc-key-row"><span>Camera (Chase/Wide/Hood)</span><kbd class="vc-kbd">C</kbd></div>
            <div class="vc-key-row"><span>Sky (Dusk / Night / Day)</span><kbd class="vc-kbd">T</kbd></div>
            <div class="vc-key-row"><span>Next Station / Play-Pause</span><span><kbd class="vc-kbd">N</kbd> <kbd class="vc-kbd">U</kbd></span></div>
            <div class="vc-key-row"><span>Toggle 3D Rain / Police</span><span><kbd class="vc-kbd">G</kbd> <kbd class="vc-kbd">B</kbd></span></div>
            <div class="vc-key-row"><span>EMP Shockwave Blast</span><kbd class="vc-kbd">E</kbd></div>
            <div class="vc-key-row"><span>Audio / Pause / Reset</span><span><kbd class="vc-kbd">M</kbd> <kbd class="vc-kbd">P</kbd> <kbd class="vc-kbd">R</kbd></span></div>
          </div>
        </div>
        <div class="vc-help-tip">
          <b>Auto-adapts to AZERTY / QWERTY layouts!</b> Music auto-starts on first click, ducks softly during mission briefings &amp; instructions, and keeps playing seamlessly across missions.
        </div>
        <button class="vc-play-btn" id="btn-help-gotit" style="width:100%;font-size:17px;padding:12px 24px;">GOT IT · LET'S RACE</button>
      </div>
    `;
    this.container.appendChild(this.helpEl);

    // Wire Settings Infotainment Radio Deck (3 Indian stations only!)
    const setArt = this.helpEl.querySelector('#set-music-art');
    const setStName = this.helpEl.querySelector('#set-music-stname');
    const setTitle = this.helpEl.querySelector('#set-music-title');
    const setArtist = this.helpEl.querySelector('#set-music-artist');
    const setToggle = this.helpEl.querySelector('#btn-set-music-toggle');
    const setSeek = this.helpEl.querySelector('#set-music-seek');
    const setCur = this.helpEl.querySelector('#set-music-cur');
    const setDur = this.helpEl.querySelector('#set-music-dur');
    const setPlay = this.helpEl.querySelector('#btn-set-play');
    const setShuf = this.helpEl.querySelector('#btn-set-shuffle');
    const setRep = this.helpEl.querySelector('#btn-set-repeat');
    const setFav = this.helpEl.querySelector('#btn-set-fav');
    const setVol = this.helpEl.querySelector('#set-music-vol');
    const setVolLbl = this.helpEl.querySelector('#set-music-vol-lbl');
    const setFile = this.helpEl.querySelector('#set-music-file');
    const setStations = this.helpEl.querySelector('#set-music-stations');
    const setList = this.helpEl.querySelector('#set-music-list');
    this._radioListTab = 'tracks';

    if (setStations) {
      setStations.innerHTML = '';
      RADIO_STATIONS.forEach((st, idx) => {
        const b = document.createElement('button');
        b.className = 'vc-info-stbtn';
        b.dataset.idx = String(idx);
        b.style.setProperty('--st-acc', st.accent);
        b.innerHTML = `<strong>${st.name}</strong><span>${st.tagline}</span>`;
        b.onclick = () => {
          SoundManager.unlock();
          PalmRadio.setStation(idx, 0);
          if (!SoundManager.musicActive) SoundManager.startMusic();
        };
        setStations.appendChild(b);
      });
    }

    const renderRadioList = (info) => {
      if (!setList) return;
      setList.innerHTML = '';
      let rows = [];
      if (this._radioListTab === 'tracks') {
        rows = (info.playlist || []).map((t, i) => ({
          id: t.id, title: t.title, artist: t.artist, sIdx: info.stationIdx, tIdx: i, active: i === info.trackIdx, dur: t.durationSec || 120
        }));
      } else if (this._radioListTab === 'favs') {
        RADIO_STATIONS.forEach((st, sIdx) => {
          PalmRadio.getPlaylist(sIdx).forEach((t, tIdx) => {
            if (info.favorites.includes(t.id)) {
              rows.push({
                id: t.id, title: t.title, artist: `${st.name} · ${t.artist}`, sIdx, tIdx,
                active: sIdx === info.stationIdx && tIdx === info.trackIdx, dur: t.durationSec || 120
              });
            }
          });
        });
      } else {
        rows = (info.recent || []).map((r) => ({
          id: r.id, title: r.title, artist: `${r.stationName} · ${r.artist}`, sIdx: r.stationIdx, tIdx: r.trackIdx,
          active: r.id === info.track?.id, dur: 120
        }));
      }
      if (!rows.length) {
        setList.innerHTML = `<div class="vc-info-empty">${this._radioListTab === 'favs' ? 'Tap the heart icon to save favourite tracks.' : 'No tracks yet.'}</div>`;
        return;
      }
      rows.forEach((r) => {
        const el = document.createElement('button');
        el.className = `vc-info-row ${r.active ? 'active' : ''}`;
        const liked = info.favorites.includes(r.id);
        el.innerHTML = `
          <span class="vc-info-row-play">${r.active ? ICON.volumeOn(12) : ICON.play(11)}</span>
          <span class="vc-info-row-meta"><b>${r.title}</b><small>${r.artist}</small></span>
          <span class="vc-info-row-fav ${liked ? 'on' : ''}">${liked ? ICON.heartFill(12) : ''}</span>
        `;
        el.onclick = () => {
          SoundManager.unlock();
          PalmRadio.setStation(r.sIdx, r.tIdx);
          if (!SoundManager.musicActive) SoundManager.startMusic();
        };
        setList.appendChild(el);
      });
    };

    this.helpEl.querySelectorAll('[data-rtab]').forEach((btn) => {
      btn.onclick = () => {
        this._radioListTab = btn.dataset.rtab;
        this.helpEl.querySelectorAll('[data-rtab]').forEach((b) => b.classList.toggle('active', b === btn));
        PalmRadio._emit();
      };
    });

    this._syncMusicSettingsUI = (info) => {
      const st = info.station;
      const tr = info.track;
      const on = !info.muted && !info.paused;
      if (setArt && setArt.dataset.st !== st.id) {
        setArt.innerHTML = st.artSvg;
        setArt.dataset.st = st.id;
      }
      if (setStName) { setStName.textContent = st.name.toUpperCase(); setStName.style.color = st.accent; }
      if (setTitle && tr) setTitle.textContent = tr.title;
      if (setArtist && tr) setArtist.textContent = tr.artist;
      if (setToggle) { setToggle.textContent = on ? 'MUSIC ON' : 'MUSIC OFF'; setToggle.classList.toggle('active', on); }
      if (setPlay) setPlay.innerHTML = info.paused ? ICON.play(14) : ICON.pause(14);
      if (setShuf) setShuf.classList.toggle('active', info.shuffle);
      if (setRep) setRep.classList.toggle('active', info.repeat);
      if (setFav) {
        setFav.classList.toggle('fav-on', info.isFavorite);
        setFav.innerHTML = info.isFavorite ? ICON.heartFill(13) : ICON.heart(13);
      }
      if (info.progress) {
        if (setSeek) setSeek.value = String(Math.round(info.progress.pct));
        if (setCur) setCur.textContent = formatTrackTime(info.progress.current);
        if (setDur) setDur.textContent = formatTrackTime(info.progress.duration);
      }
      const pct = Math.round((info.volume ?? 0.65) * 100);
      if (setVol) setVol.value = String(pct);
      if (setVolLbl) setVolLbl.textContent = `${pct}%`;
      setStations?.querySelectorAll('.vc-info-stbtn').forEach((c) => {
        c.classList.toggle('active', Number(c.dataset.idx) === info.stationIdx);
      });
      renderRadioList(info);
    };
    PalmRadio._emit();

    setToggle?.addEventListener('click', () => {
      SoundManager.unlock();
      const willEnable = PalmRadio.prefs.muted || PalmRadio.prefs.paused;
      PalmRadio.prefs.paused = false;
      PalmRadio.setEnabled(willEnable);
      if (willEnable) SoundManager.startMusic();
    });
    this.helpEl.querySelector('#btn-set-prev')?.addEventListener('click', () => { SoundManager.unlock(); PalmRadio.prevTrack(); });
    this.helpEl.querySelector('#btn-set-next')?.addEventListener('click', () => { SoundManager.unlock(); PalmRadio.nextTrack(); });
    setPlay?.addEventListener('click', () => { SoundManager.unlock(); PalmRadio.togglePause(); if (!SoundManager.musicActive) SoundManager.startMusic(); });
    setShuf?.addEventListener('click', () => { SoundManager.unlock(); PalmRadio.toggleShuffle(); });
    setRep?.addEventListener('click', () => { SoundManager.unlock(); PalmRadio.toggleRepeat(); });
    setFav?.addEventListener('click', () => { SoundManager.unlock(); PalmRadio.toggleFavorite(); });
    setSeek?.addEventListener('input', () => { SoundManager.unlock(); PalmRadio.seek(Number(setSeek.value) / 100); });
    setVol?.addEventListener('input', () => {
      SoundManager.unlock();
      PalmRadio.setVolume(Number(setVol.value) / 100);
      if (!SoundManager.musicActive) SoundManager.startMusic();
    });
    setFile?.addEventListener('change', async () => {
      const f = setFile.files?.[0];
      if (!f) return;
      SoundManager.unlock();
      await PalmRadio.addLicensedTrack(f, PalmRadio.prefs.stationIdx);
      SoundManager.startMusic();
      setFile.value = '';
    });

    // Race Results Modal buttons (with CrazyGames-compliant Midgame & Rewarded Ad hooks)
    const setResultsBusy = (busy) => {
      this.resultsEl.querySelectorAll('button').forEach((b) => { b.disabled = busy; });
    };
    const withAdAudioMute = (muted) => {
      if (muted) {
        this._preAdMuted = SoundManager.muted;
        SoundManager.setMuted(true);
      } else {
        SoundManager.setMuted(Boolean(this._preAdMuted || CrazyGamesSDK.platformMuted));
      }
    };
    this.resultsEl.querySelector('#btn-res-again').onclick = () => {
      setResultsBusy(true);
      CrazyGamesSDK.requestMidgameAd({
        onMute: withAdAudioMute,
        onDone: () => {
          setResultsBusy(false);
          this.resultsEl.classList.add('hidden');
          if (this._pendingChampNext && this.championshipState && this.activeMission?.isChampionship) {
            this._pendingChampNext = false;
            this.startChampionshipRound();
            return;
          }
          if (this.activeMission) {
            this.startMission(this.activeMission.id);
            return;
          }
          this.mode = 'race';
          this.startSession();
        }
      });
    };
    this.resultsEl.querySelector('#btn-res-next').onclick = () => {
      this.resultsEl.classList.add('hidden');
      if (this._nextMissionId) {
        this.startMission(this._nextMissionId);
      } else {
        this.activeMission = null;
        this.championshipState = null;
        this.cleanupMissionProps();
        this.returnToMenu();
        this.openMissionSelect();
      }
    };
    this.resultsEl.querySelector('#btn-res-menu').onclick = () => {
      this.resultsEl.classList.add('hidden');
      this.activeMission = null;
      this.championshipState = null;
      this.cleanupMissionProps();
      this.returnToMenu();
    };
    const doubleBtn = this.resultsEl.querySelector('#btn-res-double');
    const adNoteEl = this.resultsEl.querySelector('#res-ad-note');
    if (doubleBtn) {
      doubleBtn.onclick = () => {
        if (!this._lastRacePrize || this._doubleClaimed) return;
        setResultsBusy(true);
        if (adNoteEl) adNoteEl.classList.add('hidden');
        CrazyGamesSDK.requestRewardedAd({
          onMute: withAdAudioMute,
          onReward: () => {
            this._doubleClaimed = true;
            const bonus = this._lastRacePrize;
            this.addReward(bonus, 0);
            this.resultsEl.querySelector('#res-cash').textContent = `+$${(bonus * 2).toLocaleString()} (2×)`;
            SoundManager.playFinish(true);
            doubleBtn.classList.add('hidden');
            if (adNoteEl) {
              adNoteEl.textContent = `2× BONUS CLAIMED · +$${bonus.toLocaleString()}`;
              adNoteEl.classList.remove('hidden');
            }
          },
          onError: (err) => {
            const code = String(err?.code || '').toLowerCase();
            if (adNoteEl) {
              adNoteEl.textContent = code.includes('adblock')
                ? 'Ad unavailable (adblocker active)'
                : 'No ad available right now';
              adNoteEl.classList.remove('hidden');
            }
            if (code !== 'adcooldown') {
              doubleBtn.classList.add('hidden');
            }
          },
          onDone: () => setResultsBusy(false)
        });
      };
    }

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

    // Sidebar actions (Home + Garage)
    this.menuEl.querySelector('#sb-home')?.addEventListener('click', () => {
      SoundManager.unlock();
      SoundManager.playClick();
    });
    this.menuEl.querySelector('#sb-missions')?.addEventListener('click', () => {
      SoundManager.unlock();
      SoundManager.playClick();
      this.openMissionSelect();
    });
    this.menuEl.querySelector('#sb-garage')?.addEventListener('click', () => this.openGarageModal('cars'));
    this.menuEl.querySelector('#sb-settings')?.addEventListener('click', () => {
      SoundManager.unlock();
      SoundManager.playClick();
      this.helpEl.classList.remove('hidden');
    });
    this.garageEl.querySelector('#gsb-home')?.addEventListener('click', () => this.closeGarageBay());
    this.garageEl.querySelector('#gsb-missions')?.addEventListener('click', () => {
      this.closeGarageBay();
      this.openMissionSelect();
    });
    this.garageEl.querySelector('#gsb-settings')?.addEventListener('click', () => {
      SoundManager.unlock();
      SoundManager.playClick();
      this.helpEl.classList.remove('hidden');
    });

    // Menu actions
    this.menuEl.querySelector('#btn-prev-car').onclick = () => this.selectCar((this.carIndex - 1 + CARS.length) % CARS.length);
    this.menuEl.querySelector('#btn-next-car').onclick = () => this.selectCar((this.carIndex + 1) % CARS.length);
    this.menuEl.querySelector('#btn-all-cars').onclick = () => this.openGarageModal('customize');
    this.menuEl.querySelector('#btn-open-upgrade')?.addEventListener('click', () => this.openGarageModal('upgrade'));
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
    const nameInput = this.menuEl.querySelector('#input-driver-name');
    if (nameInput) {
      const saveName = () => {
        const clean = nameInput.value.replace(/[^a-zA-Z0-9 _.-]/g, '').trim().slice(0, 14).toUpperCase();
        if (clean) {
          this.playerName = clean;
          CrazyGamesSDK.setItem('vice_driver_name', clean);
          const av = this.menuEl.querySelector('#menu-avatar');
          if (av) av.textContent = clean.charAt(0).toUpperCase() || 'P';
        }
      };
      nameInput.addEventListener('input', saveName);
      nameInput.addEventListener('blur', () => {
        saveName();
        nameInput.value = this.playerName;
      });
      nameInput.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') nameInput.blur();
      });
      nameInput.addEventListener('keyup', (e) => e.stopPropagation());
    }

    const missionsBtn = this.menuEl.querySelector('#btn-open-missions');
    if (missionsBtn) {
      missionsBtn.onclick = () => {
        SoundManager.unlock();
        SoundManager.playClick();
        this.openMissionSelect();
      };
    }

    this.menuEl.querySelector('#btn-play').onclick = () => {
      if (!this.isCarOwned(this.carIndex)) {
        const car = CARS[this.carIndex];
        this.tryPurchase(car.price, car.shortName, () => {
          this.owned.cars.push(car.id);
        });
        return;
      }
      this.activeMission = null;
      this.championshipState = null;
      this.cleanupMissionProps();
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
      this.menuEl.querySelector('#btn-audio').innerHTML = m ? ICON.volumeOff(15) : ICON.volumeOn(15);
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

  setGarageCategory(cat, sub) {
    SoundManager.unlock();
    SoundManager.playClick();
    // Normalize legacy calls
    let topCat = cat || 'cars';
    if (['paint', 'wheels', 'rear', 'front', 'tint'].includes(topCat)) {
      sub = topCat;
      topCat = 'customize';
    } else if (topCat === 'perf') {
      topCat = 'upgrade';
    }
    this.garageCat = topCat;
    const raw = CARS[this.carIndex];
    if (topCat === 'customize') {
      const availSubs = this.getCustomizeSubtabs(raw);
      if (sub && availSubs.some((s) => s.id === sub)) {
        this.garageSub = sub;
      } else if (!this.garageSub || !availSubs.some((s) => s.id === this.garageSub)) {
        this.garageSub = availSubs[0]?.id || 'wheels';
      }
    }
    this.garageEl.querySelectorAll('[data-cat]').forEach((b) => {
      b.classList.toggle('active', b.dataset.cat === this.garageCat);
    });
    const camFor = {
      cars: 'hero',
      paint: 'side',
      wheels: 'wheels',
      rear: 'rear',
      front: 'front',
      tint: 'side',
      upgrade: 'hero'
    };
    const camKey = topCat === 'customize' ? this.garageSub : topCat;
    this.setGarageCamPreset(camFor[camKey] || 'hero');
    this.renderGarageStrip();
  }

  getCustomizeSubtabs(raw) {
    const subs = [];
    if (raw.supportsPaint !== false) subs.push({ id: 'paint', label: 'PAINT' });
    subs.push({ id: 'wheels', label: 'WHEELS & RIMS' });
    subs.push({ id: 'rear', label: raw.supportsSpoilerToggle ? 'SPOILER & EXHAUST' : 'EXHAUST' });
    subs.push({ id: 'front', label: 'LIGHTING & GLOW' });
    if (raw.supportsWindowTint) subs.push({ id: 'tint', label: 'WINDOW TINT' });
    return subs;
  }

  renderGarageStrip() {
    const walletEl = this.garageEl.querySelector('#garage-wallet');
    if (walletEl) walletEl.innerHTML = `<span class="vc-w-cash">$${this.cash.toLocaleString()}</span><span class="vc-w-sep"></span><span class="vc-w-rep">${ICON.star(12)} ${this.rep.toLocaleString()}</span>`;
    const strip = this.garageEl.querySelector('#garage-grid');
    const subWrap = this.garageEl.querySelector('#bay-subtabs');
    if (!strip) return;
    strip.innerHTML = '';

    const raw = CARS[this.carIndex];
    const cat = this.garageCat || 'cars';

    if (subWrap) {
      if (cat === 'customize') {
        const subs = this.getCustomizeSubtabs(raw);
        if (!subs.some((s) => s.id === this.garageSub)) this.garageSub = subs[0]?.id || 'wheels';
        subWrap.classList.remove('hidden');
        subWrap.innerHTML = '';
        subs.forEach((s) => {
          const btn = document.createElement('button');
          btn.className = `vc-bay-subtab ${this.garageSub === s.id ? 'active' : ''}`;
          btn.textContent = s.label;
          btn.onclick = () => this.setGarageCategory('customize', s.id);
          subWrap.appendChild(btn);
        });
      } else {
        subWrap.classList.add('hidden');
        subWrap.innerHTML = '';
      }
    }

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

    const addPartCard = (title, sub, active, owned, price, swatchHex, onClick, iconSvg = '') => {
      const card = document.createElement('button');
      card.className = `vc-part-card clickable ${active ? 'active' : ''} ${!owned && price > 0 ? 'is-locked' : ''}`;
      const swatchHtml = swatchHex !== undefined
        ? `<span class="vc-part-orb" style="background:${swatchHex === null ? '#1a1e2c' : swatchHex}">${swatchHex === null ? '×' : ''}</span>`
        : iconSvg
          ? `<span class="vc-part-icon">${iconSvg}</span>`
          : '';
      const badgeText = active ? 'EQUIPPED' : owned ? 'OWNED' : `$${price.toLocaleString()}`;
      const badgeCls = active ? 'equipped' : owned ? '' : 'locked';
      card.innerHTML = `
        <div class="vc-part-top">${swatchHtml}<span class="vc-price-tag ${badgeCls}">${!owned && price > 0 ? `${ICON.lock(10)} ` : ''}${badgeText}</span></div>
        <div class="vc-part-title">${title}</div>
        <div class="vc-part-sub">${sub}</div>
      `;
      card.onclick = onClick;
      strip.appendChild(card);
    };

    if (cat === 'cars') {
      CARS.forEach((cRaw, idx) => {
        const car = resolveCarPaint(cRaw, idx === this.carIndex ? this.paintIndex : 0);
        const isOwned = this.isCarOwned(idx);
        const isActive = idx === this.carIndex;
        const tile = document.createElement('div');
        tile.className = `vc-car-tile vc-carousel-card clickable ${isActive ? 'active' : ''}`;
        tile.innerHTML = `
          <div class="vc-tile-stage">
            <img class="vc-tile-photo" alt="${cRaw.shortName}" src="${cRaw.previewUrl || './ui/preview_redwing.jpg'}" />
            <span class="vc-tile-tier">${cRaw.manufacturer || cRaw.origin}</span>
            ${isActive ? `<span class="vc-tile-check" aria-label="Selected">${ICON.check(11)}</span>` : ''}
          </div>
          <div class="vc-tile-meta">
            <div class="vc-tile-toprow">
              <div class="vc-tile-title">${cRaw.shortName}</div>
              <div class="vc-price-tag ${isActive ? 'equipped' : isOwned ? '' : 'locked'}">
                ${isActive ? 'ACTIVE' : isOwned ? 'OWNED' : `$${cRaw.price.toLocaleString()}`}
              </div>
            </div>
            <div class="vc-tile-sub">${car.engine} · ${cRaw.drivetrain}</div>
          </div>
        `;
        tile.onclick = () => {
          this.selectCar(idx);
          this.renderGarageStrip();
        };
        strip.appendChild(tile);
      });
      return;
    }

    if (cat === 'customize') {
      const sub = this.garageSub || 'wheels';

      if (sub === 'paint' && raw.supportsPaint !== false) {
        addSectionLabel('COLOR');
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
        addSectionLabel('FINISH');
        ACCESSORY_OPTIONS.paintFinish.forEach((opt) => {
          const owned = !opt.price || this.owned.items.includes(`paintFinish:${opt.id}`);
          addPartCard(opt.label, 'PBR Clearcoat', this.custom.paintFinish === opt.id, owned, opt.price, undefined, () => buyOrEquip('paintFinish', opt));
        });
        return;
      }

      if (sub === 'wheels') {
        addSectionLabel('RIMS');
        ACCESSORY_OPTIONS.rims.forEach((opt) => {
          const owned = !opt.price || this.owned.items.includes(`rims:${opt.id}`);
          const hex = opt.color === null ? '#7a8494' : `#${opt.color.toString(16).padStart(6, '0')}`;
          addPartCard(opt.label, opt.color === null ? 'Factory Wheel' : 'Forged Alloy', this.custom.rims === opt.id, owned, opt.price, hex, () => buyOrEquip('rims', opt));
        });
        addSectionLabel('CALIPERS');
        ACCESSORY_OPTIONS.calipers.forEach((opt) => {
          const owned = !opt.price || this.owned.items.includes(`calipers:${opt.id}`);
          const hex = opt.color === null ? '#7a8494' : `#${opt.color.toString(16).padStart(6, '0')}`;
          addPartCard(opt.label, opt.color === null ? 'Factory Brake' : '6-Piston Caliper', this.custom.calipers === opt.id, owned, opt.price, hex, () => buyOrEquip('calipers', opt));
        });
        return;
      }

      if (sub === 'rear') {
        if (raw.supportsSpoilerToggle) {
          addSectionLabel('SPOILER');
          ACCESSORY_OPTIONS.spoilers.forEach((opt) => {
            const owned = !opt.price || this.owned.items.includes(`spoiler:${opt.id}`);
            addPartCard(opt.label, 'Rear Aero Wing', this.custom.spoiler === opt.id, owned, opt.price, undefined, () => buyOrEquip('spoiler', opt));
          });
        }
        addSectionLabel('EXHAUST FLAMES');
        ACCESSORY_OPTIONS.flames.forEach((opt) => {
          const owned = !opt.price || this.owned.items.includes(`flames:${opt.id}`);
          const hex = `#${opt.color.toString(16).padStart(6, '0')}`;
          addPartCard(opt.label, 'Nitro Backfire', this.custom.flames === opt.id, owned, opt.price, hex, () => buyOrEquip('flames', opt));
        });
        return;
      }

      if (sub === 'front') {
        addSectionLabel('HEADLIGHTS');
        ACCESSORY_OPTIONS.headlights.forEach((opt) => {
          const owned = !opt.price || this.owned.items.includes(`headlights:${opt.id}`);
          const hex = `#${opt.color.toString(16).padStart(6, '0')}`;
          addPartCard(opt.label, 'Projector LED', this.custom.headlights === opt.id, owned, opt.price, hex, () => buyOrEquip('headlights', opt));
        });
        addSectionLabel('UNDERGLOW');
        ACCESSORY_OPTIONS.underglow.forEach((opt) => {
          const owned = !opt.price || this.owned.items.includes(`underglow:${opt.id}`);
          const hex = opt.color === null ? null : `#${opt.color.toString(16).padStart(6, '0')}`;
          addPartCard(opt.label, 'Neon Underbody', this.custom.underglow === opt.id, owned, opt.price, hex, () => buyOrEquip('underglow', opt));
        });
        return;
      }

      if (sub === 'tint' && raw.supportsWindowTint) {
        addSectionLabel('WINDOW TINT');
        ACCESSORY_OPTIONS.tint.forEach((opt) => {
          const owned = !opt.price || this.owned.items.includes(`tint:${opt.id}`);
          const hex = opt.color === null ? '#7ea2bf' : `#${opt.color.toString(16).padStart(6, '0')}`;
          addPartCard(opt.label, opt.color === null ? 'Factory Glass' : 'Privacy Glass', this.custom.tint === opt.id, owned, opt.price, hex, () => buyOrEquip('tint', opt));
        });
        return;
      }
      return;
    }

    if (cat === 'upgrade') {
      if (!this.owned.upgrades) this.owned.upgrades = { ...DEFAULT_UPGRADES };
      addSectionLabel('PERFORMANCE');
      UPGRADE_CATEGORIES.forEach((up) => {
        const curLv = Math.max(0, Math.min(up.maxLevel, Number(this.owned.upgrades[up.id]) || 0));
        const isMax = curLv >= up.maxLevel;
        const nextPrice = isMax ? 0 : up.prices[curLv + 1];
        const canAfford = this.cash >= nextPrice;
        const card = document.createElement('button');
        card.className = `vc-upgrade-card clickable ${isMax ? 'is-max' : canAfford ? 'can-buy' : 'is-locked'}`;
        const pips = Array.from({ length: up.maxLevel }, (_, i) => `<i class="${i < curLv ? 'on' : ''}"></i>`).join('');
        const iconFn = ICON[up.icon] || ICON.gauge;
        card.innerHTML = `
          <div class="vc-up-top">
            <span class="vc-up-icon">${iconFn(15)}</span>
            <span class="vc-price-tag ${isMax ? 'equipped' : canAfford ? '' : 'locked'}">${isMax ? 'MAXED' : `${!canAfford ? `${ICON.lock(10)} ` : ''}$${nextPrice.toLocaleString()}`}</span>
          </div>
          <div class="vc-up-title">${up.name}</div>
          <div class="vc-up-stage">${up.labels[curLv]}${isMax ? '' : ` → ${up.labels[curLv + 1]}`}</div>
          <div class="vc-up-desc">${up.desc}</div>
          <div class="vc-up-pips">${pips}</div>
        `;
        card.onclick = () => {
          if (isMax) {
            this.showShopToast(`${up.name} is already MAXED!`);
            return;
          }
          this.tryPurchase(nextPrice, `${up.name} ${up.labels[curLv + 1]}`, () => {
            this.owned.upgrades[up.id] = curLv + 1;
            this.spawnPlayerCar();
            this.placeCarOnTurntable();
            this.refreshGarageHeader();
            this.renderGarageStrip();
            this.refreshMenuUI();
          });
        };
        strip.appendChild(card);
      });

      addSectionLabel('ECU TUNE');
      ACCESSORY_OPTIONS.tune.forEach((opt) => {
        const owned = !opt.price || this.owned.items.includes(`tune:${opt.id}`);
        addPartCard(opt.label, `+${Math.round((opt.mult - 1) * 100)}% Top Speed`, this.custom.tune === opt.id, owned, opt.price, undefined, () => buyOrEquip('tune', opt), ICON.gauge(14));
      });

      addSectionLabel('PRO PERKS');
      SPECIAL_PERKS.forEach((perk) => {
        const owned = this.hasPerk(perk.id);
        const iconFn = ICON[perk.icon] || ICON.zap;
        addPartCard(perk.name, perk.desc, owned, owned, perk.price, undefined, () => {
          if (owned) return;
          this.tryPurchase(perk.price, perk.name, () => {
            this.owned.perks.push(perk.id);
            this.renderGarageStrip();
          });
        }, iconFn(14));
      });
    }
  }

  closeGarageBay() {
    this.revHolding = false;
    this.revLevel = 0;
    this.garageEl.querySelector('#btn-bay-rev')?.classList.remove('active');
    SoundManager.silenceContinuous();
    this.garageEl.classList.add('hidden');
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
    const tuneObj = ACCESSORY_OPTIONS.tune.find((t) => t.id === this.custom.tune) || ACCESSORY_OPTIONS.tune[0];
    const { ratings } = applyUpgradesToStats(raw.stats, raw.ratings, this.owned?.upgrades, tuneObj.mult);
    const nameEl = this.garageEl.querySelector('#bay-car-name');
    if (nameEl) nameEl.textContent = car.shortName;
    const specEl = this.garageEl.querySelector('#bay-car-spec');
    if (specEl) specEl.textContent = `${raw.manufacturer ? `${raw.manufacturer} · ` : ''}${raw.engine} · ${raw.drivetrain} · 0–100 ${raw.zeroTo100}`;
    const raceBtn = this.garageEl.querySelector('#btn-bay-race');
    if (raceBtn) {
      raceBtn.innerHTML = this.isCarOwned(this.carIndex)
        ? `<span>SELECT &amp; RACE</span>${ICON.next(15)}`
        : `<span>BUY $${raw.price.toLocaleString()}</span>${ICON.next(15)}`;
    }
    const setBar = (id, val) => {
      const f = this.garageEl.querySelector(`#gst-${id}`);
      const t = this.garageEl.querySelector(`#gst-${id}-v`);
      if (f) f.style.width = `${val}%`;
      if (t) t.textContent = String(val);
    };
    setBar('spd', ratings.speed);
    setBar('acc', ratings.accel);
    setBar('drf', ratings.drift);
    setBar('grp', ratings.grip);
  }

  renderGarageThumb(carDef, customCfg) {
    const key = `${carDef.id}:${carDef.primaryColor}:${customCfg.spoiler}:${customCfg.rims}:${customCfg.calipers}`;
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
    this.showroomBay.group.visible = true;
    this.placeCarOnTurntable();
    this.refreshGarageHeader();
    this.setGarageCategory(initialCat);
    this.garageEl.classList.remove('hidden');
  }

  refreshMenuUI() {
    const raw = CARS[this.carIndex];
    const car = resolveCarPaint(raw, this.paintIndex);
    const tuneObj = ACCESSORY_OPTIONS.tune.find((t) => t.id === this.custom.tune) || ACCESSORY_OPTIONS.tune[0];
    const { ratings } = applyUpgradesToStats(raw.stats, raw.ratings, this.owned?.upgrades, tuneObj.mult);
    this.menuEl.querySelector('#menu-car-name').textContent = car.shortName;
    this.menuEl.querySelector('#menu-car-spec').textContent = `${car.engine} · ${car.drivetrain}`;
    const setBar = (id, val) => {
      const f = this.menuEl.querySelector(`#st-${id}`);
      const t = this.menuEl.querySelector(`#st-${id}-v`);
      if (f) f.style.width = `${val}%`;
      if (t) t.textContent = String(val);
    };
    setBar('spd', ratings.speed);
    setBar('acc', ratings.accel);
    setBar('drf', ratings.drift);
    setBar('grp', ratings.grip);

    // Populate horizontal vehicle carousel with real Blender studio renders
    const mCar = this.menuEl.querySelector('#menu-carousel');
    if (mCar) {
      mCar.innerHTML = '';
      CARS.forEach((cRaw, idx) => {
        const isActive = idx === this.carIndex;
        const card = document.createElement('button');
        card.className = `vc-mc-card ${isActive ? 'active' : ''}`;
        card.type = 'button';
        card.title = `${cRaw.shortName} · ${cRaw.engine}`;
        card.innerHTML = `
          <img src="${cRaw.previewUrl || './ui/preview_redwing.jpg'}" alt="${cRaw.shortName}" />
          ${isActive ? `<span class="vc-tile-check" aria-label="Selected">${ICON.check(11)}</span>` : ''}
          <span class="vc-mc-name">${cRaw.shortName}</span>
        `;
        card.onclick = () => this.selectCar(idx);
        mCar.appendChild(card);
      });
    }

    const swWrap = this.menuEl.querySelector('#menu-swatches');
    const cLbl = this.menuEl.querySelector('#menu-colors-lbl');
    const canPaint = raw.supportsPaint !== false;
    if (swWrap) {
      swWrap.classList.toggle('hidden', !canPaint);
      swWrap.style.display = canPaint ? '' : 'none';
    }
    if (cLbl) {
      cLbl.textContent = canPaint ? 'COLORS:' : 'FACTORY LIVERY';
    }
    const swatches = this.menuEl.querySelectorAll('.vc-swatch');
    swatches.forEach((el, idx) => {
      const sw = PAINT_SWATCHES[idx];
      const hex = `#${(sw.primary === null ? raw.primaryColor : sw.primary).toString(16).padStart(6, '0')}`;
      el.style.background = hex;
      el.classList.toggle('active', idx === this.paintIndex);
    });

    const walletEl = this.menuEl.querySelector('#menu-wallet');
    if (walletEl) walletEl.innerHTML = `<span class="vc-w-cash">$${this.cash.toLocaleString()}</span><span class="vc-w-sep"></span><span class="vc-w-rep">${ICON.star(12)} ${this.rep.toLocaleString()}</span>`;
    const lvlInfo = getPlayerLevelInfo(this.missionProgress?.xp || 0);
    const lvlPill = this.menuEl.querySelector('#menu-lvl-pill');
    if (lvlPill) {
      lvlPill.textContent = `LV. ${lvlInfo.level}`;
    }
    const xpFill = this.menuEl.querySelector('#menu-xp-fill');
    if (xpFill) {
      xpFill.style.width = `${Math.max(8, lvlInfo.pct)}%`;
    }

    this.menuEl.querySelector('#btn-lap-1').classList.toggle('active', this.raceTotalLaps === 1);
    this.menuEl.querySelector('#btn-lap-2').classList.toggle('active', this.raceTotalLaps === 2);
    this.menuEl.querySelector('#btn-lap-3').classList.toggle('active', this.raceTotalLaps === 3);
    this.world.gateGroup.visible = true;
    if (this.atmosphereFX?.group) this.atmosphereFX.group.visible = !this.isFullBridgeActive();
    const ownedCar = this.isCarOwned(this.carIndex);
    const bossReady = ownedCar && this.isBossReady();
    const playBtn = this.menuEl.querySelector('#btn-play');
    playBtn.innerHTML = !ownedCar
      ? `<span>BUY $${raw.price.toLocaleString()}</span>${ICON.next(16)}`
      : bossReady
        ? `<span>BOSS DUEL</span>${ICON.next(16)}`
        : `<span>START RACE</span>${ICON.next(16)}`;
    playBtn.classList.toggle('boss-mode', bossReady);
    const dockEl = this.menuEl.querySelector('.vc-dock');
    if (dockEl) dockEl.style.setProperty('--car-accent', car.glowColor);

    for (const tk of TIME_KEYS) {
      this.menuEl.querySelector(`#btn-tod-${tk}`).classList.toggle('active', this.timeKey === tk);
    }
  }

  handleViewportResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.postFX?.resize(w, h);
    if (this.speedLinesCanvas) {
      this.speedLinesCanvas.width = w;
      this.speedLinesCanvas.height = h;
    }
  }

  bindEvents() {
    window.addEventListener('resize', () => this.handleViewportResize());
    window.addEventListener('orientationchange', () => {
      setTimeout(() => this.handleViewportResize(), 120);
      setTimeout(() => this.handleViewportResize(), 380);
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
      const camSens = this.mobileControls?.getCameraSensitivity() ?? 1.0;
      const dx = e.clientX - this.dragLastX;
      const dy = e.clientY - this.dragLastY;
      this.dragLastX = e.clientX;
      this.dragLastY = e.clientY;
      this.orbitAngle -= dx * 0.009 * camSens;
      this.orbitPitch = Math.max(0.06, Math.min(0.7, this.orbitPitch + dy * 0.005 * camSens));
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

    // Unlock Web Audio and auto-start city radio cleanly on first gesture (browser autoplay safe!)
    window.addEventListener('pointerdown', () => {
      SoundManager.unlock();
      if (!SoundManager.musicActive && !PalmRadio.prefs.muted && !PalmRadio.prefs.paused) {
        SoundManager.startMusic();
      }
    }, { passive: true });

    window.addEventListener('keydown', (e) => {
      // Never intercept browser shortcuts like Ctrl/Cmd+W or Ctrl/Cmd+R
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      SoundManager.unlock();
      if (!SoundManager.musicActive && !PalmRadio.prefs.muted && !PalmRadio.prefs.paused) {
        SoundManager.startMusic();
      }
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
      else if (code === 'KeyN') {
        SoundManager.unlock();
        PalmRadio.nextTrack();
        this.showCallout(`♪ ${PalmRadio.getStation().name} · ${PalmRadio.getTrack().title}`, 1.2);
      } else if (code === 'KeyU') {
        SoundManager.unlock();
        PalmRadio.togglePause();
        this.showCallout(PalmRadio.prefs.paused ? 'RADIO PAUSED' : `♪ ${PalmRadio.getTrack().title}`, 1.0);
      }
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
        if (mb) mb.innerHTML = m ? ICON.volumeOff(15) : ICON.volumeOn(15);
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
    const kbLeft = Boolean(this.keys.KeyA || this.keys.ArrowLeft);
    const kbRight = Boolean(this.keys.KeyD || this.keys.ArrowRight);
    const kbUp = Boolean(this.keys.KeyW || this.keys.ArrowUp);
    const kbDown = Boolean(this.keys.KeyS || this.keys.ArrowDown);
    const mob = this.mobileControls?.state;
    const mobSteer = this.mobileControls ? this.mobileControls.getSteerInput() : 0;

    const up = kbUp || Boolean(mob?.gas);
    const brake = Boolean(mob?.brake);
    const reverseHold = kbDown && !brake;
    const handbrake = Boolean(this.keys.Space || mob?.drift);
    const boost = Boolean(this.keys.ShiftLeft || this.keys.ShiftRight || mob?.nos);

    let steer = kbLeft && !kbRight ? -1 : kbRight && !kbLeft ? 1 : 0;
    if (steer === 0 && Math.abs(mobSteer) > 0.001) {
      steer = mobSteer;
    }

    // Track in-gameplay skippable onboarding steps
    if (this.phase === 'playing' && !this.onboardDismissed && this.onboardEl) {
      if (up) this.onboardDone.drive = true;
      if (Math.abs(steer) > 0.1) this.onboardDone.steer = true;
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
      steer,
      throttle: up ? 1 : kbDown ? -1 : 0,
      brake,
      reverseHold,
      autoForwardFromReverse: kbUp && !mob?.gas,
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
    if (this.activeMission && !this.activeMission.hasRivals) return;
    const wps = this.world.raceWaypoints;
    const onFullBridge = this.isFullBridgeActive();
    for (const r of this.rivals) {
      if (this.phase !== 'playing') continue;
      const target = wps[r.nextGate];
      let tx = target.x;
      let tz = target.z;
      if (onFullBridge) {
        // Intelligent spline lookahead + dynamic lane-change overtaking!
        const info = sampleBridgeHeight(r.x, r.z);
        const look = sampleBridgeStation(info.idx + 12);
        let desiredLane = r.laneOff || 0;
        for (const other of this.rivals) {
          if (other === r) continue;
          const odx = other.x - r.x;
          const odz = other.z - r.z;
          const odist = Math.hypot(odx, odz);
          if (odist > 0.5 && odist < 18) {
            const ahead = odx * Math.sin(r.yaw) + odz * Math.cos(r.yaw);
            if (ahead > 2) {
              desiredLane = (r.laneOff || 0) >= 0 ? -3.8 : 3.8;
              break;
            }
          }
        }
        r.activeLane = (r.activeLane ?? desiredLane) + (desiredLane - (r.activeLane ?? desiredLane)) * Math.min(1, dt * 2.5);
        tx = look.x + look.nx * r.activeLane;
        tz = look.z + look.nz * r.activeLane;
      }
      const dx = tx - r.x;
      const dz = tz - r.z;
      const dist = Math.hypot(target.x - r.x, target.z - r.z);
      const desiredYaw = Math.atan2(dx, dz);
      const err = normalizeAngle(desiredYaw - r.yaw);
      r.yaw = normalizeAngle(r.yaw + Math.max(-2.8, Math.min(2.8, err * 3.4)) * dt);
      // Fair rubber-band pacing so races stay exciting and winnable for the player!
      const progGap = (r.totalProgress || 0) - (this.playerState?.totalProgress || 0);
      let paceMult = 1.0;
      if (progGap > 0.03) {
        paceMult = Math.max(0.76, 1.0 - progGap * 1.4);
      } else if (progGap < -0.14) {
        paceMult = Math.min(1.08, 1.0 + Math.abs(progGap) * 0.45);
      }
      const targetSpd = r.maxSpeed * paceMult * (Math.abs(err) > 0.35 ? 0.62 : 1.0);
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
              this.winnerName = r.label || r.def.shortName;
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

  openMissionSelect() {
    if (!this.missionsEl) return;
    PalmRadio.setDialogueDucking(true);
    this.renderMissionGrid();
    this.missionsEl.classList.remove('hidden');
  }

  renderMissionGrid() {
    const bar = this.missionsEl.querySelector('#missions-profile-bar');
    const grid = this.missionsEl.querySelector('#missions-grid');
    if (!bar || !grid) return;
    const prog = this.missionProgress;
    const lvl = getPlayerLevelInfo(prog.xp);
    const goldCount = Object.values(prog.completed).filter((e) => e.medal === 'gold').length;
    bar.innerHTML = `
      <div class="vc-mp-chip"><strong>LV ${lvl.level}</strong><span>${lvl.xp} XP</span></div>
      <div class="vc-mp-chip"><strong>${prog.totalCleared}/${MISSIONS.length}</strong><span>CLEARED</span></div>
      <div class="vc-mp-chip is-gold">${ICON.star(12)}<strong>${goldCount}</strong><span>GOLD</span></div>
      ${prog.trophies > 0 ? `<div class="vc-mp-chip is-gold">${ICON.trophy(12)}<strong>${prog.trophies}</strong><span>TROPHY</span></div>` : ''}
    `;

    grid.innerHTML = '';
    const diffClass = (d) => d === 'EASY' ? 'easy' : d === 'MEDIUM' ? 'med' : d === 'HARD' ? 'hard' : 'vhard';
    for (const m of MISSIONS) {
      const unlocked = isMissionUnlocked(m, prog);
      const rec = prog.completed[m.id];
      const medal = rec?.medal && rec.medal !== 'none' ? rec.medal.toUpperCase() : '';
      const card = document.createElement('div');
      card.className = `vc-mcard${unlocked ? '' : ' is-locked'}${medal ? ` has-${rec.medal}` : ''}`;
      card.innerHTML = `
        <div class="vc-mcard-top">
          <span class="vc-mcard-num">0${m.num}</span>
          <span class="vc-mcard-diff ${diffClass(m.difficulty)}">${m.difficulty}</span>
          ${medal ? `<span class="vc-mcard-medal ${rec.medal}">${medal}</span>` : ''}
        </div>
        <div class="vc-mcard-title">${m.title}</div>
        <div class="vc-mcard-loc">${m.location} · ${m.estimatedTime}</div>
        <div class="vc-mcard-desc">${m.description}</div>
        <div class="vc-mcard-foot">
          <span class="vc-mcard-reward">+$${m.rewardCash.toLocaleString()} · +${m.rewardXp} XP</span>
          ${unlocked
    ? `<button class="vc-mcard-btn" data-mid="${m.id}">${medal ? 'REPLAY' : 'START'}</button>`
    : `<span class="vc-mcard-lock">${ICON.lock(11)}<span>${m.unlockLabel}</span></span>`
}
        </div>
      `;
      const btn = card.querySelector('.vc-mcard-btn');
      if (btn) {
        btn.onclick = () => {
          SoundManager.unlock();
          SoundManager.playClick();
          this.missionsEl.classList.add('hidden');
          this.startMission(m.id);
        };
      }
      grid.appendChild(card);
    }
  }

  cleanupMissionProps() {
    while (this.missionPropsGroup.children.length > 0) {
      this.missionPropsGroup.remove(this.missionPropsGroup.children[0]);
    }
    this.missionTokens = [];
    this.missionTraffic = [];
    this.missionTokensCollected = 0;
  }

  spawnMissionProps(mission) {
    this.cleanupMissionProps();
    if (!mission) return;
    if (mission.hasTrafficObstacles) {
      const count = mission.trafficCount || 6;
      const colors = [0x38bdf8, 0xf59e0b, 0xe2e8f0, 0xef4444, 0x10b981, 0x6366f1];
      const lanes = [-4.2, -1.8, 1.8, 4.2];
      for (let i = 0; i < count; i++) {
        const idx = 22 + Math.floor((i / count) * 165);
        const st = sampleBridgeStation(idx);
        const lane = lanes[i % lanes.length];
        const mesh = buildTrafficCar(colors[i % colors.length]);
        const x = st.x + st.nx * lane;
        const z = st.z + st.nz * lane;
        const yaw = Math.atan2(st.tx, st.tz);
        mesh.position.set(x, st.y, z);
        mesh.rotation.y = yaw;
        this.missionPropsGroup.add(mesh);
        this.missionTraffic.push({ mesh, station: idx, lane, speed: 12 + (i % 3) * 4.5, x, z, y: st.y, yaw });
      }
    }
    if (mission.hasCollectibles) {
      const count = mission.collectibleCount || 10;
      const torusGeo = new THREE.TorusGeometry(2.1, 0.34, 10, 24);
      const torusMat = new THREE.MeshStandardMaterial({ color: 0xf5c84c, emissive: 0xd49b1e, emissiveIntensity: 0.65, metalness: 0.85, roughness: 0.2 });
      const lanes = [-3.0, 0, 3.0];
      for (let i = 0; i < count; i++) {
        const st = sampleBridgeStation(16 + Math.floor((i / count) * 175));
        const lane = lanes[i % lanes.length];
        const mesh = new THREE.Mesh(torusGeo, torusMat);
        const x = st.x + st.nx * lane;
        const z = st.z + st.nz * lane;
        mesh.position.set(x, st.y + 2.0, z);
        this.missionPropsGroup.add(mesh);
        this.missionTokens.push({ mesh, x, z, y: st.y + 2.0, collected: false });
      }
    }
  }

  startMission(id) {
    const mission = getMissionById(id);
    if (!mission) return;
    this.activeMission = mission;
    this.missionCollisions = 0;
    this.missionCollisionCooldown = 0;
    this.missionIntegrity = 100;
    this.missionTimerRemaining = mission.timeLimitSec || 0;
    this.missionTokensCollected = 0;
    this._pendingChampNext = false;
    this._nextMissionId = null;
    this.mode = 'race';
    if (mission.isChampionship) {
      this.championshipState = { roundIdx: 0, points: {}, totalCollisions: 0, totalTimeSec: 0 };
      this.startChampionshipRound();
      return;
    }
    this.championshipState = null;
    this.raceTotalLaps = mission.laps || 1;
    this.timeKey = mission.timeKey || 'day';
    CityBuilder.applyTimePreset(this.scene, this.world, this.timeKey);
    this.scene.environment = getCarEnvMap(this.renderer, this.timeKey);
    this.rainEnabled = Boolean(mission.rain);
    if (this.rainLines) this.rainLines.visible = this.rainEnabled;
    this.startSession();
    this.setRivalsVisible(Boolean(mission.hasRivals));
    this.spawnMissionProps(mission);
    this.updateMission(0);
    this.showCallout(`${mission.title.toUpperCase()}`, 2.0);
  }

  startChampionshipRound() {
    const cs = this.championshipState;
    const m = this.activeMission;
    if (!cs || !m?.championshipRounds) return;
    const round = m.championshipRounds[cs.roundIdx];
    this.missionCollisions = 0;
    this.missionCollisionCooldown = 0;
    this.missionIntegrity = 100;
    this.raceTotalLaps = m.laps || 1;
    this.timeKey = round.timeKey || 'day';
    CityBuilder.applyTimePreset(this.scene, this.world, this.timeKey);
    this.scene.environment = getCarEnvMap(this.renderer, this.timeKey);
    this.rainEnabled = Boolean(round.rain);
    if (this.rainLines) this.rainLines.visible = this.rainEnabled;
    this.startSession();
    this.setRivalsVisible(true);
    this.cleanupMissionProps();
    this.showCallout(round.label, 2.2);
  }

  updateMission(dt) {
    if (this.missionCollisionCooldown > 0) this.missionCollisionCooldown = Math.max(0, this.missionCollisionCooldown - dt);
    if (this.activeMission) {
      const m = this.activeMission;
      const p = this.playerState;
      const tEl = this.hudEl?.querySelector('#hud-mission-title');
      const fEl = this.hudEl?.querySelector('#hud-mission-fill');
      const pEl = this.hudEl?.querySelector('#hud-mission-prog');
      const rEl = this.hudEl?.querySelector('#hud-mission-reward');

      for (const tc of this.missionTraffic) {
        tc.station = (tc.station + tc.speed * dt * 0.16) % 210;
        const st = sampleBridgeStation(Math.floor(tc.station));
        tc.x = st.x + st.nx * tc.lane;
        tc.z = st.z + st.nz * tc.lane;
        tc.y = st.y;
        tc.yaw = Math.atan2(st.tx, st.tz);
        tc.mesh.position.set(tc.x, tc.y, tc.z);
        tc.mesh.rotation.y = tc.yaw;
        const d = Math.hypot(p.x - tc.x, p.z - tc.z);
        if (d < 3.7 && this.phase === 'playing') {
          const nx = (p.x - tc.x) / (d || 1);
          const nz = (p.z - tc.z) / (d || 1);
          p.x += nx * (3.7 - d);
          p.z += nz * (3.7 - d);
          p.vx *= 0.72;
          p.vz *= 0.72;
          if (this.missionCollisionCooldown <= 0) {
            this.missionCollisions++;
            this.missionIntegrity = Math.max(0, this.missionIntegrity - 12);
            this.missionCollisionCooldown = 0.55;
            SoundManager.playBump(0.8);
            this.shake = Math.max(this.shake, 0.45);
          }
        }
      }
      for (const tk of this.missionTokens) {
        if (tk.collected) continue;
        tk.mesh.rotation.y += dt * 2.4;
        if (Math.hypot(p.x - tk.x, p.z - tk.z) < 6.2 && this.phase === 'playing') {
          tk.collected = true;
          tk.mesh.visible = false;
          this.missionTokensCollected++;
          SoundManager.playSectorSplit(true);
          this.addReward(250, 80);
          this.showCallout(`TOKEN ${this.missionTokensCollected}/${this.missionTokens.length}  +$250`, 1.0);
        }
      }

      if (m.timeLimitSec > 0 && this.phase === 'playing') {
        this.missionTimerRemaining = Math.max(0, this.missionTimerRemaining - dt);
        if (this.missionTimerRemaining <= 0) {
          this.endRaceWithResults(false, true);
          return;
        }
      }
      if (m.type === 'precision' && this.missionCollisions > m.collisionLimit && this.phase === 'playing') {
        this.endRaceWithResults(false, false);
        return;
      }
      if (m.type === 'delivery' && this.missionIntegrity < (m.minIntegrity || 50) && this.phase === 'playing') {
        this.endRaceWithResults(false, false);
        return;
      }
      if (m.type === 'drift' && this.driftScore >= m.goldDrift && this.phase === 'playing') {
        this.endRaceWithResults(true, false);
        return;
      }

      let pct = Math.min(100, (p.totalProgress / Math.max(1, this.raceTotalLaps)) * 100);
      let meta = `${Math.round(pct)}%`;
      const timerTxt = m.timeLimitSec > 0 ? ` · ${this.missionTimerRemaining.toFixed(1)}s` : '';
      if (m.type === 'drift') {
        pct = Math.min(100, (this.driftScore / m.driftTarget) * 100);
        meta = `${Math.floor(this.driftScore)}/${m.driftTarget} PTS${timerTxt}`;
      } else if (m.type === 'precision' || m.type === 'traffic') {
        meta = `HITS ${this.missionCollisions}/${m.collisionLimit}${timerTxt}`;
      } else if (m.type === 'delivery') {
        meta = `INT ${Math.round(this.missionIntegrity)}%${timerTxt}`;
      } else if (m.type === 'explorer') {
        pct = Math.min(100, (this.missionTokensCollected / Math.max(1, this.missionTokens.length)) * 100);
        meta = `TOKENS ${this.missionTokensCollected}/${this.missionTokens.length}`;
      } else if (m.type === 'championship' && this.championshipState) {
        meta = `RD ${this.championshipState.roundIdx + 1}/${m.championshipRounds.length} · ${Math.round(pct)}%`;
      } else {
        meta = `${Math.round(pct)}%${timerTxt}`;
      }

      if (tEl) tEl.textContent = m.title.toUpperCase();
      if (fEl) fEl.style.width = `${pct}%`;
      if (pEl) pEl.textContent = meta;
      if (rEl) rEl.textContent = `+$${m.rewardCash.toLocaleString()}`;
      return;
    }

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
    if (pEl) pEl.textContent = `${Math.round(pct)}% · ${Math.min(m.target, this.missionProg)}/${m.target} ${m.unit}`;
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
      const shortLabel = it.r.isBoss ? `BOSS ${this.bossDef?.name || 'RIVAL'}` : (it.r.label || it.r.def.shortName.split(' ')[0]);
      it.badge.textContent = `#${rank} ${shortLabel} · ${ahead ? '-' : '+'}${gapSec}s`;
      it.badge.className = `vc-rival-badge${rank === 1 ? ' leader' : ''}${it.r.isBoss ? ' boss' : ''}`;
      it.badge.style.zIndex = String(Math.max(14, 30 - Math.round(it.dist * 0.05)));
      it.badge.style.transform = `translate3d(${it.sx.toFixed(1)}px, ${it.sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    });
  }

  endRaceWithResults(completedCourse = true, timedOut = false) {
    const p = this.playerState;
    p.finished = true;
    p.finishTime = this.raceElapsedMs;
    if (this.checkpointBeacon) this.checkpointBeacon.visible = false;
    this.hideRivalBadges();

    const displayName = (this.playerName || 'YOU').trim() || 'YOU';
    const entries = [
      {
        name: displayName,
        car: this.playerDef.shortName,
        isMe: true,
        finished: completedCourse,
        finishTime: p.finishTime,
        progress: p.totalProgress + (completedCourse ? 0.5 : 0)
      }
    ];

    if (!this.activeMission || this.activeMission.hasRivals) {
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
    }

    entries.sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });

    const myRank = entries.findIndex((e) => e.isMe) + 1;
    if (myRank === 1 && !this.pendingResults && completedCourse && !timedOut) {
      this.phase = 'slowmo';
      this.slowMoTimer = 1.25;
      this.fwPulseTimer = 0.01;
      this.pendingResults = { entries, myRank, completedCourse, timedOut };
      this.showCallout(this.bossMode ? 'PINK SLIP VICTORY!' : 'WINNER!', 1.2);
      SoundManager.playFinish(true);
      return;
    }
    this.finalizeRaceResults(entries, myRank, completedCourse, timedOut);
  }

  finalizeRaceResults(entries, myRank, completedCourse = true, timedOut = false) {
    const p = this.playerState;
    this.phase = 'finished';
    this.pendingResults = null;
    this.slowMoTimer = 0;
    this.hideRivalBadges();
    this.mirrorFrameEl?.classList.add('hidden');
    this.ghostSystem?.updateReplay(0, false);
    SoundManager.silenceContinuous();
    CrazyGamesSDK.gameplayStop();

    const eyebrowEl = this.resultsEl.querySelector('#res-eyebrow');
    const medalEl = this.resultsEl.querySelector('#res-medal');
    const s2Lbl = this.resultsEl.querySelector('#res-s2-lbl');
    const s4Lbl = this.resultsEl.querySelector('#res-s4-lbl');
    const againBtn = this.resultsEl.querySelector('#btn-res-again');
    const nextBtn = this.resultsEl.querySelector('#btn-res-next');
    const winner = entries[0];

    let prize = myRank === 1 ? (this.bossMode ? 12000 : 5000) : myRank === 2 ? 2500 : myRank === 3 ? 1200 : 500;
    let repGain = Math.round(prize * 0.4);
    this._pendingChampNext = false;
    this._nextMissionId = null;

    if (this.activeMission) {
      const m = this.activeMission;
      const elapsedSec = (p.finishTime || this.raceElapsedMs) / 1000;
      if (m.isChampionship && this.championshipState) {
        const cs = this.championshipState;
        entries.forEach((e, idx) => {
          const pts = CHAMPIONSHIP_POINTS[idx] || 0;
          cs.points[e.name] = (cs.points[e.name] || 0) + pts;
        });
        cs.totalCollisions += this.missionCollisions;
        cs.totalTimeSec += elapsedSec;
        if (cs.roundIdx + 1 < m.championshipRounds.length) {
          this._pendingChampNext = true;
          if (eyebrowEl) eyebrowEl.textContent = `ROUND ${cs.roundIdx + 1} / ${m.championshipRounds.length} COMPLETE`;
          if (medalEl) medalEl.classList.add('hidden');
          this.resultsEl.querySelector('#res-title').textContent = `P${myRank} · +${CHAMPIONSHIP_POINTS[myRank - 1] || 0} PTS`;
          this.resultsEl.querySelector('#res-sub').textContent = `LEADER: ${Object.entries(cs.points).sort((a, b) => b[1] - a[1])[0][0]}`;
          if (againBtn) againBtn.textContent = `ROUND ${cs.roundIdx + 2}`;
          if (nextBtn) nextBtn.textContent = 'MISSIONS';
          cs.roundIdx++;
          this.addReward(1500, 120);
          prize = 1500;
          repGain = 120;
        } else {
          const sortedChamp = Object.entries(cs.points).sort((a, b) => b[1] - a[1]);
          const myChampName = (this.playerName || 'YOU').trim() || 'YOU';
          const champRank = sortedChamp.findIndex(([nm]) => nm === myChampName) + 1 || myRank;
          const ev = evaluateMissionResult(m, { completedCourse: true, champRank, collisions: cs.totalCollisions, elapsedSec: cs.totalTimeSec });
          const lv = recordMissionResult(this.missionProgress, m, ev, { elapsedSec: cs.totalTimeSec, driftScore: this.driftScore });
          prize = ev.totalCash;
          repGain = ev.xpReward;
          this.addReward(prize, repGain);
          if (ev.passed) CrazyGamesSDK.happytime();
          if (eyebrowEl) eyebrowEl.textContent = 'CHAMPIONSHIP FINALE';
          if (medalEl) {
            medalEl.textContent = ev.passed ? `${ev.medal.toUpperCase()}${ev.trophyAwarded ? ' · TROPHY' : ''}` : 'FAILED';
            medalEl.className = `vc-medal-pill ${ev.passed ? ev.medal : 'fail'}`;
          }
          this.resultsEl.querySelector('#res-title').textContent = ev.passed ? 'CHAMPION!' : 'SERIES OVER';
          this.resultsEl.querySelector('#res-sub').textContent = `${lv.leveledUp ? `LEVEL UP -> LV ${lv.newLevel} · ` : ''}${ev.passed ? `P${champRank} OVERALL` : ev.failReason}`;
          if (againBtn) againBtn.textContent = 'RETRY';
          if (nextBtn) nextBtn.textContent = 'MISSIONS';
          this.cleanupMissionProps();
          this.championshipState = null;
        }
      } else {
        const ev = evaluateMissionResult(m, {
          completedCourse,
          timedOut,
          elapsedSec,
          collisions: this.missionCollisions,
          driftScore: this.driftScore,
          integrity: this.missionIntegrity,
          rank: myRank,
          tokensCollected: this.missionTokensCollected
        });
        const lv = recordMissionResult(this.missionProgress, m, ev, { elapsedSec, driftScore: this.driftScore });
        prize = ev.totalCash;
        repGain = ev.xpReward;
        this.addReward(prize, repGain);
        if (ev.passed && ev.medal === 'gold') CrazyGamesSDK.happytime();
        if (eyebrowEl) eyebrowEl.textContent = `MISSION 0${m.num} · ${m.title.toUpperCase()}`;
        if (medalEl) {
          medalEl.textContent = ev.passed ? `${ev.medal.toUpperCase()}${ev.cleanBonus > 0 ? ' · CLEAN' : ''}` : 'FAILED';
          medalEl.className = `vc-medal-pill ${ev.passed ? ev.medal : 'fail'}`;
        }
        this.resultsEl.querySelector('#res-title').textContent = ev.passed ? 'MISSION COMPLETE' : 'MISSION FAILED';
        this.resultsEl.querySelector('#res-sub').textContent = ev.passed
          ? `${lv.leveledUp ? `LEVEL UP -> LV ${lv.newLevel} · ` : ''}${ev.cleanBonus > 0 ? `CLEAN BONUS +$${ev.cleanBonus.toLocaleString()}` : `${m.location}`}`
          : ev.failReason;
        if (s2Lbl) s2Lbl.textContent = m.type === 'delivery' ? 'INTEGRITY' : m.type === 'precision' || m.type === 'traffic' ? 'HITS' : m.type === 'explorer' ? 'TOKENS' : 'DRIFT';
        if (s4Lbl) s4Lbl.textContent = 'XP';
        if (againBtn) againBtn.textContent = 'RETRY';
        const curIdx = MISSIONS.findIndex((x) => x.id === m.id);
        const nxt = curIdx >= 0 && curIdx + 1 < MISSIONS.length ? MISSIONS[curIdx + 1] : null;
        if (nxt && isMissionUnlocked(nxt, this.missionProgress)) {
          this._nextMissionId = nxt.id;
          if (nextBtn) nextBtn.textContent = 'NEXT MISSION';
        } else if (nextBtn) {
          nextBtn.textContent = 'MISSIONS';
        }
        this.cleanupMissionProps();
      }
    } else {
      if (eyebrowEl) eyebrowEl.textContent = 'RACE COMPLETE';
      if (medalEl) medalEl.classList.add('hidden');
      if (s2Lbl) s2Lbl.textContent = 'DRIFT';
      if (s4Lbl) s4Lbl.textContent = 'REP';
      if (againBtn) againBtn.textContent = 'RACE AGAIN';
      if (nextBtn) nextBtn.textContent = 'MISSIONS';
      this.addReward(prize, repGain);
      if (myRank === 1) {
        this.raceWins++;
        CrazyGamesSDK.setItem('palm_race_wins', String(this.raceWins));
        CrazyGamesSDK.happytime();
      }
      const ord = (n) => (n === 1 ? '1ST' : n === 2 ? '2ND' : n === 3 ? '3RD' : `${n}TH`);
      this.resultsEl.querySelector('#res-title').textContent = myRank === 1 ? 'VICTORY' : `FINISHED ${ord(myRank)}`;
      this.resultsEl.querySelector('#res-sub').textContent = `WINNER · ${winner.name}`;
    }

    this._lastRacePrize = prize;
    this._doubleClaimed = false;
    const doubleBtn = this.resultsEl.querySelector('#btn-res-double');
    const adNoteEl = this.resultsEl.querySelector('#res-ad-note');
    if (adNoteEl) adNoteEl.classList.add('hidden');
    if (doubleBtn) {
      if (CrazyGamesSDK.isAdReady()) {
        doubleBtn.textContent = `▶ WATCH AD · +$${prize.toLocaleString()} (2×)`;
        doubleBtn.classList.remove('hidden');
        doubleBtn.disabled = false;
      } else {
        doubleBtn.classList.add('hidden');
      }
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
        slipEl.textContent = `PINK SLIP WON: ${wonCar.shortName} UNLOCKED IN GARAGE`;
        slipEl.classList.remove('hidden');
      }
    } else if (slipEl) {
      slipEl.classList.add('hidden');
    }
    this.bossMode = false;
    SoundManager.playFinish(myRank === 1);

    const listEl = this.resultsEl.querySelector('#res-standings');
    listEl.innerHTML = '';
    entries.forEach((e, idx) => {
      const row = document.createElement('div');
      const rankCls = idx === 0 ? 'p1' : idx === 1 ? 'p2' : idx === 2 ? 'p3' : '';
      row.className = `vc-standing-row ${e.isMe ? 'me' : ''} ${idx === 0 ? 'winner' : ''}`;
      const status = e.finished ? formatTime(e.finishTime) : 'DNF';
      const youTag = e.isMe ? '<span class="vc-row-you">YOU</span>' : '';
      row.innerHTML = `
        <span class="vc-row-left">
          <span class="vc-row-pos ${rankCls}">${idx + 1}</span>
          <span class="vc-row-name">${e.name}</span>
          ${youTag}
        </span>
        <span class="vc-row-time ${e.finished ? 'is-ok' : 'is-dnf'}">${status}</span>
      `;
      listEl.appendChild(row);
    });

    this.resultsEl.querySelector('#res-time').textContent = formatTime(p.finishTime);
    const stat2 = this.activeMission?.type === 'delivery'
      ? `${Math.round(this.missionIntegrity)}%`
      : (this.activeMission?.type === 'precision' || this.activeMission?.type === 'traffic')
        ? `${this.missionCollisions}`
        : this.activeMission?.type === 'explorer'
          ? `${this.missionTokensCollected}/${this.activeMission.collectibleCount}`
          : Math.floor(this.driftScore).toLocaleString();
    this.resultsEl.querySelector('#res-drift').textContent = stat2;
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

    this.resultsEl.querySelector('#res-title').textContent = won ? 'APEX CHAMPION' : `ELIMINATED · #${aliveRivals + 1}`;
    this.resultsEl.querySelector('#res-sub').textContent = won ? 'LAST CAR STANDING' : `TAKEDOWNS · ${this.takedowns}`;
    const listEl = this.resultsEl.querySelector('#res-standings');
    listEl.innerHTML = `<div class="vc-standing-row ${won ? 'winner' : 'me'}"><span class="vc-row-left"><span class="vc-row-pos ${won ? 'p1' : ''}">${won ? '1' : aliveRivals + 1}</span><span class="vc-row-name">${this.playerDef.shortName}</span><span class="vc-row-you">YOU</span></span><span class="vc-row-time ${won ? 'is-ok' : 'is-dnf'}">${this.takedowns} KO</span></div>`;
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

      const escapeGoal = 9.0;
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

    // Balanced exposure & bloom per time-of-day (deep navy night, crisp day, warm afternoon!)
    const isNight = this.timeKey === 'night';
    const isDay = this.timeKey === 'day';
    this.renderer.toneMappingExposure = isNight ? 1.02 : isDay ? 0.88 : 0.86;
    if (this.postFX?.bloomPass) {
      this.postFX.bloomPass.strength = isNight ? 0.14 : isDay ? 0.04 : 0.06;
      this.postFX.bloomPass.radius = isNight ? 0.24 : 0.18;
      this.postFX.bloomPass.threshold = isNight ? 1.15 : isDay ? 1.55 : 1.45;
    }
    if (this.world?.bridge?.deckMat) {
      this.world.bridge.deckMat.roughness = this.rainEnabled ? 0.56 : (isNight ? 0.82 : 1.0);
    }

    // Subtle realistic player headlights ONLY at night or rain (eliminates giant yellow patches!)
    const conesOn = this.phase === 'playing' || this.phase === 'photo' || this.phase === 'menu';
    if (this.playerModel?.headLight) {
      this.playerModel.headLight.visible = this.phase === 'playing' && (isNight || this.rainEnabled);
    }
    if (this.headlightCones?.group) {
      const showCones = conesOn && (isNight || this.rainEnabled);
      this.headlightCones.group.visible = showCones;
      if (showCones) {
        this.headlightCones.mat.opacity = isNight ? 0.16 : 0.10;
      }
    }
    if (this.volumetricBeams?.group) {
      const showVol = this.heavyFXEnabled && conesOn && isNight;
      this.volumetricBeams.group.visible = showVol;
      if (showVol) {
        this.volumetricBeams.mat.uniforms.uOpacity.value = 0.042;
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
        drivetrain: this.playerDef.drivetrain || 'RWD',
        drivingSettings: this.mobileControls?.getDrivingSettings(),
        onBoost: () => {
          if (MISSION_DEFS[this.missionIdx % MISSION_DEFS.length].id === 'nitro_3') this.missionProg++;
          if (this.hasPerk('twin_nos')) p.boostTimer *= 1.45;
          SoundManager.playBoost();
          this.shake = Math.max(this.shake, 0.35);
          this.showCallout('NITRO!', 0.9);
        },
        onHit: (intensity) => {
          if (intensity > 0.25 && this.missionCollisionCooldown <= 0) {
            this.missionCollisions++;
            this.missionIntegrity = Math.max(0, this.missionIntegrity - Math.round(6 + intensity * 14));
            this.missionCollisionCooldown = 0.55;
          }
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
      if (m.tailMat) m.tailMat.color.setHex(braking ? 0xff4d6d : 0xd91032);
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

    // Live Rear-View Mirror inset rendered straight to top-center WebGL scissor box (skipped on compact phones!)
    const showMirror = this.phase === 'playing' && this.mode === 'race' && window.innerHeight > 540;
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
    const gearEl = this.hudEl.querySelector('#hud-gear');
    const isRev = p.gearMode === 'R';
    gearEl.textContent = isRev ? 'R' : `G${gear}`;
    gearEl.classList.toggle('is-reverse', isRev);
    this.mobileControls?.updateVisuals(p);
    this.hudEl.querySelector('#hud-nitro-pct').textContent = `${Math.floor(p.boostCharge)}%`;
    this.hudEl.querySelector('#hud-nitro-fill').style.width = `${p.boostCharge}%`;
    this.hudEl.querySelector('#hud-cash').textContent = `$${this.cash.toLocaleString()}`;
    this.hudEl.querySelector('#hud-rep').textContent = `${this.rep.toLocaleString()} REP`;
    this.hudEl.querySelector('#hud-score').textContent = Math.floor(this.driftScore).toLocaleString();
    const comboEl = this.hudEl.querySelector('#hud-combo');
    if (this.stuntCombo > 1 && this.stuntComboTimer > 0) {
      comboEl.classList.remove('hidden');
      comboEl.textContent = `x${this.stuntCombo}`;
    } else {
      comboEl.classList.add('hidden');
    }
    const hpPct = Math.round(p.hp);
    this.hudEl.querySelector('#hud-hp-pct').textContent = `${hpPct}%`;
    const hpFill = this.hudEl.querySelector('#hud-hp-fill');
    hpFill.style.width = `${p.hp}%`;
    hpFill.classList.toggle('is-mid', hpPct <= 60 && hpPct > 30);
    hpFill.classList.toggle('is-low', hpPct <= 30);
    const empEl = this.hudEl.querySelector('#hud-emp-pill');
    const empCountEl = this.hudEl.querySelector('#hud-emp-count');
    if (empCountEl) empCountEl.textContent = String(p.empCharges);
    if (empEl) empEl.classList.toggle('is-empty', p.empCharges <= 0);

    // Heat pursuit HUD bar
    const heatBar = this.hudEl.querySelector('#hud-heat-bar');
    if (this.heatLevel > 0) {
      heatBar.classList.remove('hidden');
      const escapeGoal = 9.0;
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
    const soloMission = Boolean(this.activeMission && !this.activeMission.hasRivals);
    if (soloMission) {
      const posEl = this.hudEl.querySelector('#hud-pos');
      if (posEl) posEl.innerHTML = `<span class="vc-pos-big">01</span><span class="vc-pos-tot"> / 01</span>`;
    } else {
      const pos = this.playerPosCached || this.getPlayerPosition();
      const total = this.rivals.length + 1;
      const pStr = String(pos).padStart(2, '0');
      const tStr = String(total).padStart(2, '0');
      const posEl = this.hudEl.querySelector('#hud-pos');
      if (posEl) posEl.innerHTML = `<span class="vc-pos-big">${pStr}</span><span class="vc-pos-tot"> / ${tStr}</span>`;
    }
    const bossTag = this.bossMode ? ` · BOSS` : '';
    this.hudEl.querySelector('#hud-lap').textContent = `LAP ${Math.min(p.lap, this.raceTotalLaps)}/${this.raceTotalLaps} · ${formatTime(this.raceElapsedMs)}${bossTag}`;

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
    const cx = 55;
    const cy = 60;
    const r = 44;
    const start = Math.PI * 0.96;
    const end = Math.PI * 2.04;

    // Subtle dark track arc
    ctx.lineCap = 'round';
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, end);
    ctx.stroke();

    // Redline zone accent
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(255,58,82,0.34)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, start + (end - start) * 0.84, end);
    ctx.stroke();

    // Fine tick marks for digital sports-car cluster feel
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    for (let i = 0; i <= 8; i++) {
      const a = start + (end - start) * (i / 8);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 7), cy + Math.sin(a) * (r - 7));
      ctx.lineTo(cx + Math.cos(a) * (r - 3.5), cy + Math.sin(a) * (r - 3.5));
      ctx.stroke();
    }

    // Active smooth RPM fill (controlled cyan / white / amber / crimson — zero loud neon!)
    const clamped = Math.max(0.02, Math.min(1, rpmRatio));
    const curEnd = start + (end - start) * clamped;
    const col = boosting ? '#22d3ee' : clamped > 0.86 ? '#ff3b52' : clamped > 0.68 ? '#f5b942' : '#e6f1ff';
    ctx.lineWidth = 5;
    ctx.strokeStyle = col;
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, curEnd);
    ctx.stroke();

    ctx.fillStyle = clamped > 0.88 ? '#ff4d63' : 'rgba(220,232,248,0.68)';
    ctx.font = '700 9px Manrope, Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(clamped > 0.88 ? 'SHIFT' : 'RPM', cx, cy - 10);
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
