/**
 * Reusable Dynamic Open-World Event System — PALM CITY DRIFT
 * Generates optional spontaneous street events while driving freely in Open World.
 * Players can ACCEPT ([Y]) or IGNORE ([N]); never interrupts active career missions.
 */
import { CREWS } from './CampaignData.js';

export const OPEN_WORLD_EVENT_TEMPLATES = [
  {
    id: 'ow_street_race',
    kind: 'race',
    tag: 'STREET RACE',
    title: 'Spontaneous Bridge Sprint',
    desc: 'Nearby racers lined up ahead. Race for a fast payout.',
    rewardCash: 2800,
    rewardXp: 220,
    durationSec: 22,
    missionSpec: {
      id: 'ow_dyn_race',
      title: 'Street Sprint Invite',
      type: 'sprint',
      laps: 1,
      hasRivals: true,
      difficulty: 'MEDIUM',
      rewardCash: 2800,
      rewardXp: 220,
      cleanBonus: 700,
      timeKey: 'sunset'
    }
  },
  {
    id: 'ow_drift_challenge',
    kind: 'drift',
    tag: 'DRIFT EVENT',
    title: 'Pop-Up Drift Zone',
    desc: 'Hold clean sideways angle for 45s to bank bonus cash.',
    rewardCash: 2400,
    rewardXp: 200,
    durationSec: 22,
    missionSpec: {
      id: 'ow_dyn_drift',
      title: 'Pop-Up Drift Zone',
      type: 'drift',
      laps: 1,
      hasRivals: false,
      driftTarget: 1600,
      silverDrift: 2400,
      goldDrift: 3400,
      timeLimitSec: 48,
      difficulty: 'EASY',
      rewardCash: 2400,
      rewardXp: 200,
      cleanBonus: 500
    }
  },
  {
    id: 'ow_speed_trap',
    kind: 'speed_trap',
    tag: 'SPEED TRAP',
    title: 'Live Speed Camera',
    desc: 'Hit 225+ KM/H right across the next straightaway.',
    rewardCash: 2200,
    rewardXp: 190,
    durationSec: 20,
    missionSpec: {
      id: 'ow_dyn_speed',
      title: 'Live Speed Trap',
      type: 'speed_trap',
      laps: 1,
      hasRivals: false,
      targetSpeedKmh: 210,
      silverSpeedKmh: 230,
      goldSpeedKmh: 255,
      difficulty: 'EASY',
      rewardCash: 2200,
      rewardXp: 190,
      cleanBonus: 400
    }
  },
  {
    id: 'ow_police_pursuit',
    kind: 'pursuit',
    tag: 'POLICE ALERT',
    title: 'Interceptor Pursuit',
    desc: 'Crown Victoria patrol spotted. Outrun Heat 2 for a bounty.',
    rewardCash: 3600,
    rewardXp: 280,
    durationSec: 22,
    missionSpec: {
      id: 'ow_dyn_pursuit',
      title: 'Open-World Pursuit',
      type: 'pursuit',
      laps: 1,
      hasRivals: false,
      heatTarget: 2,
      escapeDurationSec: 36,
      difficulty: 'MEDIUM',
      rewardCash: 3600,
      rewardXp: 280,
      cleanBonus: 800,
      timeKey: 'night'
    }
  },
  {
    id: 'ow_rival_duel',
    kind: 'rival',
    tag: 'RIVAL SIGHTING',
    title: 'Underground Head-to-Head',
    desc: 'A rival crew driver wants a quick 1v1 wager.',
    rewardCash: 4200,
    rewardXp: 340,
    durationSec: 22,
    missionSpec: {
      id: 'ow_dyn_rival',
      title: 'Rival Encounter',
      type: 'rival',
      laps: 1,
      hasRivals: true,
      isBoss: false,
      difficulty: 'HARD',
      rewardCash: 4200,
      rewardXp: 340,
      cleanBonus: 900
    }
  }
];

export class OpenWorldEventManager {
  constructor() {
    this.activeInvite = null;
    this.inviteRemaining = 0;
    this.cooldownSec = 14;
    this.cursor = 0;
  }

  reset() {
    this.activeInvite = null;
    this.inviteRemaining = 0;
    this.cooldownSec = 14;
  }

  /**
   * Advances event timer during Open World free roam.
   * Returns { invite, expired } cleanly without mutating gameplay physics.
   */
  tick(dt, { isOpenWorld, hasActiveMission, speedKmh, district, circuitIndex, timeKey }) {
    if (!isOpenWorld || hasActiveMission) {
      if (this.activeInvite) {
        this.activeInvite = null;
        this.inviteRemaining = 0;
      }
      return { invite: null, expired: false };
    }

    if (this.activeInvite) {
      this.inviteRemaining -= dt;
      if (this.inviteRemaining <= 0) {
        this.activeInvite = null;
        this.cooldownSec = 24;
        return { invite: null, expired: true };
      }
      return { invite: this.activeInvite, expired: false };
    }

    // Only invite when the player is actively cruising (> 40 KM/H)
    if (speedKmh > 40) {
      this.cooldownSec -= dt;
      if (this.cooldownSec <= 0) {
        const tpl = OPEN_WORLD_EVENT_TEMPLATES[this.cursor % OPEN_WORLD_EVENT_TEMPLATES.length];
        this.cursor++;
        const crew = CREWS[this.cursor % CREWS.length];
        const spec = {
          ...tpl.missionSpec,
          circuitIndex,
          timeKey: tpl.missionSpec.timeKey || timeKey || 'sunset',
          zone: district === 'MAIN CITY' ? 'city' : district === 'INDUSTRIAL DISTRICT' ? 'industrial' : 'bridge',
          crewId: tpl.kind === 'rival' ? crew.id : tpl.missionSpec.crewId,
          rivalName: tpl.kind === 'rival' ? crew.leader : tpl.missionSpec.rivalName
        };
        this.activeInvite = {
          ...tpl,
          district,
          rivalName: tpl.kind === 'rival' ? crew.leader : null,
          missionSpec: spec
        };
        this.inviteRemaining = tpl.durationSec;
        return { invite: this.activeInvite, spawned: true };
      }
    }
    return { invite: null, expired: false };
  }

  accept() {
    const inv = this.activeInvite;
    this.activeInvite = null;
    this.inviteRemaining = 0;
    this.cooldownSec = 30;
    return inv ? inv.missionSpec : null;
  }

  ignore() {
    this.activeInvite = null;
    this.inviteRemaining = 0;
    this.cooldownSec = 22;
  }
}
