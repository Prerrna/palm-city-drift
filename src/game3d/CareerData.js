/**
 * PALM CITY DRIFT — 10-Level Open-World Career Mode
 * 10 Career Levels · 5 Unique Playable Missions Each = 50 Missions
 * Connected across Sea Link Bridge (circuitIndex 0), Main City (1), and Industrial District (2).
 */
import { CREWS, WORLD_ACTIVITIES, SIDE_BET_OPTIONS, getCrewById } from './CampaignData.js';

export { CREWS, WORLD_ACTIVITIES, SIDE_BET_OPTIONS, getCrewById };

export const CAREER_TYPE_LABELS = {
  bridge_race: 'BRIDGE RACE',
  city_race: 'CITY RACE',
  sprint: 'SPRINT',
  circuit: 'CIRCUIT',
  drag: 'DRAG DUEL',
  drift: 'DRIFT',
  stunt: 'STUNT RUN',
  time_attack: 'TIME TRIAL',
  checkpoint: 'CHECKPOINT',
  precision: 'PRECISION',
  delivery: 'DELIVERY',
  traffic: 'TRAFFIC RUN',
  pursuit: 'POLICE ESCAPE',
  roadblock: 'ROADBLOCK',
  speed_trap: 'SPEED TRAP',
  speed_zone: 'SPEED ZONE',
  elimination: 'ELIMINATION',
  rival: 'RIVAL DUEL',
  endurance: 'ENDURANCE',
  championship: 'CHAMPIONSHIP'
};

export const CAREER_LEVELS = [
  { id: 1, code: 'LV 01', title: 'THE BEGINNING', subtitle: 'First runs across the Sea Link & coastal highway', accent: '#38bdf8', theme: 'DUSK', unlockCleared: 0 },
  { id: 2, code: 'LV 02', title: 'CITY TAKEOVER', subtitle: 'Drop down into downtown skyscrapers & neon alleys', accent: '#22e58b', theme: 'NIGHT', unlockCleared: 3 },
  { id: 3, code: 'LV 03', title: 'WANTED', subtitle: 'Interceptors, roadblocks & your first police heat', accent: '#f5b942', theme: 'NIGHT', unlockCleared: 6 },
  { id: 4, code: 'LV 04', title: 'STREET CHAOS', subtitle: 'Eliminations, stunts, traffic survival & wild drifts', accent: '#fb7185', theme: 'DUSK', unlockCleared: 10 },
  { id: 5, code: 'LV 05', title: 'THE RIVALS', subtitle: 'Face Zara, Rohan & Kabir head-to-head', accent: '#ff2ea6', theme: 'NIGHT', unlockCleared: 14 },
  { id: 6, code: 'LV 06', title: 'MAXIMUM HEAT', subtitle: 'Break roadblocks & outrun relentless interceptors', accent: '#ef4444', theme: 'NIGHT', unlockCleared: 19 },
  { id: 7, code: 'LV 07', title: 'NO LIMITS', subtitle: 'Triple-digit traps, mega stunts & clean precision', accent: '#06b6d4', theme: 'DAY', unlockCleared: 24 },
  { id: 8, code: 'LV 08', title: 'UNDERGROUND EMPIRE', subtitle: 'High-stakes championships & industrial dominance', accent: '#a855f7', theme: 'NIGHT', unlockCleared: 29 },
  { id: 9, code: 'LV 09', title: 'THE FINAL HEAT', subtitle: 'Heat 5 breakouts & monsoon endurance trials', accent: '#f97316', theme: 'NIGHT', unlockCleared: 34 },
  { id: 10, code: 'LV 10', title: 'KING OF PALM CITY', subtitle: 'The grand bridge-to-city crown showdown', accent: '#facc15', theme: 'DUSK', unlockCleared: 40 }
];

const ZONE_META = {
  bridge: { label: 'SEA LINK', circuitIndex: 0 },
  city: { label: 'MAIN CITY', circuitIndex: 1 },
  industrial: { label: 'INDUSTRIAL', circuitIndex: 2 }
};

