/**
 * PALM CITY DRIFT — Advanced Police Heat & Pursuit System (Pure Logic)
 * Reusable 5-level Heat configuration, tactical AI offsets, graduated detection,
 * line-of-sight search/cooldown rules, bounded vehicle damage & escape rewards.
 * Shared across Open World and Career Mode — zero duplicate systems.
 */

export const PURSUIT_STATES = {
  PATROL: 'PATROL',
  INVESTIGATING: 'INVESTIGATING',
  CHASE: 'CHASE',
  SEARCHING: 'SEARCHING',
  COOLDOWN: 'COOLDOWN',
  BUSTED: 'BUSTED',
  ESCAPED: 'ESCAPED'
};

export const HEAT_CONFIGS = {
  1: {
    level: 1,
    name: 'PATROL',
    tactic: 'PURSUIT',
    maxUnits: 1,
    maxSpeedMs: 42,
    accel: 9.5,
    turnRate: 2.5,
    damageMult: 0.7,
    escapeDistM: 72,
    searchSec: 6.5,
    cooldownSec: 4.5,
    bountyCash: 2200,
    bountyXp: 240,
    roadblocks: 0,
    accent: '#f5b942'
  },
  2: {
    level: 2,
    name: 'ACTIVE CHASE',
    tactic: 'FLANK',
    maxUnits: 2,
    maxSpeedMs: 47,
    accel: 11.2,
    turnRate: 2.75,
    damageMult: 0.9,
    escapeDistM: 84,
    searchSec: 8.0,
    cooldownSec: 5.5,
    bountyCash: 4000,
    bountyXp: 420,
    roadblocks: 0,
    accent: '#fb923c'
  },
  3: {
    level: 3,
    name: 'AGGRESSIVE',
    tactic: 'INTERCEPT',
    maxUnits: 3,
    maxSpeedMs: 52,
    accel: 12.8,
    turnRate: 2.95,
    damageMult: 1.1,
    escapeDistM: 96,
    searchSec: 9.5,
    cooldownSec: 6.5,
    bountyCash: 6500,
    bountyXp: 680,
    roadblocks: 2,
    accent: '#f97316'
  },
  4: {
    level: 4,
    name: 'HIGH ALERT',
    tactic: 'BOX IN',
    maxUnits: 4,
    maxSpeedMs: 57,
    accel: 14.5,
    turnRate: 3.15,
    damageMult: 1.3,
    escapeDistM: 108,
    searchSec: 11.0,
    cooldownSec: 7.5,
    bountyCash: 9500,
    bountyXp: 960,
    roadblocks: 3,
    accent: '#ef4444'
  },
  5: {
    level: 5,
    name: 'MAXIMUM HEAT',
    tactic: 'SWARM',
    maxUnits: 5,
    maxSpeedMs: 62,
    accel: 16.0,
    turnRate: 3.35,
    damageMult: 1.55,
    escapeDistM: 122,
    searchSec: 12.5,
    cooldownSec: 8.5,
    bountyCash: 14000,
    bountyXp: 1350,
    roadblocks: 4,
    accent: '#ff2ea6'
  }
};

export const ESCALATION_THRESHOLDS = [100, 210, 340, 490, 660];

export function clampHeatLevel(level) {
  const n = Math.floor(Number(level) || 0);
  return Math.max(0, Math.min(5, n));
}

export function getHeatConfig(level) {
  const clamped = Math.max(1, Math.min(5, Math.floor(Number(level) || 1)));
  return HEAT_CONFIGS[clamped];
}

/**
 * Graduated heat escalation based on cumulative suspicion score.
 * Minor actions add small suspicion and never jump straight to Heat 5.
 */
export function evaluateHeatFromSuspicion(suspicion = 0) {
  const s = Math.max(0, Number(suspicion) || 0);
  for (let i = ESCALATION_THRESHOLDS.length - 1; i >= 0; i--) {
    if (s >= ESCALATION_THRESHOLDS[i]) return i + 1;
  }
  return 0;
}

