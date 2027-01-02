/**
 * Shared Versioned Game State & Save Architecture — PALM CITY DRIFT
 * Single source of truth connecting OPEN WORLD and CAREER MODE on one map.
 * Version 2 save schema with graceful migration from legacy keys.
 */
import { CrazyGamesSDK } from './CrazyGamesSDK.js';
import {
  CAREER_MISSIONS,
  isMissionUnlocked,
  getCareerCompletion
} from './MissionSystem.js';

export const GAME_STATE_KEY = 'palm_state_v2';
export const SAVE_VERSION = 2;

export const GAME_MODES = {
  HOME: 'home',
  OPEN_WORLD: 'open_world',
  CAREER: 'career',
  GARAGE: 'garage'
};

export const WORLD_DISTRICTS = [
  { id: 'SEA LINK BRIDGE', label: 'Sea Link Bridge', rewardCash: 1200, rewardXp: 120 },
  { id: 'COASTAL HIGHWAY', label: 'Coastal Highway', rewardCash: 1000, rewardXp: 100 },
  { id: 'CITY ENTRY', label: 'City Entry', rewardCash: 1000, rewardXp: 100 },
  { id: 'INDUSTRIAL DISTRICT', label: 'Industrial District', rewardCash: 1500, rewardXp: 150 },
  { id: 'MAIN CITY', label: 'Main City', rewardCash: 1500, rewardXp: 150 },
  { id: 'SEA LINK ON-RAMP', label: 'Sea Link On-Ramp', rewardCash: 1000, rewardXp: 100 }
];

export function createDefaultGameState() {
  return {
    version: SAVE_VERSION,
    gameMode: GAME_MODES.HOME,
    discoveredDistricts: ['SEA LINK BRIDGE'],
    collectedIds: [],
    bestTrapKmh: 0,
    bestDriftScore: 0,
    pursuitsEscaped: 0,
    highestHeatEscaped: 0,
    vehicleHp: 100,
    openWorldEventsCompleted: 0,
    openWorldEventsIgnored: 0,
    lastDistrict: 'SEA LINK BRIDGE',
    lastPlayedAt: Date.now()
  };
}

export function loadGameState() {
  try {
    const raw = CrazyGamesSDK.getItem(GAME_STATE_KEY);
    if (!raw) return createDefaultGameState();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createDefaultGameState();
    const discovered = Array.isArray(parsed.discoveredDistricts)
      ? Array.from(new Set(['SEA LINK BRIDGE', ...parsed.discoveredDistricts]))
      : ['SEA LINK BRIDGE'];
    const collected = Array.isArray(parsed.collectedIds) ? Array.from(new Set(parsed.collectedIds)) : [];
    const hpRaw = Number(parsed.vehicleHp);
    const vehicleHp = Number.isFinite(hpRaw) ? Math.max(0, Math.min(100, hpRaw)) : 100;
    return {
      version: SAVE_VERSION,
      gameMode: parsed.gameMode || GAME_MODES.HOME,
      discoveredDistricts: discovered,
      collectedIds: collected,
      bestTrapKmh: Math.max(0, Number(parsed.bestTrapKmh) || 0),
      bestDriftScore: Math.max(0, Number(parsed.bestDriftScore) || 0),
      pursuitsEscaped: Math.max(0, Math.floor(Number(parsed.pursuitsEscaped) || 0)),
      highestHeatEscaped: Math.max(0, Math.min(5, Math.floor(Number(parsed.highestHeatEscaped) || 0))),
      vehicleHp,
      openWorldEventsCompleted: Math.max(0, Number(parsed.openWorldEventsCompleted) || 0),
      openWorldEventsIgnored: Math.max(0, Number(parsed.openWorldEventsIgnored) || 0),
      lastDistrict: typeof parsed.lastDistrict === 'string' ? parsed.lastDistrict : 'SEA LINK BRIDGE',
      lastPlayedAt: Number(parsed.lastPlayedAt) || Date.now()
    };
  } catch {
    return createDefaultGameState();
  }
}

export function saveGameState(state) {
  try {
    const payload = {
      ...state,
      version: SAVE_VERSION,
      lastPlayedAt: Date.now()
    };
    CrazyGamesSDK.setItem(GAME_STATE_KEY, JSON.stringify(payload));
  } catch { /* ignore storage errors */ }
}

/**
 * Checks if the player entered a new district for the first time.
 * Returns the district reward object when newly discovered, else null.
 */
export function recordDistrictVisit(state, districtId) {
  if (!state || !districtId) return null;
  state.lastDistrict = districtId;
  const def = WORLD_DISTRICTS.find((d) => d.id === districtId);
  if (!def) return null;
  if (!Array.isArray(state.discoveredDistricts)) state.discoveredDistricts = [];
  if (state.discoveredDistricts.includes(districtId)) return null;
  state.discoveredDistricts.push(districtId);
  saveGameState(state);
  return def;
}

/**
 * Returns the next unlocked, uncleared career mission for "CONTINUE CAREER".
 * If all 50 are cleared, returns the final King of Palm City showdown for replay.
 */
export function getNextCareerMission(missionProgress = {}) {
  const completed = missionProgress.completed || {};
  for (const m of CAREER_MISSIONS) {
    const rec = completed[m.id];
    const done = rec && rec.medal && rec.medal !== 'none';
    if (!done && isMissionUnlocked(m, missionProgress)) return m;
  }
  return CAREER_MISSIONS[CAREER_MISSIONS.length - 1];
}

export function getSharedProgressSummary(missionProgress = {}, gameState = {}) {
  const completion = getCareerCompletion(missionProgress);
  const discovered = Array.isArray(gameState.discoveredDistricts) ? gameState.discoveredDistricts.length : 1;
  return {
    ...completion,
    districtsDiscovered: discovered,
    districtsTotal: WORLD_DISTRICTS.length,
    openWorldEventsCompleted: Number(gameState.openWorldEventsCompleted) || 0
  };
}
