import { CrazyGamesSDK } from '../game3d/CrazyGamesSDK.js';

export const PAINT_SWATCHES = [
  { id: 'factory', name: 'FACTORY', primary: null, secondary: null, accent: null },
  { id: 'cyan', name: 'MIAMI CYAN', primary: 0x00d9ff, secondary: 0x0b1628, accent: 0xe6fbff },
  { id: 'rosso', name: 'ROSSO CORSA', primary: 0xe0162b, secondary: 0x42050d, accent: 0xfff0f0 },
  { id: 'gold', name: 'SOLAR GOLD', primary: 0xffb800, secondary: 0x3b2600, accent: 0xfff6d6 },
  { id: 'emerald', name: 'VENOM GREEN', primary: 0x39ff14, secondary: 0x093008, accent: 0xeaffea },
  { id: 'pearl', name: 'PEARL WHITE', primary: 0xf0f4fc, secondary: 0x3f4c63, accent: 0x00d9ff },
  { id: 'obsidian', name: 'OBSIDIAN', primary: 0x1a1e29, secondary: 0x0c0e14, accent: 0xff3b5c },
  { id: 'purple', name: 'MIDNIGHT', primary: 0x7b2cbf, secondary: 0x1b0b2e, accent: 0xff80ff }
];

export const ACCESSORY_OPTIONS = {
  paintFinish: [
    { id: 'metallic', label: 'METALLIC', metalness: 0.58, roughness: 0.30, clearcoat: 0.55, ccRough: 0.18, env: 0.65, price: 0 },
    { id: 'matte', label: 'MATTE', metalness: 0.14, roughness: 0.72, clearcoat: 0.0, ccRough: 0.78, env: 0.32, price: 900 },
    { id: 'chrome', label: 'CHROME', metalness: 0.92, roughness: 0.14, clearcoat: 0.45, ccRough: 0.10, env: 0.95, price: 1800 },
    { id: 'pearl', label: 'PEARL', metalness: 0.45, roughness: 0.24, clearcoat: 0.65, ccRough: 0.14, env: 0.75, price: 1400 }
  ],
  calipers: [
    { id: 'factory', label: 'FACTORY', color: null, price: 0 },
    { id: 'red', label: 'RED', color: 0xff2238, price: 0 },
    { id: 'yellow', label: 'YELLOW', color: 0xffcf00, price: 400 },
    { id: 'cyan', label: 'CYAN', color: 0x00e5ff, price: 500 },
    { id: 'lime', label: 'LIME', color: 0x39ff14, price: 500 },
    { id: 'orange', label: 'ORANGE', color: 0xff6a00, price: 400 },
    { id: 'black', label: 'BLACK', color: 0x181c24, price: 300 }
  ],
  spoilers: [
    { id: 'stock', label: 'STOCK', price: 0 },
    { id: 'none', label: 'NONE', price: 0 }
  ],
  rims: [
    { id: 'factory', label: 'FACTORY', color: null, price: 0 },
    { id: 'silver', label: 'SILVER', color: 0xd4dbe6, price: 0 },
    { id: 'black', label: 'BLACK', color: 0x181b22, price: 400 },
    { id: 'gold', label: 'GOLD BBS', color: 0xd9a841, price: 900 },
    { id: 'chrome', label: 'CHROME', color: 0xffffff, price: 1100 },
    { id: 'cyan', label: 'CYAN', color: 0x00e0ff, price: 1400 }
  ],
  underglow: [
    { id: 'off', label: 'OFF', color: null, price: 0 },
    { id: 'cyan', label: 'CYAN', color: 0x00f0ff, price: 800 },
    { id: 'pink', label: 'PINK', color: 0xff2ea6, price: 800 },
    { id: 'gold', label: 'GOLD', color: 0xffb800, price: 800 },
    { id: 'lime', label: 'LIME', color: 0x39ff14, price: 800 },
    { id: 'red', label: 'RED', color: 0xff1e42, price: 800 },
    { id: 'purple', label: 'PURPLE', color: 0x9b5de5, price: 800 }
  ],
  headlights: [
    { id: 'white', label: 'LED WHITE', color: 0xffffff, price: 0 },
    { id: 'amber', label: 'GT3 AMBER', color: 0xffcf40, price: 500 },
    { id: 'ice', label: 'ICE BLUE', color: 0x80e8ff, price: 700 }
  ],
  flames: [
    { id: 'blue', label: 'NITRO BLUE', color: 0x33e6ff, price: 0 },
    { id: 'orange', label: 'FIRE', color: 0xff7b1c, price: 500 },
    { id: 'pink', label: 'MAGENTA', color: 0xff33aa, price: 700 },
    { id: 'lime', label: 'TOXIC', color: 0x4dff33, price: 900 }
  ],
  tint: [
    { id: 'clear', label: 'FACTORY', color: null, opacity: null, price: 0 },
    { id: 'smoke', label: 'SMOKE 35%', color: 0x1a1e28, opacity: 0.62, price: 500 },
    { id: 'dark', label: 'DARK 15%', color: 0x0d1018, opacity: 0.82, price: 850 },
    { id: 'limo', label: 'LIMO 5%', color: 0x05060a, opacity: 0.94, price: 1200 }
  ],
  tune: [
    { id: 'stock', label: 'STOCK', mult: 1.0, price: 0 },
    { id: 'stage1', label: 'STAGE 1', mult: 1.12, price: 1000 },
    { id: 'stage2', label: 'STAGE 2', mult: 1.24, price: 2500 },
    { id: 'beast', label: 'BEAST', mult: 1.38, price: 6000 }
  ]
};

