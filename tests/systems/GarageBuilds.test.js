import { describe, it, expect } from 'vitest';
import {
  DEFAULT_TUNING,
  TUNING_PRESETS,
  applyTuningToPhysics,
  previewUpgradeDelta,
  upsertCarBuild,
  renameCarBuild,
  deleteCarBuild,
  getBuildsForCar
} from '../../src/game3d/GarageBuilds.js';
import { CARS, DEFAULT_UPGRADES, UPGRADE_CATEGORIES } from '../../src/data/catalog.js';

describe('Ultimate Garage Tuning, Upgrade Previews & Per-Car Builds', () => {
  it('supports 10 real upgrade categories with 5 levels (Stock -> Elite)', () => {
    expect(UPGRADE_CATEGORIES.length).toBe(10);
    for (const u of UPGRADE_CATEGORIES) {
      expect(u.maxLevel).toBe(4);
      expect(u.labels).toEqual(['STOCK', 'STREET', 'SPORT', 'PRO', 'ELITE']);
      expect(u.prices.length).toBe(5);
    }
  });

  it('connects tuning presets directly to vehicle physics stats', () => {
    const base = CARS[0].stats;
    const drift = applyTuningToPhysics(base, TUNING_PRESETS.find((p) => p.id === 'drift').values);
    const grip = applyTuningToPhysics(base, TUNING_PRESETS.find((p) => p.id === 'grip').values);
    expect(drift.drift).toBeGreaterThan(grip.drift);
    expect(grip.grip).toBeGreaterThan(drift.grip);
    expect(grip.brakeMult).toBeGreaterThan(drift.brakeMult);
    const race = applyTuningToPhysics(base, TUNING_PRESETS.find((p) => p.id === 'race').values);
    expect(race.boostPower).toBeGreaterThan(base.boostPower);
  });

  it('computes accurate before/after live upgrade delta previews', () => {
    const car = CARS[0];
    const prev = previewUpgradeDelta(car.stats, car.ratings, DEFAULT_UPGRADES, 'engine', 4, 1.0, DEFAULT_TUNING);
    expect(prev.next.speed).toBeGreaterThan(prev.cur.speed);
    expect(prev.diff.speed).toBeGreaterThan(0);
    expect(prev.speedGainPct).toBeGreaterThan(0);

    const maxed = { ...DEFAULT_UPGRADES, engine: 4 };
    const noGain = previewUpgradeDelta(car.stats, car.ratings, maxed, 'engine', 4, 1.0, DEFAULT_TUNING);
    expect(noGain.diff.speed).toBe(0);
  });

  it('saves, renames, and deletes builds strictly isolated per carId', () => {
    let store = {};
    store = upsertCarBuild(store, 'red-wing-rs', 'Drift Spec', {
      paintIndex: 2,
      customHex: '#ff2ea6',
      custom: { rims: 'gold' },
      upgrades: { ...DEFAULT_UPGRADES, engine: 2 },
      tuning: TUNING_PRESETS.find((p) => p.id === 'drift').values
    }).builds;
    store = upsertCarBuild(store, 'apex-992-gt3', 'Track Grip', {
      paintIndex: 0,
      custom: { rims: 'black' },
      upgrades: { ...DEFAULT_UPGRADES, tires: 3 },
      tuning: TUNING_PRESETS.find((p) => p.id === 'grip').values
    }).builds;

    const rw = getBuildsForCar(store, 'red-wing-rs');
    const gt = getBuildsForCar(store, 'apex-992-gt3');
    expect(rw.length).toBe(1);
    expect(gt.length).toBe(1);
    expect(rw[0].customHex).toBe('#ff2ea6');
    expect(gt[0].name).toBe('Track Grip');

    store = renameCarBuild(store, 'red-wing-rs', rw[0].id, 'Sunset Drift');
    expect(getBuildsForCar(store, 'red-wing-rs')[0].name).toBe('Sunset Drift');
    expect(getBuildsForCar(store, 'apex-992-gt3')[0].name).toBe('Track Grip');

    store = deleteCarBuild(store, 'red-wing-rs', rw[0].id);
    expect(getBuildsForCar(store, 'red-wing-rs').length).toBe(0);
    expect(getBuildsForCar(store, 'apex-992-gt3').length).toBe(1);
  });
});
