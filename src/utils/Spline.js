/**
 * Catmull-Rom spline helper.
 * Produces a smooth curve that passes through every control point.
 * Used to build the centre-line of a track circuit from chunk waypoints.
 */
function catmullRom(t, p0, p1, p2, p3) {
  const v0 = (p2 - p0) * 0.5;
  const v1 = (p3 - p1) * 0.5;
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * p1 - 2 * p2 + v0 + v1) * t3 +
    (-3 * p1 + 3 * p2 - 2 * v0 - v1) * t2 +
    v0 * t +
    p1
  );
}

export class Spline {
  constructor(points = []) {
    this.points = points.map((p) => ({ x: p.x, y: p.y }));
  }

  addPoint(x, y) {
    this.points.push({ x, y });
    return this;
  }

  // Point on the curve at relative position t (0 = start, 1 = end).
  getPoint(t) {
    const points = this.points;
    const n = points.length;
    if (n === 0) return { x: 0, y: 0 };
    if (n === 1) return { x: points[0].x, y: points[0].y };

    const point = (n - 1) * t;
    const intPoint = Math.floor(point);
    const weight = point - intPoint;

    const p0 = points[intPoint === 0 ? intPoint : intPoint - 1];
    const p1 = points[intPoint];
    const p2 = points[intPoint > n - 2 ? n - 1 : intPoint + 1];
    const p3 = points[intPoint > n - 3 ? n - 1 : intPoint + 2];

    return {
      x: catmullRom(weight, p0.x, p1.x, p2.x, p3.x),
      y: catmullRom(weight, p0.y, p1.y, p2.y, p3.y),
    };
  }

  // Sample the curve at `divisions` intervals (inclusive of both ends).
  getPoints(divisions = this.points.length * 10) {
    const points = [];
    const steps = Math.max(1, divisions);
    for (let i = 0; i <= steps; i++) {
      points.push(this.getPoint(i / steps));
    }
    return points;
  }

  // Approximate curve length by sampling.
  getLength(divisions = this.points.length * 10) {
    const samples = this.getPoints(divisions);
    let length = 0;
    for (let i = 1; i < samples.length; i++) {
      const dx = samples[i].x - samples[i - 1].x;
      const dy = samples[i].y - samples[i - 1].y;
      length += Math.hypot(dx, dy);
    }
    return length;
  }
}