export const UPGRADE_CATEGORIES = [
  { id: 'engine', name: 'ENGINE', desc: 'Top speed & peak horsepower', icon: 'flame', maxLevel: 4, prices: [0, 1200, 2600, 4800, 7500], labels: ['STOCK', 'STREET', 'SPORT', 'PRO', 'ELITE'] },
  { id: 'turbo', name: 'TURBO', desc: 'Boost response & mid-range pull', icon: 'wind', maxLevel: 4, prices: [0, 1400, 2900, 5200, 8200], labels: ['STOCK', 'STREET', 'SPORT', 'PRO', 'ELITE'] },
  { id: 'ecu', name: 'ECU', desc: 'Rev limit & peak power curve', icon: 'gauge', maxLevel: 4, prices: [0, 1100, 2400, 4400, 7000], labels: ['STOCK', 'STREET', 'SPORT', 'PRO', 'ELITE'] },
  { id: 'exhaust', name: 'EXHAUST', desc: 'Flow efficiency & throttle snap', icon: 'flame', maxLevel: 4, prices: [0, 900, 2000, 3800, 6200], labels: ['STOCK', 'STREET', 'SPORT', 'PRO', 'ELITE'] },
  { id: 'transmission', name: 'TRANSMISSION', desc: 'Acceleration & shift pull', icon: 'zap', maxLevel: 4, prices: [0, 1000, 2200, 4200, 6800], labels: ['STOCK', 'STREET', 'SPORT', 'PRO', 'ELITE'] },
  { id: 'suspension', name: 'SUSPENSION', desc: 'Corner response & turn-in', icon: 'sliders', maxLevel: 4, prices: [0, 900, 2000, 3800, 6000], labels: ['STOCK', 'STREET', 'SPORT', 'PRO', 'ELITE'] },
  { id: 'tires', name: 'TIRES', desc: 'Lateral grip & drift control', icon: 'wind', maxLevel: 4, prices: [0, 950, 2100, 3900, 6400], labels: ['STOCK', 'STREET', 'SPORT', 'PRO', 'ELITE'] },
  { id: 'brakes', name: 'BRAKES', desc: 'Stopping force & trail stability', icon: 'disc', maxLevel: 4, prices: [0, 800, 1800, 3400, 5600], labels: ['STOCK', 'STREET', 'SPORT', 'PRO', 'ELITE'] },
  { id: 'differential', name: 'DIFFERENTIAL', desc: 'Corner exit traction & drift lock', icon: 'sliders', maxLevel: 4, prices: [0, 950, 2100, 4000, 6600], labels: ['STOCK', 'STREET', 'SPORT', 'PRO', 'ELITE'] },
  { id: 'nitro', name: 'NITRO', desc: 'Boost thrust & discharge duration', icon: 'zap', maxLevel: 4, prices: [0, 1300, 2700, 4900, 7800], labels: ['STOCK', 'STREET', 'SPORT', 'PRO', 'ELITE'] }
];

