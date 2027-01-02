/**
 * PALM CITY DRIFT — Garage Tuning, Live Upgrade Previews & Per-Car Saved Builds
 * Pure helper module connected directly to DrivingPhysics3D & CrazyGamesSDK saves.
 */
import { CrazyGamesSDK } from './CrazyGamesSDK.js';
import { applyUpgradesToStats } from '../data/catalog.js';

export const BUILDS_STORAGE_KEY = 'palm_builds_v1';

export const CAR_FILTER_CATEGORIES = [
  { id: 'ALL', label: 'ALL' },
  { id: 'SPORTS', label: 'SPORTS' },
  { id: 'HYPERCAR', label: 'HYPERCAR' },
  { id: 'STREET', label: 'STREET' },
  { id: 'TRACK', label: 'TRACK' }
];

export const DEFAULT_TUNING = {
  steering: 0,     // -1 (calm) .. +1 (sharp)
  suspension: 0,   // -1 (soft) .. +1 (stiff)
  rideHeight: 0,   // -1 (low)  .. +1 (raised)
  brakeBias: 0,    // -1 (rear) .. +1 (front)
  diff: 0,         // -1 (open) .. +1 (locked)
  driftGrip: 0,    // -1 (drift) .. +1 (grip)
  nitroPower: 0    // -1 (eco)  .. +1 (burst)
};

export const TUNING_PRESETS = [
  {
    id: 'balanced',
    label: 'BALANCED',
    desc: 'Factory all-round balance',
    values: { steering: 0, suspension: 0, rideHeight: 0, brakeBias: 0, diff: 0, driftGrip: 0, nitroPower: 0 }
  },
  {
    id: 'street',
    label: 'STREET',
    desc: 'Stable steering & smooth coastal cruising',
    values: { steering: -0.25, suspension: -0.2, rideHeight: 0.1, brakeBias: 0.15, diff: -0.1, driftGrip: 0.25, nitroPower: 0.1 }
  },
  {
    id: 'drift',
    label: 'DRIFT',
    desc: 'Loose rear slip, locked diff & sharp turn-in',
    values: { steering: 0.45, suspension: 0.25, rideHeight: -0.35, brakeBias: -0.35, diff: 0.85, driftGrip: -0.85, nitroPower: 0.2 }
  },
  {
    id: 'grip',
    label: 'GRIP',
    desc: 'Planted apex speed & firm stopping balance',
    values: { steering: 0.2, suspension: 0.55, rideHeight: -0.45, brakeBias: 0.45, diff: 0.15, driftGrip: 0.85, nitroPower: 0.0 }
  },
  {
    id: 'race',
    label: 'RACE',
    desc: 'Aggressive response & maximum nitro punch',
    values: { steering: 0.35, suspension: 0.7, rideHeight: -0.6, brakeBias: 0.35, diff: 0.45, driftGrip: 0.45, nitroPower: 0.8 }
  }
];

function clampUnit(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(-1, Math.min(1, n));
}

export function sanitizeTuning(raw) {
  const out = { ...DEFAULT_TUNING };
  if (!raw || typeof raw !== 'object') return out;
  for (const key of Object.keys(DEFAULT_TUNING)) {
    out[key] = clampUnit(raw[key]);
  }
  return out;
}

/**
 * Applies real physics tuning sliders directly onto vehicle DrivingPhysics3D stats.
 */
export function applyTuningToPhysics(stats, tuning = DEFAULT_TUNING) {
  const t = sanitizeTuning(tuning);
  return {
    ...stats,
    maxSpeed: (stats.maxSpeed || 600) * (1 + Math.max(0, -t.rideHeight) * 0.015),
    accel: (stats.accel || 600) * (1 + t.diff * 0.03),
    handling: (stats.handling || 3.35) * (1 + t.steering * 0.14 + t.suspension * 0.04),
    grip: Math.max(40, Math.min(120, (stats.grip || 74) + t.driftGrip * 14 + t.suspension * 4)),
    drift: Math.max(35, Math.min(120, (stats.drift || 66) - t.driftGrip * 16 + t.diff * 6)),
    brakeMult: Math.max(0.78, Math.min(1.65, (stats.brakeMult || 1) + t.brakeBias * 0.12)),
    boostPower: Math.max(1.3, Math.min(2.2, (stats.boostPower || 1.65) + t.nitroPower * 0.14))
  };
}

