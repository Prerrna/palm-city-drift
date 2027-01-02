import { CrazyGamesSDK } from './CrazyGamesSDK.js';
import {
  CREWS,
  CHAPTERS,
  MISSIONS,
  WORLD_ACTIVITIES,
  RACE_TYPE_LABELS,
  SIDE_BET_OPTIONS,
  getCrewById
} from './CampaignData.js';
import {
  CAREER_LEVELS,
  CAREER_MISSIONS,
  CAREER_TYPE_LABELS,
  getMissionsForTier
} from './CareerData.js';

export {
  CREWS,
  CHAPTERS,
  MISSIONS,
  WORLD_ACTIVITIES,
  RACE_TYPE_LABELS,
  SIDE_BET_OPTIONS,
  getCrewById,
  CAREER_LEVELS,
  CAREER_MISSIONS,
  CAREER_TYPE_LABELS,
  getMissionsForTier
};

export const MISSION_STORAGE_KEY = 'palm_missions_v1';

export const MISSION_STATES = {
  LOCKED: 'LOCKED',
  AVAILABLE: 'AVAILABLE',
  ACCEPTED: 'ACCEPTED',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED'
};

export const MEDAL_RANK = { none: 0, bronze: 1, silver: 2, gold: 3 };
export const CHAMPIONSHIP_POINTS = [10, 6, 4, 3, 2, 1];

export function getMissionById(id) {
  return (
    CAREER_MISSIONS.find((m) => m.id === id) ||
    MISSIONS.find((m) => m.id === id) ||
    WORLD_ACTIVITIES.find((a) => a.id === id) ||
    null
  );
}

export function getCareerCompletion(progress = {}) {
  const completed = progress.completed || {};
  let cleared = 0;
  let golds = 0;
  let tiersCompleted = 0;
  for (const lvl of CAREER_LEVELS) {
    const list = getMissionsForTier(lvl.id);
    let tierDone = 0;
    for (const m of list) {
      const rec = completed[m.id];
      if (rec && rec.medal && rec.medal !== 'none') {
        cleared++;
        tierDone++;
        if (rec.medal === 'gold') golds++;
      }
    }
    if (tierDone >= list.length) tiersCompleted++;
  }
  const total = CAREER_MISSIONS.length;
  return {
    cleared,
    total,
    pct: Math.round((cleared / Math.max(1, total)) * 100),
    golds,
    tiersCompleted
  };
}

export function getTierStats(tierId, progress = {}) {
  const list = getMissionsForTier(tierId);
  const completed = progress.completed || {};
  let done = 0;
  let golds = 0;
  for (const m of list) {
    const rec = completed[m.id];
    if (rec && rec.medal && rec.medal !== 'none') {
      done++;
      if (rec.medal === 'gold') golds++;
    }
  }
  const level = CAREER_LEVELS.find((l) => l.id === tierId);
  const totalCleared = progress?.totalCleared ?? Object.values(completed).filter((e) => e && e.medal && e.medal !== 'none').length;
  const unlocked = totalCleared >= (level?.unlockCleared || 0);
  return { done, total: list.length, golds, unlocked };
}

export function getNextCareerUnlock(progress = {}) {
  const completed = progress?.completed || {};
  const totalCleared = progress?.totalCleared ?? Object.values(completed).filter((e) => e && e.medal && e.medal !== 'none').length;
  for (const lvl of CAREER_LEVELS) {
    const req = lvl.unlockCleared || 0;
    if (totalCleared < req) {
      return {
        nextLevel: lvl,
        remaining: req - totalCleared,
        totalCleared
      };
    }
  }
  return null;
}

/**
 * Balanced replay payout scaling to prevent infinite farming while rewarding skill upgrades.
 * - First clear: 100% cash & XP
 * - Upgrading medal (e.g. Bronze -> Silver/Gold): 100% cash & XP
 * - Replaying same/lower medal: 40% cash, 35% XP
 */
export function computeReplayMultiplier(prevEntry, newEval) {
  if (!newEval || !newEval.passed) {
    return { cashMult: 1, xpMult: 1, isReplay: false, upgradedMedal: false };
  }
  const prevRank = MEDAL_RANK[prevEntry?.medal || 'none'] || 0;
  const newRank = MEDAL_RANK[newEval.medal || 'none'] || 0;
  if (prevRank === 0) {
    return { cashMult: 1, xpMult: 1, isReplay: false, upgradedMedal: false };
  }
  if (newRank > prevRank) {
    return { cashMult: 1, xpMult: 1, isReplay: true, upgradedMedal: true };
  }
  return { cashMult: 0.4, xpMult: 0.35, isReplay: true, upgradedMedal: false };
}