export const DEFAULT_UPGRADES = {
  engine: 0,
  turbo: 0,
  ecu: 0,
  exhaust: 0,
  transmission: 0,
  suspension: 0,
  tires: 0,
  brakes: 0,
  differential: 0,
  nitro: 0
};

export function applyUpgradesToStats(baseStats, baseRatings, upgrades = DEFAULT_UPGRADES, tuneMult = 1.0) {
  const u = { ...DEFAULT_UPGRADES, ...(upgrades || {}) };
  const lv = (k) => Math.max(0, Math.min(4, Number(u[k]) || 0));
  const eng = lv('engine');
  const trb = lv('turbo');
  const ecu = lv('ecu');
  const exh = lv('exhaust');
  const trn = lv('transmission');
  const sus = lv('suspension');
  const tir = lv('tires');
  const brk = lv('brakes');
  const dif = lv('differential');
  const nit = lv('nitro');

  const speedMult = tuneMult * (1 + eng * 0.038 + ecu * 0.02 + exh * 0.012);
  const accelMult = (1 + (tuneMult - 1) * 0.85) * (1 + trn * 0.045 + trb * 0.035 + dif * 0.015);
  const stats = {
    ...baseStats,
    maxSpeed: baseStats.maxSpeed * speedMult,
    accel: baseStats.accel * accelMult,
    handling: baseStats.handling * (1 + sus * 0.036 + dif * 0.014),
    grip: baseStats.grip + tir * 5 + dif * 1.5,
    drift: baseStats.drift + tir * 3 + sus * 1.5 + dif * 2.5,
    brakeMult: 1 + brk * 0.12,
    boostPower: (baseStats.boostPower || 1.65) + nit * 0.08 + trb * 0.025
  };
  const clamp100 = (n) => Math.max(0, Math.min(100, Math.round(n)));
  const tuneBoost = Math.round((tuneMult - 1) * 18);
  const ratings = {
    speed: clamp100((baseRatings?.speed ?? 85) + eng * 2 + ecu * 1 + exh * 0.5 + tuneBoost * 0.4),
    accel: clamp100((baseRatings?.accel ?? 85) + trn * 2 + trb * 1.5 + dif * 0.5 + tuneBoost * 0.3),
    drift: clamp100((baseRatings?.drift ?? 80) + tir * 2 + sus * 1 + dif * 1.5),
    grip: clamp100((baseRatings?.grip ?? 85) + tir * 2 + brk * 1.5 + sus * 1)
  };
  return { stats, ratings };
}

export const SPECIAL_PERKS = [
  { id: 'twin_nos', name: 'TWIN NOS TANK', desc: '+45% Nitro duration & faster charge', price: 1800, icon: 'zap' },
  { id: 'drift_pro', name: 'DRIFT PRO TIRES', desc: '+35% Drift score & cash payout', price: 1500, icon: 'wind' },
  { id: 'armor', name: 'ARMOR CHASSIS', desc: 'Minimal slowdown on crashes/bumps', price: 2200, icon: 'shield' },
  { id: 'cash_magnet', name: 'BOUNTY BOOST', desc: '+50% Cash & REP from everything', price: 2800, icon: 'dollar' }
];

export const DEFAULT_CUSTOM = {
  paintFinish: 'metallic',
  calipers: 'factory',
  spoiler: 'stock',
  rims: 'factory',
  underglow: 'off',
  headlights: 'white',
  tint: 'clear',
  flames: 'blue',
  tune: 'stock'
};

