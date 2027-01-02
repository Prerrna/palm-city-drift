/**
 * Original Palm City Campaign Data — "PALM CITY: RISE OF THE STREETS"
 * 5 Chapters · 28 Distinct Playable Missions · 4 Original Rival Crews
 * 12 Race Types · Side Bets · Open-World Activities · Stylized SVG Art
 * Zero copyrighted names, characters, dialogue, or external image files.
 */

export const CREWS = [
  {
    id: 'apex_syndicate',
    name: 'APEX SYNDICATE',
    leader: 'ZARA',
    fullName: 'Zara Kulkarni',
    title: 'Dusk Circuit Tactician',
    color: '#ff2ea6',
    style: 'Clean racing lines & late braking',
    aggression: 0.55,
    difficulty: 'MEDIUM',
    carPref: 'Red Wing RS',
    bio: 'Runs the sunset meetups on Bandra Approach. Values razor-sharp exits over reckless bumping.',
    taunt: 'Clean lines win this span. Let us see if your nerves hold past the first pylon.',
    victoryLine: 'Respect. The dusk lanes belong to you tonight — watch out for Rohan after dark.',
    emblemSvg: `<svg viewBox="0 0 48 48" fill="none"><polygon points="24,4 44,40 24,32 4,40" fill="rgba(255,46,166,0.22)" stroke="#ff2ea6" stroke-width="2.4"/><path d="M24 14 L32 30 L24 26 L16 30 Z" fill="#ff2ea6"/></svg>`,
    portraitSvg: `<svg viewBox="0 0 64 64" fill="none"><rect width="64" height="64" rx="10" fill="#1b0e20"/><circle cx="32" cy="26" r="12" fill="#d9a07a"/><path d="M18 27 Q20 12 32 12 Q45 12 46 28 Q42 18 32 18 Q22 18 18 27Z" fill="#18131d"/><path d="M12 62 Q16 42 32 42 Q48 42 52 62Z" fill="#ff2ea6"/><path d="M24 44 L32 54 L40 44" stroke="#fff" stroke-width="2" fill="none"/><rect x="20" y="23" width="24" height="5" rx="2.5" fill="rgba(16,18,30,0.82)" stroke="#ff2ea6" stroke-width="1"/></svg>`
  },
  {
    id: 'night_vectors',
    name: 'NIGHT VECTORS',
    leader: 'ROHAN',
    fullName: 'Rohan Mehta',
    title: 'Expressway Speed Demon',
    color: '#38bdf8',
    style: 'Slipstream drafts & flat-out launches',
    aggression: 0.72,
    difficulty: 'HARD',
    carPref: 'Cyber Wedge',
    bio: 'Owns the midnight expressway records. Lives for twin-lane launches and nitro exits.',
    taunt: 'You want the midnight crown? Hold flat across the cables and do not blink.',
    victoryLine: 'Fastest pull I have seen all season. Take the expressway key — Kabir is waiting.',
    emblemSvg: `<svg viewBox="0 0 48 48" fill="none"><polygon points="8,10 40,24 8,38 18,24" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" stroke-width="2.4"/><line x1="22" y1="24" x2="40" y2="24" stroke="#38bdf8" stroke-width="2.4"/></svg>`,
    portraitSvg: `<svg viewBox="0 0 64 64" fill="none"><rect width="64" height="64" rx="10" fill="#0b1726"/><circle cx="32" cy="26" r="12" fill="#c68e68"/><path d="M20 24 Q24 12 36 13 Q44 15 44 26 Q38 17 24 20Z" fill="#111827"/><path d="M12 62 Q16 42 32 42 Q48 42 52 62Z" fill="#1e293b"/><path d="M22 43 L32 62 L42 43" fill="#38bdf8"/><rect x="21" y="23" width="22" height="5" rx="2.5" fill="rgba(10,18,34,0.85)" stroke="#38bdf8" stroke-width="1"/></svg>`
  },
  {
    id: 'monsoon_kings',
    name: 'MONSOON KINGS',
    leader: 'KABIR',
    fullName: 'Kabir Desai',
    title: 'Wet-Tarmac Drift Master',
    color: '#f5b942',
    style: 'Wide linked slides in rain & dusk',
    aggression: 0.68,
    difficulty: 'HARD',
    carPref: 'Red Wing RS',
    bio: 'Unbeaten in rain-slicked sweepers. Measures speed sideways instead of in a straight line.',
    taunt: 'Anyone can drive straight. Let us see how long you stay smooth with the rear stepping out.',
    victoryLine: 'Pure control out there. You earned the Drift Crown — now survive Vikram and the sirens.',
    emblemSvg: `<svg viewBox="0 0 48 48" fill="none"><path d="M8 34 L14 14 L24 24 L34 14 L40 34 Z" fill="rgba(245,185,66,0.22)" stroke="#f5b942" stroke-width="2.4" stroke-linejoin="round"/><circle cx="24" cy="39" r="3" fill="#f5b942"/></svg>`,
    portraitSvg: `<svg viewBox="0 0 64 64" fill="none"><rect width="64" height="64" rx="10" fill="#21180b"/><circle cx="32" cy="26" r="12" fill="#b97d56"/><path d="M20 22 Q24 11 32 11 Q42 11 44 24 L38 19 L26 19 Z" fill="#171412"/><path d="M12 62 Q16 42 32 42 Q48 42 52 62Z" fill="#d97706"/><path d="M24 46 H40" stroke="#fef3c7" stroke-width="3"/></svg>`
  },
  {
    id: 'iron_sea_guard',
    name: 'IRON SEA GUARD',
    leader: 'VIKRAM',
    fullName: 'Vikram Nair',
    title: 'Undefeated Street Champion',
    color: '#ef4444',
    style: 'Relentless pressure & high-heat mastery',
    aggression: 0.88,
    difficulty: 'VERY HARD',
    carPref: 'Cyber Wedge',
    bio: 'Reigning legend of Palm City. Only accepts challengers who conquer every crew and survive full heat.',
    taunt: 'Four crews fell behind you, rookie. One final run across the Sea Link decides who owns these streets.',
    victoryLine: 'No excuses — you drove like a legend. Palm City has a new champion.',
    emblemSvg: `<svg viewBox="0 0 48 48" fill="none"><path d="M24 4 L40 12 V26 C40 35 32 41 24 44 C16 41 8 35 8 26 V12 Z" fill="rgba(239,68,68,0.2)" stroke="#ef4444" stroke-width="2.4"/><line x1="24" y1="14" x2="24" y2="34" stroke="#ef4444" stroke-width="2.8"/></svg>`,
    portraitSvg: `<svg viewBox="0 0 64 64" fill="none"><rect width="64" height="64" rx="10" fill="#230d10"/><circle cx="32" cy="26" r="12" fill="#a86f49"/><path d="M19 25 Q22 10 32 10 Q42 10 45 25 L40 18 L24 18 Z" fill="#0f0f12"/><path d="M12 62 Q16 42 32 42 Q48 42 52 62Z" fill="#18181b"/><path d="M16 44 L32 58 L48 44" stroke="#ef4444" stroke-width="3.5" fill="none"/></svg>`
  }
];