/**
 * Computes live BEFORE / AFTER comparison ratings for an upgrade before purchase.
 */
export function previewUpgradeDelta(baseStats, baseRatings, upgrades, categoryId, maxLevel, tuneMult = 1.0, tuning = DEFAULT_TUNING) {
  const curLv = Math.max(0, Math.min(maxLevel, Number(upgrades?.[categoryId]) || 0));
  const curOut = applyUpgradesToStats(baseStats, baseRatings, upgrades, tuneMult);
  const nextUpgrades = { ...(upgrades || {}), [categoryId]: Math.min(maxLevel, curLv + 1) };
  const nextOut = applyUpgradesToStats(baseStats, baseRatings, nextUpgrades, tuneMult);
  const curPhys = applyTuningToPhysics(curOut.stats, tuning);
  const nextPhys = applyTuningToPhysics(nextOut.stats, tuning);
  return {
    cur: curOut.ratings,
    next: nextOut.ratings,
    diff: {
      speed: nextOut.ratings.speed - curOut.ratings.speed,
      accel: nextOut.ratings.accel - curOut.ratings.accel,
      drift: nextOut.ratings.drift - curOut.ratings.drift,
      grip: nextOut.ratings.grip - curOut.ratings.grip
    },
    speedGainPct: Math.round(((nextPhys.maxSpeed - curPhys.maxSpeed) / Math.max(1, curPhys.maxSpeed)) * 1000) / 10,
    accelGainPct: Math.round(((nextPhys.accel - curPhys.accel) / Math.max(1, curPhys.accel)) * 1000) / 10
  };
}

export function loadCarBuilds() {
  try {
    const raw = CrazyGamesSDK.getItem(BUILDS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveCarBuilds(allBuilds) {
  try {
    CrazyGamesSDK.setItem(BUILDS_STORAGE_KEY, JSON.stringify(allBuilds || {}));
  } catch { /* ignore storage errors */ }
}

export function getBuildsForCar(allBuilds, carId) {
  if (!allBuilds || !carId) return [];
  const list = allBuilds[carId];
  return Array.isArray(list) ? list : [];
}

/**
 * Saves or updates a named build strictly scoped to a single carId.
 */
export function upsertCarBuild(allBuilds, carId, name, config) {
  const safeName = String(name || 'CUSTOM BUILD').trim().slice(0, 22) || 'CUSTOM BUILD';
  const next = { ...(allBuilds || {}) };
  const existing = [...getBuildsForCar(next, carId)];
  const id = `${carId}_${Date.now().toString(36)}`;
  const entry = {
    id,
    carId,
    name: safeName,
    paintIndex: Number(config.paintIndex) || 0,
    customHex: config.customHex || null,
    custom: { ...(config.custom || {}) },
    upgrades: { ...(config.upgrades || {}) },
    tuning: sanitizeTuning(config.tuning),
    updatedAt: Date.now()
  };
  // Replace by exact name match or append (keep up to 8 builds per car)
  const dupIdx = existing.findIndex((b) => b.name.toLowerCase() === safeName.toLowerCase());
  if (dupIdx >= 0) existing[dupIdx] = { ...entry, id: existing[dupIdx].id };
  else existing.unshift(entry);
  next[carId] = existing.slice(0, 8);
  saveCarBuilds(next);
  return { builds: next, saved: existing[dupIdx >= 0 ? dupIdx : 0] };
}

export function renameCarBuild(allBuilds, carId, buildId, newName) {
  const safeName = String(newName || '').trim().slice(0, 22);
  if (!safeName) return allBuilds;
  const next = { ...(allBuilds || {}) };
  const list = [...getBuildsForCar(next, carId)];
  const idx = list.findIndex((b) => b.id === buildId);
  if (idx < 0) return allBuilds;
  list[idx] = { ...list[idx], name: safeName, updatedAt: Date.now() };
  next[carId] = list;
  saveCarBuilds(next);
  return next;
}

export function deleteCarBuild(allBuilds, carId, buildId) {
  const next = { ...(allBuilds || {}) };
  next[carId] = getBuildsForCar(next, carId).filter((b) => b.id !== buildId);
  saveCarBuilds(next);
  return next;
}
