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
  it('defines 8 unique missions with reachable configs', () => {
    expect(MISSIONS.length).toBe(8);
    const ids = new Set(MISSIONS.map((m) => m.id));
    expect(ids.size).toBe(8);
    for (const m of MISSIONS) {
      expect(m.title.length).toBeGreaterThan(2);
      expect(m.rewardCash).toBeGreaterThan(0);
      expect(m.rewardXp).toBeGreaterThan(0);
    }
  });

  it('unlocks first 3 missions immediately and gates later missions fairly', () => {
    const prog = getDefaultProgress();
    expect(isMissionUnlocked(getMissionById('street_racer'), prog)).toBe(true);
    expect(isMissionUnlocked(getMissionById('time_attack'), prog)).toBe(true);
    expect(isMissionUnlocked(getMissionById('precision_driver'), prog)).toBe(true);
    expect(isMissionUnlocked(getMissionById('luxury_delivery'), prog)).toBe(false);
    expect(isMissionUnlocked(getMissionById('ultimate_championship'), prog)).toBe(false);

    prog.totalCleared = 5;
    expect(isMissionUnlocked(getMissionById('ultimate_championship'), prog)).toBe(true);
  });

  it('evaluates Street Racer, Time Attack, and Precision medals deterministically', () => {
    const r = evaluateMissionResult(getMissionById('street_racer'), { completedCourse: true, rank: 1, collisions: 0, elapsedSec: 70 });
    expect(r.passed).toBe(true);
    expect(r.medal).toBe('gold');
    expect(r.cleanBonus).toBeGreaterThan(0);

    const taFail = evaluateMissionResult(getMissionById('time_attack'), { timedOut: true, completedCourse: false, elapsedSec: 80 });
    expect(taFail.passed).toBe(false);
    expect(taFail.failReason).toMatch(/Time expired/i);

    const prGold = evaluateMissionResult(getMissionById('precision_driver'), { completedCourse: true, collisions: 0, elapsedSec: 58 });
    expect(prGold.medal).toBe('gold');
    const prFail = evaluateMissionResult(getMissionById('precision_driver'), { completedCourse: true, collisions: 4, elapsedSec: 58 });
    expect(prFail.passed).toBe(false);
  });

  it('evaluates Drift, Delivery, Explorer, and Championship missions', () => {
    const driftGold = evaluateMissionResult(getMissionById('drift_challenge'), { driftScore: 4600, collisions: 0 });
    expect(driftGold.passed).toBe(true);
    expect(driftGold.medal).toBe('gold');

    const delFail = evaluateMissionResult(getMissionById('luxury_delivery'), { completedCourse: true, integrity: 40, collisions: 5 });
    expect(delFail.passed).toBe(false);

    const expGold = evaluateMissionResult(getMissionById('coastal_explorer'), { completedCourse: true, tokensCollected: 10, elapsedSec: 55 });
    expect(expGold.medal).toBe('gold');

    const champWin = evaluateMissionResult(getMissionById('ultimate_championship'), { completedCourse: true, champRank: 1, collisions: 0 });
    expect(champWin.trophyAwarded).toBe(true);
    expect(champWin.medal).toBe('gold');
  });

  it('computes XP level progression and records best medal without downgrading', () => {
    const prog = getDefaultProgress();
    const m = getMissionById('street_racer');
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