export const CHAPTERS = [
  {
    id: 1,
    code: 'CH 01',
    title: 'THE UNKNOWN DRIVER',
    subtitle: 'Prove yourself at dusk on the Bandra–Worli coast',
    accent: '#ff2ea6',
    timeTheme: 'DUSK',
    crewId: 'apex_syndicate',
    unlockCleared: 0
  },
  {
    id: 2,
    code: 'CH 02',
    title: 'UNDERGROUND',
    subtitle: 'Midnight sprints, drift kings & first heat',
    accent: '#38bdf8',
    timeTheme: 'NIGHT',
    crewId: 'night_vectors',
    unlockCleared: 3
  },
  {
    id: 3,
    code: 'CH 03',
    title: 'HEAT RISING',
    subtitle: 'Escalate pursuits, smash speed records & survive',
    accent: '#ef4444',
    timeTheme: 'NIGHT',
    crewId: 'monsoon_kings',
    unlockCleared: 7
  },
  {
    id: 4,
    code: 'CH 04',
    title: 'STREET LEGENDS',
    subtitle: 'Dethrone every crew leader & qualify for the crown',
    accent: '#f5b942',
    timeTheme: 'DUSK',
    crewId: 'monsoon_kings',
    unlockCleared: 12
  },
  {
    id: 5,
    code: 'CH 05',
    title: 'THE GRAND FINALE',
    subtitle: 'Qualifiers, final pursuit & the Palm City Championship',
    accent: '#a855f7',
    timeTheme: 'DUSK',
    crewId: 'iron_sea_guard',
    unlockCleared: 18
  }
];

