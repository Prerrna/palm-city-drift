import { TRACKS } from '../data/catalog.js';

function catmullRomClosed(t, p0, p1, p2, p3) {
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

function sampleClosedSpline(controlPoints, sampleCount = 260) {
  const n = controlPoints.length;
  const raw = [];
  for (let i = 0; i < sampleCount; i++) {
    const u = (i / sampleCount) * n;
    const idx = Math.floor(u) % n;
    const frac = u - Math.floor(u);
    const p0 = controlPoints[(idx - 1 + n) % n];
    const p1 = controlPoints[idx];
    const p2 = controlPoints[(idx + 1) % n];
    const p3 = controlPoints[(idx + 2) % n];
    raw.push({
      x: catmullRomClosed(frac, p0.x, p1.x, p2.x, p3.x),
      y: catmullRomClosed(frac, p0.y, p1.y, p2.y, p3.y)
    });
  }
  return raw;
}

// Resample polygon evenly by arc length for smooth rendering & accurate physics
function resampleClosed(points, count = 260) {
  const n = points.length;
  const dists = [0];
  let total = 0;
  for (let i = 1; i <= n; i++) {
    const a = points[i - 1];
    const b = points[i % n];
    total += Math.hypot(b.x - a.x, b.y - a.y);
    dists.push(total);
  }

  const out = [];
  let cursor = 0;
  for (let i = 0; i < count; i++) {
    const target = (i / count) * total;
    while (cursor < n - 1 && dists[cursor + 1] < target) cursor++;
    const segStart = dists[cursor];
    const segEnd = dists[cursor + 1];
    const segLen = Math.max(1e-6, segEnd - segStart);
    const alpha = (target - segStart) / segLen;
    const a = points[cursor];
    const b = points[(cursor + 1) % n];
    out.push({
      x: a.x + (b.x - a.x) * alpha,
      y: a.y + (b.y - a.y) * alpha
    });
  }
  return { points: out, totalLength: total };
}

function generateProceduralControlPoints(seed) {
  let s = (seed >>> 0) || 42;
  const rand = () => {
    let t = (s += 0x6d2b79f5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const lobes = 12;
  const pts = [];
  const baseRx = 1250;
  const baseRy = 860;
  const phaseA = rand() * Math.PI * 2;
  const phaseB = rand() * Math.PI * 2;
  for (let i = 0; i < lobes; i++) {
    const ang = (i / lobes) * Math.PI * 2;
    const wobble =
      1 +
      0.24 * Math.sin(ang * 2 + phaseA) +
      0.16 * Math.cos(ang * 3 + phaseB) +
      (rand() - 0.5) * 0.14;
    pts.push({
      x: Math.cos(ang) * baseRx * wobble,
      y: Math.sin(ang) * baseRy * wobble
    });
  }
  return pts;
}

export class CircuitBuilder {
  static buildFromPreset(trackDef) {
    return this.build({
      id: trackDef.id,
      name: trackDef.name,
      subtitle: trackDef.subtitle,
      laps: trackDef.laps || 3,
      roadWidth: trackDef.roadWidth || 225,
      palette: trackDef.palette,
      controlPoints: trackDef.controlPoints,
      boostPadFractions: trackDef.boostPadFractions || [0.08, 0.35, 0.65, 0.88]
    });
  }

  static buildProcedural(seed = Date.now()) {
    const base = TRACKS[Math.abs(Math.floor(seed)) % TRACKS.length];
    return this.build({
      id: `proc-${seed}`,
      name: `GRID #${String(Math.abs(seed) % 9999).padStart(4, '0')}`,
      subtitle: 'Procedural Circuit · 3 Laps',
      laps: 3,
      roadWidth: 225,
      palette: base.palette,
      controlPoints: generateProceduralControlPoints(seed),
      boostPadFractions: [0.07, 0.25, 0.48, 0.72, 0.9]
    });
  }

  static build(spec) {
    const raw = sampleClosedSpline(spec.controlPoints, 520);
    const { points, totalLength } = resampleClosed(raw, 280);
    const n = points.length;
    const halfWidth = spec.roadWidth / 2;

    // Precompute tangents, normals, edges, curvature, and bounds
    const samples = [];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (let i = 0; i < n; i++) {
      const prev = points[(i - 1 + n) % n];
      const curr = points[i];
      const next = points[(i + 1) % n];
      const prev2 = points[(i - 3 + n) % n];
      const next2 = points[(i + 3) % n];

      const tx = next.x - prev.x;
      const ty = next.y - prev.y;
      const tLen = Math.hypot(tx, ty) || 1;
      const ux = tx / tLen;
      const uy = ty / tLen;
      const nx = -uy;
      const ny = ux;

      // Signed curvature estimate for apex curbs & AI corner braking
      const a1x = curr.x - prev2.x;
      const a1y = curr.y - prev2.y;
      const a2x = next2.x - curr.x;
      const a2y = next2.y - curr.y;
      const l1 = Math.hypot(a1x, a1y) || 1;
      const l2 = Math.hypot(a2x, a2y) || 1;
      const cross = (a1x * a2y - a1y * a2x) / (l1 * l2);
      const curvature = cross;

      const left = { x: curr.x + nx * halfWidth, y: curr.y + ny * halfWidth };
      const right = { x: curr.x - nx * halfWidth, y: curr.y - ny * halfWidth };
      const angle = Math.atan2(uy, ux);

      minX = Math.min(minX, left.x, right.x);
      maxX = Math.max(maxX, left.x, right.x);
      minY = Math.min(minY, left.y, right.y);
      maxY = Math.max(maxY, left.y, right.y);

      samples.push({
        index: i,
        x: curr.x,
        y: curr.y,
        tx: ux,
        ty: uy,
        nx,
        ny,
        angle,
        curvature,
        left,
        right,
        s: (i / n) * totalLength
      });
    }

    // Shift circuit so world bounds start cleanly inside positive space with generous margin
    const margin = 520;
    const shiftX = -minX + margin;
    const shiftY = -minY + margin;

    for (const smp of samples) {
      smp.x += shiftX;
      smp.y += shiftY;
      smp.left.x += shiftX;
      smp.left.y += shiftY;
      smp.right.x += shiftX;
      smp.right.y += shiftY;
    }

    const width = maxX - minX + margin * 2;
    const height = maxY - minY + margin * 2;

    // Build boost pads directly embedded along the track
    const boostPads = spec.boostPadFractions.map((frac, idx) => {
      const si = Math.floor(((frac % 1) + 1) % 1 * n);
      const smp = samples[si];
      const lateralOffset = (idx % 2 === 0 ? 0.25 : -0.25) * halfWidth * 0.65;
      return {
        index: si,
        x: smp.x + smp.nx * lateralOffset,
        y: smp.y + smp.ny * lateralOffset,
        angle: smp.angle,
        radius: 42
      };
    });

    // Build start grid slots behind sample 0 (4 cars in 2x2 staggered formation)
    const startGrid = [0, 1, 2, 3].map((slot) => {
      const backSamples = slot < 2 ? 4 : 7;
      const idx = (n - backSamples) % n;
      const smp = samples[idx];
      const side = slot % 2 === 0 ? -1 : 1;
      const lateral = side * 42;
      return {
        x: smp.x + smp.nx * lateral,
        y: smp.y + smp.ny * lateral,
        angle: smp.angle,
        sampleIndex: idx
      };
    });

    // Checkpoints (4 quarters around the loop)
    const checkpoints = [0.25, 0.5, 0.75].map((frac) => Math.floor(frac * n));

    return {
      id: spec.id,
      name: spec.name,
      subtitle: spec.subtitle,
      laps: spec.laps,
      roadWidth: spec.roadWidth,
      halfWidth,
      palette: spec.palette,
      samples,
      totalLength,
      width,
      height,
      boostPads,
      startGrid,
      checkpoints,
      bounds: { x: 0, y: 0, width, height }
    };
  }

  /**
   * Finds nearest track sample to world point (x, y).
   * If hintIndex is supplied, searches a tight window first and falls back to full scan.
   */
  static findClosestSample(circuit, x, y, hintIndex = -1) {
    const samples = circuit.samples;
    const n = samples.length;
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIndex >= 0 && hintIndex < n) {
      const window = 26;
      for (let d = -window; d <= window; d++) {
        const i = (hintIndex + d + n) % n;
        const s = samples[i];
        const dx = x - s.x;
        const dy = y - s.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
      if (bestDistSq < (circuit.roadWidth * 1.4) ** 2) {
        const smp = samples[bestIdx];
        const signedOffset = (x - smp.x) * smp.nx + (y - smp.y) * smp.ny;
        return { index: bestIdx, sample: smp, distance: Math.sqrt(bestDistSq), signedOffset };
      }
    }

    for (let i = 0; i < n; i++) {
      const s = samples[i];
      const dx = x - s.x;
      const dy = y - s.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
    const smp = samples[bestIdx];
    const signedOffset = (x - smp.x) * smp.nx + (y - smp.y) * smp.ny;
    return { index: bestIdx, sample: smp, distance: Math.sqrt(bestDistSq), signedOffset };
  }
}