export function getDefaultProgress() {
  return {
    xp: 0,
    completed: {}, // { [missionId]: { medal, bestTimeSec, bestScore, attempts, state } }
    trophies: 0,
    totalCleared: 0,
    defeatedRivals: [],
    bestSpeedKmh: 0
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
      totalCleared,
      defeatedRivals: Array.isArray(p.defeatedRivals) ? p.defeatedRivals : [],
      bestSpeedKmh: Math.max(0, Number(p.bestSpeedKmh) || 0)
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

export function getMissionState(mission, progress, activeMissionId = null) {
  if (!mission) return MISSION_STATES.LOCKED;
  if (activeMissionId === mission.id) return MISSION_STATES.IN_PROGRESS;
  const rec = progress?.completed?.[mission.id];
  if (rec && rec.medal && rec.medal !== 'none') return MISSION_STATES.COMPLETED;
  if (rec && rec.state === MISSION_STATES.FAILED) return MISSION_STATES.FAILED;
  if (!isMissionUnlocked(mission, progress)) return MISSION_STATES.LOCKED;
  return MISSION_STATES.AVAILABLE;
}

export function computeSideBetPayout(betAmount = 0, passed = false) {
  const bet = Math.max(0, Math.min(5000, Math.floor(Number(betAmount) || 0)));
  if (bet <= 0) return { wager: 0, netDelta: 0 };
  return {
    wager: bet,
    netDelta: passed ? bet : -bet // +bet profit on win (wager returned + equal profit), -bet on loss
  };
}

/**
 * Deterministic, fair scoring & medal evaluator covering ALL 12 race types + activities.
 */
export function evaluateMissionResult(mission, metrics = {}) {
  const elapsedSec = Math.max(0, Number(metrics.elapsedSec) || 0);
  const collisions = Math.max(0, Math.floor(Number(metrics.collisions) || 0));
  const driftScore = Math.max(0, Math.floor(Number(metrics.driftScore) || 0));
  const integrity = Math.max(0, Math.min(100, Number(metrics.integrity ?? 100)));
  const rank = Math.max(1, Math.floor(Number(metrics.rank) || 6));
  const tokensCollected = Math.max(0, Math.floor(Number(metrics.tokensCollected) || 0));
  const peakSpeedKmh = Math.max(0, Number(metrics.peakSpeedKmh) || 0);
  const avgSpeedKmh = Math.max(0, Number(metrics.avgSpeedKmh) || 0);
  const timedOut = Boolean(metrics.timedOut);
  const busted = Boolean(metrics.busted);
  const eliminated = Boolean(metrics.eliminated);
  const escaped = Boolean(metrics.escaped);
  const completedCourse = Boolean(metrics.completedCourse);

  let passed = false;
  let medal = 'none';
  let failReason = '';
  let trophyAwarded = false;
  const t = mission.type;

  if (t === 'drift') {
    if (driftScore >= (mission.goldDrift || 4500)) { passed = true; medal = 'gold'; }
    else if (driftScore >= (mission.silverDrift || 3400)) { passed = true; medal = 'silver'; }
    else if (driftScore >= (mission.driftTarget || 2000)) { passed = true; medal = 'bronze'; }
    else failReason = `Reached ${driftScore.toLocaleString()} / ${(mission.driftTarget || 2000).toLocaleString()} drift points`;
  } else if (t === 'stunt') {
    const stuntScore = driftScore + tokensCollected * 350;
    if (stuntScore >= (mission.goldStunt || 5600)) { passed = true; medal = 'gold'; }
    else if (stuntScore >= (mission.silverStunt || 4000)) { passed = true; medal = 'silver'; }
    else if (stuntScore >= (mission.stuntTarget || 2800)) { passed = true; medal = 'bronze'; }
    else failReason = `Stunt score ${stuntScore.toLocaleString()} / ${(mission.stuntTarget || 2800).toLocaleString()}`;
  } else if (t === 'roadblock') {
    if (busted) failReason = 'Pinned at a police roadblock!';
    else if (collisions > (mission.collisionLimit ?? 3)) failReason = `Too many barricade hits (${collisions} / max ${mission.collisionLimit ?? 3})`;
    else if (!completedCourse) failReason = 'Did not escape the roadblock corridor in time';
    else if (collisions === 0) { passed = true; medal = 'gold'; }
    else if (collisions === 1) { passed = true; medal = 'silver'; }
    else { passed = true; medal = 'bronze'; }
  } else if (t === 'speed_trap') {
    if (peakSpeedKmh >= (mission.goldSpeedKmh || 260)) { passed = true; medal = 'gold'; }
    else if (peakSpeedKmh >= (mission.silverSpeedKmh || 235)) { passed = true; medal = 'silver'; }
    else if (peakSpeedKmh >= (mission.targetSpeedKmh || 210)) { passed = true; medal = 'bronze'; }
    else failReason = `Peak ${Math.round(peakSpeedKmh)} KM/H (need ${mission.targetSpeedKmh || 210} KM/H)`;
  } else if (t === 'speed_zone') {
    if (avgSpeedKmh >= (mission.goldAvgKmh || 210)) { passed = true; medal = 'gold'; }
    else if (avgSpeedKmh >= (mission.silverAvgKmh || 185)) { passed = true; medal = 'silver'; }
    else if (avgSpeedKmh >= (mission.targetAvgKmh || 160)) { passed = true; medal = 'bronze'; }
    else failReason = `Avg ${Math.round(avgSpeedKmh)} KM/H (need ${mission.targetAvgKmh || 160} KM/H)`;
  } else if (t === 'pursuit') {
    if (busted) failReason = 'Busted by Palm City Police Interceptor!';
    else if (!escaped && !completedCourse) failReason = 'Pursuit escaped failed — keep moving!';
    else if (collisions === 0) { passed = true; medal = 'gold'; }
    else if (collisions <= 2) { passed = true; medal = 'silver'; }
    else { passed = true; medal = 'bronze'; }
  } else if (t === 'elimination') {
    if (eliminated) failReason = 'Eliminated in last place before the timer hit zero!';
    else if (rank === 1) { passed = true; medal = 'gold'; }
    else if (rank === 2) { passed = true; medal = 'silver'; }
    else failReason = `Finished P${rank} — survive into the top 2!`;
  } else if (timedOut) {
    failReason = 'Time expired before reaching the finish';
  } else if (t === 'race' || t === 'bridge_race' || t === 'city_race' || t === 'sprint' || t === 'circuit' || t === 'endurance' || t === 'rival' || t === 'drag') {
    if (!completedCourse) failReason = 'Did not reach the finish before time ran out';
    else if (rank === 1) { passed = true; medal = 'gold'; }
    else if (rank === 2 && t !== 'rival' && t !== 'drag') { passed = true; medal = 'silver'; }
    else if (rank <= 3 && t !== 'rival' && t !== 'drag') { passed = true; medal = 'bronze'; }
    else failReason = t === 'rival' || t === 'drag'
      ? `Lost the duel (finished P${rank}) — beat your rival to 1st!`
      : `Finished P${rank} — place top 3 to clear this event`;
  } else if (t === 'championship') {
    const champRank = Math.max(1, Math.floor(Number(metrics.champRank) || rank));
    if (champRank === 1) { passed = true; medal = 'gold'; trophyAwarded = true; }
    else if (champRank === 2) { passed = true; medal = 'silver'; }
    else if (champRank === 3) { passed = true; medal = 'bronze'; }
    else failReason = `Finished P${champRank} overall — finish top 3 to earn a medal`;
  } else if (t === 'time_attack' || t === 'checkpoint') {
    const lim = mission.timeLimitSec || 85;
    if (!completedCourse) failReason = 'Course incomplete';
    else if (elapsedSec <= (mission.goldTimeSec || lim * 0.72)) { passed = true; medal = 'gold'; }
    else if (elapsedSec <= (mission.silverTimeSec || lim * 0.85)) { passed = true; medal = 'silver'; }
    else if (elapsedSec <= lim) { passed = true; medal = 'bronze'; }
    else failReason = `Finished in ${elapsedSec.toFixed(1)}s (limit ${lim}s)`;
  } else if (t === 'precision') {
    if (collisions > (mission.collisionLimit ?? 3)) failReason = `Too many collisions (${collisions} / max ${mission.collisionLimit ?? 3})`;
    else if (!completedCourse) failReason = 'Course incomplete';
    else if (collisions === 0) { passed = true; medal = 'gold'; }
    else if (collisions === 1) { passed = true; medal = 'silver'; }
    else { passed = true; medal = 'bronze'; }
  } else if (t === 'delivery') {
    const minInt = mission.minIntegrity || 50;
    if (integrity < minInt) failReason = `Vehicle damaged (${Math.round(integrity)}% integrity, need ${minInt}%)`;
    else if (!completedCourse) failReason = 'Delivery incomplete';
    else if (integrity >= 95) { passed = true; medal = 'gold'; }
    else if (integrity >= 80) { passed = true; medal = 'silver'; }
    else { passed = true; medal = 'bronze'; }
  } else if (t === 'traffic') {
    if (collisions > (mission.collisionLimit ?? 5)) failReason = `Too many traffic hits (${collisions} / max ${mission.collisionLimit ?? 5})`;
    else if (!completedCourse) failReason = 'Did not escape traffic before deadline';
    else if (collisions === 0 && elapsedSec <= (mission.timeLimitSec || 82) * 0.8) { passed = true; medal = 'gold'; }
    else if (collisions <= 2) { passed = true; medal = 'silver'; }
    else { passed = true; medal = 'bronze'; }
  } else if (t === 'explorer') {
    const total = mission.collectibleCount || 10;
    const need = Math.max(1, Math.floor(total * 0.6));
    if (!completedCourse && tokensCollected < need) failReason = `Collected ${tokensCollected}/${total} coastal tokens`;
    else if (tokensCollected >= total && elapsedSec <= (mission.goldTimeSec || 70)) { passed = true; medal = 'gold'; }
    else if (tokensCollected >= Math.ceil(total * 0.8)) { passed = true; medal = 'silver'; }
    else { passed = true; medal = 'bronze'; }
  }

  const medalMult = medal === 'gold' ? 1.0 : medal === 'silver' ? 0.78 : medal === 'bronze' ? 0.58 : 0.12;
  const cashReward = passed ? Math.round((mission.rewardCash || 5000) * medalMult) : Math.round((mission.rewardCash || 5000) * 0.06);
  const cleanBonus = passed && collisions === 0 ? (mission.cleanBonus || 0) : 0;
  const betOutcome = computeSideBetPayout(metrics.sideBet || 0, passed);
  const xpReward = passed ? Math.round((mission.rewardXp || 400) * medalMult) + (cleanBonus > 0 ? 120 : 0) : 45;

  return {
    passed,
    medal,
    cashReward,
    cleanBonus,
    betDelta: betOutcome.netDelta,
    totalCash: cashReward + cleanBonus + betOutcome.netDelta,
    xpReward,
    trophyAwarded,
    failReason
  };
}

export function recordMissionResult(progress, mission, evalRes, metrics = {}) {
  const prevLvl = getPlayerLevelInfo(progress.xp).level;
  progress.xp = (progress.xp || 0) + evalRes.xpReward;
  if (evalRes.trophyAwarded) progress.trophies = (progress.trophies || 0) + 1;
  if (metrics.peakSpeedKmh && metrics.peakSpeedKmh > (progress.bestSpeedKmh || 0)) {
    progress.bestSpeedKmh = Math.round(metrics.peakSpeedKmh);
  }
  if (evalRes.passed && mission.rivalName && Array.isArray(progress.defeatedRivals)) {
    if (!progress.defeatedRivals.includes(mission.rivalName)) {
      progress.defeatedRivals.push(mission.rivalName);
    }
  }
  const prev = progress.completed[mission.id] || { medal: 'none', bestTimeSec: 0, bestScore: 0, attempts: 0 };
  const nextMedal = MEDAL_RANK[evalRes.medal] > MEDAL_RANK[prev.medal || 'none'] ? evalRes.medal : prev.medal;
  const elapsedSec = Number(metrics.elapsedSec) || 0;
  const score = Math.floor(Number(metrics.driftScore) || Number(metrics.peakSpeedKmh) || 0);
  const nextBestTime = evalRes.passed && elapsedSec > 0 && (prev.bestTimeSec <= 0 || elapsedSec < prev.bestTimeSec)
    ? elapsedSec
    : prev.bestTimeSec;
  const nextBestScore = score > (prev.bestScore || 0) ? score : (prev.bestScore || 0);

  progress.completed[mission.id] = {
    medal: nextMedal,
    bestTimeSec: nextBestTime,
    bestScore: nextBestScore,
    attempts: (prev.attempts || 0) + 1,
    state: evalRes.passed ? MISSION_STATES.COMPLETED : MISSION_STATES.FAILED
  };
  saveMissionProgress(progress);
  const nextLvl = getPlayerLevelInfo(progress.xp).level;
  return { leveledUp: nextLvl > prevLvl, newLevel: nextLvl };
}
