import { describe, it, expect } from 'vitest';
import {
  MISSIONS,
  getMissionById,
  getPlayerLevelInfo,
  isMissionUnlocked,
  evaluateMissionResult,
  recordMissionResult,
  getDefaultProgress
} from '../../src/game3d/MissionSystem.js';

describe('MissionSystem', () => {
  it('defines 28 unique campaign missions with reachable configs', () => {
    expect(MISSIONS.length).toBe(28);
    const ids = new Set(MISSIONS.map((m) => m.id));
    expect(ids.size).toBe(28);
    for (const m of MISSIONS) {
      expect(m.title.length).toBeGreaterThan(2);
      expect(m.rewardCash).toBeGreaterThan(0);
      expect(m.rewardXp).toBeGreaterThan(0);
    }
  });

  it('unlocks first 3 Chapter 1 missions immediately and gates later chapters fairly', () => {
    const prog = getDefaultProgress();
    expect(isMissionUnlocked(getMissionById('ch1_first_drive'), prog)).toBe(true);
    expect(isMissionUnlocked(getMissionById('ch1_street_invite'), prog)).toBe(true);
    expect(isMissionUnlocked(getMissionById('ch1_first_race'), prog)).toBe(true);
    expect(isMissionUnlocked(getMissionById('ch1_prove_skills'), prog)).toBe(false);
    expect(isMissionUnlocked(getMissionById('ch5_grand_championship'), prog)).toBe(false);

    prog.totalCleared = 22;
    expect(isMissionUnlocked(getMissionById('ch5_grand_championship'), prog)).toBe(true);
  });

  it('evaluates First Race, Speed Trap, and Precision medals deterministically', () => {
    const r = evaluateMissionResult(getMissionById('ch1_first_race'), { completedCourse: true, rank: 1, collisions: 0, elapsedSec: 70 });
    expect(r.passed).toBe(true);
    expect(r.medal).toBe('gold');
    expect(r.cleanBonus).toBeGreaterThan(0);

    const taFail = evaluateMissionResult(getMissionById('ch4_elite_qualifier'), { timedOut: true, completedCourse: false, elapsedSec: 80 });
    expect(taFail.passed).toBe(false);
    expect(taFail.failReason).toMatch(/Time expired/i);

    const prGold = evaluateMissionResult(getMissionById('ch1_prove_skills'), { completedCourse: true, collisions: 0, elapsedSec: 58 });
    expect(prGold.medal).toBe('gold');
    const prFail = evaluateMissionResult(getMissionById('ch1_prove_skills'), { completedCourse: true, collisions: 4, elapsedSec: 58 });
    expect(prFail.passed).toBe(false);
  });

  it('evaluates Drift, Delivery, Explorer activity, and Grand Championship', () => {
    const driftGold = evaluateMissionResult(getMissionById('ch2_drift_king'), { driftScore: 4700, collisions: 0 });
    expect(driftGold.passed).toBe(true);
    expect(driftGold.medal).toBe('gold');

    const delFail = evaluateMissionResult(getMissionById('ch3_high_heat_delivery'), { completedCourse: true, integrity: 40, collisions: 5 });
    expect(delFail.passed).toBe(false);

    const expGold = evaluateMissionResult(getMissionById('act_collectibles'), { completedCourse: true, tokensCollected: 10, elapsedSec: 55 });
    expect(expGold.passed).toBe(true);
    expect(expGold.medal).toBe('gold');

    const champWin = evaluateMissionResult(getMissionById('ch5_grand_championship'), { completedCourse: true, champRank: 1, collisions: 0 });
    expect(champWin.trophyAwarded).toBe(true);
    expect(champWin.medal).toBe('gold');
  });

  it('computes XP level progression and records best medal without downgrading', () => {
    const prog = getDefaultProgress();
    const m = getMissionById('ch1_first_race');
    const gold = evaluateMissionResult(m, { completedCourse: true, rank: 1, collisions: 0, elapsedSec: 62 });
    const l1 = recordMissionResult(prog, m, gold, { elapsedSec: 62 });
    expect(l1.leveledUp).toBe(true);
    expect(getPlayerLevelInfo(prog.xp).level).toBeGreaterThanOrEqual(2);

    const bronze = evaluateMissionResult(m, { completedCourse: true, rank: 3, collisions: 2, elapsedSec: 88 });
    recordMissionResult(prog, m, bronze, { elapsedSec: 88 });
    expect(prog.completed[m.id].medal).toBe('gold');
    expect(prog.completed[m.id].bestTimeSec).toBe(62);
  });
});
