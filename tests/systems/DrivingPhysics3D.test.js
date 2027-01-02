import { describe, it, expect } from 'vitest';
import { DrivingPhysics3D, SURFACE_PROFILES } from '../../src/game3d/DrivingPhysics3D.js';

function makeState(overrides = {}) {
  return {
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    yaw: 0,
    yawVel: 0,
    speed: 0,
    forwardSpeed: 0,
    steerAngle: 0,
    smoothSteer: 0,
    smoothThrottle: 0,
    smoothBrake: 0,
    driftBlend: 0,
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

const rwdStats = { maxSpeed: 615, accel: 628, handling: 3.5, grip: 78, drivetrain: 'RWD' };
const awdStats = { maxSpeed: 605, accel: 625, handling: 3.34, grip: 72, drivetrain: 'AWD' };

describe('DrivingPhysics3D reverse gear state machine', () => {
  it('engages reverse gear R when stationary and holding mobile BRAKE', () => {
    const s = makeState();
    for (let i = 0; i < 12; i++) {
      DrivingPhysics3D.step(0.03, s, { brake: true, throttle: 0, steer: 0 }, rwdStats, []);
    }
    expect(s.gearMode).toBe('R');
    expect(s.isReversing).toBe(true);
  });

  it('physically moves backwards when pressing GAS in reverse gear', () => {
    const s = makeState({ gearMode: 'R' });
    const startZ = s.z;
    for (let i = 0; i < 20; i++) {
      DrivingPhysics3D.step(0.03, s, { throttle: 1, brake: false, steer: 0 }, rwdStats, []);
    }
    expect(s.gearMode).toBe('R');
    expect(s.forwardSpeed).toBeLessThan(-5);
    expect(s.z).toBeLessThan(startZ - 1);
  });

  it('slows down reverse motion when pressing mobile BRAKE', () => {
    const s = makeState({ gearMode: 'R', vz: -14, forwardSpeed: -14 });
    for (let i = 0; i < 10; i++) {
      DrivingPhysics3D.step(0.03, s, { brake: true, throttle: 0, steer: 0 }, rwdStats, []);
    }
    expect(s.forwardSpeed).toBeGreaterThan(-14);
  });

  it('does not snap instantly into reverse at high forward speed', () => {
    const s = makeState({ gearMode: 'D', vz: 40, forwardSpeed: 40 });
    for (let i = 0; i < 10; i++) {
      DrivingPhysics3D.step(0.03, s, { brake: true, throttle: 0, steer: 0 }, rwdStats, []);
    }
    expect(s.gearMode).toBe('D');
    expect(s.forwardSpeed).toBeGreaterThan(0);
    expect(s.forwardSpeed).toBeLessThan(40);
  });

  it('supports keyboard reverseHold (S / ArrowDown) from stop', () => {
    const s = makeState();
    for (let i = 0; i < 20; i++) {
      DrivingPhysics3D.step(0.03, s, { reverseHold: true, throttle: -1, steer: 0 }, rwdStats, []);
    }
    expect(s.gearMode).toBe('R');
    expect(s.forwardSpeed).toBeLessThan(-5);
  });

  it('shifts back from reverse to D cleanly when keyboard W is pressed', () => {
    const s = makeState({ gearMode: 'R', vz: -1.0, forwardSpeed: -1.0 });
    DrivingPhysics3D.step(0.03, s, { throttle: 1, autoForwardFromReverse: true, steer: 0 }, rwdStats, []);
    expect(s.gearMode).toBe('D');
    expect(s.forwardSpeed).toBeGreaterThan(-1.0);
  });
});

describe('DrivingPhysics3D polished handling & stability', () => {
  it('maintains rock-solid straight line at low and high speed with zero steer', () => {
    const low = makeState({ vz: 14, forwardSpeed: 14 });
    const high = makeState({ vz: 75, forwardSpeed: 75 });
    for (let i = 0; i < 60; i++) {
      DrivingPhysics3D.step(1 / 60, low, { throttle: 1, steer: 0 }, rwdStats, []);
      DrivingPhysics3D.step(1 / 60, high, { throttle: 1, steer: 0 }, rwdStats, []);
    }
    expect(Math.abs(low.yaw)).toBeLessThan(1e-4);
    expect(Math.abs(high.yaw)).toBeLessThan(1e-4);
    expect(Math.abs(low.x)).toBeLessThan(1e-3);
    expect(Math.abs(high.x)).toBeLessThan(1e-3);
  });

  it('applies speed-dependent steering (tighter at low speed, calmer at high speed)', () => {
    const low = makeState({ vz: 16, forwardSpeed: 16 });
    const mid = makeState({ vz: 44, forwardSpeed: 44 });
    const high = makeState({ vz: 82, forwardSpeed: 82 });
    for (let i = 0; i < 30; i++) {
      DrivingPhysics3D.step(1 / 60, low, { throttle: 0, steer: 1.0 }, rwdStats, []);
      DrivingPhysics3D.step(1 / 60, mid, { throttle: 0, steer: 1.0 }, rwdStats, []);
      DrivingPhysics3D.step(1 / 60, high, { throttle: 0, steer: 1.0 }, rwdStats, []);
    }
    expect(Math.abs(low.yaw)).toBeGreaterThan(Math.abs(mid.yaw));
    expect(Math.abs(mid.yaw)).toBeGreaterThan(Math.abs(high.yaw));
  });

  it('applies smooth analog joystick steering proportionally', () => {
    const gentle = makeState({ vz: 24, forwardSpeed: 24 });
    const sharp = makeState({ vz: 24, forwardSpeed: 24 });
    for (let i = 0; i < 20; i++) {
      DrivingPhysics3D.step(1 / 60, gentle, { throttle: 1, steer: 0.35 }, rwdStats, []);
      DrivingPhysics3D.step(1 / 60, sharp, { throttle: 1, steer: 1.0 }, rwdStats, []);
    }
    expect(Math.abs(gentle.yaw)).toBeGreaterThan(0);
    expect(Math.abs(gentle.yaw)).toBeLessThan(Math.abs(sharp.yaw) * 0.45);
  });

  it('returns steering cleanly to zero after releasing controls (no stuck yaw)', () => {
    const s = makeState({ vz: 35, forwardSpeed: 35 });
    for (let i = 0; i < 20; i++) {
      DrivingPhysics3D.step(1 / 60, s, { throttle: 1, steer: 0.9 }, rwdStats, []);
    }
    for (let i = 0; i < 60; i++) {
      DrivingPhysics3D.step(1 / 60, s, { throttle: 1, steer: 0 }, rwdStats, []);
    }
    expect(Math.abs(s.smoothSteer)).toBeLessThan(0.01);
    expect(Math.abs(s.yawVel)).toBeLessThan(0.02);
  });

  it('prevents uncontrollable spinning when holding DRIFT with Drift Assist ON', () => {
    const assisted = makeState({ vz: 48, forwardSpeed: 48 });
    for (let i = 0; i < 90; i++) {
      DrivingPhysics3D.step(1 / 60, assisted, { throttle: 1, steer: 1, handbrake: true }, rwdStats, [], {
        drivingSettings: { driftAssist: true, steeringAssist: true }
      });
    }
    expect(Math.abs(assisted.slipAngle)).toBeLessThan(0.95);
    expect(assisted.speed).toBeGreaterThan(15);
  });

  it('recovers smoothly out of a drift when releasing handbrake & steering', () => {
    const s = makeState({ vz: 44, forwardSpeed: 44 });
    for (let i = 0; i < 35; i++) {
      DrivingPhysics3D.step(1 / 60, s, { throttle: 1, steer: 0.85, handbrake: true }, rwdStats, []);
    }
    for (let i = 0; i < 60; i++) {
      DrivingPhysics3D.step(1 / 60, s, { throttle: 1, steer: 0, handbrake: false }, rwdStats, []);
    }
    expect(Math.abs(s.slipAngle)).toBeLessThan(0.15);
    expect(Math.abs(s.yawVel)).toBeLessThan(0.05);
  });

  it('gives RED WING RS (RWD) sharper turn-in than CYBER WEDGE (AWD)', () => {
    const rwd = makeState({ vz: 30, forwardSpeed: 30 });
    const awd = makeState({ vz: 30, forwardSpeed: 30 });
    for (let i = 0; i < 25; i++) {
      DrivingPhysics3D.step(1 / 60, rwd, { throttle: 1, steer: 0.8 }, rwdStats, []);
      DrivingPhysics3D.step(1 / 60, awd, { throttle: 1, steer: 0.8 }, awdStats, []);
    }
    expect(Math.abs(rwd.yaw)).toBeGreaterThan(Math.abs(awd.yaw));
  });

  it('is consistent across frame rates (30Hz vs 60Hz vs 120Hz)', () => {
    const sim = (hz) => {
      const s = makeState({ vz: 32, forwardSpeed: 32 });
      const steps = hz; // 1 full second
      for (let i = 0; i < steps; i++) {
        DrivingPhysics3D.step(1 / hz, s, { throttle: 1, steer: 0.7 }, rwdStats, []);
      }
      return s;
    };
    const s30 = sim(30);
    const s60 = sim(60);
    const s120 = sim(120);
    expect(Math.abs(s30.yaw - s60.yaw)).toBeLessThan(0.04);
    expect(Math.abs(s60.yaw - s120.yaw)).toBeLessThan(0.02);
  });

  it('honors driving sensitivity & steering smoothness settings', () => {
    const lowSens = makeState({ vz: 32, forwardSpeed: 32 });
    const highSens = makeState({ vz: 32, forwardSpeed: 32 });
    for (let i = 0; i < 25; i++) {
      DrivingPhysics3D.step(1 / 60, lowSens, { throttle: 1, steer: 0.8 }, rwdStats, [], {
        drivingSettings: { steeringSensitivity: 0.35 }
      });
      DrivingPhysics3D.step(1 / 60, highSens, { throttle: 1, steer: 0.8 }, rwdStats, [], {
        drivingSettings: { steeringSensitivity: 1.3 }
      });
    }
    expect(Math.abs(highSens.yaw)).toBeGreaterThan(Math.abs(lowSens.yaw) * 1.4);
  });

  it('connects boostPower upgrades and surface grip profiles directly to physics', () => {
    const stock = makeState({ vz: 30, forwardSpeed: 30, boostCharge: 100 });
    const nitro = makeState({ vz: 30, forwardSpeed: 30, boostCharge: 100 });
    for (let i = 0; i < 40; i++) {
      DrivingPhysics3D.step(1 / 60, stock, { throttle: 1, boost: i === 0 }, { ...rwdStats, boostPower: 1.55 }, []);
      DrivingPhysics3D.step(1 / 60, nitro, { throttle: 1, boost: i === 0 }, { ...rwdStats, boostPower: 2.05 }, []);
    }
    expect(nitro.speed).toBeGreaterThan(stock.speed);

    expect(SURFACE_PROFILES.sand.gripMult).toBeLessThan(SURFACE_PROFILES.wet.gripMult);
    expect(SURFACE_PROFILES.wet.gripMult).toBeLessThan(SURFACE_PROFILES.asphalt.gripMult);

    const dry = makeState({ vz: 38, forwardSpeed: 38 });
    const sand = makeState({ vz: 38, forwardSpeed: 38 });
    for (let i = 0; i < 30; i++) {
      DrivingPhysics3D.step(1 / 60, dry, { throttle: 0, steer: 0 }, rwdStats, [], { surface: 'asphalt' });
      DrivingPhysics3D.step(1 / 60, sand, { throttle: 0, steer: 0 }, rwdStats, [], { surface: 'sand' });
    }
    expect(sand.speed).toBeLessThan(dry.speed);
    expect(sand.surface).toBe('sand');
  });

  it('differentiates lightweight stiff track cars vs heavier cars in suspension roll & agility', () => {
    const lightTrack = makeState({ vz: 36, forwardSpeed: 36 });
    const heavy = makeState({ vz: 36, forwardSpeed: 36 });
    for (let i = 0; i < 25; i++) {
      DrivingPhysics3D.step(1 / 60, lightTrack, { throttle: 1, steer: 0.85 }, { ...rwdStats, massKg: 1090, suspensionStiff: 1.28 }, []);
      DrivingPhysics3D.step(1 / 60, heavy, { throttle: 1, steer: 0.85 }, { ...rwdStats, massKg: 1850, suspensionStiff: 0.90 }, []);
    }
    expect(Math.abs(lightTrack.yaw)).toBeGreaterThan(Math.abs(heavy.yaw));
    expect(Math.abs(heavy.roll)).toBeGreaterThan(Math.abs(lightTrack.roll));
  });
});