export const RACE_TYPE_LABELS = {
  sprint: 'SPRINT',
  circuit: 'CIRCUIT',
  drag: 'DRAG',
  drift: 'DRIFT',
  time_attack: 'TIME TRIAL',
  checkpoint: 'CHECKPOINT',
  elimination: 'ELIMINATION',
  rival: 'RIVAL DUEL',
  endurance: 'ENDURANCE',
  pursuit: 'POLICE ESCAPE',
  speed_trap: 'SPEED TRAP',
  speed_zone: 'SPEED ZONE',
  delivery: 'DELIVERY',
  precision: 'PRECISION',
  traffic: 'TRAFFIC RUN',
  explorer: 'EXPLORER',
  championship: 'CHAMPIONSHIP'
};

export const SIDE_BET_OPTIONS = [0, 1000, 2500, 5000];

export const WORLD_ACTIVITIES = [
  {
    id: 'act_speed_cam',
    title: 'Sea Link Speed Camera',
    type: 'speed_trap',
    location: 'North Cable Pylon',
    timeKey: 'day',
    difficulty: 'EASY',
    targetSpeedKmh: 220,
    silverSpeedKmh: 245,
    goldSpeedKmh: 270,
    rewardCash: 3000,
    rewardXp: 240,
    description: 'Blast past the coastal speed trap as fast as possible.',
    mapPos: { x: 26, y: 34 }
  },
  {
    id: 'act_drift_zone',
    title: 'Worli Sweep Drift Zone',
    type: 'drift',
    location: 'South Approach Curve',
    timeKey: 'sunset',
    difficulty: 'MEDIUM',
    driftTarget: 1800,
    silverDrift: 2600,
    goldDrift: 3600,
    timeLimitSec: 65,
    rewardCash: 3800,
    rewardXp: 300,
    description: 'Link clean slides along the sunset sea bend for bonus REP.',
    mapPos: { x: 54, y: 66 }
  },
  {
    id: 'act_collectibles',
    title: 'Coastal Token Hunt',
    type: 'explorer',
    location: 'Full Ocean Span',
    timeKey: 'day',
    difficulty: 'EASY',
    collectibleCount: 10,
    goldTimeSec: 65,
    silverTimeSec: 82,
    rewardCash: 4200,
    rewardXp: 340,
    description: 'Find hidden golden coastal collectibles across the bridge.',
    mapPos: { x: 72, y: 42 }
  },
  {
    id: 'act_speed_zone',
    title: 'Bridge Average Speed Zone',
    type: 'speed_zone',
    location: 'Center Cable Deck',
    timeKey: 'sunset',
    difficulty: 'HARD',
    targetAvgKmh: 165,
    silverAvgKmh: 190,
    goldAvgKmh: 215,
    rewardCash: 4600,
    rewardXp: 360,
    description: 'Hold blistering average speed through the full cable sector.',
    mapPos: { x: 46, y: 46 }
  },
  {
    id: 'act_midnight_escape',
    title: 'Night Siren Escape',
    type: 'pursuit',
    location: 'Harbour Express Lanes',
    timeKey: 'night',
    rain: true,
    heatTarget: 2,
    escapeDurationSec: 40,
    difficulty: 'HARD',
    rewardCash: 5500,
    rewardXp: 440,
    description: 'Survive Heat 2 pursuit in pouring night rain and lose the cops.',
    mapPos: { x: 64, y: 24 }
  },
  {
    id: 'act_daily_trial',
    title: 'Daily Coastal Sprint',
    type: 'time_attack',
    location: 'Bandra–Worli Loop',
    timeKey: 'sunset',
    difficulty: 'MEDIUM',
    laps: 1,
    timeLimitSec: 75,
    goldTimeSec: 52,
    silverTimeSec: 62,
    rewardCash: 4500,
    rewardXp: 350,
    description: 'Quick daily golden-hour run against the clock.',
    mapPos: { x: 34, y: 74 }
  }
];

