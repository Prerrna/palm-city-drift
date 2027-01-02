import { describe, it, expect } from 'vitest';
import { EXHAUST_PROFILES, getExhaustProfile } from '../../src/game3d/ExhaustFlames.js';

describe('Organic Volumetric Exhaust Flame Profiles', () => {
  it('defines distinct exhaust outlets & flame personalities for all 5 cars', () => {
    const keys = ['redwing', 'cyber', 'gt3r', '155ti', 'gtam'];
    for (const k of keys) {
      const p = getExhaustProfile(k);
      expect(p).toBe(EXHAUST_PROFILES[k]);
      expect(p.outlets.length).toBeGreaterThanOrEqual(2);
      expect(p.length).toBeGreaterThan(1.0);
      expect(p.coreColor.length).toBe(3);
      expect(p.midColor.length).toBe(3);
      expect(p.outerColor.length).toBe(3);
    }
    // Distinct outlet layouts (center GT pipes vs wide Cyber/DTM vents)
    expect(Math.abs(EXHAUST_PROFILES.cyber.outlets[0][0])).toBeGreaterThan(Math.abs(EXHAUST_PROFILES.redwing.outlets[0][0]));
    expect(Math.abs(EXHAUST_PROFILES['155ti'].outlets[0][0])).toBeGreaterThan(Math.abs(EXHAUST_PROFILES.gt3r.outlets[0][0]));
  });

  it('falls back safely for unknown car styles', () => {
    expect(getExhaustProfile('unknown_car')).toBe(EXHAUST_PROFILES.redwing);
  });
});
