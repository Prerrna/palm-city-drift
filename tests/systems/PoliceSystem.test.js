import { describe, it, expect } from 'vitest';
import { sampleBridgeStation } from '../../src/game3d/CityBridge.js';
import {
  HEAT_CONFIGS,
  PURSUIT_STATES,
  clampHeatLevel,
  getHeatConfig,
  evaluateHeatFromSuspicion,
  computeCopTacticOffset,
  clampHealth,
  computePoliceDamage,
  getDamageHandlingFactor,
  computeEscapeReward,
  resolvePlayerCopCollision
} from '../../src/game3d/PoliceSystem.js';

describe('Advanced Police Heat & Pursuit System', () => {
  it('defines 5 visually and mechanically distinct escalating heat levels', () => {
    expect(Object.keys(HEAT_CONFIGS)).toHaveLength(5);
    for (let h = 1; h < 5; h++) {
      expect(HEAT_CONFIGS[h + 1].maxUnits).toBeGreaterThan(HEAT_CONFIGS[h].maxUnits);
      expect(HEAT_CONFIGS[h + 1].maxSpeedMs).toBeGreaterThan(HEAT_CONFIGS[h].maxSpeedMs);
      expect(HEAT_CONFIGS[h + 1].bountyCash).toBeGreaterThan(HEAT_CONFIGS[h].bountyCash);
      expect(HEAT_CONFIGS[h + 1].escapeDistM).toBeGreaterThan(HEAT_CONFIGS[h].escapeDistM);
    }
    expect(HEAT_CONFIGS[3].roadblocks).toBeGreaterThan(0);
    expect(HEAT_CONFIGS[5].name).toBe('MAXIMUM HEAT');
    expect(clampHeatLevel(9)).toBe(5);
    expect(clampHeatLevel(-2)).toBe(0);
    expect(PURSUIT_STATES.SEARCHING).toBe('SEARCHING');
  });

  it('escalates heat gradually from suspicion without jumping straight to max heat', () => {
    expect(evaluateHeatFromSuspicion(0)).toBe(0);
    expect(evaluateHeatFromSuspicion(60)).toBe(0);
    expect(evaluateHeatFromSuspicion(105)).toBe(1);
    expect(evaluateHeatFromSuspicion(220)).toBe(2);
    expect(evaluateHeatFromSuspicion(350)).toBe(3);
    expect(evaluateHeatFromSuspicion(500)).toBe(4);
    expect(evaluateHeatFromSuspicion(700)).toBe(5);
  });

  it('assigns coordinated distinct tactical roles to multiple units', () => {
    const r0 = computeCopTacticOffset(0, 5);
    const r1 = computeCopTacticOffset(1, 5);
    const r2 = computeCopTacticOffset(2, 5);
    const r3 = computeCopTacticOffset(3, 5);
    expect(r0.role).toBe('TAIL');
    expect(r1.side).toBeLessThan(0);
    expect(r2.side).toBeGreaterThan(0);
    expect(r3.along).toBeGreaterThan(0);
  });

  it('bounds vehicle damage, applies armor reduction, and scales heavy-damage handling', () => {
    expect(clampHealth(-20)).toBe(0);
    expect(clampHealth(140)).toBe(100);
    expect(clampHealth(NaN)).toBe(100);

    const d1 = computePoliceDamage(30, 1, false);
    const d5 = computePoliceDamage(30, 5, false);
    const dArm = computePoliceDamage(30, 5, true);
    expect(d5).toBeGreaterThan(d1);
    expect(dArm).toBeLessThan(d5);
    expect(d5).toBeLessThanOrEqual(18);
    expect(d1).toBeGreaterThanOrEqual(1);

    expect(getDamageHandlingFactor(100)).toBe(1.0);
    expect(getDamageHandlingFactor(45)).toBe(1.0);
    expect(getDamageHandlingFactor(20)).toBeLessThan(1.0);
    expect(getDamageHandlingFactor(0)).toBeCloseTo(0.86, 2);

    const rLow = computeEscapeReward(1, 1);
    const rHigh = computeEscapeReward(5, 5);
    expect(rHigh.cash).toBeGreaterThan(rLow.cash);
    expect(rHigh.xp).toBeGreaterThan(rLow.xp);
    expect(getHeatConfig(99).level).toBe(5);
  });

  it('sampleBridgeStation handles float and negative station indices safely', () => {
    const sFloat = sampleBridgeStation(11.84);
    const sNeg = sampleBridgeStation(-2.3);
    expect(sFloat).toBeDefined();
    expect(Number.isFinite(sFloat.x)).toBe(true);
    expect(Number.isFinite(sFloat.z)).toBe(true);
    expect(sNeg).toBeDefined();
    expect(Number.isFinite(sNeg.x)).toBe(true);
  });

  it('resolvePlayerCopCollision blocks ghosting, separates chassis, and transfers impulse', () => {
    // Non-overlapping cruisers return hit: false
    const clear = resolvePlayerCopCollision(
      { x: 0, y: 0, z: 0, vx: 0, vz: 30, speed: 30, yaw: 0 },
      { x: 10, y: 0, z: 0, speed: 15, yaw: 0 }
    );
    expect(clear.hit).toBe(false);

    // Head-on rear-end ram separates both cars and reduces closing speed
    const player = { x: 0, y: 0, z: -3.2, vx: 0, vz: 45, speed: 45, yaw: 0 };
    const cop = { x: 0, y: 0, z: 0, speed: 12, yaw: 0 };
    const hit = resolvePlayerCopCollision(player, cop);
    expect(hit.hit).toBe(true);
    expect(hit.impactSpeed).toBeGreaterThan(20);
    expect(cop.z - player.z).toBeGreaterThan(3.2);
    expect(player.vz).toBeLessThan(45);
    expect(cop.speed).toBeGreaterThan(12);
  });
});
