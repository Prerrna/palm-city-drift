import { describe, it, expect } from 'vitest';
import { DrivingPhysics3D } from '../../src/game3d/DrivingPhysics3D.js';

function makeState(overrides = {}) {
  return {
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    yaw: 0,
    speed: 0,
    forwardSpeed: 0,
    steerAngle: 0,
    roll: 0,
    pitch: 0,
    wheelSpin: 0,
    boostCharge: 50,
    boostActive: false,
    boostTimer: 0,
    isDrifting: false,
    slipAngle: 0,
    gearMode: 'D',
    reverseHoldTimer: 0,
    ...overrides
  };
}

const defaultStats = { maxSpeed: 600, accel: 600, handling: 3.4, grip: 75 };

describe('DrivingPhysics3D reverse gear state machine', () => {
  it('engages reverse gear R when stationary and holding mobile BRAKE', () => {
    const s = makeState();
    for (let i = 0; i < 12; i++) {
      DrivingPhysics3D.step(0.03, s, { brake: true, throttle: 0, steer: 0 }, defaultStats, []);
    }
    expect(s.gearMode).toBe('R');
    expect(s.isReversing).toBe(true);
  });

  it('physically moves backwards when pressing GAS in reverse gear', () => {
    const s = makeState({ gearMode: 'R' });
    const startZ = s.z;
    for (let i = 0; i < 20; i++) {
      DrivingPhysics3D.step(0.03, s, { throttle: 1, brake: false, steer: 0 }, defaultStats, []);
    }
    expect(s.gearMode).toBe('R');
    expect(s.forwardSpeed).toBeLessThan(-5);
    expect(s.z).toBeLessThan(startZ - 1);
  });

  it('slows down reverse motion when pressing mobile BRAKE', () => {
    const s = makeState({ gearMode: 'R', vz: -14, forwardSpeed: -14 });
    for (let i = 0; i < 10; i++) {
      DrivingPhysics3D.step(0.03, s, { brake: true, throttle: 0, steer: 0 }, defaultStats, []);
    }
    expect(s.forwardSpeed).toBeGreaterThan(-14);
  });

  it('does not snap instantly into reverse at high forward speed', () => {
    const s = makeState({ gearMode: 'D', vz: 40, forwardSpeed: 40 });
    for (let i = 0; i < 10; i++) {
      DrivingPhysics3D.step(0.03, s, { brake: true, throttle: 0, steer: 0 }, defaultStats, []);
    }
    expect(s.gearMode).toBe('D');
    expect(s.forwardSpeed).toBeGreaterThan(0);
    expect(s.forwardSpeed).toBeLessThan(40);
  });

  it('supports keyboard reverseHold (S / ArrowDown) from stop', () => {
    const s = makeState();
    for (let i = 0; i < 20; i++) {
      DrivingPhysics3D.step(0.03, s, { reverseHold: true, throttle: -1, steer: 0 }, defaultStats, []);
    }
    expect(s.gearMode).toBe('R');
    expect(s.forwardSpeed).toBeLessThan(-5);
  });

  it('shifts back from reverse to D cleanly when keyboard W is pressed', () => {
    const s = makeState({ gearMode: 'R', vz: -1.0, forwardSpeed: -1.0 });
    DrivingPhysics3D.step(0.03, s, { throttle: 1, autoForwardFromReverse: true, steer: 0 }, defaultStats, []);
    expect(s.gearMode).toBe('D');
    expect(s.forwardSpeed).toBeGreaterThan(-1.0);
  });

  it('applies smooth analog joystick steering proportionally', () => {
    const half = makeState({ vz: 20, forwardSpeed: 20 });
    const full = makeState({ vz: 20, forwardSpeed: 20 });
    for (let i = 0; i < 10; i++) {
      DrivingPhysics3D.step(0.03, half, { throttle: 1, steer: 0.4 }, defaultStats, []);
      DrivingPhysics3D.step(0.03, full, { throttle: 1, steer: 1.0 }, defaultStats, []);
    }
    expect(Math.abs(half.yaw)).toBeGreaterThan(0);
    expect(Math.abs(half.yaw)).toBeLessThan(Math.abs(full.yaw));
  });
});
