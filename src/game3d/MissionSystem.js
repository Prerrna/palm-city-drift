import { CrazyGamesSDK } from './CrazyGamesSDK.js';

export const MISSION_STORAGE_KEY = 'palm_missions_v1';

export const MEDAL_RANK = { none: 0, bronze: 1, silver: 2, gold: 3 };
export const CHAMPIONSHIP_POINTS = [10, 6, 4, 3, 2, 1];

export const MISSIONS = [
  {
    id: 'street_racer',
    num: 1,
    title: 'Sea Link Street Racer',
    location: 'Bandra Approach',
    difficulty: 'MEDIUM',
    description: 'Take on 5 rival sports cars across the full cable-stayed Sea Link circuit at dusk. Finish 1st to claim Gold.',
    estimatedTime: '1m 30s',
    timeKey: 'sunset',
    rain: false,
    laps: 2,
    type: 'race',
    hasRivals: true,
    hasTrafficObstacles: false,
    hasCollectibles: false,
    timeLimitSec: 0,
    collisionLimit: 99,
    driftTarget: 0,
    unlockCompleted: 0,
    unlockLabel: 'Available now',
    rewardCash: 6000,
    rewardXp: 420,
    cleanBonus: 1500
  },
  {
    id: 'time_attack',
    num: 2,
    title: 'Sea Link Time Attack',
    location: 'North–South Span',
    difficulty: 'HARD',
    description: 'Solo night run through wet rain-slicked pylons. Beat the countdown clock across every checkpoint gate.',
    estimatedTime: '1m 05s',
    timeKey: 'night',
    rain: true,
    laps: 1,
    type: 'time_attack',
    hasRivals: false,
    hasTrafficObstacles: false,
    hasCollectibles: false,
    timeLimitSec: 78,
    goldTimeSec: 54,
    silverTimeSec: 65,
    collisionLimit: 99,
    driftTarget: 0,
    unlockCompleted: 0,
    unlockLabel: 'Available now',
    rewardCash: 7500,
    rewardXp: 520,
    cleanBonus: 1800
  },
  {
    id: 'precision_driver',
    num: 3,
    title: 'Precision Driver',
    location: 'Worli Viaduct Lanes',
    difficulty: 'MEDIUM',
    description: 'Thread narrow highway gates smoothly without scraping barriers or hitting traffic. Maximum 3 collisions allowed.',
    estimatedTime: '1m 10s',
    timeKey: 'day',
    rain: false,
    laps: 1,
    type: 'precision',
    hasRivals: false,
    hasTrafficObstacles: true,
    trafficCount: 6,
    hasCollectibles: false,
    timeLimitSec: 88,
    collisionLimit: 3,
    driftTarget: 0,
    unlockCompleted: 0,
    unlockLabel: 'Available now',
    rewardCash: 6500,
    rewardXp: 480,
    cleanBonus: 2000
  },
  {
    id: 'luxury_delivery',
    num: 4,
    title: 'Luxury Car Delivery',
    location: 'Bandra Sea Face',
    difficulty: 'EASY',
    description: 'Deliver the showcase hypercar spotless before time runs out. Every scrape lowers vehicle integrity and payout.',
    estimatedTime: '1m 15s',
    timeKey: 'day',
    rain: false,
    laps: 1,
    type: 'delivery',
    hasRivals: false,
    hasTrafficObstacles: true,
    trafficCount: 4,
    hasCollectibles: false,
    timeLimitSec: 95,
    collisionLimit: 8,
    driftTarget: 0,
    minIntegrity: 50,
    unlockCompleted: 1,
    unlockLabel: 'Complete 1 mission',
    rewardCash: 5500,
    rewardXp: 380,
    cleanBonus: 2200
  },
  {
    id: 'escape_traffic',
    num: 5,
    title: 'Escape the Traffic',
    location: 'Midnight Expressway',
    difficulty: 'HARD',
    description: 'Weave through dense midnight coastal traffic in driving rain. Reach the finish before the clock hits zero.',
    estimatedTime: '1m 20s',
    timeKey: 'night',
    rain: true,
    laps: 1,
    type: 'traffic',
    hasRivals: false,
    hasTrafficObstacles: true,
    trafficCount: 10,
    hasCollectibles: false,
    timeLimitSec: 82,
    collisionLimit: 5,
    driftTarget: 0,
    unlockCompleted: 2,
    unlockLabel: 'Complete 2 missions',
    rewardCash: 8500,
    rewardXp: 600,
    cleanBonus: 2500
  },
  {
    id: 'drift_challenge',
    num: 6,
    title: 'Drift Challenge',
    location: 'Sweeping Sea Curve',
    difficulty: 'HARD',
    description: 'Chain wide, high-speed drifts across the bridge sweeps. Hit 2,500 PTS before time runs out; 4,500 for Gold.',
    estimatedTime: '1m 15s',
    timeKey: 'sunset',
    rain: false,
    laps: 2,
    type: 'drift',
    hasRivals: false,
    hasTrafficObstacles: false,
    hasCollectibles: false,
    timeLimitSec: 75,
    collisionLimit: 99,
    driftTarget: 2500,
    silverDrift: 3400,
    goldDrift: 4500,
    unlockCompleted: 2,
    unlockLabel: 'Complete 2 missions',
    rewardCash: 9000,
    rewardXp: 640,
    cleanBonus: 1800
  },
  {
    id: 'coastal_explorer',
    num: 7,
    title: 'Coastal Highway Explorer',
    location: 'Full Ocean Loop',
    difficulty: 'EASY',
    description: 'Cruise the scenic Sea Link viewpoints, collect all golden coastal tokens, and discover hidden harbour vistas.',
    estimatedTime: '1m 10s',
    timeKey: 'day',
    rain: false,
    laps: 1,
    type: 'explorer',
    hasRivals: false,
    hasTrafficObstacles: false,
    hasCollectibles: true,
    collectibleCount: 10,
    timeLimitSec: 0,
    goldTimeSec: 65,
    silverTimeSec: 82,
    collisionLimit: 99,
    driftTarget: 0,
    unlockCompleted: 3,
    unlockLabel: 'Complete 3 missions',
    rewardCash: 6500,
    rewardXp: 500,
    cleanBonus: 1500
  },
  {
    id: 'ultimate_championship',
    num: 8,
    title: 'Ultimate Championship',
    location: 'Grand Sea Link Series',
    difficulty: 'VERY HARD',
    description: 'Three-round series (Dusk · Night Rain · Day Finale). Accumulate the highest points across all rounds to lift the Trophy.',
    estimatedTime: '3m 30s',
    timeKey: 'sunset',
    rain: false,
    laps: 1,
    type: 'championship',
    isChampionship: true,
    championshipRounds: [
      { label: 'ROUND 1 · DUSK SPRINT', timeKey: 'sunset', rain: false },
      { label: 'ROUND 2 · MIDNIGHT RAIN', timeKey: 'night', rain: true },
      { label: 'ROUND 3 · DAY FINALE', timeKey: 'day', rain: false }
    ],
    hasRivals: true,
    hasTrafficObstacles: false,
    hasCollectibles: false,
    timeLimitSec: 0,
    collisionLimit: 99,
    driftTarget: 0,
    unlockCompleted: 5,
    unlockLabel: 'Complete 5 missions',
    rewardCash: 25000,
    rewardXp: 2000,
    cleanBonus: 5000
  }
];

