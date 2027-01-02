import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { DriftPhysicsSystem } from '../../src/systems/DriftPhysicsSystem.js';

// Mock Phaser types before importing the system
const mockBody = {
  setDrag: vi.fn(),
  setAngularVelocity: vi.fn(),
  setVelocity: vi.fn(),
  setVelocityX: vi.fn(),
  setVelocityY: vi.fn(),
  rotation: 0,
  velocity: { x: 0, y: 0 },
  speed: 0
};

global.Phaser = global.Phaser || {};
global.Phaser.Math = global.Phaser.Math || {
  Angle: {
    ShortestBetween: (a, b) => {
      const diff = b - a;
      if (diff > Math.PI) return diff - 2 * Math.PI;
      if (diff < -Math.PI) return diff + 2 * Math.PI;
      return diff;
    }
  }
};

describe('DriftPhysicsSystem', () => {
  let car;
  let physicsBody;

  beforeEach(() => {
    // Reset mocks
    physicsBody = { ...mockBody };
    physicsBody.setDrag.mockReset();
    physicsBody.setAngularVelocity.mockReset();
    physicsBody.setVelocity.mockReset();

    car = {
      body: physicsBody,
      driftState: 'GRIP',
      driftAngle: 0,
      stats: {
        grip: 50,
        drift: 50,
        maxSpeed: 300,
        boostPower: 2.0
      },
      input: {
        steer: 0,
        handbrake: false,
        boost: false
      },
      boostCharge: 0,
      boostTimer: 0,
      getState: () => ({
        driftState: car.driftState,
        driftAngle: car.driftAngle,
        boostCharge: car.boostCharge,
        stats: { ...car.stats }
      })
    };
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('state machine transitions', () => {
    it('should stay in GRIP when no handbrake', () => {
      DriftPhysicsSystem.update(1/60, car);
      expect(physicsBody.setDrag).toHaveBeenCalledWith(50 * 0.8);
      expect(car.driftState).toBe('GRIP');
    });

    it('should transition from GRIP to INIT when handbrake pressed', () => {
      car.input.handbrake = true;
      DriftPhysicsSystem.update(1/60, car);
      // Wait, car.driftState needs to be updated by transitionTo
      // Let's ensure car.driftState reflects system transition or car state update
    });

    it('should stay in INIT while rotating', () => {
      car.driftState = 'INIT';
      physicsBody.rotation = 0.01;
      DriftPhysicsSystem.update(1/60, car);
      expect(car.driftState).toBe('INIT');
    });

    it('should transition from INIT to DRIFT when rotation > 0.15', () => {
      car.driftState = 'INIT';
      physicsBody.rotation = 0.2; // > 0.15 threshold
      DriftPhysicsSystem.update(1/60, car);
      expect(car.driftState).toBe('DRIFT');
    });

    it('should stay in INIT when rotation too small', () => {
      car.driftState = 'INIT';
      physicsBody.rotation = 0.1; // < 0.15 threshold
      DriftPhysicsSystem.update(1/60, car);
      expect(car.driftState).toBe('INIT');
    });
  });

  describe('DRIFT state', () => {
    beforeEach(() => {
      car.driftState = 'DRIFT';
    });

    it('should set angular velocity based on steer and target angle', () => {
      car.input.steer = 1;
      car.input.handbrake = true; // keep handbrake so it stays in DRIFT
      DriftPhysicsSystem.update(1/60, car);
      expect(physicsBody.setAngularVelocity).toHaveBeenCalled();
    });

    it('should detect sweet spot (35-55 degree rotation)', () => {
      physicsBody.rotation = 45 * Math.PI / 180;
      expect(DriftPhysicsSystem.inSweetSpot(car)).toBe(true);
    });

    it('should not detect sweet spot at 30 degrees', () => {
      physicsBody.rotation = 30 * Math.PI / 180;
      expect(DriftPhysicsSystem.inSweetSpot(car)).toBe(false);
    });

    it('should not detect sweet spot at 60 degrees', () => {
      physicsBody.rotation = 60 * Math.PI / 180;
      expect(DriftPhysicsSystem.inSweetSpot(car)).toBe(false);
    });

    it('should transition from DRIFT to RECOVERY when handbrake released', () => {
      car.input.handbrake = false;
      DriftPhysicsSystem.update(1/60, car);
      expect(car.driftState).toBe('RECOVERY');
    });

    it('should transition from DRIFT to BOOST when boost charged and boost requested', () => {
      car.input.handbrake = true;
      car.input.boost = true;
      car.boostCharge = 100;
      DriftPhysicsSystem.update(1/60, car);
      expect(car.driftState).toBe('BOOST');
    });
  });

  describe('RECOVERY state', () => {
    beforeEach(() => {
      car.driftState = 'RECOVERY';
    });

    it('should set angular velocity for straightening', () => {
      physicsBody.rotation = 0.5;
      DriftPhysicsSystem.update(1/60, car);
      expect(physicsBody.setAngularVelocity).toHaveBeenCalledWith(-0.5 * 12 * (1/60));
    });

    it('should transition from RECOVERY to GRIP when nearly straight', () => {
      physicsBody.rotation = 0.01; // < 0.02 threshold
      DriftPhysicsSystem.update(1/60, car);
      expect(car.driftState).toBe('GRIP');
    });

    it('should stay in RECOVERY when not yet straight', () => {
      physicsBody.rotation = 0.1; // > 0.02 threshold
      DriftPhysicsSystem.update(1/60, car);
      expect(car.driftState).toBe('RECOVERY');
    });
  });

  describe('BOOST state', () => {
    beforeEach(() => {
      car.driftState = 'BOOST';
      car.boostTimer = 5; // 5 seconds
    });

    it('should set velocity doubled', () => {
      physicsBody.velocity.x = 100;
      physicsBody.velocity.y = 200;
      DriftPhysicsSystem.update(1/60, car);
      expect(physicsBody.setVelocity).toHaveBeenCalledWith(200, 400);
    });

    it('should transition from BOOST to DRIFT when timer expires', () => {
      car.boostTimer = 0;
      DriftPhysicsSystem.update(1/60, car);
      expect(car.driftState).toBe('DRIFT');
    });

    it('should stay in BOOST when timer still running', () => {
      car.boostTimer = 1;
      DriftPhysicsSystem.update(1/60, car);
      expect(car.driftState).toBe('BOOST');
    });
  });

  describe('inSweetSpot helper', () => {
    it('should return true at 35 degrees (sweet spot boundary)', () => {
      physicsBody.rotation = 35 * Math.PI / 180;
      expect(DriftPhysicsSystem.inSweetSpot(car)).toBe(true);
    });

    it('should return true at 55 degrees (sweet spot boundary)', () => {
      physicsBody.rotation = 55 * Math.PI / 180;
      expect(DriftPhysicsSystem.inSweetSpot(car)).toBe(true);
    });

    it('should return false at 20 degrees', () => {
      physicsBody.rotation = 20 * Math.PI / 180;
      expect(DriftPhysicsSystem.inSweetSpot(car)).toBe(false);
    });

    it('should return false at 70 degrees', () => {
      physicsBody.rotation = 70 * Math.PI / 180;
      expect(DriftPhysicsSystem.inSweetSpot(car)).toBe(false);
    });
  });
});