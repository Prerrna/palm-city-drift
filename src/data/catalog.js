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
    { id: 'red', label: 'RED', color: 0xff2238, price: 0 },
    { id: 'yellow', label: 'YELLOW', color: 0xffcf00, price: 400 },
    { id: 'cyan', label: 'CYAN', color: 0x00e5ff, price: 500 },
    { id: 'lime', label: 'LIME', color: 0x39ff14, price: 500 },
    { id: 'orange', label: 'ORANGE', color: 0xff6a00, price: 400 },
    { id: 'black', label: 'BLACK', color: 0x181c24, price: 300 }
  ],
  spoilers: [
    { id: 'stock', label: 'STOCK', price: 0 },
    { id: 'none', label: 'NONE', price: 0 },
    { id: 'ducktail', label: 'DUCKTAIL', price: 600 },
    { id: 'gt', label: 'GT CARBON', price: 1200 },
    { id: 'swan', label: 'SWAN-NECK', price: 2000 }
  ],
  rims: [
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
  tint: [
    { id: 'clear', label: 'CLEAR', opacity: 0.42, color: 0x2a4564, price: 0 },
    { id: 'light', label: 'LIGHT', opacity: 0.68, color: 0x152538, price: 300 },
    { id: 'dark', label: 'DARK', opacity: 0.88, color: 0x0a111c, price: 600 },
    { id: 'limo', label: 'LIMO', opacity: 0.98, color: 0x04060b, price: 900 }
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
  tune: [
    { id: 'stock', label: 'STOCK', mult: 1.0, price: 0 },
    { id: 'stage1', label: 'STAGE 1', mult: 1.12, price: 1000 },
    { id: 'stage2', label: 'STAGE 2', mult: 1.24, price: 2500 },
    { id: 'beast', label: 'BEAST', mult: 1.38, price: 6000 }
  ]
};

export const SPECIAL_PERKS = [
  { id: 'twin_nos', name: 'TWIN NOS TANK', desc: '+45% Nitro duration & faster charge', price: 1800, icon: '⚡' },
  { id: 'drift_pro', name: 'DRIFT PRO TIRES', desc: '+35% Drift score & cash payout', price: 1500, icon: '💨' },
  { id: 'jammer', name: 'POLICE JAMMER', desc: 'Escape police pursuits 2× faster', price: 3000, icon: '📡' },
  { id: 'armor', name: 'ARMOR CHASSIS', desc: 'Minimal slowdown on crashes/bumps', price: 2200, icon: '🛡' },
  { id: 'cash_magnet', name: 'BOUNTY BOOST', desc: '+50% Cash & REP from everything', price: 2800, icon: '💰' }
];

export const WIDEBODY_PRICE = 2400;
export const SCOOP_PRICE = 900;

export const DEFAULT_CUSTOM = {
  paintFinish: 'metallic',
  calipers: 'red',
  spoiler: 'stock',
  rims: 'silver',
  underglow: 'off',
  tint: 'clear',
  headlights: 'white',
  flames: 'blue',
  widebody: false,
  roofScoop: false,
  tune: 'stock'
};

export const CARS = [
  {
    id: 'red-wing-rs',
    price: 0,
    name: 'RED WING RS',
    shortName: 'RED WING RS',
    tagline: 'Track Spec · Guards Red · Gold Rims',
    origin: 'GERMANY',
    engine: '4.0L FLAT-6 · 518 HP',
    drivetrain: 'RWD',
    zeroTo100: '3.0s',
    primaryColor: 0xc92228,
    secondaryColor: 0x16181e,
    accentColor: 0xd9a841,
    factoryRim: 0xd9a841,
    factoryCaliper: 0xff2238,
    glowColor: '#ff2b3a',
    pitchMult: 1.22,
    style: 'redwing',
    stats: { maxSpeed: 600, accel: 615, handling: 3.46, drift: 62, grip: 76, boostPower: 1.66 },
    ratings: { speed: 94, accel: 95, drift: 84, grip: 96 }
  },
  {
    id: 'sunburst-rs',
    price: 2500,
    name: 'SUNBURST RS',
    shortName: 'SUNBURST RS',
    tagline: 'Clubsport · Signal Yellow · Carbon Aero',
    origin: 'GERMANY',
    engine: '4.0L FLAT-6 · 545 HP',
    drivetrain: 'RWD',
    zeroTo100: '2.9s',
    primaryColor: 0xf2b705,
    secondaryColor: 0x16181e,
    accentColor: 0x181b22,
    factoryRim: 0x22262e,
    factoryCaliper: 0xe0162b,
    glowColor: '#ffc824',
    pitchMult: 1.26,
    style: 'redwing',
    stats: { maxSpeed: 608, accel: 620, handling: 3.48, drift: 63, grip: 77, boostPower: 1.67 },
    ratings: { speed: 96, accel: 97, drift: 85, grip: 97 }
  },
  {
    id: 'alpine-rs',
    price: 4500,
    name: 'ALPINE RS',
    shortName: 'ALPINE RS',
    tagline: 'Weissach Pack · Chalk White · Silver Rims',
    origin: 'GERMANY',
    engine: '4.0L FLAT-6 · 565 HP',
    drivetrain: 'RWD',
    zeroTo100: '2.8s',
    primaryColor: 0xe6e9ef,
    secondaryColor: 0x14171f,
    accentColor: 0xff2238,
    factoryRim: 0xd4dbe6,
    factoryCaliper: 0xe0162b,
    glowColor: '#d9ecff',
    pitchMult: 1.28,
    style: 'redwing',
    stats: { maxSpeed: 615, accel: 626, handling: 3.50, drift: 64, grip: 78, boostPower: 1.69 },
    ratings: { speed: 97, accel: 98, drift: 86, grip: 98 }
  },
  {
    id: 'cobalt-rs',
    price: 7000,
    name: 'COBALT RS',
    shortName: 'COBALT RS',
    tagline: 'Sea Link Edition · Shark Blue · Gold Rims',
    origin: 'GERMANY',
    engine: '4.0L FLAT-6 · 590 HP',
    drivetrain: 'RWD',
    zeroTo100: '2.7s',
    primaryColor: 0x0f75d6,
    secondaryColor: 0x0f1622,
    accentColor: 0xffcf00,
    factoryRim: 0xd9a841,
    factoryCaliper: 0xffcf00,
    glowColor: '#2998ff',
    pitchMult: 1.30,
    style: 'redwing',
    stats: { maxSpeed: 622, accel: 632, handling: 3.52, drift: 65, grip: 79, boostPower: 1.70 },
    ratings: { speed: 98, accel: 99, drift: 88, grip: 99 }
  },
  {
    id: 'obsidian-rs',
    price: 9500,
    name: 'OBSIDIAN RS',
    shortName: 'OBSIDIAN RS',
    tagline: 'Night Spec · Satin Jet Black · Bronze Rims',
    origin: 'GERMANY',
    engine: '4.0L FLAT-6 · 610 HP',
    drivetrain: 'AWD',
    zeroTo100: '2.6s',
    primaryColor: 0x1a1e26,
    secondaryColor: 0x0d1016,
    accentColor: 0xd9a841,
    factoryRim: 0xb88b4a,
    factoryCaliper: 0xff2238,
    glowColor: '#a8b8d0',
    pitchMult: 1.18,
    style: 'redwing',
    stats: { maxSpeed: 630, accel: 638, handling: 3.54, drift: 66, grip: 80, boostPower: 1.72 },
    ratings: { speed: 99, accel: 99, drift: 90, grip: 100 }
  },
  {
    id: 'emerald-rs',
    price: 14000,
    name: 'EMERALD RS',
    shortName: 'EMERALD RS',
    tagline: 'Hyper Track · Acid Green · Gold Rims',
    origin: 'GERMANY',
    engine: '4.2L FLAT-6 · 640 HP',
    drivetrain: 'AWD',
    zeroTo100: '2.5s',
    primaryColor: 0x1d8a4b,
    secondaryColor: 0x0b1f14,
    accentColor: 0xd9a841,
    factoryRim: 0xd9a841,
    factoryCaliper: 0xffcf00,
    glowColor: '#39ff8c',
    pitchMult: 1.32,
    style: 'redwing',
    stats: { maxSpeed: 642, accel: 645, handling: 3.56, drift: 67, grip: 82, boostPower: 1.74 },
    ratings: { speed: 100, accel: 100, drift: 92, grip: 100 }
  }
];

export function resolveCarPaint(carDef, paintIndex = 0) {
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
