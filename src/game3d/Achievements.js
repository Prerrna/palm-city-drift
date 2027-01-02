import { CrazyGamesSDK } from './CrazyGamesSDK.js';

export const ACHIEVEMENTS_STORAGE_KEY = 'palm_achievements_v1';

/**
 * Original Palm City Drift achievement definitions.
 * Automatically evaluated from career stats after races & activities.
 * Zero emojis — icon keys map to Icons.js SVGs.
 */
export const ACHIEVEMENTS = [
  {
    id: 'ach_first_win',
    title: 'First Blood',
    desc: 'Complete your first career mission.',
    icon: 'flag',
    metric: 'cleared',
    target: 1,
    rewardCash: 1500,
    rewardXp: 150
  },
  {
    id: 'ach_five_cleared',
    title: 'Rising Name',
    desc: 'Clear 5 career missions.',
    icon: 'star',
    metric: 'cleared',
    target: 5,
    rewardCash: 3500,
    rewardXp: 350
  },
  {
    id: 'ach_fifteen_cleared',
    title: 'Street Contender',
    desc: 'Clear 15 career missions.',
    icon: 'trophy',
    metric: 'cleared',
    target: 15,
    rewardCash: 8000,
    rewardXp: 700
  },
  {
    id: 'ach_thirty_cleared',
    title: 'Underground Icon',
    desc: 'Clear 30 career missions across Palm City.',
    icon: 'zap',
    metric: 'cleared',
    target: 30,
    rewardCash: 16000,
    rewardXp: 1200
  },
  {
    id: 'ach_all_cleared',
    title: 'King of Palm City',
    desc: 'Complete all 50 career missions.',
    icon: 'trophy',
    metric: 'cleared',
    target: 50,
    rewardCash: 50000,
    rewardXp: 3500
  },
  {
    id: 'ach_speed_220',
    title: 'Bridge Velocity',
    desc: 'Hit 220 KM/H on the Sea Link or highway.',
    icon: 'gauge',
    metric: 'bestSpeedKmh',
    target: 220,
    rewardCash: 2500,
    rewardXp: 250
  },
  {
    id: 'ach_speed_280',
    title: 'Terminal Speed',
    desc: 'Hit 280 KM/H in any vehicle.',
    icon: 'flame',
    metric: 'bestSpeedKmh',
    target: 280,
    rewardCash: 7500,
    rewardXp: 650
  },
  {
    id: 'ach_gold_5',
    title: 'Gold Standard',
    desc: 'Earn 5 Gold medals in career events.',
    icon: 'star',
    metric: 'goldCount',
    target: 5,
    rewardCash: 6000,
    rewardXp: 500
  },
  {
    id: 'ach_gold_15',
    title: 'Unmatched Precision',
    desc: 'Earn 15 Gold medals in career events.',
    icon: 'trophy',
    metric: 'goldCount',
    target: 15,
    rewardCash: 15000,
    rewardXp: 1100
  },
  {
    id: 'ach_rival_1',
    title: 'Crew Challenger',
    desc: 'Defeat your first rival crew leader.',
    icon: 'shield',
    metric: 'rivalsDefeated',
    target: 1,
    rewardCash: 4500,
    rewardXp: 400
  },
  {
    id: 'ach_rival_4',
    title: 'Clean Sweep',
    desc: 'Defeat all 4 rival crew leaders.',
    icon: 'shield',
    metric: 'rivalsDefeated',
    target: 4,
    rewardCash: 20000,
    rewardXp: 1500
  },
  {
    id: 'ach_champ_trophy',
    title: 'Crown Holder',
    desc: 'Win a multi-round Championship trophy.',
    icon: 'trophy',
    metric: 'trophies',
    target: 1,
    rewardCash: 12000,
    rewardXp: 1000
  }
];

export function loadUnlockedAchievements() {
  try {
    const raw = CrazyGamesSDK.getItem(ACHIEVEMENTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveUnlockedAchievements(unlocked) {
  try {
    CrazyGamesSDK.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(unlocked));
  } catch { /* ignore */ }
}

export function getAchievementMetrics(careerProgress = {}) {
  const completed = careerProgress.completed || {};
  const entries = Object.values(completed);
  const cleared = entries.filter((e) => e && e.medal && e.medal !== 'none').length;
  const goldCount = entries.filter((e) => e && e.medal === 'gold').length;
  const rivalsDefeated = Array.isArray(careerProgress.defeatedRivals) ? careerProgress.defeatedRivals.length : 0;
  const trophies = Math.max(0, Number(careerProgress.trophies) || 0);
  const bestSpeedKmh = Math.max(0, Number(careerProgress.bestSpeedKmh) || 0);
  return { cleared, goldCount, rivalsDefeated, trophies, bestSpeedKmh };
}

/**
 * Checks all achievements against the current career progress.
 * Returns any newly unlocked achievements with their bonus Cash/XP rewards.
 */
export function evaluateAchievements(careerProgress, unlockedMap = {}) {
  const metrics = getAchievementMetrics(careerProgress);
  const newlyUnlocked = [];
  for (const ach of ACHIEVEMENTS) {
    if (unlockedMap[ach.id]) continue;
    const value = Number(metrics[ach.metric]) || 0;
    if (value >= ach.target) {
      unlockedMap[ach.id] = Date.now();
      newlyUnlocked.push(ach);
    }
  }
  if (newlyUnlocked.length > 0) {
    saveUnlockedAchievements(unlockedMap);
  }
  return newlyUnlocked;
}
