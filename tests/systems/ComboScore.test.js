import { describe, it, expect, beforeEach } from 'vitest';
import { ComboScoreSystem } from '../../src/systems/ComboScoreSystem.js';
import { DriftPhysicsSystem } from '../../src/systems/DriftPhysicsSystem.js';

// Mock Phaser before importing the system
global.Phaser = global.Phaser || {};
global.Phaser.Math = global.Phaser.Math || {
  Clamp: (v, min, max) => Math.min(Math.max(v, min), max)
};

const degToRad = (deg) => (deg * Math.PI) / 180;

const createCar = (opts = {}) => ({
  body: {
    rotation: degToRad(opts.rotationDeg ?? 0),
    speed: opts.speed ?? 300
  },
  driftState: opts.driftState ?? 'DRIFT',
  sessionScore: 0,
  stats: { maxSpeed: 300, grip: 50, drift: 50, boostPower: 2.0 },
  ...opts.extra
});

describe('ComboScoreSystem', () => {
  beforeEach(() => {
    // Reset singleton state between tests
    ComboScoreSystem.multiplier = 1.0;
    ComboScoreSystem.sessionScore = 0;
  });

  describe('addDriftScore gating', () => {
    it('awards score in DRIFT state', () => {
      const car = createCar({ driftState: 'DRIFT' });
      ComboScoreSystem.addDriftScore(car, 1/60);
      expect(car.sessionScore).toBeGreaterThan(0);
    });

    it('awards score in BOOST state', () => {
      const car = createCar({ driftState: 'BOOST' });
      ComboScoreSystem.addDriftScore(car, 1/60);
      expect(car.sessionScore).toBeGreaterThan(0);
    });

    it('awards no score in GRIP state', () => {
      const car = createCar({ driftState: 'GRIP' });
      ComboScoreSystem.addDriftScore(car, 1/60);
      expect(car.sessionScore).toBe(0);
    });

    it('awards no score in RECOVERY state', () => {
      const car = createCar({ driftState: 'RECOVERY' });
      ComboScoreSystem.addDriftScore(car, 1/60);
      expect(car.sessionScore).toBe(0);
    });
  });

  describe('multiplier build (sweet spot 35-55 deg)', () => {
    it('increases while in sweet spot', () => {
      const car = createCar({ rotationDeg: 45 });
      ComboScoreSystem.addDriftScore(car, 1/60);
      expect(ComboScoreSystem.multiplier).toBeGreaterThan(1.0);
    });

    it('stays at 1.0 during neutral drift outside sweet spot', () => {
      const car = createCar({ rotationDeg: 60 });
      ComboScoreSystem.addDriftScore(car, 1/60);
      expect(ComboScoreSystem.multiplier).toBe(1.0);
    });

    it('decays toward 1.0 after leaving sweet spot', () => {
      // Build first
      const car = createCar({ rotationDeg: 45 });
      for (let i = 0; i < 60; i++) {
        ComboScoreSystem.addDriftScore(car, 1/60);
      }
      expect(ComboScoreSystem.multiplier).toBeGreaterThan(1.0);

      // Then drift outside the sweet spot
      car.body.rotation = degToRad(60);
      for (let i = 0; i < 600; i++) {
        ComboScoreSystem.addDriftScore(car, 1/60);
      }
      expect(ComboScoreSystem.multiplier).toBeCloseTo(1.0, 5);
    });

    it('caps at maxMultiplier', () => {
      const car = createCar({ rotationDeg: 45 });
      for (let i = 0; i < 1000; i++) {
        ComboScoreSystem.addDriftScore(car, 1/60);
      }
      expect(ComboScoreSystem.multiplier).toBe(ComboScoreSystem.maxMultiplier);
      expect(ComboScoreSystem.multiplier).toBe(12.0);
    });
  });

  describe('score scaling', () => {
    it('sweet-spot angle scores more than wide-angle drift', () => {
      const sweet = createCar({ rotationDeg: 45 });
      const wide = createCar({ rotationDeg: 60 });
      const beforeA = sweet.sessionScore;
      const beforeB = wide.sessionScore;
      ComboScoreSystem.addDriftScore(sweet, 1/60);
      ComboScoreSystem.addDriftScore(wide, 1/60);
      expect(sweet.sessionScore - beforeA).toBeGreaterThan(wide.sessionScore - beforeB);
    });

    it('multiplier amplifies score per tick', () => {
      const car = createCar({ rotationDeg: 45 });
      // First tick at 1.0x
      ComboScoreSystem.addDriftScore(car, 1/60);
      const firstTick = car.sessionScore;

      // Build multiplier well above 1.0
      for (let i = 0; i < 120; i++) {
        ComboScoreSystem.addDriftScore(car, 1/60);
      }
      expect(ComboScoreSystem.multiplier).toBeGreaterThan(1.1);

      const before = car.sessionScore;
      ComboScoreSystem.addDriftScore(car, 1/60);
      const lastTick = car.sessionScore - before;
      expect(lastTick).toBeGreaterThan(firstTick);
    });
  });

  describe('onNearMiss', () => {
    it('adds 500 x multiplier to score and bumps multiplier', () => {
      const car = createCar({ rotationDeg: 0, driftState: 'GRIP' });
      ComboScoreSystem.multiplier = 2.0;
      ComboScoreSystem.onNearMiss(car);
      expect(ComboScoreSystem.multiplier).toBe(2.5);
      expect(car.sessionScore).toBe(500 * 2.5);
    });

    it('caps multiplier at maxMultiplier', () => {
      const car = createCar({});
      ComboScoreSystem.multiplier = 12.0;
      ComboScoreSystem.onNearMiss(car);
      expect(ComboScoreSystem.multiplier).toBe(12.0);
    });
  });

  describe('onSectorClean', () => {
    it('multiplies multiplier by 1.25', () => {
      ComboScoreSystem.multiplier = 4.0;
      ComboScoreSystem.onSectorClean();
      expect(ComboScoreSystem.multiplier).toBe(5.0);
    });
  });

  describe('onCrash', () => {
    it('halves session score and resets multiplier to 1.0', () => {
      const car = createCar({});
      car.sessionScore = 1000;
      ComboScoreSystem.multiplier = 5.0;
      ComboScoreSystem.onCrash(car);
      expect(car.sessionScore).toBe(500);
      expect(ComboScoreSystem.multiplier).toBe(1.0);
    });
  });

  describe('getAngleFactor', () => {
    it('returns 1.5 within sweet spot 35-55 deg', () => {
      expect(ComboScoreSystem.getAngleFactor(createCar({ rotationDeg: 35 }))).toBe(1.5);
      expect(ComboScoreSystem.getAngleFactor(createCar({ rotationDeg: 45 }))).toBe(1.5);
      expect(ComboScoreSystem.getAngleFactor(createCar({ rotationDeg: 55 }))).toBe(1.5);
    });

    it('returns 1.0 in the 20-70 deg band outside the sweet spot', () => {
      expect(ComboScoreSystem.getAngleFactor(createCar({ rotationDeg: 20 }))).toBe(1.0);
      expect(ComboScoreSystem.getAngleFactor(createCar({ rotationDeg: 60 }))).toBe(1.0);
      expect(ComboScoreSystem.getAngleFactor(createCar({ rotationDeg: 70 }))).toBe(1.0);
    });

    it('returns 0.3 for understeer and extreme angles', () => {
      expect(ComboScoreSystem.getAngleFactor(createCar({ rotationDeg: 10 }))).toBe(0.3);
      expect(ComboScoreSystem.getAngleFactor(createCar({ rotationDeg: 80 }))).toBe(0.3);
    });

    it('treats negative rotation as absolute value', () => {
      expect(ComboScoreSystem.getAngleFactor(createCar({ rotationDeg: -45 }))).toBe(1.5);
    });
  });

  describe('integration with DriftPhysicsSystem.inSweetSpot', () => {
    it('uses the shared sweet spot definition (35-55 deg)', () => {
      for (const deg of [34, 35, 45, 55, 56]) {
        const car = createCar({ rotationDeg: deg });
        expect(ComboScoreSystem.getAngleFactor(car)).toBe(
          DriftPhysicsSystem.inSweetSpot(car) ? 1.5 : 1.0
        );
      }
    });
  });
});