export const CARS = [
  {
    id: 'red-wing-rs',
    category: 'TRACK',
    price: 0,
    manufacturer: 'STUTTGART RS',
    name: 'RED WING RS',
    shortName: 'RED WING RS',
    tagline: 'Track Spec · Swan-Neck Aero',
    origin: 'GERMANY',
    engine: '4.0L FLAT-6 · 518 HP',
    drivetrain: 'RWD',
    zeroTo100: '3.0s',
    previewUrl: './ui/preview_redwing.jpg',
    primaryColor: 0xc92228,
    secondaryColor: 0x16181e,
    accentColor: 0xd9a841,
    factoryRim: 0xd9a841,
    factoryCaliper: 0xff2238,
    glowColor: '#ff2ea6',
    pitchMult: 1.24,
    style: 'redwing',
    supportsPaint: true,
    supportsWindowTint: true,
    supportsSpoilerToggle: false,
    stats: { maxSpeed: 615, accel: 628, handling: 3.50, drift: 62, grip: 78, boostPower: 1.68, massKg: 1450, suspensionStiff: 1.15 },
    ratings: { speed: 92, accel: 94, drift: 84, grip: 90 }
  },
  {
    id: 'cyber-wedge',
    category: 'HYPERCAR',
    price: 0,
    manufacturer: 'PALM LABS',
    name: 'CYBER WEDGE',
    shortName: 'CYBER WEDGE',
    tagline: 'Neon Prototype · Custom Aero',
    origin: 'CUSTOM',
    engine: 'ELECTRIC AWD · 1,100 HP',
    drivetrain: 'AWD',
    zeroTo100: '2.3s',
    previewUrl: './ui/preview_cyber.jpg',
    primaryColor: 0x1e222b,
    secondaryColor: 0x0a0d14,
    accentColor: 0xff2ea6,
    glowColor: '#38bdf8',
    pitchMult: 1.38,
    style: 'cyber',
    supportsPaint: true,
    supportsWindowTint: true,
    supportsSpoilerToggle: true,
    stats: { maxSpeed: 605, accel: 625, handling: 3.34, drift: 66, grip: 72, boostPower: 1.66, massKg: 1820, suspensionStiff: 0.96 },
    ratings: { speed: 90, accel: 95, drift: 86, grip: 88 }
  },
  {
    id: 'apex-992-gt3',
    category: 'TRACK',
    name: 'APEX 992 GT3',
    shortName: 'APEX 992 GT3',
    tagline: 'GT3 Endurance Spec · Wide Wing',
    origin: 'GERMANY',
    engine: '4.2L FLAT-6 · 565 HP',
    drivetrain: 'RWD',
    zeroTo100: '2.8s',
    previewUrl: './ui/preview_gt3r.jpg',
    primaryColor: 0xd9a81e,
    secondaryColor: 0x111318,
    accentColor: 0xf5c84c,
    glowColor: '#f5c84c',
    pitchMult: 1.08,
    style: 'gt3r',
    supportsPaint: true,
    supportsWindowTint: true,
    supportsSpoilerToggle: true,
    stats: { maxSpeed: 615, accel: 618, handling: 3.42, drift: 68, grip: 78, boostPower: 1.68, massKg: 1250, suspensionStiff: 1.28 },
    ratings: { speed: 95, accel: 93, drift: 89, grip: 96 }
  },
  {
    id: 'milano-155-ti',
    category: 'STREET',
    name: 'MILANO 155 TI',
    shortName: 'MILANO 155 TI',
    tagline: 'DTM Touring Legend · V6 AWD',
    origin: 'ITALY',
    engine: '2.5L V6 TI · 490 HP',
    drivetrain: 'AWD',
    zeroTo100: '2.9s',
    previewUrl: './ui/preview_155ti.jpg',
    primaryColor: 0xd61e2a,
    secondaryColor: 0xf1f5f9,
    accentColor: 0xffffff,
    glowColor: '#ef4444',
    pitchMult: 1.18,
    style: '155ti',
    supportsPaint: true,
    supportsWindowTint: true,
    supportsSpoilerToggle: true,
    stats: { maxSpeed: 590, accel: 608, handling: 3.36, drift: 74, grip: 74, boostPower: 1.62, massKg: 1090, suspensionStiff: 1.18 },
    ratings: { speed: 88, accel: 91, drift: 94, grip: 90 }
  },
  {
    id: 'giulia-gtam',
    category: 'SPORTS',
    name: 'GIULIA GTAM',
    shortName: 'GIULIA GTAM',
    tagline: 'Track Edition · Carbon Aero',
    origin: 'ITALY',
    engine: '2.9L V6 TT · 540 HP',
    drivetrain: 'RWD',
    zeroTo100: '3.1s',
    previewUrl: './ui/preview_gtam.jpg',
    primaryColor: 0x15803d,
    secondaryColor: 0xf8fafc,
    accentColor: 0xeab308,
    glowColor: '#22c55e',
    pitchMult: 1.02,
    style: 'gtam',
    supportsPaint: true,
    supportsWindowTint: true,
    supportsSpoilerToggle: false,
    stats: { maxSpeed: 600, accel: 612, handling: 3.38, drift: 71, grip: 75, boostPower: 1.65, massKg: 1580, suspensionStiff: 1.05 },
    ratings: { speed: 92, accel: 92, drift: 91, grip: 92 }
  }
];

