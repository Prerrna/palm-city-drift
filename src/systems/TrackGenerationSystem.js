import { Spline } from '../utils/Spline.js';

// Deterministic seeded RNG (mulberry32) so circuits are reproducible
// from a seed without requiring a Phaser.Game instance.
function createRNG(seed) {
  let s = (seed >>> 0) || 1;
  const real = () => {
    let t = (s += 0x6D2B79F5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    real,
    integer(min, max) {
      return min + Math.floor(real() * (max - min + 1));
    }
  };
}

// Default chunk set for the Neon City theme. Each chunk defines the
// entry / mid / exit waypoints the centre-line spline passes through.
// Chunks are authored around the origin and translated during stitching.
const DEFAULT_CHUNKS = {
  neon: [
    { id: 'start-1', type: 'start', entry: { x: 0, y: 0 }, mid: { x: 200, y: 0 }, exit: { x: 400, y: 0 } },
    { id: 'tier1-1', type: 'tier1', entry: { x: 0, y: 0 }, mid: { x: 200, y: -80 }, exit: { x: 400, y: 0 } },
    { id: 'tier1-2', type: 'tier1', entry: { x: 0, y: 0 }, mid: { x: 200, y: 60 }, exit: { x: 400, y: 0 } },
    { id: 'tier2-1', type: 'tier2', entry: { x: 0, y: 0 }, mid: { x: 250, y: -140 }, exit: { x: 400, y: 0 } },
    { id: 'tier3-1', type: 'tier3', entry: { x: 0, y: 0 }, mid: { x: 200, y: -200 }, exit: { x: 400, y: -60 } },
    { id: 'finish-1', type: 'finish', entry: { x: 0, y: 0 }, mid: { x: 200, y: 0 }, exit: { x: 400, y: 0 } }
  ]
};

function pickChunk(chunks, type, rng) {
  const options = chunks.filter((c) => c.type === type);
  if (options.length === 0) throw new Error(`No chunks of type '${type}' available`);
  return options[rng.integer(0, options.length - 1)];
}

function cloneChunk(chunk, offsetX, offsetY) {
  const shift = (p) => ({ x: p.x + offsetX, y: p.y + offsetY });
  return {
    id: chunk.id,
    type: chunk.type,
    entry: shift(chunk.entry),
    mid: shift(chunk.mid),
    exit: shift(chunk.exit)
  };
}

// Difficulty 1 (easy) to 3 (hard). The final third of the middle sectors
// ramps one tier harder, capped at tier 3.
function difficultyToTier(difficulty, index, sectorCount) {
  const progress = sectorCount > 1 ? index / (sectorCount - 1) : 0;
  const base = Math.min(3, Math.max(1, Math.round(difficulty)));
  const tier = progress > 0.66 ? base + 1 : base;
  return Math.min(3, tier);
}

export const TrackGenerationSystem = {
  chunks: {},           // theme -> chunkDefs, populated from chunks.json
  currentCircuit: null,

  generate(seed, theme = 'neon', difficulty = 1, sectorCount = 5) {
    const rng = createRNG(seed);
    const themeChunks = this.chunks[theme] || DEFAULT_CHUNKS[theme] || [];
    if (themeChunks.length === 0) {
      throw new Error(`No chunks defined for theme '${theme}'`);
    }

    const circuit = {
      seed,
      theme,
      difficulty,
      sectors: [],
      totalLength: 0,
      obstacles: [],
      boostGates: []
    };

    // Start sector (fixed type, authored position)
    const start = pickChunk(themeChunks, 'start', rng);
    circuit.sectors.push(cloneChunk(start, 0, 0));

    // Middle sectors (tiered by difficulty), stitched to the previous exit
    for (let i = 1; i < sectorCount - 1; i++) {
      const tier = difficultyToTier(difficulty, i, sectorCount);
      const raw = pickChunk(themeChunks, `tier${tier}`, rng);
      const prevExit = circuit.sectors[circuit.sectors.length - 1].exit;
      circuit.sectors.push(cloneChunk(raw, prevExit.x, prevExit.y));
    }

    // Finish sector (fixed type)
    if (sectorCount > 1) {
      const finish = pickChunk(themeChunks, 'finish', rng);
      const prevExit = circuit.sectors[circuit.sectors.length - 1].exit;
      circuit.sectors.push(cloneChunk(finish, prevExit.x, prevExit.y));
    }

    // Build the centre-line spline from the stitched waypoints
    circuit.spline = this.buildSpline(circuit.sectors);
    circuit.obstacles = this.placeObstacles(circuit, rng);
    circuit.boostGates = this.placeBoostGates(circuit, rng);
    circuit.totalLength = circuit.spline.getLength();

    this.currentCircuit = circuit;
    return circuit;
  },

  buildSpline(sectors) {
    // Catmull-Rom spline through sector entry/mid/exit waypoints.
    // Adjacent sectors share the exit/entry junction point so the curve
    // is continuous across chunk boundaries.
    const points = sectors.flatMap((s) => [s.entry, s.mid, s.exit]);
    return new Spline(points);
  },

  placeObstacles(circuit, rng) {
    const obstacles = [];
    const samples = circuit.spline.getPoints(40);
    for (let i = 4; i < samples.length - 4; i += 8) {
      if (rng.real() < 0.3) {
        obstacles.push({ x: samples[i].x, y: samples[i].y, type: 'barrier' });
      }
    }
    return obstacles;
  },

  placeBoostGates(circuit, rng) {
    const gates = [];
    const samples = circuit.spline.getPoints(40);
    for (let i = 5; i < samples.length - 5; i += 10) {
      if (rng.real() < 0.25) {
        gates.push({ x: samples[i].x, y: samples[i].y, active: true });
      }
    }
    return gates;
  }
};
