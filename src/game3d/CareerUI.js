/**
 * Modular Cinematic 10-Level Career Hub Renderer for PALM CITY DRIFT.
 * Clean automotive UI: dark translucent surfaces, restrained accents, crisp Icons.js SVGs.
 * Zero emojis, zero duplicated mission logic.
 */
import { ICON } from './Icons.js';
import {
  CAREER_LEVELS,
  CAREER_TYPE_LABELS,
  getMissionsForTier,
  getTierStats,
  getCareerCompletion,
  getNextCareerUnlock,
  getPlayerLevelInfo,
  getMissionState,
  MISSION_STATES
} from './MissionSystem.js';
import { ACHIEVEMENTS, getAchievementMetrics } from './Achievements.js';

function diffClass(d) {
  return d === 'EASY' ? 'easy' : d === 'MEDIUM' ? 'med' : d === 'HARD' ? 'hard' : 'vhard';
}

function zoneTag(zone) {
  if (zone === 'city') return 'MAIN CITY';
  if (zone === 'industrial') return 'INDUSTRIAL';
  return 'SEA LINK';
}

/**
 * Renders the Career Profile Bar + 10-level Left Rail + 5 Mission Cards for the active tier.
 */
export function renderCareerTab({ grid, banner, progress, cash, activeTier, activeMissionId, ownedCarsCount, totalCarsCount, onSelectTier, onBriefMission }) {
  const completion = getCareerCompletion(progress);
  const lvl = getPlayerLevelInfo(progress.xp);
  const nextUnlock = getNextCareerUnlock(progress);
  const curLevel = CAREER_LEVELS.find((l) => l.id === activeTier) || CAREER_LEVELS[0];
  const tierStats = getTierStats(curLevel.id, progress);
  const xpPct = Math.round(lvl.pct * 100);
  const unlockText = nextUnlock
    ? `NEXT UNLOCK: ${nextUnlock.nextLevel.code} ${nextUnlock.nextLevel.title} (${nextUnlock.remaining} MORE)`
    : 'ALL 10 CAREER TIERS UNLOCKED';
  const carsMeta = typeof ownedCarsCount === 'number' && typeof totalCarsCount === 'number'
    ? ` · GARAGE ${ownedCarsCount}/${totalCarsCount}`
    : '';

  if (banner) {
    banner.classList.remove('hidden');
    banner.style.setProperty('--camp-accent', curLevel.accent);
    banner.innerHTML = `
      <div class="vc-cb-text">
        <b>${curLevel.code} · ${curLevel.title}</b>
        <span>${curLevel.subtitle} · ${completion.cleared}/${completion.total} Career (${completion.pct}%)${carsMeta}</span>
        <div class="vc-cb-progress">
          <div class="vc-cb-xpbar"><i style="width:${xpPct}%"></i></div>
          <span class="vc-cb-xplbl">LV ${lvl.level} (${xpPct}% XP) · ${unlockText}</span>
        </div>
      </div>
      <span class="vc-cb-tag">${tierStats.done}/${tierStats.total} CLEARED</span>
    `;
  }

  grid.className = 'vc-career-shell';
  grid.innerHTML = '';

  // Left 10-Level Career Tier Rail
  const rail = document.createElement('div');
  rail.className = 'vc-career-rail';
  for (const tier of CAREER_LEVELS) {
    const st = getTierStats(tier.id, progress);
    const btn = document.createElement('button');
    btn.className = `vc-tier-btn${tier.id === activeTier ? ' active' : ''}${!st.unlocked ? ' is-locked' : ''}`;
    btn.style.setProperty('--tier-accent', tier.accent);
    const pips = Array.from({ length: st.total }, (_, i) =>
      `<i class="${i < st.done ? 'is-done' : ''}"></i>`
    ).join('');
    btn.innerHTML = `
      <div class="vc-tier-top">
        <span class="vc-tier-code">${tier.code}</span>
        ${!st.unlocked ? ICON.lock(11) : st.done === st.total ? ICON.trophy(12) : `<span class="vc-tier-ct">${st.done}/${st.total}</span>`}
      </div>
      <div class="vc-tier-name">${tier.title}</div>
      <div class="vc-tier-pips">${pips}</div>
    `;
    btn.onclick = () => onSelectTier(tier.id);
    rail.appendChild(btn);
  }
  grid.appendChild(rail);

  // Right 5-Mission List for Selected Career Level
  const panel = document.createElement('div');
  panel.className = 'vc-career-missions';
  const missions = getMissionsForTier(curLevel.id);

  for (const m of missions) {
    const state = getMissionState(m, progress, activeMissionId);
    const rec = progress.completed?.[m.id] || {};
    const unlocked = state !== MISSION_STATES.LOCKED;
    const isDone = state === MISSION_STATES.COMPLETED;
    const isFailed = state === MISSION_STATES.FAILED;
    const medalCls = rec.medal && rec.medal !== 'none' ? `medal-${rec.medal}` : '';
    const heatTag = m.heatTarget ? `<span class="vc-m-heat">HEAT ${m.heatTarget}</span>` : '';
    const typeLbl = CAREER_TYPE_LABELS[m.type] || m.type.toUpperCase();
    const recordLine = rec.bestTimeSec > 0
      ? `BEST ${rec.bestTimeSec.toFixed(1)}s`
      : rec.bestScore > 0
        ? `BEST ${rec.bestScore.toLocaleString()}`
        : '';

    const card = document.createElement('div');
    card.className = `vc-career-card${!unlocked ? ' is-locked' : ''}${isDone ? ' is-done' : ''}${m.isBoss ? ' is-boss' : ''}`;
    card.style.setProperty('--tier-accent', curLevel.accent);
    card.innerHTML = `
      <div class="vc-cc-index">0${m.order}</div>
      <div class="vc-cc-body">
        <div class="vc-cc-tags">
          <span class="vc-m-type">${typeLbl}</span>
          <span class="vc-cc-zone">${zoneTag(m.zone)}</span>
          <span class="vc-m-diff diff-${diffClass(m.difficulty)}">${m.difficulty}</span>
          ${heatTag}
          ${m.isBoss ? `<span class="vc-m-boss">BOSS</span>` : ''}
          ${rec.medal && rec.medal !== 'none' ? `<span class="vc-m-medal ${medalCls}">${ICON.star(10)} ${rec.medal.toUpperCase()}</span>` : ''}
        </div>
        <div class="vc-cc-title">${m.title}</div>
        <div class="vc-cc-desc">${m.description}</div>
        <div class="vc-cc-meta">
          <span class="vc-cc-cash">$${m.rewardCash.toLocaleString()}</span>
          <span class="vc-cc-xp">+${m.rewardXp} XP</span>
          <span class="vc-cc-time">${m.timeKey.toUpperCase()}${m.rain ? ' · RAIN' : ''}</span>
          ${isDone ? `<span class="vc-cc-replay">${rec.medal === 'gold' ? 'REPLAY 40%' : 'BEAT MEDAL FOR 100%'}</span>` : ''}
          ${recordLine ? `<span class="vc-cc-best">${recordLine}</span>` : ''}
        </div>
      </div>
      <div class="vc-cc-cta">
        <button class="vc-m-start" ${!unlocked ? 'disabled' : ''}>
          ${!unlocked ? `${ICON.lock(12)}<span>${m.unlockCompleted} REQ</span>` : isDone ? 'REPLAY' : isFailed ? 'RETRY' : 'RACE'}
        </button>
      </div>
    `;
    const btn = card.querySelector('.vc-m-start');
    if (btn && unlocked) btn.onclick = () => onBriefMission(m);
    panel.appendChild(card);
  }
  grid.appendChild(panel);
  void cash;
}