function makeMission(spec) {
  const z = ZONE_META[spec.zone] || ZONE_META.bridge;
  return {
    ...spec,
    location: spec.location || z.label,
    circuitIndex: spec.circuitIndex ?? z.circuitIndex,
    chapter: spec.tier,
    cleanBonus: spec.cleanBonus ?? Math.round((spec.rewardCash || 3000) * 0.25),
    hasRivals: spec.hasRivals ?? ['race', 'bridge_race', 'city_race', 'sprint', 'circuit', 'drag', 'rival', 'elimination', 'endurance', 'championship'].includes(spec.type),
    isChampionship: spec.type === 'championship',
    isBoss: Boolean(spec.isBoss),
    hasRoadblocks: Boolean(spec.type === 'roadblock' || spec.hasRoadblocks),
    hasTraffic: Boolean(spec.type === 'traffic' || spec.hasTraffic),
    hasCollectibles: Boolean(spec.type === 'stunt' && spec.collectibleCount)
  };
}

/**
 * 50 Unique, Fully Playable Career Missions (5 per tier across all 10 Career Levels).
 * Every mission launches directly onto its assigned zone of the connected Sea Link ↔ City map.
 */
export const CAREER_MISSIONS = [
  // ── LEVEL 1: THE BEGINNING ──
  makeMission({ id: 'c01_m1', tier: 1, order: 1, title: 'First Bridge Run', type: 'bridge_race', zone: 'bridge', timeKey: 'sunset', laps: 1, difficulty: 'EASY', unlockCompleted: 0, rewardCash: 2500, rewardXp: 220, description: 'Launch across the Bandra–Worli Sea Link and finish top 3 to announce your arrival.' }),
  makeMission({ id: 'c01_m2', tier: 1, order: 2, title: 'Coastal Warmup', type: 'speed_trap', zone: 'bridge', timeKey: 'day', laps: 1, difficulty: 'EASY', unlockCompleted: 0, rewardCash: 2200, rewardXp: 200, targetSpeedKmh: 195, silverSpeedKmh: 215, goldSpeedKmh: 240, description: 'Hit the coastal speed camera at full throttle on the Sea Link main span.' }),
  makeMission({ id: 'c01_m3', tier: 1, order: 3, title: 'First Sideways', type: 'drift', zone: 'bridge', timeKey: 'sunset', laps: 1, difficulty: 'EASY', unlockCompleted: 0, rewardCash: 2600, rewardXp: 240, driftTarget: 1500, silverDrift: 2200, goldDrift: 3200, timeLimitSec: 70, description: 'Link controlled drifts across the sweeping ocean bends.' }),
  makeMission({ id: 'c01_m4', tier: 1, order: 4, title: 'Clean Lines', type: 'precision', zone: 'bridge', timeKey: 'day', laps: 1, difficulty: 'EASY', unlockCompleted: 1, rewardCash: 3000, rewardXp: 260, collisionLimit: 3, timeLimitSec: 95, description: 'Run from the bridge down toward the coast without scraping the barriers.' }),
  makeMission({ id: 'c01_m5', tier: 1, order: 5, title: 'Rookie Invitation', type: 'rival', zone: 'bridge', timeKey: 'sunset', laps: 1, difficulty: 'MEDIUM', unlockCompleted: 2, rewardCash: 4200, rewardXp: 360, crewId: 'apex_syndicate', rivalName: 'ZARA', description: 'One-on-one dusk duel against Zara of Apex Syndicate.' }),

  // ── LEVEL 2: CITY TAKEOVER ──
  makeMission({ id: 'c02_m1', tier: 2, order: 1, title: 'Downtown Descent', type: 'city_race', zone: 'city', timeKey: 'sunset', laps: 1, difficulty: 'MEDIUM', unlockCompleted: 3, rewardCash: 4500, rewardXp: 380, description: 'Start inside Main City skyscrapers and blast back toward the Sea Link.' }),
  makeMission({ id: 'c02_m2', tier: 2, order: 2, title: 'Neon Boulevard', type: 'sprint', zone: 'city', timeKey: 'night', laps: 1, difficulty: 'MEDIUM', unlockCompleted: 3, rewardCash: 4800, rewardXp: 400, description: 'High-speed midnight sprint through downtown avenues onto the bridge.' }),
  makeMission({ id: 'c02_m3', tier: 2, order: 3, title: 'Industrial Pulse', type: 'speed_zone', zone: 'industrial', timeKey: 'day', laps: 1, difficulty: 'MEDIUM', unlockCompleted: 4, rewardCash: 4400, rewardXp: 380, targetAvgKmh: 145, silverAvgKmh: 170, goldAvgKmh: 195, timeLimitSec: 75, description: 'Maintain blistering average speed along the Industrial District straight.' }),
  makeMission({ id: 'c02_m4', tier: 2, order: 4, title: 'Rush Hour Run', type: 'traffic', zone: 'city', timeKey: 'sunset', laps: 1, difficulty: 'MEDIUM', unlockCompleted: 4, rewardCash: 5000, rewardXp: 420, trafficCount: 10, collisionLimit: 4, timeLimitSec: 95, description: 'Thread cleanly through dense city traffic back to the coastal highway.' }),
  makeMission({ id: 'c02_m5', tier: 2, order: 5, title: 'Skyline Takeover', type: 'circuit', zone: 'city', timeKey: 'night', laps: 2, difficulty: 'MEDIUM', unlockCompleted: 5, rewardCash: 6200, rewardXp: 500, crewId: 'apex_syndicate', description: 'Two full laps connecting Main City and the Sea Link under streetlights.' }),

  // ── LEVEL 3: WANTED ──
  makeMission({ id: 'c03_m1', tier: 3, order: 1, title: 'First Sirens', type: 'pursuit', zone: 'bridge', timeKey: 'night', laps: 1, difficulty: 'MEDIUM', unlockCompleted: 6, rewardCash: 5800, rewardXp: 460, heatTarget: 1, escapeDurationSec: 38, description: 'Crown Victoria interceptors are on your tail — survive the Sea Link chase.' }),
  makeMission({ id: 'c03_m2', tier: 3, order: 2, title: 'Barricade Dash', type: 'roadblock', zone: 'industrial', timeKey: 'night', laps: 1, difficulty: 'MEDIUM', unlockCompleted: 6, rewardCash: 6400, rewardXp: 520, heatTarget: 2, roadblockCount: 3, collisionLimit: 4, timeLimitSec: 90, description: 'Slip past police roadblocks blocking the Industrial corridor.' }),
  makeMission({ id: 'c03_m3', tier: 3, order: 3, title: 'Hot Package', type: 'delivery', zone: 'city', timeKey: 'night', laps: 1, difficulty: 'MEDIUM', unlockCompleted: 7, rewardCash: 6000, rewardXp: 480, heatTarget: 1, minIntegrity: 60, timeLimitSec: 95, description: 'Deliver a tuned supercar from Main City to the bridge with minimal damage.' }),
  makeMission({ id: 'c03_m4', tier: 3, order: 4, title: 'Midnight Escape', type: 'pursuit', zone: 'city', timeKey: 'night', laps: 1, difficulty: 'HARD', unlockCompleted: 8, rewardCash: 7200, rewardXp: 580, heatTarget: 2, escapeDurationSec: 46, description: 'Stay flat out from downtown onto the highway until the pursuit breaks.' }),
  makeMission({ id: 'c03_m5', tier: 3, order: 5, title: 'Checkpoint Pursuit', type: 'checkpoint', zone: 'bridge', timeKey: 'night', laps: 1, difficulty: 'HARD', unlockCompleted: 9, rewardCash: 7500, rewardXp: 600, heatTarget: 2, timeLimitSec: 88, goldTimeSec: 64, silverTimeSec: 76, description: 'Beat the clock through Sea Link checkpoints with interceptors closing in.' }),

  // ── LEVEL 4: STREET CHAOS ──
  makeMission({ id: 'c04_m1', tier: 4, order: 1, title: 'Last Car Standing', type: 'elimination', zone: 'bridge', timeKey: 'sunset', laps: 2, difficulty: 'HARD', unlockCompleted: 10, rewardCash: 7800, rewardXp: 620, elimIntervalSec: 20, description: 'Every 20 seconds last place is knocked out — survive to the front.' }),
  makeMission({ id: 'c04_m2', tier: 4, order: 2, title: 'Showtime Stunts', type: 'stunt', zone: 'city', timeKey: 'sunset', laps: 1, difficulty: 'MEDIUM', unlockCompleted: 10, rewardCash: 7200, rewardXp: 580, stuntTarget: 2800, silverStunt: 4000, goldStunt: 5600, collectibleCount: 8, timeLimitSec: 80, description: 'Chain high-speed drifts, nitro boosts, and stunt tokens across Main City.' }),
  makeMission({ id: 'c04_m3', tier: 4, order: 3, title: 'Downtown Drift Show', type: 'drift', zone: 'city', timeKey: 'night', laps: 1, difficulty: 'HARD', unlockCompleted: 11, rewardCash: 8000, rewardXp: 640, driftTarget: 3000, silverDrift: 4200, goldDrift: 5600, timeLimitSec: 75, description: 'Light up the wet downtown asphalt with continuous sideways combos.' }),
  makeMission({ id: 'c04_m4', tier: 4, order: 4, title: 'Docks Traffic Blitz', type: 'traffic', zone: 'industrial', timeKey: 'day', laps: 1, difficulty: 'HARD', unlockCompleted: 12, rewardCash: 8200, rewardXp: 660, trafficCount: 14, collisionLimit: 3, timeLimitSec: 85, description: 'Weave at speed past freight-lane traffic inside the Industrial District.' }),
  makeMission({ id: 'c04_m5', tier: 4, order: 5, title: 'Chaos Duel', type: 'drag', zone: 'bridge', timeKey: 'sunset', laps: 1, difficulty: 'HARD', unlockCompleted: 13, rewardCash: 8800, rewardXp: 700, crewId: 'night_vectors', description: 'Flat-out drag shootout across the Sea Link span — only 1st counts.' }),

  // ── LEVEL 5: THE RIVALS ──
  makeMission({ id: 'c05_m1', tier: 5, order: 1, title: 'Zara Rematch', type: 'rival', zone: 'bridge', timeKey: 'sunset', laps: 2, difficulty: 'HARD', unlockCompleted: 14, rewardCash: 9500, rewardXp: 740, crewId: 'apex_syndicate', rivalName: 'ZARA', isBoss: true, description: 'Zara demands a dusk rematch on her home Sea Link span.' }),
  makeMission({ id: 'c05_m2', tier: 5, order: 2, title: 'Rohan Night Pull', type: 'rival', zone: 'city', timeKey: 'night', laps: 1, difficulty: 'HARD', unlockCompleted: 14, rewardCash: 10200, rewardXp: 800, crewId: 'night_vectors', rivalName: 'ROHAN', isBoss: true, description: 'Face Rohan of Night Vectors from downtown onto the coastal highway.' }),
  makeMission({ id: 'c05_m3', tier: 5, order: 3, title: 'Kabir Rain Slide', type: 'drift', zone: 'industrial', timeKey: 'night', rain: true, laps: 1, difficulty: 'HARD', unlockCompleted: 15, rewardCash: 10500, rewardXp: 820, crewId: 'monsoon_kings', rivalName: 'KABIR', driftTarget: 3600, silverDrift: 4800, goldDrift: 6400, timeLimitSec: 80, description: 'Out-drift Monsoon Kings leader Kabir through soaked industrial bends.' }),
  makeMission({ id: 'c05_m4', tier: 5, order: 4, title: 'Crew Elimination', type: 'elimination', zone: 'city', timeKey: 'night', laps: 2, difficulty: 'HARD', unlockCompleted: 16, rewardCash: 10800, rewardXp: 840, elimIntervalSec: 18, description: 'Four crews collide in a ruthless downtown knockout.' }),
  makeMission({ id: 'c05_m5', tier: 5, order: 5, title: 'Rival Qualifier', type: 'time_attack', zone: 'bridge', timeKey: 'sunset', laps: 1, difficulty: 'HARD', unlockCompleted: 17, rewardCash: 11500, rewardXp: 900, timeLimitSec: 82, goldTimeSec: 60, silverTimeSec: 70, description: 'Set a blistering qualifying lap to unlock Maximum Heat.' }),

  // ── LEVEL 6: MAXIMUM HEAT ──
  makeMission({ id: 'c06_m1', tier: 6, order: 1, title: 'Heat Level 3', type: 'pursuit', zone: 'bridge', timeKey: 'night', laps: 1, difficulty: 'HARD', unlockCompleted: 19, rewardCash: 12000, rewardXp: 920, heatTarget: 3, escapeDurationSec: 52, description: 'Heavy interceptor pursuit — hold speed across the Sea Link for 52s.' }),
  makeMission({ id: 'c06_m2', tier: 6, order: 2, title: 'Roadblock Gauntlet', type: 'roadblock', zone: 'city', timeKey: 'night', laps: 1, difficulty: 'HARD', unlockCompleted: 19, rewardCash: 12500, rewardXp: 960, heatTarget: 3, roadblockCount: 5, collisionLimit: 3, timeLimitSec: 86, description: 'Dodge 5 staggered police barricades stretching out of Main City.' }),
  makeMission({ id: 'c06_m3', tier: 6, order: 3, title: 'Armored Delivery', type: 'delivery', zone: 'industrial', timeKey: 'night', rain: true, laps: 1, difficulty: 'HARD', unlockCompleted: 20, rewardCash: 12800, rewardXp: 980, heatTarget: 3, minIntegrity: 70, timeLimitSec: 90, description: 'Deliver a prize import through monsoon rain with sirens blaring.' }),
  makeMission({ id: 'c06_m4', tier: 6, order: 4, title: 'Night Interceptor', type: 'city_race', zone: 'city', timeKey: 'night', laps: 2, difficulty: 'HARD', unlockCompleted: 21, rewardCash: 13200, rewardXp: 1020, heatTarget: 3, description: 'Beat rival drivers while Crown Victorias swarm the city loop.' }),
  makeMission({ id: 'c06_m5', tier: 6, order: 5, title: 'Breakout Run', type: 'pursuit', zone: 'industrial', timeKey: 'night', rain: true, laps: 1, difficulty: 'VERY HARD', unlockCompleted: 22, rewardCash: 14500, rewardXp: 1120, heatTarget: 4, escapeDurationSec: 58, description: 'Survive a relentless rain-soaked pursuit across every zone.' }),

  // ── LEVEL 7: NO LIMITS ──
  makeMission({ id: 'c07_m1', tier: 7, order: 1, title: 'Sea Link Record', type: 'speed_trap', zone: 'bridge', timeKey: 'day', laps: 1, difficulty: 'HARD', unlockCompleted: 24, rewardCash: 13800, rewardXp: 1040, targetSpeedKmh: 245, silverSpeedKmh: 268, goldSpeedKmh: 292, description: 'Shatter the coastal speed camera record above 245 KM/H.' }),
  makeMission({ id: 'c07_m2', tier: 7, order: 2, title: 'Apex Stunt Rush', type: 'stunt', zone: 'bridge', timeKey: 'sunset', laps: 1, difficulty: 'HARD', unlockCompleted: 24, rewardCash: 14200, rewardXp: 1080, stuntTarget: 4200, silverStunt: 5600, goldStunt: 7200, collectibleCount: 10, timeLimitSec: 82, description: 'Chain maximum drifts, boosts, and 10 stunt rings across the bay.' }),
  makeMission({ id: 'c07_m3', tier: 7, order: 3, title: 'Twin-Lane Drag', type: 'drag', zone: 'industrial', timeKey: 'day', laps: 1, difficulty: 'HARD', unlockCompleted: 25, rewardCash: 14800, rewardXp: 1100, description: 'Full-boost straight-line battle down the Industrial District.' }),
  makeMission({ id: 'c07_m4', tier: 7, order: 4, title: 'Surgical Apex', type: 'precision', zone: 'city', timeKey: 'day', laps: 1, difficulty: 'VERY HARD', unlockCompleted: 26, rewardCash: 15200, rewardXp: 1160, collisionLimit: 1, timeLimitSec: 84, description: 'Zero margin for error — max 1 light scrape through the entire city.' }),
  makeMission({ id: 'c07_m5', tier: 7, order: 5, title: 'Connected Endurance', type: 'endurance', zone: 'bridge', timeKey: 'sunset', laps: 3, difficulty: 'VERY HARD', unlockCompleted: 27, rewardCash: 17500, rewardXp: 1300, description: 'Three demanding laps connecting the Sea Link, Industrial, and Main City.' }),

  // ── LEVEL 8: UNDERGROUND EMPIRE ──
  makeMission({ id: 'c08_m1', tier: 8, order: 1, title: 'Empire Qualifier', type: 'sprint', zone: 'city', timeKey: 'night', laps: 1, difficulty: 'VERY HARD', unlockCompleted: 29, rewardCash: 16800, rewardXp: 1240, heatTarget: 2, description: 'Win the underground qualifier to enter the Empire Championship.' }),
  makeMission({ id: 'c08_m2', tier: 8, order: 2, title: 'Empire Drift King', type: 'drift', zone: 'bridge', timeKey: 'night', rain: true, laps: 1, difficulty: 'VERY HARD', unlockCompleted: 29, rewardCash: 17200, rewardXp: 1280, driftTarget: 4600, silverDrift: 6000, goldDrift: 7800, timeLimitSec: 82, description: 'Claim the Drift Crown in slick night conditions.' }),
  makeMission({ id: 'c08_m3', tier: 8, order: 3, title: 'Docks Gauntlet', type: 'roadblock', zone: 'industrial', timeKey: 'night', laps: 1, difficulty: 'VERY HARD', unlockCompleted: 30, rewardCash: 18000, rewardXp: 1340, heatTarget: 4, roadblockCount: 6, collisionLimit: 2, timeLimitSec: 82, description: 'Thread 6 police barricades in the dark with zero hesitation.' }),
  makeMission({ id: 'c08_m4', tier: 8, order: 4, title: 'Empire Series', type: 'championship', zone: 'bridge', timeKey: 'sunset', laps: 1, difficulty: 'VERY HARD', unlockCompleted: 31, rewardCash: 22000, rewardXp: 1650, championshipRounds: [{ label: 'ROUND 1 · SEA LINK', timeKey: 'day', rain: false }, { label: 'ROUND 2 · DUSK RUN', timeKey: 'sunset', rain: false }, { label: 'ROUND 3 · NIGHT RAIN', timeKey: 'night', rain: true }], description: 'Three-round underground series awarding championship points.' }),
  makeMission({ id: 'c08_m5', tier: 8, order: 5, title: 'Kabir Finale', type: 'rival', zone: 'industrial', timeKey: 'night', rain: true, laps: 2, difficulty: 'VERY HARD', unlockCompleted: 32, rewardCash: 20500, rewardXp: 1500, crewId: 'monsoon_kings', rivalName: 'KABIR', isBoss: true, description: 'Dethrone Kabir on his soaked home turf.' }),

  // ── LEVEL 9: THE FINAL HEAT ──
  makeMission({ id: 'c09_m1', tier: 9, order: 1, title: 'Heat Level 5', type: 'pursuit', zone: 'city', timeKey: 'night', laps: 1, difficulty: 'VERY HARD', unlockCompleted: 34, rewardCash: 21000, rewardXp: 1560, heatTarget: 5, escapeDurationSec: 64, description: 'Full city lockdown — outrun Heat 5 interceptors for 64 seconds.' }),
  makeMission({ id: 'c09_m2', tier: 9, order: 2, title: 'Traffic Nightmare', type: 'traffic', zone: 'city', timeKey: 'night', rain: true, laps: 1, difficulty: 'VERY HARD', unlockCompleted: 34, rewardCash: 21500, rewardXp: 1600, heatTarget: 3, trafficCount: 16, collisionLimit: 2, timeLimitSec: 84, description: 'Sprint through packed midnight traffic while dodging police pressure.' }),
  makeMission({ id: 'c09_m3', tier: 9, order: 3, title: 'Monsoon Endurance', type: 'endurance', zone: 'bridge', timeKey: 'night', rain: true, laps: 3, difficulty: 'VERY HARD', unlockCompleted: 35, rewardCash: 23000, rewardXp: 1700, heatTarget: 2, description: 'Three storm-lashed laps spanning ocean cables and skyscraper canyons.' }),
  makeMission({ id: 'c09_m4', tier: 9, order: 4, title: 'Final Qualifier', type: 'speed_zone', zone: 'bridge', timeKey: 'sunset', laps: 1, difficulty: 'VERY HARD', unlockCompleted: 36, rewardCash: 22500, rewardXp: 1680, targetAvgKmh: 185, silverAvgKmh: 210, goldAvgKmh: 232, timeLimitSec: 70, description: 'Hold relentless speed across the Sea Link to face Vikram.' }),
  makeMission({ id: 'c09_m5', tier: 9, order: 5, title: 'Vikram Trial', type: 'rival', zone: 'bridge', timeKey: 'night', laps: 2, difficulty: 'VERY HARD', unlockCompleted: 37, rewardCash: 26000, rewardXp: 1900, crewId: 'iron_sea_guard', rivalName: 'VIKRAM', isBoss: true, heatTarget: 4, description: 'Prove you belong in the final showdown against Vikram.' }),

  // ── LEVEL 10: KING OF PALM CITY ──
  makeMission({ id: 'c10_m1', tier: 10, order: 1, title: 'Crown Speed Trap', type: 'speed_trap', zone: 'bridge', timeKey: 'sunset', laps: 1, difficulty: 'VERY HARD', unlockCompleted: 40, rewardCash: 24000, rewardXp: 1750, targetSpeedKmh: 260, silverSpeedKmh: 282, goldSpeedKmh: 305, description: 'Hit legendary speed across the Bandra–Worli Sea Link.' }),
  makeMission({ id: 'c10_m2', tier: 10, order: 2, title: 'Downtown Legend Drift', type: 'drift', zone: 'city', timeKey: 'sunset', laps: 1, difficulty: 'VERY HARD', unlockCompleted: 40, rewardCash: 25000, rewardXp: 1820, driftTarget: 5500, silverDrift: 7200, goldDrift: 9200, timeLimitSec: 85, description: 'Set an untouchable golden-hour drift score inside Main City.' }),
  makeMission({ id: 'c10_m3', tier: 10, order: 3, title: 'Ultimate Breakout', type: 'roadblock', zone: 'bridge', timeKey: 'night', rain: true, laps: 1, difficulty: 'VERY HARD', unlockCompleted: 41, rewardCash: 28000, rewardXp: 2050, heatTarget: 5, roadblockCount: 7, collisionLimit: 2, timeLimitSec: 82, description: 'Smash through Palm City’s heaviest blockade under full sirens.' }),
  makeMission({ id: 'c10_m4', tier: 10, order: 4, title: 'Grand Championship', type: 'championship', zone: 'bridge', timeKey: 'sunset', laps: 1, difficulty: 'VERY HARD', unlockCompleted: 42, rewardCash: 38000, rewardXp: 2800, championshipRounds: [{ label: 'ROUND 1 · SEA LINK DAWN', timeKey: 'day', rain: false }, { label: 'ROUND 2 · GOLDEN DUSK', timeKey: 'sunset', rain: false }, { label: 'ROUND 3 · MIDNIGHT CITY', timeKey: 'night', rain: false }, { label: 'ROUND 4 · FINAL STORM', timeKey: 'night', rain: true }], description: 'Four epic rounds deciding the Palm City Grand Trophy.' }),
  makeMission({ id: 'c10_m5', tier: 10, order: 5, title: 'King of Palm City', type: 'rival', zone: 'bridge', timeKey: 'sunset', laps: 2, difficulty: 'VERY HARD', unlockCompleted: 44, rewardCash: 50000, rewardXp: 3600, crewId: 'iron_sea_guard', rivalName: 'VIKRAM', isBoss: true, heatTarget: 3, description: 'One final dusk battle from the Sea Link through the city for the crown.' })
];

export function getMissionsForTier(tierId) {
  return CAREER_MISSIONS.filter((m) => m.tier === tierId).sort((a, b) => a.order - b.order);
}
