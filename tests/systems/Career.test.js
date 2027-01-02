import { describe, it, expect } from 'vitest';
import {
  CAREER_LEVELS,
  CAREER_MISSIONS,
  getMissionsForTier,
  getTierStats,
  getCareerCompletion,
  getNextCareerUnlock,
  computeReplayMultiplier,
  getMissionById,
  evaluateMissionResult,
  getDefaultProgress,
  recordMissionResult
} from '../../src/game3d/MissionSystem.js';
import {
  ACHIEVEMENTS,
  evaluateAchievements
} from '../../src/game3d/Achievements.js';

describe('Palm City 10-Level Career Mode', () => {
  it('defines 10 career levels with exactly 5 unique playable missions each (50 total)', () => {
    expect(CAREER_LEVELS.length).toBe(10);
    expect(CAREER_MISSIONS.length).toBe(50);
    const ids = new Set(CAREER_MISSIONS.map((m) => m.id));
    expect(ids.size).toBe(50);
    for (const lvl of CAREER_LEVELS) {
      expect(getMissionsForTier(lvl.id).length).toBe(5);
    }
    expect(CAREER_LEVELS[0].title).toBe('THE BEGINNING');
    expect(CAREER_LEVELS[9].title).toBe('KING OF PALM CITY');
  });

  it('evaluates bridge_race, city_race, stunt, and roadblock mission types accurately', () => {
    const br = getMissionById('c01_m1');
    expect(evaluateMissionResult(br, { completedCourse: true, rank: 1 }).medal).toBe('gold');
    expect(evaluateMissionResult(br, { completedCourse: true, rank: 5 }).passed).toBe(false);

    const cr = getMissionById('c02_m1');
    expect(cr.circuitIndex).toBe(1);
    expect(evaluateMissionResult(cr, { completedCourse: true, rank: 2 }).medal).toBe('silver');

    const st = getMissionById('c04_m2');
    expect(evaluateMissionResult(st, { driftScore: 3000, tokensCollected: 8 }).medal).toBe('gold');
    expect(evaluateMissionResult(st, { driftScore: 800, tokensCollected: 1 }).passed).toBe(false);

    const rb = getMissionById('c03_m2');
    expect(evaluateMissionResult(rb, { completedCourse: true, collisions: 0 }).medal).toBe('gold');
    expect(evaluateMissionResult(rb, { completedCourse: true, collisions: 6 }).passed).toBe(false);
    expect(evaluateMissionResult(rb, { busted: true }).passed).toBe(false);
  });

  it('tracks career tier stats, completion percentage, and achievement unlocks', () => {
    const prog = getDefaultProgress();
    const unlocked = {};
    const m1 = getMissionById('c01_m1');
    const ev = evaluateMissionResult(m1, { completedCourse: true, rank: 1, collisions: 0, elapsedSec: 54 });
    recordMissionResult(prog, m1, ev, { elapsedSec: 54, peakSpeedKmh: 235 });

    expect(getCareerCompletion(prog).cleared).toBe(1);
    expect(getCareerCompletion(prog).total).toBe(50);
    expect(getTierStats(1, prog).done).toBe(1);

    const newly = evaluateAchievements(prog, unlocked);
    const ids = newly.map((a) => a.id);
    expect(ACHIEVEMENTS.length).toBe(12);
    expect(ids).toContain('ach_first_win');
    expect(ids).toContain('ach_speed_220');
  });

  it('scales replay payouts fairly and reports next locked career tier unlock', () => {
    expect(computeReplayMultiplier(null, { passed: true, medal: 'bronze' })).toEqual({
      cashMult: 1, xpMult: 1, isReplay: false, upgradedMedal: false
    });
    expect(computeReplayMultiplier({ medal: 'bronze' }, { passed: true, medal: 'gold' })).toEqual({
      cashMult: 1, xpMult: 1, isReplay: true, upgradedMedal: true
    });
    expect(computeReplayMultiplier({ medal: 'gold' }, { passed: true, medal: 'gold' })).toEqual({
      cashMult: 0.4, xpMult: 0.35, isReplay: true, upgradedMedal: false
    });
    expect(computeReplayMultiplier({ medal: 'silver' }, { passed: true, medal: 'bronze' })).toEqual({
      cashMult: 0.4, xpMult: 0.35, isReplay: true, upgradedMedal: false
    });
    expect(computeReplayMultiplier({ medal: 'gold' }, { passed: false, medal: 'none' })).toEqual({
      cashMult: 1, xpMult: 1, isReplay: false, upgradedMedal: false
    });

    const prog = getDefaultProgress();
    const u0 = getNextCareerUnlock(prog);
    expect(u0.nextLevel.id).toBe(2);
    expect(u0.remaining).toBe(3);

    prog.totalCleared = 3;
    const u1 = getNextCareerUnlock(prog);
    expect(u1.nextLevel.id).toBe(3);
    expect(u1.remaining).toBe(3);

    prog.totalCleared = 45;
    expect(getNextCareerUnlock(prog)).toBeNull();
  });
});