/**
 * Renders the Achievements & Progression tab.
 */
export function renderAchievementsTab({ grid, banner, progress, unlockedMap }) {
  const metrics = getAchievementMetrics(progress);
  const unlockedCount = Object.keys(unlockedMap || {}).length;
  if (banner) {
    banner.classList.remove('hidden');
    banner.style.setProperty('--camp-accent', '#facc15');
    banner.innerHTML = `
      <div class="vc-cb-text">
        <b>ACHIEVEMENTS &amp; CAREER MILESTONES</b>
        <span>Auto-unlock bonus Cash &amp; XP as you conquer Palm City.</span>
      </div>
      <span class="vc-cb-tag">${unlockedCount}/${ACHIEVEMENTS.length} UNLOCKED</span>
    `;
  }

  grid.className = 'vc-ach-grid';
  grid.innerHTML = '';
  for (const ach of ACHIEVEMENTS) {
    const isUnlocked = Boolean(unlockedMap?.[ach.id]);
    const val = Math.min(ach.target, Number(metrics[ach.metric]) || 0);
    const pct = Math.round((val / Math.max(1, ach.target)) * 100);
    const iconFn = ICON[ach.icon] || ICON.trophy;
    const card = document.createElement('div');
    card.className = `vc-ach-card${isUnlocked ? ' is-unlocked' : ''}`;
    card.innerHTML = `
      <div class="vc-ach-icon">${iconFn(18)}</div>
      <div class="vc-ach-body">
        <div class="vc-ach-title">${ach.title}</div>
        <div class="vc-ach-desc">${ach.desc}</div>
        <div class="vc-ach-bar"><i style="width:${pct}%"></i></div>
        <div class="vc-ach-meta">
          <span>${val.toLocaleString()} / ${ach.target.toLocaleString()}</span>
          <span class="vc-ach-rew">+$${ach.rewardCash.toLocaleString()} · +${ach.rewardXp} XP</span>
        </div>
      </div>
      <div class="vc-ach-status">${isUnlocked ? ICON.check(14) : `${pct}%`}</div>
    `;
    grid.appendChild(card);
  }
}