export function getMissionById(id) {
  return MISSIONS.find((m) => m.id === id) || null;
}

export function getDefaultProgress() {
  return {
    xp: 0,
    completed: {}, // { [missionId]: { medal, bestTimeSec, bestScore, attempts } }
    trophies: 0,
    totalCleared: 0
  };
}

export function loadMissionProgress() {
  try {
    const raw = CrazyGamesSDK.getItem(MISSION_STORAGE_KEY);
    if (!raw) return getDefaultProgress();
    const p = JSON.parse(raw);
    const completed = p && typeof p.completed === 'object' && p.completed !== null ? p.completed : {};
    const totalCleared = Object.values(completed).filter((e) => e && e.medal && e.medal !== 'none').length;
    return {
      xp: Math.max(0, Number(p.xp) || 0),
      completed,
      trophies: Math.max(0, Number(p.trophies) || 0),
      totalCleared
    };
  } catch {
    return getDefaultProgress();
  }
}

export function saveMissionProgress(progress) {
  try {
    const totalCleared = Object.values(progress.completed || {}).filter((e) => e && e.medal && e.medal !== 'none').length;
    progress.totalCleared = totalCleared;
    CrazyGamesSDK.setItem(MISSION_STORAGE_KEY, JSON.stringify(progress));
  } catch { /* ignore storage errors */ }
}

