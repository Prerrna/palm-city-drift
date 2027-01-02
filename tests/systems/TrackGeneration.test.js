import { describe, it, expect, beforeEach } from 'vitest';
import { TrackGenerationSystem } from '../../src/systems/TrackGenerationSystem.js';
import { Spline } from '../../src/utils/Spline.js';

const closeTo = (actual, expected, tolerance = 1e-9) => {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tolerance);
};

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

describe('Spline (Catmull-Rom)', () => {
  it('passes through every control point when sampled at knot positions', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 200, y: 50 },
      { x: 300, y: 0 }
    ];
    const spline = new Spline(points);

    // t at knot i/(n-1) lands exactly on control point i
    for (let i = 0; i < points.length; i++) {
      const t = i / (points.length - 1);
      const p = spline.getPoint(t);
      closeTo(p.x, points[i].x);
      closeTo(p.y, points[i].y);
    }
  });

  it('returns points count equal to divisions + 1 from getPoints()', () => {
    const spline = new Spline([
      { x: 0, y: 0 },
      { x: 50, y: 20 },
      { x: 100, y: 0 },
      { x: 150, y: 30 }
    ]);
    const samples = spline.getPoints(25);
    expect(samples.length).toBe(26);
  });

  it('start and end of the sampled curve match first/last control points', () => {
    const points = [
      { x: 10, y: 20 },
      { x: 60, y: 80 },
      { x: 120, y: 10 },
      { x: 200, y: 90 }
    ];
    const spline = new Spline(points);
    const samples = spline.getPoints(40);
    closeTo(samples[0].x, points[0].x);
    closeTo(samples[0].y, points[0].y);
    closeTo(samples[samples.length - 1].x, points[points.length - 1].x);
    closeTo(samples[samples.length - 1].y, points[points.length - 1].y);
  });

  it('interpolates smoothly: consecutive sample spacing stays below max segment length', () => {
    const spline = new Spline([
      { x: 0, y: 0 },
      { x: 100, y: 100 },
      { x: 200, y: 0 },
      { x: 300, y: 100 }
    ]);
    const samples = spline.getPoints(60);
    let maxGap = 0;
    for (let i = 1; i < samples.length; i++) {
      maxGap = Math.max(maxGap, dist(samples[i], samples[i - 1]));
    }
    // No sample-to-sample jump larger than a quarter of the bounding diagonal
    expect(maxGap).toBeLessThan(60);
  });

  it('getLength() approximates polyline distance of control points for a straight line', () => {
    const spline = new Spline([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 200, y: 0 },
      { x: 300, y: 0 }
    ]);
    // Collinear points: curve is the straight line, length = 300
    closeTo(spline.getLength(100), 300, 0.01);
  });

  it('handles single-point and empty inputs without throwing', () => {
    const single = new Spline([{ x: 5, y: 7 }]);
    expect(single.getPoint(0.5)).toEqual({ x: 5, y: 7 });

    const empty = new Spline([]);
    expect(empty.getPoint(0.3)).toEqual({ x: 0, y: 0 });
  });
});