export function resolveCarPaint(carDef, paintIndex = 0, customHex = null) {
  if (customHex && typeof customHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(customHex)) {
    const prim = parseInt(customHex.slice(1), 16);
    return {
      ...carDef,
      paintId: 'custom',
      primaryColor: prim,
      glowColor: customHex
    };
  }
  const swatch = PAINT_SWATCHES[paintIndex % PAINT_SWATCHES.length];
  if (!swatch || swatch.id === 'factory') {
    return { ...carDef, paintId: 'factory' };
  }
  return {
    ...carDef,
    paintId: swatch.id,
    primaryColor: swatch.primary,
    secondaryColor: swatch.secondary,
    accentColor: swatch.accent,
    glowColor: `#${swatch.primary.toString(16).padStart(6, '0')}`
  };
}

export const TRACKS = [
  {
    id: 'cyber-loop',
    name: 'CYBER LOOP',
    subtitle: 'Fast Sweepers · 3 Laps',
    laps: 3,
    roadWidth: 230,
    palette: {
      bg: 0x070713, bgHex: '#070713', grid: 0x151536, gridAccent: 0x26124d,
      asphalt: 0x121324, asphaltStripe: 0x191b33, shoulder: 0x0d0e1c,
      edgeOuter: 0x00f0ff, edgeInner: 0xff2ea6, curbA: 0xff2ea6, curbB: 0xeaf6ff,
      centerLine: 0x00f0ff, boostPad: 0x00f0ff, skyline: 0x0e0c21, skylineRim: 0x331c66
    },
    controlPoints: [
      { x: 0, y: 0 }, { x: 650, y: 0 }, { x: 1180, y: -60 }, { x: 1520, y: 260 },
      { x: 1420, y: 740 }, { x: 960, y: 900 }, { x: 520, y: 720 }, { x: 240, y: 980 },
      { x: -360, y: 1080 }, { x: -940, y: 860 }, { x: -1120, y: 380 }, { x: -780, y: 20 }
    ],
    boostPadFractions: [0.06, 0.28, 0.56, 0.82]
  },
  {
    id: 'solar-canyon',
    name: 'SOLAR CANYON',
    subtitle: 'Technical Hairpins · 3 Laps',
    laps: 3,
    roadWidth: 215,
    palette: {
      bg: 0x120618, bgHex: '#120618', grid: 0x2d1036, gridAccent: 0x4d1838,
      asphalt: 0x1a1220, asphaltStripe: 0x24192c, shoulder: 0x140d19,
      edgeOuter: 0xff7a18, edgeInner: 0xff2ea6, curbA: 0xffb800, curbB: 0x24122e,
      centerLine: 0xffb800, boostPad: 0xffb800, skyline: 0x1d0b24, skylineRim: 0x702448
    },
    controlPoints: [
      { x: 0, y: 0 }, { x: 700, y: 0 }, { x: 1220, y: -180 }, { x: 1620, y: 120 },
      { x: 1320, y: 460 }, { x: 760, y: 380 }, { x: 640, y: 780 }, { x: 1120, y: 1120 },
      { x: 460, y: 1360 }, { x: -240, y: 1100 }, { x: -780, y: 1220 }, { x: -1160, y: 760 },
      { x: -820, y: 380 }, { x: -1020, y: -40 }, { x: -580, y: -120 }
    ],
    boostPadFractions: [0.05, 0.24, 0.49, 0.72, 0.9]
  },
  {
    id: 'overdrive-core',
    name: 'OVERDRIVE CORE',
    subtitle: 'High-Speed S-Curves · 3 Laps',
    laps: 3,
    roadWidth: 225,
    palette: {
      bg: 0x050e0f, bgHex: '#050e0f', grid: 0x0d2b2e, gridAccent: 0x12453b,
      asphalt: 0x0e191c, asphaltStripe: 0x142428, shoulder: 0x091315,
      edgeOuter: 0x39ff14, edgeInner: 0x00d9ff, curbA: 0x39ff14, curbB: 0xe6fff0,
      centerLine: 0x39ff14, boostPad: 0x39ff14, skyline: 0x0a1c1e, skylineRim: 0x195e4c
    },
    controlPoints: [
      { x: 0, y: 0 }, { x: 840, y: 0 }, { x: 1460, y: -220 }, { x: 1840, y: 200 },
      { x: 1520, y: 660 }, { x: 980, y: 500 }, { x: 520, y: 840 }, { x: 100, y: 520 },
      { x: -340, y: 920 }, { x: -940, y: 880 }, { x: -1340, y: 420 }, { x: -1020, y: -180 },
      { x: -560, y: -80 }
    ],
    boostPadFractions: [0.05, 0.21, 0.37, 0.59, 0.78, 0.92]
  }
];