export function getPlayerLevelInfo(xp = 0) {
  const safeXp = Math.max(0, Math.floor(xp));
  // Smooth curve: L1 0-249, L2 250-999, L3 1000-2249, ...
  const level = Math.floor(Math.sqrt(safeXp / 250)) + 1;
  const curBase = (level - 1) * (level - 1) * 250;
  const nextBase = level * level * 250;
  const pct = Math.max(0, Math.min(1, (safeXp - curBase) / Math.max(1, nextBase - curBase)));
  return { level, xp: safeXp, curBase, nextBase, pct };
}

export function isMissionUnlocked(mission, progress) {
  if (!mission) return false;
  const cleared = progress?.totalCleared ?? Object.values(progress?.completed || {}).filter((e) => e && e.medal && e.medal !== 'none').length;
  return cleared >= (mission.unlockCompleted || 0);
}

/**
 * Deterministic, fair scoring & medal evaluator for all 8 mission types.
 */
export function evaluateMissionResult(mission, metrics = {}) {
  const elapsedSec = Math.max(0, Number(metrics.elapsedSec) || 0);
  const collisions = Math.max(0, Math.floor(Number(metrics.collisions) || 0));
  const driftScore = Math.max(0, Math.floor(Number(metrics.driftScore) || 0));
  const integrity = Math.max(0, Math.min(100, Number(metrics.integrity ?? 100)));
  const rank = Math.max(1, Math.floor(Number(metrics.rank) || 6));
  const tokensCollected = Math.max(0, Math.floor(Number(metrics.tokensCollected) || 0));
  const timedOut = Boolean(metrics.timedOut);
  const completedCourse = Boolean(metrics.completedCourse);

  let passed = false;
  let medal = 'none';
  let failReason = '';
  let trophyAwarded = false;

  if (mission.type === 'drift') {
    if (driftScore >= mission.goldDrift) { passed = true; medal = 'gold'; }
    else if (driftScore >= mission.silverDrift) { passed = true; medal = 'silver'; }
    else if (driftScore >= mission.driftTarget) { passed = true; medal = 'bronze'; }
    else {
      failReason = `Reached ${driftScore.toLocaleString()} / ${mission.driftTarget.toLocaleString()} drift points`;
    }
  } else if (timedOut) {
    failReason = 'Time expired before reaching the finish';
  } else if (mission.type === 'race') {
    if (!completedCourse) {
      failReason = 'Did not finish all laps before countdown ended';
    } else if (rank === 1) { passed = true; medal = 'gold'; }
    else if (rank === 2) { passed = true; medal = 'silver'; }
    else if (rank <= 3) { passed = true; medal = 'bronze'; }
    else {
      failReason = `Finished P${rank} — place top 3 to clear this race`;
    }
  } else if (mission.type === 'championship') {
    const champRank = Math.max(1, Math.floor(Number(metrics.champRank) || rank));
    if (champRank === 1) { passed = true; medal = 'gold'; trophyAwarded = true; }
    else if (champRank === 2) { passed = true; medal = 'silver'; }
    else if (champRank === 3) { passed = true; medal = 'bronze'; }
    else {
      failReason = `Finished P${champRank} overall — finish top 3 to win a medal`;
    }
  } else if (mission.type === 'time_attack') {
    if (!completedCourse) failReason = 'Course incomplete';
    else if (elapsedSec <= mission.goldTimeSec) { passed = true; medal = 'gold'; }
    else if (elapsedSec <= mission.silverTimeSec) { passed = true; medal = 'silver'; }
    else if (elapsedSec <= mission.timeLimitSec) { passed = true; medal = 'bronze'; }
    else failReason = `Finished in ${elapsedSec.toFixed(1)}s (limit ${mission.timeLimitSec}s)`;
  } else if (mission.type === 'precision') {
    if (collisions > mission.collisionLimit) {
      failReason = `Too many collisions (${collisions} / max ${mission.collisionLimit})`;
    } else if (!completedCourse) {
      failReason = 'Course incomplete';
    } else if (collisions === 0) { passed = true; medal = 'gold'; }
    else if (collisions === 1) { passed = true; medal = 'silver'; }
    else { passed = true; medal = 'bronze'; }
  } else if (mission.type === 'delivery') {
    if (integrity < (mission.minIntegrity || 50)) {
      failReason = `Vehicle damaged (${Math.round(integrity)}% integrity, need ${mission.minIntegrity || 50}%)`;
    } else if (!completedCourse) {
      failReason = 'Delivery incomplete';
    } else if (integrity >= 95) { passed = true; medal = 'gold'; }
    else if (integrity >= 80) { passed = true; medal = 'silver'; }
    else { passed = true; medal = 'bronze'; }
  } else if (mission.type === 'traffic') {
    if (collisions > mission.collisionLimit) {
      failReason = `Too many traffic hits (${collisions} / max ${mission.collisionLimit})`;
    } else if (!completedCourse) {
      failReason = 'Did not escape before deadline';
    } else if (collisions === 0 && elapsedSec <= mission.timeLimitSec * 0.78) { passed = true; medal = 'gold'; }
    else if (collisions <= 2) { passed = true; medal = 'silver'; }
    else { passed = true; medal = 'bronze'; }
  } else if (mission.type === 'explorer') {
    const need = Math.max(1, Math.floor((mission.collectibleCount || 10) * 0.6));
    if (!completedCourse && tokensCollected < need) {
      failReason = `Collected ${tokensCollected}/${mission.collectibleCount} coastal tokens`;
    } else if (tokensCollected >= (mission.collectibleCount || 10) && elapsedSec <= mission.goldTimeSec) {
      passed = true; medal = 'gold';
    } else if (tokensCollected >= Math.ceil((mission.collectibleCount || 10) * 0.8)) {
      passed = true; medal = 'silver';
    } else {
      passed = true; medal = 'bronze';
    }
  }

  const medalMult = medal === 'gold' ? 1.0 : medal === 'silver' ? 0.78 : medal === 'bronze' ? 0.58 : 0.12;
  const cashReward = passed ? Math.round(mission.rewardCash * medalMult) : Math.round(mission.rewardCash * 0.08);
  const cleanBonus = passed && collisions === 0 ? mission.cleanBonus : 0;
  const xpReward = passed ? Math.round(mission.rewardXp * medalMult) + (cleanBonus > 0 ? 120 : 0) : 45;

  return {
    passed,
    medal,
    cashReward,
    cleanBonus,
    totalCash: cashReward + cleanBonus,
    xpReward,
    trophyAwarded,
    failReason
  };
}