/**
 * Tactical positioning offset around player for coordinated multi-unit chases.
 * Returns { along, side, role } in meters relative to player forward/right axes.
 */
export function computeCopTacticOffset(copIndex = 0, heatLevel = 1) {
  const h = Math.max(1, Math.min(5, Math.floor(Number(heatLevel) || 1)));
  const roles = [
    { along: -9.5, side: 0, role: 'TAIL' },           // Primary pursuer behind bumper
    { along: -4.5, side: -4.8, role: 'FLANK_L' },     // Left-flank pressure
    { along: -4.5, side: 4.8, role: 'FLANK_R' },      // Right-flank pressure
    { along: 8.5, side: -4.4, role: 'INTERCEPT_L' },  // Forward-left blocking intercept
    { along: 8.5, side: 4.4, role: 'INTERCEPT_R' }    // Forward-right box-in intercept
  ];
  const base = roles[copIndex % roles.length];
  // Tighter flanking/box-in at higher heat
  const tighten = 1 - (h - 1) * 0.055;
  return {
    along: base.along * tighten,
    side: base.side * tighten,
    role: base.role
  };
}

export function clampHealth(hp) {
  const n = Number(hp);
  if (!Number.isFinite(n)) return 100;
  return Math.max(0, Math.min(100, n));
}

/**
 * Fair bounded collision damage scaled by impact speed, Heat level, and armor.
 */
export function computePoliceDamage(impactSpeedMs = 15, heatLevel = 1, hasArmor = false) {
  const cfg = getHeatConfig(heatLevel);
  const spdFactor = Math.max(0.25, Math.min(2.0, Math.abs(Number(impactSpeedMs) || 0) / 28));
  const armorMult = hasArmor ? 0.65 : 1.0;
  const raw = 5.5 * spdFactor * cfg.damageMult * armorMult;
  return Math.max(1, Math.min(18, Math.round(raw * 10) / 10));
}

/**
 * Subtle handling/power factor when vehicle suffers heavy pursuit damage (< 40% HP).
 */
export function getDamageHandlingFactor(hp = 100) {
  const safe = clampHealth(hp);
  if (safe >= 40) return 1.0;
  return 0.86 + (safe / 40) * 0.14;
}

/**
 * Escape bounty scaled by Heat level and number of pursuing units evaded.
 */
export function computeEscapeReward(heatLevel = 1, unitsEvaded = 1) {
  const cfg = getHeatConfig(heatLevel);
  const unitBonus = Math.max(0, Math.min(5, Math.floor(Number(unitsEvaded) || 1)) - 1) * 350;
  return {
    cash: cfg.bountyCash + unitBonus,
    xp: cfg.bountyXp + Math.round(unitBonus * 0.15),
    heatLevel: cfg.level
  };
}

/**
 * Solid 2-sphere capsule rigid-body collision between player vehicle and police cruiser.
 * Covers full ~5.2m × 2.4m chassis orientation so cars NEVER pass through like ghosts,
 * resolves overlap immediately, and applies real momentum impulse & deflection.
 */
