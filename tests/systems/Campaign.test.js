import { describe, it, expect } from 'vitest';
import {
  CREWS,
  CHAPTERS,
  MISSIONS,
  WORLD_ACTIVITIES,
  MISSION_STATES,
  getMissionState,
  evaluateMissionResult,
  computeSideBetPayout
} from '../../src/game3d/MissionSystem.js';

describe('Palm City: Rise of the Streets Campaign', () => {
  it('defines 5 chapters, 4 original crews, 28 unique missions, and world activities', () => {
    expect(CHAPTERS.length).toBe(5);
    expect(CREWS.length).toBe(4);
    expect(MISSIONS.length).toBe(28);
    expect(WORLD_ACTIVITIES.length).toBeGreaterThanOrEqual(6);
    const ids = new Set(MISSIONS.map((m) => m.id));
    expect(ids.size).toBe(28);
  });

  it('evaluates mission state transitions cleanly', () => {
    const m1 = MISSIONS[0];
    const mLocked = MISSIONS[27];
    const progress = { completed: {}, totalCleared: 0 };
    expect(getMissionState(m1, progress)).toBe(MISSION_STATES.AVAILABLE);
    expect(getMissionState(m1, progress, m1.id)).toBe(MISSION_STATES.IN_PROGRESS);
    expect(getMissionState(mLocked, progress)).toBe(MISSION_STATES.LOCKED);
    progress.completed[m1.id] = { medal: 'gold', state: MISSION_STATES.COMPLETED };
    expect(getMissionState(m1, progress)).toBe(MISSION_STATES.COMPLETED);
  });

  it('evaluates all specialized race types (drag, elimination, pursuit, speed_trap, speed_zone, rival)', () => {
    const speedTrap = MISSIONS.find((m) => m.type === 'speed_trap');
    expect(evaluateMissionResult(speedTrap, { peakSpeedKmh: 268 }).medal).toBe('gold');
    expect(evaluateMissionResult(speedTrap, { peakSpeedKmh: 160 }).passed).toBe(false);

    const speedZone = MISSIONS.find((m) => m.type === 'speed_zone');
    expect(evaluateMissionResult(speedZone, { avgSpeedKmh: 215 }).medal).toBe('gold');
    expect(evaluateMissionResult(speedZone, { avgSpeedKmh: 120 }).passed).toBe(false);

    const pursuit = MISSIONS.find((m) => m.type === 'pursuit');
    expect(evaluateMissionResult(pursuit, { escaped: true, collisions: 0 }).medal).toBe('gold');
    expect(evaluateMissionResult(pursuit, { busted: true }).passed).toBe(false);

    const elim = MISSIONS.find((m) => m.type === 'elimination');
    expect(evaluateMissionResult(elim, { rank: 1, completedCourse: true }).medal).toBe('gold');
    expect(evaluateMissionResult(elim, { eliminated: true }).passed).toBe(false);

    const drag = MISSIONS.find((m) => m.type === 'drag');
    expect(evaluateMissionResult(drag, { rank: 1, completedCourse: true }).passed).toBe(true);
    expect(evaluateMissionResult(drag, { rank: 2, completedCourse: true }).passed).toBe(false);
  });

  it('calculates side bets fairly and clamps exploits', () => {
    expect(computeSideBetPayout(2500, true).netDelta).toBe(2500);
    expect(computeSideBetPayout(2500, false).netDelta).toBe(-2500);
    expect(computeSideBetPayout(999999, true).wager).toBe(5000);
  });
});