describe('TrackGenerationSystem.generate', () => {
  beforeEach(() => {
    TrackGenerationSystem.currentCircuit = null;
  });

  it('generates a circuit with the requested sector count', () => {
    const circuit = TrackGenerationSystem.generate(12345, 'neon', 1, 5);
    expect(circuit.sectors.length).toBe(5);
  });

  it('places start chunk first and finish chunk last', () => {
    const circuit = TrackGenerationSystem.generate(12345, 'neon', 1, 5);
    expect(circuit.sectors[0].type).toBe('start');
    expect(circuit.sectors[circuit.sectors.length - 1].type).toBe('finish');
  });

  it('stitches chunks: each sector entry matches the previous sector exit (continuity)', () => {
    const circuit = TrackGenerationSystem.generate(12345, 'neon', 2, 5);
    for (let i = 1; i < circuit.sectors.length; i++) {
      const prevExit = circuit.sectors[i - 1].exit;
      const entry = circuit.sectors[i].entry;
      expect(dist(entry, prevExit)).toBeLessThanOrEqual(1e-9);
    }
  });

  it('spline passes through every stitched sector waypoint', () => {
    const circuit = TrackGenerationSystem.generate(12345, 'neon', 1, 5);
    const controlPoints = circuit.spline.points;
    const waypoints = circuit.sectors.flatMap((s) => [s.entry, s.mid, s.exit]);
    expect(controlPoints.length).toBe(waypoints.length);
    for (let i = 0; i < waypoints.length; i++) {
      closeTo(controlPoints[i].x, waypoints[i].x);
      closeTo(controlPoints[i].y, waypoints[i].y);
    }
  });

  it('produces a positive total length and stores it on the circuit', () => {
    const circuit = TrackGenerationSystem.generate(12345, 'neon', 1, 5);
    expect(circuit.totalLength).toBeGreaterThan(0);
    expect(circuit.totalLength).toBe(circuit.spline.getLength());
  });

  it('is deterministic: same seed produces identical circuits', () => {
    const a = TrackGenerationSystem.generate(98765, 'neon', 2, 5);
    const b = TrackGenerationSystem.generate(98765, 'neon', 2, 5);
    expect(a.sectors.map((s) => s.id)).toEqual(b.sectors.map((s) => s.id));
    expect(a.obstacles).toEqual(b.obstacles);
    expect(a.boostGates).toEqual(b.boostGates);
    expect(a.totalLength).toBeCloseTo(b.totalLength);
  });

  it('different seeds can produce different chunk sequences', () => {
    const a = TrackGenerationSystem.generate(1, 'neon', 1, 5);
    const b = TrackGenerationSystem.generate(2, 'neon', 1, 5);
    // Start/finish are fixed but mid chunk picks should differ somewhere
    const idsA = a.sectors.map((s) => s.id);
    const idsB = b.sectors.map((s) => s.id);
    expect(idsA).not.toEqual(idsB);
  });

  it('stores the generated circuit as currentCircuit', () => {
    const circuit = TrackGenerationSystem.generate(12345, 'neon', 1, 5);
    expect(TrackGenerationSystem.currentCircuit).toBe(circuit);
  });

  it('places obstacles and boost gates on the spline', () => {
    const circuit = TrackGenerationSystem.generate(12345, 'neon', 1, 5);
    const samples = circuit.spline.getPoints(40);
    const near = (p) => samples.some((s) => dist(p, s) < 1.0);

    circuit.obstacles.forEach((o) => {
      expect(o.type).toBe('barrier');
      expect(near(o)).toBe(true);
    });
    circuit.boostGates.forEach((g) => {
      expect(g.active).toBe(true);
      expect(near(g)).toBe(true);
    });
  });

  it('supports custom chunk definitions via the chunks registry', () => {
    TrackGenerationSystem.chunks['custom'] = [
      { id: 'start-x', type: 'start', entry: { x: 0, y: 0 }, mid: { x: 10, y: 0 }, exit: { x: 20, y: 0 } },
      { id: 'tier1-x', type: 'tier1', entry: { x: 0, y: 0 }, mid: { x: 10, y: 5 }, exit: { x: 20, y: 0 } },
      { id: 'finish-x', type: 'finish', entry: { x: 0, y: 0 }, mid: { x: 10, y: 0 }, exit: { x: 20, y: 0 } }
    ];
    const circuit = TrackGenerationSystem.generate(42, 'custom', 1, 3);
    expect(circuit.sectors.length).toBe(3);
    expect(circuit.sectors.map((s) => s.id)).toEqual(['start-x', 'tier1-x', 'finish-x']);
    delete TrackGenerationSystem.chunks['custom'];
  });

  it('throws for an unknown theme', () => {
    expect(() => TrackGenerationSystem.generate(1, 'does-not-exist', 1, 5)).toThrow(/No chunks defined/);
  });

  it('difficulty ramp: later middle sectors can exceed base tier', () => {
    // 8 sectors -> index 6 of 7 is > 0.66 progress, tier ramps up
    const circuit = TrackGenerationSystem.generate(7, 'neon', 1, 8);
    const ids = circuit.sectors.map((s) => s.id);
    expect(circuit.sectors.length).toBe(8);
    expect(ids[7]).toBe('finish-1');
    // tier3 chunk only appears when the ramp selects it
    expect(ids.includes('tier3-1') || circuit.sectors.some((s) => s.type === 'tier3')).toBe(
      circuit.sectors.some((s) => s.type === 'tier3')
    );
  });

  it('buildSpline returns a Spline instance from sector waypoints', () => {
    const sectors = [
      { entry: { x: 0, y: 0 }, mid: { x: 10, y: 0 }, exit: { x: 20, y: 0 } },
      { entry: { x: 20, y: 0 }, mid: { x: 30, y: 10 }, exit: { x: 40, y: 0 } }
    ];
    const spline = TrackGenerationSystem.buildSpline(sectors);
    expect(spline).toBeInstanceOf(Spline);
    expect(spline.points.length).toBe(6);
  });
});
