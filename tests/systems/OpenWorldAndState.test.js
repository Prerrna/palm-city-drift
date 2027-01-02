import { describe, it, expect } from 'vitest';
import {
  WORLD_DISTRICTS,
  createDefaultGameState,
  recordDistrictVisit,
  getNextCareerMission,
  getSharedProgressSummary
} from '../../src/game3d/GameState.js';
import { OpenWorldEventManager } from '../../src/game3d/OpenWorldEvents.js';
import { getDefaultProgress, getMissionById, evaluateMissionResult, recordMissionResult } from '../../src/game3d/MissionSystem.js';

describe('Shared GameState & Open World Dynamic Events', () => {
  it('tracks district discovery once without duplicate rewards', () => {
    const state = createDefaultGameState();
    expect(state.discoveredDistricts).toContain('SEA LINK BRIDGE');
    expect(recordDistrictVisit(state, 'SEA LINK BRIDGE')).toBeNull();

    const first = recordDistrictVisit(state, 'MAIN CITY');
    expect(first).not.toBeNull();
    expect(first.rewardCash).toBeGreaterThan(0);
    expect(recordDistrictVisit(state, 'MAIN CITY')).toBeNull();
    expect(WORLD_DISTRICTS.length).toBe(6);
  });

  it('finds next uncleared career mission for CONTINUE CAREER', () => {
    const prog = getDefaultProgress();
    expect(getNextCareerMission(prog).id).toBe('c01_m1');
    const m1 = getMissionById('c01_m1');
    recordMissionResult(prog, m1, evaluateMissionResult(m1, { completedCourse: true, rank: 1 }));
    expect(getNextCareerMission(prog).id).toBe('c01_m2');
    const sum = getSharedProgressSummary(prog, createDefaultGameState());
    expect(sum.cleared).toBe(1);
    expect(sum.total).toBe(50);
  });

  it('spawns, accepts, and ignores optional open-world events without interrupting missions', () => {
    const mgr = new OpenWorldEventManager();
    // Active mission blocks spontaneous invites
    const blocked = mgr.tick(20, { isOpenWorld: true, hasActiveMission: true, speedKmh: 120, district: 'MAIN CITY', circuitIndex: 1, timeKey: 'night' });
    expect(blocked.invite).toBeNull();

    // Free roam cruising spawns an invite
    const res = mgr.tick(20, { isOpenWorld: true, hasActiveMission: false, speedKmh: 120, district: 'MAIN CITY', circuitIndex: 1, timeKey: 'night' });
    expect(res.invite).not.toBeNull();
    expect(res.spawned).toBe(true);

    const spec = mgr.accept();
    expect(spec).not.toBeNull();
    expect(mgr.activeInvite).toBeNull();
  });
});
