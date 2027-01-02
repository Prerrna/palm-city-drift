// tests/systems/GhostRecord.test.js
import { describe, test, expect, beforeEach } from 'vitest';
import { GhostRecordSystem } from '../../src/systems/GhostRecordSystem.js';

describe('GhostRecordSystem', () => {
  beforeEach(() => {
    GhostRecordSystem.stop();
  });

  test('start and record car frames', () => {
    const car = {
      x: 100,
      y: 200,
      rotation: 0.5,
      driftState: 'DRIFT',
      boostActive: false,
      input: { steer: 0.5 }
    };

    GhostRecordSystem.start();
    GhostRecordSystem.record(car);
    GhostRecordSystem.record(car);

    const ghostData = GhostRecordSystem.stop();
    expect(ghostData.frames.length).toBe(2);
    expect(ghostData.duration).toBeGreaterThanOrEqual(0);
  });

  test('record includes x, y, rotation, driftState, boostActive', () => {
    const car = {
      x: 50,
      y: 75,
      rotation: 1.234,
      driftState: 'INIT',
      boostActive: true,
      input: { steer: -0.8 }
    };

    GhostRecordSystem.start();
    GhostRecordSystem.record(car);
    const ghostData = GhostRecordSystem.stop();

    expect(ghostData.frames[0]).toEqual(
      expect.objectContaining({
        t: expect.any(Number),
        x: 50,
        y: 75,
        r: 1.234,
        ds: 'INIT',
        b: true,
        steer: -0.8
      })
    );
  });

  test('stop returns empty frames when not started', () => {
    const ghostData = GhostRecordSystem.stop();
    expect(ghostData.frames).toEqual([]);
    expect(ghostData.duration).toBe(0);
  });

  test('createGhostCar produces ghost with frames and update', () => {
    const ghostData = {
      frames: [
        { t: 0, x: 0, y: 0, r: 0, ds: 'GRIP', b: false, steer: 0 },
        { t: 1000, x: 100, y: 100, r: 1.57, ds: 'DRIFT', b: true, steer: 1 }
      ],
      duration: 1000
    };

    const mockScene = {
      add: {
        sprite: (x, y, key, frame) => ({
          setAlpha: () => ({ setTint: () => ({}) }),
          setTint: () => ({}),
          x: 0,
          y: 0,
          rotation: 0,
          frames: [],
          frameIndex: 0,
          destroy: () => {}
        })
      }
    };

    const ghost = GhostRecordSystem.createGhostCar(mockScene, ghostData, 0xff00ff);
    expect(ghost.frames).toEqual(ghostData.frames);
    expect(typeof ghost.update).toBe('function');
  });

  test('ghost interpolates position between frames', () => {
    const ghostData = {
      frames: [
        { t: 0, x: 0, y: 0, r: 0, ds: 'GRIP', b: false, steer: 0 },
        { t: 100, x: 100, y: 100, r: 0, ds: 'GRIP', b: false, steer: 0 }
      ],
      duration: 100
    };

    const mockScene = {
      add: {
        sprite: (x, y, key, frame) => ({
          setAlpha: () => ({ setTint: () => ({}) }),
          setTint: () => ({}),
          x: 0,
          y: 0,
          rotation: 0,
          frames: [],
          frameIndex: 0,
          destroy: () => {}
        })
      }
    };

    const ghost = GhostRecordSystem.createGhostCar(mockScene, ghostData, 0xff00ff);
    ghost.elapsed = 0;
    ghost.frameIndex = 0;
    ghost.update(50); // half-way through 100ms interval

    expect(ghost.x).toBeCloseTo(50);
    expect(ghost.y).toBeCloseTo(50);
  });
});