function mk(data) {
  return {
    laps: 1,
    rain: false,
    hasRivals: false,
    hasTrafficObstacles: false,
    hasCollectibles: false,
    timeLimitSec: 0,
    collisionLimit: 99,
    driftTarget: 0,
    heatTarget: 0,
    escapeDurationSec: 0,
    cleanBonus: 1200,
    unlockCompleted: 0,
    mapPos: { x: 20 + ((data.num * 17) % 66), y: 22 + ((data.num * 23) % 58) },
    ...data
  };
}

/**
 * Complete 28-Mission Campaign: PALM CITY: RISE OF THE STREETS
 */
export const MISSIONS = [
  // ── CHAPTER 1: THE UNKNOWN DRIVER (5 missions) ──
  mk({
    id: 'ch1_first_drive', num: 1, chapter: 1, title: 'First Drive',
    type: 'checkpoint', timeKey: 'sunset', difficulty: 'EASY', location: 'Bandra Approach',
    crewId: 'apex_syndicate', estimatedTime: '0m 55s', unlockCompleted: 0, unlockLabel: 'Available now',
    description: 'Stretch your tires across the golden-dusk Sea Link and hit every coastal gate.',
    laps: 1, timeLimitSec: 85, rewardCash: 3500, rewardXp: 280, cleanBonus: 1000,
    dialogue: 'Welcome to Palm City. Keep it smooth through the first pylon — tonight is just the warm-up.'
  }),
  mk({
    id: 'ch1_street_invite', num: 2, chapter: 1, title: 'Street Invitation',
    type: 'speed_trap', timeKey: 'day', difficulty: 'EASY', location: 'North Cable Deck',
    crewId: 'apex_syndicate', estimatedTime: '0m 40s', unlockCompleted: 0, unlockLabel: 'Available now',
    description: 'Prove you belong in the crews by smashing the 210 KM/H coastal speed trap.',
    targetSpeedKmh: 210, silverSpeedKmh: 235, goldSpeedKmh: 260, rewardCash: 4000, rewardXp: 300,
    dialogue: 'Apex Syndicate only invites drivers who push past 210 on the open span.'
  }),
  mk({
    id: 'ch1_first_race', num: 3, chapter: 1, title: 'First Race',
    type: 'circuit', timeKey: 'sunset', difficulty: 'MEDIUM', location: 'Sea Link Circuit',
    crewId: 'apex_syndicate', estimatedTime: '1m 35s', unlockCompleted: 0, unlockLabel: 'Available now',
    description: 'Two-lap sunset showdown against 5 hungry street drivers. Place top 3 to advance.',
    laps: 2, hasRivals: true, rewardCash: 5500, rewardXp: 400, cleanBonus: 1500,
    dialogue: 'Five cars, two laps, one sunset crowd watching. Make your name count.'
  }),
  mk({
    id: 'ch1_prove_skills', num: 4, chapter: 1, title: 'Prove Your Skills',
    type: 'precision', timeKey: 'day', difficulty: 'MEDIUM', location: 'Worli Viaduct',
    crewId: 'apex_syndicate', estimatedTime: '1m 05s', unlockCompleted: 1, unlockLabel: 'Clear 1 mission',
    description: 'Weave cleanly through daytime traffic with at most 3 bumps.',
    hasTrafficObstacles: true, trafficCount: 6, timeLimitSec: 88, collisionLimit: 3,
    rewardCash: 6000, rewardXp: 440, cleanBonus: 1800,
    dialogue: 'Speed without control wrecks cars. Thread these lanes without leaving paint.'
  }),
  mk({
    id: 'ch1_first_rival', num: 5, chapter: 1, title: 'The First Rival',
    type: 'rival', timeKey: 'sunset', difficulty: 'MEDIUM', location: 'Bandra Dusk Span',
    crewId: 'apex_syndicate', rivalName: 'ZARA', isBoss: true, estimatedTime: '1m 15s',
    unlockCompleted: 2, unlockLabel: 'Clear 2 missions',
    description: 'Head-to-head duel against Zara Kulkarni of Apex Syndicate. Beat her to unlock Ch. 2!',
    laps: 1, hasRivals: true, rewardCash: 8500, rewardXp: 650, cleanBonus: 2000,
    dialogue: 'Just you and me across the golden bay. Cross first and I open the underground gate.'
  }),

  // ── CHAPTER 2: UNDERGROUND (6 missions) ──
  mk({
    id: 'ch2_midnight_sprint', num: 6, chapter: 2, title: 'Midnight Sprint',
    type: 'sprint', timeKey: 'night', rain: true, difficulty: 'MEDIUM', location: 'Midnight Expressway',
    crewId: 'night_vectors', estimatedTime: '1m 05s', unlockCompleted: 3, unlockLabel: 'Clear 3 missions',
    description: 'One-shot point-to-point night sprint through slick rain against the pack.',
    laps: 1, hasRivals: true, rewardCash: 7500, rewardXp: 520, cleanBonus: 1800,
    dialogue: 'Welcome to Underground hours. Rain makes the heroes fast and the rookies spin.'
  }),
  mk({
    id: 'ch2_highway_takeover', num: 7, chapter: 2, title: 'Highway Takeover',
    type: 'speed_zone', timeKey: 'night', difficulty: 'HARD', location: 'Cable Stay Deck',
    crewId: 'night_vectors', estimatedTime: '1m 00s', unlockCompleted: 3, unlockLabel: 'Clear 3 missions',
    description: 'Hold an average speed above 160 KM/H across the entire speed zone.',
    targetAvgKmh: 160, silverAvgKmh: 185, goldAvgKmh: 210, rewardCash: 8000, rewardXp: 560,
    dialogue: 'No braking zones tonight. Keep your average pegged above 160.'
  }),
  mk({
    id: 'ch2_drift_king', num: 8, chapter: 2, title: 'Drift King Challenge',
    type: 'drift', timeKey: 'sunset', difficulty: 'HARD', location: 'Sweeping Sea Bend',
    crewId: 'monsoon_kings', estimatedTime: '1m 15s', unlockCompleted: 4, unlockLabel: 'Clear 4 missions',
    description: 'Score 2,500 drift points chaining high-speed angles before time expires.',
    laps: 2, timeLimitSec: 75, driftTarget: 2500, silverDrift: 3500, goldDrift: 4600,
    rewardCash: 9000, rewardXp: 640,
    dialogue: 'Sideways is faster when the crowd is watching. Hit 2,500 or pack up.'
  }),
  mk({
    id: 'ch2_head_to_head', num: 9, chapter: 2, title: 'Head-to-Head',
    type: 'drag', timeKey: 'night', difficulty: 'HARD', location: 'Straight Bay Launch',
    crewId: 'night_vectors', rivalName: 'ROHAN', estimatedTime: '0m 35s',
    unlockCompleted: 5, unlockLabel: 'Clear 5 missions',
    description: 'Pure launch & nitro drag race straight down the neon span against Rohan!',
    laps: 1, hasRivals: true, timeLimitSec: 32, rewardCash: 9500, rewardXp: 680,
    dialogue: 'No curves. Just reaction time, gear shifts, and nerve.'
  }),
  mk({
    id: 'ch2_high_stakes', num: 10, chapter: 2, title: 'High-Stakes Race',
    type: 'elimination', timeKey: 'night', difficulty: 'HARD', location: 'Southbound Ring',
    crewId: 'night_vectors', estimatedTime: '1m 45s', unlockCompleted: 6, unlockLabel: 'Clear 6 missions',
    description: 'Every 22 seconds the last-place car is eliminated. Survive to finish top 2!',
    laps: 2, hasRivals: true, elimIntervalSec: 22, rewardCash: 11000, rewardXp: 760,
    dialogue: 'Stay out of dead last when the clock hits zero or you are out.'
  }),
  mk({
    id: 'ch2_escape_police', num: 11, chapter: 2, title: 'Escape the Police',
    type: 'pursuit', timeKey: 'night', rain: true, difficulty: 'HARD', location: 'Bandra Sea Wall',
    crewId: 'iron_sea_guard', estimatedTime: '1m 00s', unlockCompleted: 6, unlockLabel: 'Clear 6 missions',
    description: 'Sirens spotted! Outrun a Heat 2 pursuit across the Sea Link until the heat clears.',
    heatTarget: 2, escapeDurationSec: 42, rewardCash: 11500, rewardXp: 820,
    dialogue: 'Red and blues just lit up the rear mirror. Stay fast and break their lock!'
  }),

  // ── CHAPTER 3: HEAT RISING (6 missions) ──
  mk({
    id: 'ch3_interceptor', num: 12, chapter: 3, title: 'Police Interceptor',
    type: 'pursuit', timeKey: 'night', difficulty: 'HARD', location: 'North Express Span',
    crewId: 'iron_sea_guard', estimatedTime: '1m 10s', unlockCompleted: 7, unlockLabel: 'Clear 7 missions',
    description: 'Outrun faster Heat 3 interceptor units without getting boxed or busted.',
    heatTarget: 3, escapeDurationSec: 50, rewardCash: 12500, rewardXp: 880,
    dialogue: 'They brought out the fast interceptors. Use your nitro out of the bends.'
  }),
  mk({
    id: 'ch3_five_min_escape', num: 13, chapter: 3, title: 'Five-Minute Escape',
    type: 'pursuit', timeKey: 'night', rain: true, difficulty: 'VERY HARD', location: 'Full Coastal Loop',
    crewId: 'iron_sea_guard', estimatedTime: '1m 25s', unlockCompleted: 8, unlockLabel: 'Clear 8 missions',
    description: 'Endurance evasion against relentless Heat 4 sirens in heavy rain.',
    heatTarget: 4, escapeDurationSec: 65, rewardCash: 14500, rewardXp: 1020,
    dialogue: 'City lock-down is live. Keep moving until the search ring breaks!'
  }),
  mk({
    id: 'ch3_speed_record', num: 14, chapter: 3, title: 'Highway Speed Record',
    type: 'speed_trap', timeKey: 'day', difficulty: 'HARD', location: 'Main Suspension Span',
    crewId: 'night_vectors', estimatedTime: '0m 45s', unlockCompleted: 9, unlockLabel: 'Clear 9 missions',
    description: 'Shatter the daytime highway speed record at 255+ KM/H (290 for Gold).',
    targetSpeedKmh: 255, silverSpeedKmh: 275, goldSpeedKmh: 290, rewardCash: 11000, rewardXp: 780,
    dialogue: 'Upgrade your engine and transmission — this trap eats stock builds.'
  }),
  mk({
    id: 'ch3_crew_ambush', num: 15, chapter: 3, title: 'Rival Crew Ambush',
    type: 'traffic', timeKey: 'sunset', difficulty: 'HARD', location: 'Worli Approach',
    crewId: 'monsoon_kings', estimatedTime: '1m 20s', unlockCompleted: 10, unlockLabel: 'Clear 10 missions',
    description: 'Thread dense sunset traffic at speed with at most 4 scrapes.',
    hasTrafficObstacles: true, trafficCount: 10, timeLimitSec: 82, collisionLimit: 4,
    rewardCash: 12000, rewardXp: 860,
    dialogue: 'They clogged the approach lanes. Stay sharp and slice straight through!'
  }),
  mk({
    id: 'ch3_high_heat_delivery', num: 16, chapter: 3, title: 'High-Heat Delivery',
    type: 'delivery', timeKey: 'night', difficulty: 'HARD', location: 'Harbour Vault Run',
    crewId: 'iron_sea_guard', estimatedTime: '1m 20s', unlockCompleted: 11, unlockLabel: 'Clear 11 missions',
    description: 'Deliver a fragile prototype through midnight traffic above 65% integrity.',
    hasTrafficObstacles: true, trafficCount: 7, timeLimitSec: 88, minIntegrity: 65, collisionLimit: 6,
    rewardCash: 13500, rewardXp: 920,
    dialogue: 'Every scrape costs you cash. Bring this chassis home gleaming.'
  }),
  mk({
    id: 'ch3_survive_pursuit', num: 17, chapter: 3, title: 'Survive the Pursuit',
    type: 'pursuit', timeKey: 'night', rain: true, difficulty: 'VERY HARD', location: 'Sea Link Lockdown',
    crewId: 'iron_sea_guard', estimatedTime: '1m 30s', unlockCompleted: 11, unlockLabel: 'Clear 11 missions',
    description: 'Full Heat 5 survival run across rain-drenched coastal lanes.',
    heatTarget: 5, escapeDurationSec: 70, rewardCash: 16500, rewardXp: 1150,
    dialogue: 'Every cruiser in the district is on your tail. Become a ghost.'
  }),

  // ── CHAPTER 4: STREET LEGENDS (6 missions) ──
  mk({
    id: 'ch4_crew_champ_1', num: 18, chapter: 4, title: 'Crew Champion One',
    type: 'rival', timeKey: 'sunset', difficulty: 'HARD', location: 'Apex Dusk Finale',
    crewId: 'apex_syndicate', rivalName: 'ZARA', isBoss: true, estimatedTime: '1m 30s',
    unlockCompleted: 12, unlockLabel: 'Clear 12 missions',
    description: 'Defeat Zara Kulkarni in a full championship rematch to take Apex Syndicate.',
    laps: 2, hasRivals: true, rewardCash: 15000, rewardXp: 1050,
    dialogue: 'Last time was close. Today I am not holding a single tenth back.'
  }),
  mk({
    id: 'ch4_crew_champ_2', num: 19, chapter: 4, title: 'Crew Champion Two',
    type: 'rival', timeKey: 'night', difficulty: 'VERY HARD', location: 'Vector Midnight Span',
    crewId: 'night_vectors', rivalName: 'ROHAN', isBoss: true, estimatedTime: '1m 30s',
    unlockCompleted: 13, unlockLabel: 'Clear 13 missions',
    description: 'Beat Rohan Mehta under midnight lights to claim Night Vectors.',
    laps: 2, hasRivals: true, rewardCash: 16500, rewardXp: 1150,
    dialogue: 'My tuned wedge owns these straights. Prove me wrong.'
  }),
  mk({
    id: 'ch4_crew_champ_3', num: 20, chapter: 4, title: 'Crew Champion Three',
    type: 'drift', timeKey: 'night', rain: true, difficulty: 'VERY HARD', location: 'Monsoon Drift Arena',
    crewId: 'monsoon_kings', rivalName: 'KABIR', isBoss: true, estimatedTime: '1m 25s',
    unlockCompleted: 14, unlockLabel: 'Clear 14 missions',
    description: 'Top Kabir Desai by scoring 3,600+ drift points in soaking night rain!',
    laps: 2, timeLimitSec: 85, driftTarget: 3600, silverDrift: 4600, goldDrift: 5800,
    rewardCash: 18000, rewardXp: 1250,
    dialogue: 'Show me real car control in the monsoon or step aside.'
  }),
  mk({
    id: 'ch4_endurance', num: 21, chapter: 4, title: 'Endurance Challenge',
    type: 'endurance', timeKey: 'sunset', difficulty: 'VERY HARD', location: 'Long Sea Link Loop',
    crewId: 'iron_sea_guard', estimatedTime: '2m 45s', unlockCompleted: 15, unlockLabel: 'Clear 15 missions',
    description: 'Gruelling 3-lap golden-hour endurance race against all crew aces.',
    laps: 3, hasRivals: true, rewardCash: 20000, rewardXp: 1400,
    dialogue: 'Three full laps. Pace, tire control, and focus separate legends from talkers.'
  }),
  mk({
    id: 'ch4_sealink_champ', num: 22, chapter: 4, title: 'Sea Link Championship',
    type: 'championship', timeKey: 'sunset', difficulty: 'VERY HARD', location: '3-Round Coastal Series',
    crewId: 'iron_sea_guard', isChampionship: true, estimatedTime: '3m 15s',
    unlockCompleted: 16, unlockLabel: 'Clear 16 missions',
    description: 'Compete across dusk, midnight rain, and daylight rounds to claim the Sea Link Trophy.',
    championshipRounds: [
      { label: 'ROUND 1 · DUSK SPRINT', timeKey: 'sunset', rain: false },
      { label: 'ROUND 2 · MIDNIGHT RAIN', timeKey: 'night', rain: true },
      { label: 'ROUND 3 · DAY FINALE', timeKey: 'day', rain: false }
    ],
    hasRivals: true, rewardCash: 26000, rewardXp: 1850, cleanBonus: 5000,
    dialogue: 'Three climates, one series Trophy. Finish on top overall.'
  }),
  mk({
    id: 'ch4_elite_qualifier', num: 23, chapter: 4, title: 'Elite Qualifier',
    type: 'time_attack', timeKey: 'day', difficulty: 'VERY HARD', location: 'Daylight Qualifier',
    crewId: 'apex_syndicate', estimatedTime: '0m 58s', unlockCompleted: 17, unlockLabel: 'Clear 17 missions',
    description: 'Beat the strict 68s qualifying time to enter The Grand Finale!',
    laps: 1, timeLimitSec: 68, goldTimeSec: 50, silverTimeSec: 59,
    rewardCash: 19000, rewardXp: 1350,
    dialogue: 'Every Grand Finale seat is earned against the stopwatch.'
  }),

  // ── CHAPTER 5: THE GRAND FINALE (5 missions) ──
  mk({
    id: 'ch5_qualifier_1', num: 24, chapter: 5, title: 'Qualifier One',
    type: 'elimination', timeKey: 'sunset', difficulty: 'VERY HARD', location: 'Dusk Elimination Run',
    crewId: 'apex_syndicate', estimatedTime: '1m 50s', unlockCompleted: 18, unlockLabel: 'Clear 18 missions',
    description: 'Outlast every challenger in a sunset elimination knockout.',
    laps: 2, hasRivals: true, elimIntervalSec: 20, rewardCash: 22000, rewardXp: 1500,
    dialogue: 'One shot at the finale. Do not get dropped.'
  }),
  mk({
    id: 'ch5_qualifier_2', num: 25, chapter: 5, title: 'Qualifier Two',
    type: 'speed_zone', timeKey: 'night', rain: true, difficulty: 'VERY HARD', location: 'Storm Speed Zone',
    crewId: 'night_vectors', estimatedTime: '1m 00s', unlockCompleted: 19, unlockLabel: 'Clear 19 missions',
    description: 'Maintain an insane 185+ KM/H average across the wet night cable deck.',
    targetAvgKmh: 185, silverAvgKmh: 205, goldAvgKmh: 225, rewardCash: 23000, rewardXp: 1600,
    dialogue: 'Rain, speed, zero hesitation. Hit the mark.'
  }),
  mk({
    id: 'ch5_rival_showdown', num: 26, chapter: 5, title: 'Rival Showdown',
    type: 'rival', timeKey: 'sunset', difficulty: 'VERY HARD', location: 'Golden Hour Duel',
    crewId: 'iron_sea_guard', rivalName: 'VIKRAM', isBoss: true, estimatedTime: '1m 40s',
    unlockCompleted: 20, unlockLabel: 'Clear 20 missions',
    description: 'Face Vikram Nair head-to-head across two relentless sunset laps!',
    laps: 2, hasRivals: true, rewardCash: 28000, rewardXp: 2000,
    dialogue: 'All road noise fades out now. Just your machine against mine.'
  }),
  mk({
    id: 'ch5_final_pursuit', num: 27, chapter: 5, title: 'Final Pursuit',
    type: 'pursuit', timeKey: 'night', rain: true, difficulty: 'VERY HARD', location: 'Midnight Lockdown',
    crewId: 'iron_sea_guard', estimatedTime: '1m 35s', unlockCompleted: 21, unlockLabel: 'Clear 21 missions',
    description: 'Maximum Heat 5 city escape before sunrise — survive 75 seconds to clear!',
    heatTarget: 5, escapeDurationSec: 75, rewardCash: 30000, rewardXp: 2200,
    dialogue: 'Break the final blockade and you race for the crown.'
  }),
  mk({
    id: 'ch5_grand_championship', num: 28, chapter: 5, title: 'The Grand Championship',
    type: 'championship', timeKey: 'sunset', difficulty: 'VERY HARD', location: 'Palm City Grand Finale',
    crewId: 'iron_sea_guard', rivalName: 'VIKRAM', isBoss: true, isChampionship: true,
    estimatedTime: '3m 45s', unlockCompleted: 22, unlockLabel: 'Clear 22 missions',
    description: 'Three climates, one ultimate crown — defeat Vikram Nair and rule Palm City!',
    championshipRounds: [
      { label: 'FINALE 1 · GOLDEN DUSK', timeKey: 'sunset', rain: false },
      { label: 'FINALE 2 · STORM PURSUIT', timeKey: 'night', rain: true },
      { label: 'FINALE 3 · COASTAL CROWN', timeKey: 'day', rain: false }
    ],
    hasRivals: true, rewardCash: 50000, rewardXp: 3500, cleanBonus: 10000,
    dialogue: 'Win this 3-round series and your name stands forever above Palm City.'
  })
];

export function getCrewById(id) {
  return CREWS.find((c) => c.id === id) || CREWS[0];
}