export function resolvePlayerCopCollision(player, cop, opts = {}) {
  const halfLen = opts.halfLen ?? 1.42;
  const radius = opts.radius ?? 1.24;
  const minDist = radius * 2;
  const restitution = opts.restitution ?? 0.30;
  const vertClear = opts.vertClear ?? 3.4;

  const dy = Math.abs((player.y || 0) - (cop.y || 0));
  if (dy > vertClear) return { hit: false };

  const pfx = Math.sin(player.yaw || 0);
  const pfz = Math.cos(player.yaw || 0);
  const cfx = Math.sin(cop.yaw || 0);
  const cfz = Math.cos(cop.yaw || 0);

  const pSpheres = [
    { x: player.x + pfx * halfLen, z: player.z + pfz * halfLen },
    { x: player.x - pfx * halfLen, z: player.z - pfz * halfLen }
  ];
  const cSpheres = [
    { x: cop.x + cfx * halfLen, z: cop.z + cfz * halfLen },
    { x: cop.x - cfx * halfLen, z: cop.z - cfz * halfLen }
  ];

  let maxPen = 0;
  let bestNx = 0;
  let bestNz = 1;
  let bestCx = (player.x + cop.x) * 0.5;
  let bestCz = (player.z + cop.z) * 0.5;

  for (const ps of pSpheres) {
    for (const cs of cSpheres) {
      const dx = ps.x - cs.x;
      const dz = ps.z - cs.z;
      const d = Math.hypot(dx, dz);
      if (d < minDist) {
        const pen = minDist - d;
        if (pen > maxPen) {
          maxPen = pen;
          if (d > 0.0001) {
            bestNx = dx / d;
            bestNz = dz / d;
          } else {
            const cdx = player.x - cop.x;
            const cdz = player.z - cop.z;
            const cd = Math.hypot(cdx, cdz) || 1;
            bestNx = cdx / cd;
            bestNz = cdz / cd;
          }
          bestCx = (ps.x + cs.x) * 0.5;
          bestCz = (ps.z + cs.z) * 0.5;
        }
      }
    }
  }

  if (maxPen <= 0) return { hit: false };

  // Hard positional separation so neither chassis can overlap or tunnel through
  const playerShare = 0.48;
  const copShare = 0.52;
  player.x += bestNx * maxPen * playerShare;
  player.z += bestNz * maxPen * playerShare;
  cop.x -= bestNx * maxPen * copShare;
  cop.z -= bestNz * maxPen * copShare;

  // Relative-velocity impulse along contact normal
  const pvx = Number.isFinite(player.vx) ? player.vx : Math.sin(player.yaw || 0) * (player.speed || 0);
  const pvz = Number.isFinite(player.vz) ? player.vz : Math.cos(player.yaw || 0) * (player.speed || 0);
  const cvx = Math.sin(cop.yaw || 0) * (cop.speed || 0);
  const cvz = Math.cos(cop.yaw || 0) * (cop.speed || 0);

  const rvx = pvx - cvx;
  const rvz = pvz - cvz;
  const relNormal = rvx * bestNx + rvz * bestNz;
  const impactSpeed = Math.max(Math.abs(relNormal), Math.hypot(rvx, rvz) * 0.35);

  if (relNormal < 0) {
    const j = -(1 + restitution) * relNormal;
    player.vx = pvx + bestNx * j * 0.58;
    player.vz = pvz + bestNz * j * 0.58;

    // Slight tangential friction & chassis yaw kick so impacts feel weighty and real
    const tx = -bestNz;
    const tz = bestNx;
    const relTan = rvx * tx + rvz * tz;
    player.vx -= tx * relTan * 0.08;
    player.vz -= tz * relTan * 0.08;

    const newSpd = Math.hypot(player.vx, player.vz);
    if (Number.isFinite(player.speed)) {
      const sign = player.speed < -0.5 ? -1 : 1;
      player.speed = sign * newSpd;
    }

    // Apply reciprocal knockback impulse to the police car
    const newCvx = cvx - bestNx * j * 0.42;
    const newCvz = cvz - bestNz * j * 0.42;
    cop.speed = Math.max(0, Math.min(68, Math.hypot(newCvx, newCvz) * 0.78));
    const headDot = newCvx * cfx + newCvz * cfz;
    if (headDot < -2) cop.speed *= 0.4;
    if (Number.isFinite(cop.yaw)) {
      const lateralKick = (bestNx * cfz - bestNz * cfx) * Math.min(0.28, impactSpeed * 0.009);
      cop.yaw += lateralKick;
    }
  } else {
    // Even if moving nearly parallel, gently separate velocities to stop sticky ghosting
    player.vx = pvx + bestNx * 1.4;
    player.vz = pvz + bestNz * 1.4;
  }

  return {
    hit: true,
    impactSpeed,
    contactX: bestCx,
    contactZ: bestCz,
    nx: bestNx,
    nz: bestNz,
    penetration: maxPen
  };
}
