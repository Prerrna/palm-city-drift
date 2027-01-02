import { describe, it, expect } from 'vitest';
import { CircuitBuilder } from '../../src/systems/CircuitBuilder.js';
import { ArcadePhysics } from '../../src/systems/ArcadePhysics.js';
import { TRACKS, CARS } from '../../src/data/catalog.js';

function makeCar(x, y, rotation = 0) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    speed: 0,
    rotation,
    driftState: 'GRIP',
    driftAngle: 0,
    driftAngleDeg: 0,
    driftDuration: 0,
    inSweetSpot: false,
    boostCharge: 40,
    boostTimer: 0,
    boostPadTimer: 0,
    boostActive: false,
    nearMissCooldown: 0,
    padCooldown: 0,
    sampleIndex: 0,
    prevSampleIndex: 0,
    stats: { ...CARS[0].stats },
    input: { steer: 0, throttle: 0, brake: false, handbrake: false, boost: false },
    body: { velocity: { x: 0, y: 0 }, speed: 0 }
  };
}

describe('CircuitBuilder', () => {
  it('builds all preset tracks with positive world bounds and closed samples', () => {
    for (const def of TRACKS) {
      const circuit = CircuitBuilder.buildFromPreset(def);
      expect(circuit.samples.length).toBeGreaterThan(200);
      expect(circuit.width).toBeGreaterThan(1000);
      expect(circuit.height).toBeGreaterThan(1000);
      expect(circuit.boostPads.length).toBeGreaterThan(0);
      expect(circuit.startGrid.length).toBe(4);
      // Every sample lies inside positive world coordinates
      for (const s of circuit.samples) {
        expect(s.left.x).toBeGreaterThan(0);
        expect(s.left.y).toBeGreaterThan(0);
        expect(s.right.x).toBeGreaterThan(0);
        expect(s.right.y).toBeGreaterThan(0);
      }
    }
  });

  it('generates deterministic procedural circuits from a seed', () => {
    const a = CircuitBuilder.buildProcedural(1337);
    const b = CircuitBuilder.buildProcedural(1337);
    expect(a.totalLength).toBeCloseTo(b.totalLength, 5);
    expect(a.samples[10].x).toBeCloseTo(b.samples[10].x, 5);
  });
});

describe('ArcadePhysics', () => {
  it('accelerates forward and steers smoothly in grip mode', () => {
    const circuit = CircuitBuilder.buildFromPreset(TRACKS[0]);
    const slot = circuit.startGrid[0];
    const car = makeCar(slot.x, slot.y, slot.angle);
    car.sampleIndex = slot.sampleIndex;
    car.input.throttle = 1;
    car.input.steer = 0.6;

    for (let i = 0; i < 40; i++) {
      ArcadePhysics.step(1 / 60, car, circuit);
    }

    expect(car.speed).toBeGreaterThan(150);
    expect(Math.abs(car.rotation - slot.angle)).toBeGreaterThan(0.1);
  });

  it('enters DRIFT state and builds slip angle when holding handbrake and steering', () => {
    const circuit = CircuitBuilder.buildFromPreset(TRACKS[0]);
    const slot = circuit.startGrid[0];
    const car = makeCar(slot.x, slot.y, slot.angle);
    car.sampleIndex = slot.sampleIndex;
    car.vx = Math.cos(slot.angle) * 420;
    car.vy = Math.sin(slot.angle) * 420;
    car.input.throttle = 1;
    car.input.handbrake = true;
    car.input.steer = 1;

    for (let i = 0; i < 25; i++) {
      ArcadePhysics.step(1 / 60, car, circuit);
    }

    expect(car.driftState).toBe('DRIFT');
    expect(Math.abs(car.driftAngleDeg)).toBeGreaterThan(10);
    expect(car.boostCharge).toBeGreaterThan(40);
  });

  it('keeps cars safely inside track boundaries', () => {
    const circuit = CircuitBuilder.buildFromPreset(TRACKS[0]);
    const smp = circuit.samples[10];
    const car = makeCar(smp.x + smp.nx * (circuit.halfWidth + 80), smp.y + smp.ny * (circuit.halfWidth + 80), smp.angle);
    car.sampleIndex = 10;
    car.vx = smp.nx * 200;
    car.vy = smp.ny * 200;

    let hitWall = false;
    ArcadePhysics.step(1 / 60, car, circuit, { onWallHit: () => { hitWall = true; } });
    const after = CircuitBuilder.findClosestSample(circuit, car.x, car.y, 10);

    expect(hitWall).toBe(true);
    expect(Math.abs(after.signedOffset)).toBeLessThanOrEqual(circuit.halfWidth);
  });

  it('activates nitro boost when charge >= 25% and boost pressed', () => {
    const circuit = CircuitBuilder.buildFromPreset(TRACKS[0]);
    const slot = circuit.startGrid[0];
    const car = makeCar(slot.x, slot.y, slot.angle);
    car.boostCharge = 50;
    car.input.boost = true;
    car.input.throttle = 1;

    let boosted = false;
    ArcadePhysics.step(1 / 60, car, circuit, { onBoostStart: () => { boosted = true; } });

    expect(boosted).toBe(true);
    expect(car.boostActive).toBe(true);
    expect(car.boostCharge).toBeLessThan(50);
  });
});