export function recordMissionResult(progress, mission, evalRes, metrics = {}) {
  const prevLvl = getPlayerLevelInfo(progress.xp).level;
  progress.xp = (progress.xp || 0) + evalRes.xpReward;
  if (evalRes.trophyAwarded) {
    progress.trophies = (progress.trophies || 0) + 1;
  }
  const prev = progress.completed[mission.id] || { medal: 'none', bestTimeSec: 0, bestScore: 0, attempts: 0 };
  const nextMedal = MEDAL_RANK[evalRes.medal] > MEDAL_RANK[prev.medal || 'none'] ? evalRes.medal : prev.medal;
  const elapsedSec = Number(metrics.elapsedSec) || 0;
  const score = Math.floor(Number(metrics.driftScore) || 0);
  const nextBestTime = evalRes.passed && elapsedSec > 0 && (prev.bestTimeSec <= 0 || elapsedSec < prev.bestTimeSec)
    ? elapsedSec
    : prev.bestTimeSec;
  const nextBestScore = score > (prev.bestScore || 0) ? score : (prev.bestScore || 0);

  progress.completed[mission.id] = {
    medal: nextMedal,
    bestTimeSec: nextBestTime,
    bestScore: nextBestScore,
    attempts: (prev.attempts || 0) + 1
  };
  saveMissionProgress(progress);
  const nextLvl = getPlayerLevelInfo(progress.xp).level;
  return { leveledUp: nextLvl > prevLvl, newLevel: nextLvl };
}