export const AI_RIVAL_NAMES = ['NOVA', 'KAIRO', 'VEGA', 'ZERO', 'LYNX', 'ONYX'];
export const TOTAL_RACERS = 4;
export const GAME_KEY_PREFS = 'neon_drift_prefs_v1';

export function loadPrefs() {
  const defaults = {
    carIndex: 0,
    paintIndex: 0,
    customHex: null,
    tuning: null,
    trackIndex: 0,
    laps: 3,
    mode: 'race',
    muted: false,
    custom: { ...DEFAULT_CUSTOM },
    bestTimes: {},
    bestLaps: {},
    bestDriftScore: 0,
    wins: 0,
    credits: 0
  };
  try {
    const raw = CrazyGamesSDK.getItem(GAME_KEY_PREFS);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      carIndex: typeof parsed.carIndex === 'number' ? parsed.carIndex % CARS.length : 0,
      paintIndex: typeof parsed.paintIndex === 'number' ? parsed.paintIndex % PAINT_SWATCHES.length : 0,
      customHex: typeof parsed.customHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.customHex) ? parsed.customHex : null,
      tuning: parsed.tuning && typeof parsed.tuning === 'object' ? parsed.tuning : null,
      trackIndex: typeof parsed.trackIndex === 'number' ? parsed.trackIndex % TRACKS.length : 0,
      laps: parsed.laps === 5 ? 5 : 3,
      mode: parsed.mode === 'timetrial' ? 'timetrial' : 'race',
      muted: Boolean(parsed.muted),
      custom: { ...DEFAULT_CUSTOM, ...(parsed.custom || {}) },
      bestTimes: parsed.bestTimes || {},
      bestLaps: parsed.bestLaps || {},
      bestDriftScore: typeof parsed.bestDriftScore === 'number' ? parsed.bestDriftScore : 0,
      wins: typeof parsed.wins === 'number' ? parsed.wins : 0,
      credits: typeof parsed.credits === 'number' ? parsed.credits : 0
    };
  } catch {
    return defaults;
  }
}

export function savePrefs(prefs) {
  try {
    CrazyGamesSDK.setItem(GAME_KEY_PREFS, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

export function formatTime(ms) {
  const safe = Math.max(0, ms || 0);
  const mins = Math.floor(safe / 60000);
  const secs = Math.floor((safe % 60000) / 1000);
  const hundredths = Math.floor((safe % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}
