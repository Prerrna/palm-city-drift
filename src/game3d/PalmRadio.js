import { CrazyGamesSDK } from './CrazyGamesSDK.js';

export const RADIO_STORAGE_KEY = 'palm_radio_v2';

/**
 * STRICTLY 3 Indian music stations ONLY:
 *   1. Punjabi Beats
 *   2. Bollywood Hits
 *   3. Haryanvi Swag
 *
 * Every built-in track is a 100% original, royalty-free procedural instrumental
 * composed specifically for Palm City Drift (NO copyrighted recordings, NO copied
 * melodies, NO fake celebrity credits).
 *
 * Players may also import their own legally licensed local MP3/WAV/OGG/M4A files
 * into any of the 3 stations directly through the infotainment player.
 */
export const RADIO_STATIONS = [
  {
    id: 'punjabi',
    name: 'Punjabi Beats',
    shortName: 'Punjabi',
    tagline: 'Dhol · Tumbi · Highway Energy',
    genre: 'PUNJABI',
    accent: '#ff2ea6',
    accent2: '#9b5de5',
    artSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="ap" x1="0" y1="0" x2="64" y2="64"><stop stop-color="#ff2ea6"/><stop offset="1" stop-color="#6d28d9"/></linearGradient></defs><rect width="64" height="64" rx="10" fill="url(#ap)"/><circle cx="32" cy="32" r="19" stroke="rgba(255,255,255,0.45)" stroke-width="2"/><rect x="18" y="23" width="28" height="18" rx="6" fill="rgba(10,12,24,0.68)" stroke="#fff" stroke-width="2"/><line x1="25" y1="23" x2="29" y2="41" stroke="#fff" stroke-width="1.6"/><line x1="35" y1="23" x2="39" y2="41" stroke="#fff" stroke-width="1.6"/><line x1="29" y1="23" x2="25" y2="41" stroke="rgba(255,255,255,0.55)" stroke-width="1.2"/><line x1="39" y1="23" x2="35" y2="41" stroke="rgba(255,255,255,0.55)" stroke-width="1.2"/></svg>`,
    tracks: [
      {
        id: 'pb_midnight_dhol',
        title: 'Midnight Dhol',
        artist: 'Palm City Studio · Original Instrumental',
        bpm: 104,
        durationSec: 128,
        style: 'punjabi',
        chords: [[146.83, 185.0, 220.0], [155.56, 196.0, 233.08], [196.0, 233.08, 293.66], [220.0, 277.18, 329.63]],
        bass: [73.42, 77.78, 49.0, 55.0],
        lead: [587.33, 0, 622.25, 587.33, 739.99, 0, 587.33, 0, 440.0, 0, 587.33, 622.25, 659.25, 0, 587.33, 440.0]
      },
      {
        id: 'pb_turbo_bhangra',
        title: 'Turbo Bhangra',
        artist: 'Palm City Studio · Original Instrumental',
        bpm: 118,
        durationSec: 116,
        style: 'punjabi',
        chords: [[164.81, 207.65, 246.94], [146.83, 185.0, 220.0], [130.81, 164.81, 196.0], [146.83, 185.0, 220.0]],
        bass: [82.41, 73.42, 65.41, 73.42],
        lead: [659.25, 0, 659.25, 739.99, 830.61, 0, 739.99, 659.25, 587.33, 0, 659.25, 0, 493.88, 0, 587.33, 0]
      },
      {
        id: 'pb_gt_road_nights',
        title: 'GT Road Nights',
        artist: 'Palm City Studio · Original Instrumental',
        bpm: 96,
        durationSec: 136,
        style: 'punjabi',
        chords: [[130.81, 155.56, 196.0], [116.54, 146.83, 174.61], [103.83, 130.81, 155.56], [116.54, 146.83, 174.61]],
        bass: [65.41, 58.27, 51.91, 58.27],
        lead: [523.25, 0, 587.33, 0, 622.25, 587.33, 523.25, 0, 466.16, 0, 523.25, 0, 392.0, 0, 466.16, 0]
      },
      {
        id: 'pb_amritsar_drift',
        title: 'Golden Highway',
        artist: 'Palm City Studio · Original Instrumental',
        bpm: 112,
        durationSec: 122,
        style: 'punjabi',
        chords: [[174.61, 220.0, 261.63], [164.81, 196.0, 246.94], [146.83, 174.61, 220.0], [196.0, 246.94, 293.66]],
        bass: [43.65, 41.2, 73.42, 49.0],
        lead: [698.46, 0, 659.25, 698.46, 783.99, 0, 659.25, 0, 587.33, 0, 659.25, 698.46, 783.99, 0, 698.46, 0]
      }
    ]
  },
  {
    id: 'bollywood',
    name: 'Bollywood Hits',
    shortName: 'Bollywood',
    tagline: 'Cinema Groove · Coastal Road-Trip',
    genre: 'BOLLYWOOD',
    accent: '#f5b942',
    accent2: '#ef4444',
    artSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="ab" x1="0" y1="0" x2="64" y2="64"><stop stop-color="#f59e0b"/><stop offset="1" stop-color="#dc2626"/></linearGradient></defs><rect width="64" height="64" rx="10" fill="url(#ab)"/><circle cx="32" cy="32" r="20" fill="rgba(10,12,24,0.62)" stroke="#fff" stroke-width="2"/><polygon points="27,22 44,32 27,42" fill="#fff"/><circle cx="32" cy="32" r="25" stroke="rgba(255,255,255,0.28)" stroke-width="1.5" stroke-dasharray="4 4"/></svg>`,
    tracks: [
      {
        id: 'bw_marine_drive',
        title: 'Marine Drive Sunset',
        artist: 'Palm City Studio · Original Instrumental',
        bpm: 106,
        durationSec: 132,
        style: 'bollywood',
        chords: [[220.0, 261.63, 329.63], [174.61, 220.0, 261.63], [261.63, 329.63, 392.0], [196.0, 246.94, 293.66]],
        bass: [55.0, 43.65, 65.41, 49.0],
        lead: [523.25, 0, 587.33, 659.25, 0, 659.25, 587.33, 523.25, 440.0, 0, 493.88, 523.25, 0, 587.33, 523.25, 493.88]
      },
      {
        id: 'bw_sea_link_party',
        title: 'Sea Link Disco',
        artist: 'Palm City Studio · Original Instrumental',
        bpm: 122,
        durationSec: 118,
        style: 'bollywood',
        chords: [[146.83, 174.61, 220.0], [233.08, 293.66, 349.23], [196.0, 233.08, 293.66], [220.0, 277.18, 329.63]],
        bass: [73.42, 58.27, 49.0, 55.0],
        lead: [587.33, 659.25, 0, 698.46, 0, 659.25, 587.33, 0, 466.16, 523.25, 0, 587.33, 0, 523.25, 440.0, 0]
      },
      {
        id: 'bw_monsoon_cruise',
        title: 'Monsoon Cinema',
        artist: 'Palm City Studio · Original Instrumental',
        bpm: 94,
        durationSec: 140,
        style: 'bollywood',
        chords: [[164.81, 196.0, 246.94, 293.66], [130.81, 164.81, 196.0, 246.94], [146.83, 174.61, 220.0, 261.63], [196.0, 246.94, 293.66]],
        bass: [82.41, 65.41, 73.42, 49.0],
        lead: [493.88, 0, 523.25, 0, 659.25, 0, 587.33, 0, 493.88, 0, 440.0, 0, 392.0, 440.0, 493.88, 0]
      },
      {
        id: 'bw_starlight_express',
        title: 'Starlight Express',
        artist: 'Palm City Studio · Original Instrumental',
        bpm: 114,
        durationSec: 124,
        style: 'bollywood',
        chords: [[196.0, 246.94, 293.66], [164.81, 196.0, 246.94], [130.81, 164.81, 196.0], [146.83, 185.0, 220.0]],
        bass: [49.0, 82.41, 65.41, 73.42],
        lead: [587.33, 0, 659.25, 783.99, 0, 739.99, 659.25, 0, 587.33, 0, 493.88, 587.33, 0, 659.25, 587.33, 0]
      }
    ]
  },
  {
    id: 'haryanvi',
    name: 'Haryanvi Swag',
    shortName: 'Haryanvi',
    tagline: 'Heavy Desi Bass · Street Swagger',
    genre: 'HARYANVI',
    accent: '#38bdf8',
    accent2: '#10b981',
    artSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="ah" x1="0" y1="0" x2="64" y2="64"><stop stop-color="#0ea5e9"/><stop offset="1" stop-color="#10b981"/></linearGradient></defs><rect width="64" height="64" rx="10" fill="url(#ah)"/><circle cx="32" cy="32" r="20" fill="rgba(10,12,24,0.68)" stroke="#fff" stroke-width="2"/><path d="M19 36 L26 24 L32 34 L38 22 L45 36" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="43" r="2.5" fill="#fff"/></svg>`,
    tracks: [
      {
        id: 'hr_desi_bass',
        title: 'Desi Bass Drop',
        artist: 'Palm City Studio · Original Instrumental',
        bpm: 98,
        durationSec: 126,
        style: 'haryanvi',
        chords: [[110.0, 130.81, 164.81], [116.54, 146.83, 174.61], [110.0, 130.81, 164.81], [146.83, 174.61, 220.0]],
        bass: [55.0, 58.27, 55.0, 73.42],
        lead: [329.63, 0, 329.63, 349.23, 0, 329.63, 293.66, 0, 261.63, 0, 293.66, 329.63, 0, 261.63, 220.0, 0]
      },
      {
        id: 'hr_rohtak_bounce',
        title: 'Highway Roar',
        artist: 'Palm City Studio · Original Instrumental',
        bpm: 108,
        durationSec: 120,
        style: 'haryanvi',
        chords: [[123.47, 146.83, 185.0], [130.81, 164.81, 196.0], [146.83, 185.0, 220.0], [123.47, 146.83, 185.0]],
        bass: [61.74, 65.41, 73.42, 61.74],
        lead: [369.99, 0, 392.0, 369.99, 0, 440.0, 392.0, 0, 369.99, 0, 329.63, 0, 293.66, 329.63, 369.99, 0]
      },
      {
        id: 'hr_night_rider',
        title: 'Midnight Swagger',
        artist: 'Palm City Studio · Original Instrumental',
        bpm: 92,
        durationSec: 138,
        style: 'haryanvi',
        chords: [[98.0, 116.54, 146.83], [103.83, 130.81, 155.56], [98.0, 116.54, 146.83], [130.81, 155.56, 196.0]],
        bass: [49.0, 51.91, 49.0, 65.41],
        lead: [293.66, 0, 311.13, 293.66, 0, 261.63, 293.66, 0, 392.0, 0, 349.23, 311.13, 0, 293.66, 261.63, 0]
      },
      {
        id: 'hr_block_buster',
        title: 'Torque & Bass',
        artist: 'Palm City Studio · Original Instrumental',
        bpm: 116,
        durationSec: 114,
        style: 'haryanvi',
        chords: [[138.59, 164.81, 207.65], [146.83, 185.0, 220.0], [164.81, 207.65, 246.94], [138.59, 164.81, 207.65]],
        bass: [69.3, 73.42, 82.41, 69.3],
        lead: [415.3, 0, 415.3, 440.0, 0, 493.88, 440.0, 0, 415.3, 369.99, 0, 329.63, 0, 369.99, 415.3, 0]
      }
    ]
  }
];

export const DEFAULT_RADIO_PREFS = {
  stationIdx: 0, // Punjabi Beats
  trackIdx: 0,
  volume: 0.65,
  muted: false,
  paused: false,
  shuffle: false,
  repeat: false,
  favorites: [],
  recent: []
};

function clampInt(v, lo, hi, fallback) {
  return Number.isInteger(v) ? Math.max(lo, Math.min(hi, v)) : fallback;
}

export function formatTrackTime(sec = 0) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function loadRadioPrefs() {
  try {
    const raw = CrazyGamesSDK.getItem(RADIO_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_RADIO_PREFS };
    const p = JSON.parse(raw);
    const sIdx = clampInt(p.stationIdx, 0, RADIO_STATIONS.length - 1, 0);
    const maxT = (RADIO_STATIONS[sIdx]?.tracks?.length || 1) - 1;
    return {
      stationIdx: sIdx,
      trackIdx: clampInt(p.trackIdx, 0, maxT, 0),
      volume: typeof p.volume === 'number' && Number.isFinite(p.volume) ? Math.max(0, Math.min(1, p.volume)) : 0.65,
      muted: Boolean(p.muted),
      paused: Boolean(p.paused),
      shuffle: Boolean(p.shuffle),
      repeat: Boolean(p.repeat),
      favorites: Array.isArray(p.favorites) ? p.favorites.slice(0, 40) : [],
      recent: Array.isArray(p.recent) ? p.recent.slice(0, 12) : []
    };
  } catch {
    return { ...DEFAULT_RADIO_PREFS };
  }
}

export function saveRadioPrefs(prefs) {
  try {
    CrazyGamesSDK.setItem(RADIO_STORAGE_KEY, JSON.stringify(prefs));
  } catch { /* ignore */ }
}

/**
 * Context helper — strictly stays inside the 3 Indian stations and never
 * interrupts a car switch or already-playing track.
 */
export function pickStationForContext(ctx = {}) {
  if (ctx.missionType === 'drift') return 0; // Punjabi Beats
  if (ctx.missionType === 'explorer' || ctx.timeKey === 'sunset') return 1; // Bollywood Hits
  if (ctx.timeKey === 'night' || ctx.missionType === 'traffic') return 2; // Haryanvi Swag
  return 0; // Punjabi Beats default
}

/**
 * Premium Car Infotainment Radio Engine:
 * - Strictly 3 stations: Punjabi Beats, Bollywood Hits, Haryanvi Swag
 * - 12 original royalty-free procedural tracks (zero copyrighted files)
 * - Supports importing user's own legally licensed audio files per station
 * - Shuffle, repeat, favourites, recently played, live progress bar
 * - Smooth cross-fade transitions & independent speed + dialogue ducking
 * - Never restarts on car switches or mission restarts
 */
export class PalmRadioEngine {
  constructor() {
    this.prefs = loadRadioPrefs();
    this.ctx = null;
    this.musicGain = null;
    this.noiseBuffer = null;
    this.isPlaying = false;
    this.step = 0;
    this.elapsedSec = 0;
    this.nextNoteTime = 0;
    this.schedulerTimer = null;
    this.progressTimer = null;
    this.speedDuckFactor = 1.0;
    this.dialogueDuckFactor = 1.0;
    this.fadeFactor = 1.0;
    this.listeners = [];
    this.speedRatio = 0;

    // Session-scoped licensed tracks added by the player per station id
    this.customTracksByStation = {
      punjabi: [],
      bollywood: [],
      haryanvi: []
    };
    this.customAudio = null;
    this.customSourceNode = null;
    this.activeCustomId = null;
    this._recordRecent();
  }

  getStation() {
    return RADIO_STATIONS[this.prefs.stationIdx % RADIO_STATIONS.length] || RADIO_STATIONS[0];
  }

  getPlaylist(stationIdx = this.prefs.stationIdx) {
    const st = RADIO_STATIONS[stationIdx % RADIO_STATIONS.length] || RADIO_STATIONS[0];
    const extras = this.customTracksByStation[st.id] || [];
    return [...st.tracks, ...extras];
  }

  getTrack() {
    const list = this.getPlaylist();
    const idx = Math.max(0, Math.min(list.length - 1, this.prefs.trackIdx));
    return list[idx] || list[0];
  }

  getProgress() {
    const tr = this.getTrack();
    if (tr?.isCustom && this.customAudio && Number.isFinite(this.customAudio.duration) && this.customAudio.duration > 0) {
      return {
        current: this.customAudio.currentTime || 0,
        duration: this.customAudio.duration,
        pct: Math.min(100, ((this.customAudio.currentTime || 0) / this.customAudio.duration) * 100)
      };
    }
    const dur = tr?.durationSec || 120;
    const cur = this.elapsedSec % dur;
    return {
      current: cur,
      duration: dur,
      pct: Math.min(100, (cur / dur) * 100)
    };
  }

  isFavorite(trackId = this.getTrack()?.id) {
    return Boolean(trackId && this.prefs.favorites.includes(trackId));
  }

  onChange(cb) {
    this.listeners.push(cb);
  }

  _emit() {
    const st = this.getStation();
    const tr = this.getTrack();
    const prog = this.getProgress();
    const info = {
      station: st,
      track: tr,
      stationIdx: this.prefs.stationIdx,
      trackIdx: this.prefs.trackIdx,
      volume: this.prefs.volume,
      muted: this.prefs.muted,
      paused: this.prefs.paused,
      shuffle: this.prefs.shuffle,
      repeat: this.prefs.repeat,
      favorites: [...this.prefs.favorites],
      recent: [...this.prefs.recent],
      isFavorite: this.isFavorite(tr?.id),
      progress: prog,
      playlist: this.getPlaylist(),
      customCount: Object.values(this.customTracksByStation).reduce((a, b) => a + b.length, 0),
      active: this.isPlaying && !this.prefs.paused && !this.prefs.muted
    };
    for (const cb of this.listeners) cb(info);
  }

  _recordRecent() {
    const st = this.getStation();
    const tr = this.getTrack();
    if (!tr) return;
    const entry = {
      id: tr.id,
      title: tr.title,
      artist: tr.artist,
      stationIdx: this.prefs.stationIdx,
      stationName: st.name,
      trackIdx: this.prefs.trackIdx
    };
    this.prefs.recent = [entry, ...this.prefs.recent.filter((r) => r.id !== tr.id)].slice(0, 8);
  }

  attach(audioCtx, destination, noiseBuffer) {
    if (!audioCtx || !destination) return;
    if (this.ctx === audioCtx && this.musicGain) return;
    this.ctx = audioCtx;
    this.noiseBuffer = noiseBuffer;
    this.musicGain = audioCtx.createGain();
    this.musicGain.connect(destination);
    if (this.customAudio && !this.customSourceNode && typeof audioCtx.createMediaElementSource === 'function') {
      try {
        this.customSourceNode = audioCtx.createMediaElementSource(this.customAudio);
        this.customSourceNode.connect(this.musicGain);
      } catch { /* ignore */ }
    }
    this._applyGain();
  }

  _applyGain() {
    if (!this.musicGain || !this.ctx) return;
    const target = (this.prefs.muted || this.prefs.paused || !this.isPlaying)
      ? 0
      : this.prefs.volume * 0.45 * this.speedDuckFactor * this.dialogueDuckFactor * this.fadeFactor;
    this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.06);
  }

  _smoothCrossfade(fn) {
    this.fadeFactor = 0.08;
    this._applyGain();
    fn();
    setTimeout(() => {
      this.fadeFactor = 1.0;
      this._applyGain();
    }, 110);
  }

  setDucking(active) {
    this.speedDuckFactor = active ? 0.72 : 1.0;
    this._applyGain();
  }

  setDialogueDucking(active) {
    this.dialogueDuckFactor = active ? 0.28 : 1.0;
    this._applyGain();
  }

  setSpeedRatio(ratio = 0) {
    this.speedRatio = Math.max(0, Math.min(1, ratio));
  }

  setVolume(vol) {
    this.prefs.volume = Math.max(0, Math.min(1, Number(vol) || 0));
    if (this.prefs.volume > 0 && this.prefs.muted) this.prefs.muted = false;
    saveRadioPrefs(this.prefs);
    this._applyGain();
    this._emit();
  }

  setEnabled(on) {
    this.prefs.muted = !on;
    saveRadioPrefs(this.prefs);
    this._applyGain();
    this._syncAudioElement();
    if (on && this.isPlaying && this.ctx && !this.schedulerTimer && !this.getTrack()?.isCustom) {
      this.start();
    }
    this._emit();
  }

  toggleMute() {
    this.setEnabled(this.prefs.muted);
  }

  togglePause() {
    this.prefs.paused = !this.prefs.paused;
    saveRadioPrefs(this.prefs);
    this._applyGain();
    this._syncAudioElement();
    if (!this.prefs.paused && this.ctx && !this.schedulerTimer && !this.getTrack()?.isCustom) {
      this.start();
    }
    this._emit();
  }

  toggleShuffle() {
    this.prefs.shuffle = !this.prefs.shuffle;
    saveRadioPrefs(this.prefs);
    this._emit();
  }

  toggleRepeat() {
    this.prefs.repeat = !this.prefs.repeat;
    saveRadioPrefs(this.prefs);
    this._emit();
  }

  toggleFavorite(trackId = this.getTrack()?.id) {
    if (!trackId) return;
    if (this.prefs.favorites.includes(trackId)) {
      this.prefs.favorites = this.prefs.favorites.filter((id) => id !== trackId);
    } else {
      this.prefs.favorites = [trackId, ...this.prefs.favorites].slice(0, 40);
    }
    saveRadioPrefs(this.prefs);
    this._emit();
  }

  setStation(idx, trackIdx = 0) {
    const nextSt = ((idx % RADIO_STATIONS.length) + RADIO_STATIONS.length) % RADIO_STATIONS.length;
    const changedStation = nextSt !== this.prefs.stationIdx;
    const list = this.getPlaylist(nextSt);
    const nextTr = ((trackIdx % list.length) + list.length) % list.length;
    if (!changedStation && nextTr === this.prefs.trackIdx) return;

    this._smoothCrossfade(() => {
      this.prefs.stationIdx = nextSt;
      this.prefs.trackIdx = nextTr;
      this.step = 0;
      this.elapsedSec = 0;
      this._recordRecent();
      this._syncAudioElement(true);
    });
    saveRadioPrefs(this.prefs);
    this._emit();
  }

  selectTrack(trackIdx) {
    this.setStation(this.prefs.stationIdx, trackIdx);
  }

  nextTrack(fromEnded = false) {
    const list = this.getPlaylist();
    if (list.length <= 1) {
      this.elapsedSec = 0;
      if (this.customAudio) this.customAudio.currentTime = 0;
      this._emit();
      return;
    }
    if (fromEnded && this.prefs.repeat) {
      this.elapsedSec = 0;
      this.step = 0;
      if (this.customAudio) this.customAudio.currentTime = 0;
      this._syncAudioElement();
      this._emit();
      return;
    }
    let next = (this.prefs.trackIdx + 1) % list.length;
    if (this.prefs.shuffle && list.length > 1) {
      next = Math.floor(Math.random() * list.length);
      if (next === this.prefs.trackIdx) next = (next + 1) % list.length;
    }
    this.setStation(this.prefs.stationIdx, next);
  }

  prevTrack() {
    const list = this.getPlaylist();
    const prev = (this.prefs.trackIdx - 1 + list.length) % list.length;
    this.setStation(this.prefs.stationIdx, prev);
  }

  nextStation() {
    this.setStation(this.prefs.stationIdx + 1, 0);
  }

  prevStation() {
    this.setStation(this.prefs.stationIdx - 1, 0);
  }

  seek(pct01) {
    const clamped = Math.max(0, Math.min(1, Number(pct01) || 0));
    const tr = this.getTrack();
    if (tr?.isCustom && this.customAudio && Number.isFinite(this.customAudio.duration) && this.customAudio.duration > 0) {
      this.customAudio.currentTime = this.customAudio.duration * clamped;
    } else {
      this.elapsedSec = (tr?.durationSec || 120) * clamped;
    }
    this._emit();
  }

  /**
   * Preserves the active station and track smoothly during car or mission switches
   * (never restarts music!).
   */
  applyContext() {
    // Intentionally keeps current Indian radio station/track playing uninterrupted!
  }

  /**
   * Imports a user-supplied legally licensed audio file into the active (or specified)
   * Indian station. Never downloads copyrighted music.
   */
  async addLicensedTrack(file, stationIdx = this.prefs.stationIdx, meta = {}) {
    if (!file || typeof URL === 'undefined' || typeof Audio === 'undefined') return null;
    const sIdx = ((stationIdx % RADIO_STATIONS.length) + RADIO_STATIONS.length) % RADIO_STATIONS.length;
    const st = RADIO_STATIONS[sIdx];
    const url = URL.createObjectURL(file);
    const id = `custom_${st.id}_${Date.now()}_${Math.floor(Math.random() * 999)}`;
    const cleanTitle = (meta.title || String(file.name || 'Licensed Track').replace(/\.[^.]+$/, '')).slice(0, 40);
    const track = {
      id,
      title: cleanTitle,
      artist: (meta.artist || 'Your Licensed Audio').slice(0, 40),
      isCustom: true,
      url,
      durationSec: 180
    };
    this.customTracksByStation[st.id].push(track);
    const newIdx = this.getPlaylist(sIdx).length - 1;
    this.prefs.paused = false;
    this.prefs.muted = false;
    this.isPlaying = true;
    this.setStation(sIdx, newIdx);
    return track;
  }

  _syncAudioElement(restart = false) {
    const tr = this.getTrack();
    if (!tr?.isCustom) {
      if (this.customAudio) {
        try { this.customAudio.pause(); } catch { /* ignore */ }
      }
      return;
    }
    if (typeof Audio === 'undefined') return;
    if (!this.customAudio) {
      this.customAudio = new Audio();
      this.customAudio.preload = 'auto';
      this.customAudio.addEventListener('ended', () => this.nextTrack(true));
    }
    if (this.activeCustomId !== tr.id || restart) {
      this.activeCustomId = tr.id;
      this.customAudio.src = tr.url;
      this.customAudio.currentTime = 0;
    }
    if (this.ctx && this.musicGain && !this.customSourceNode && typeof this.ctx.createMediaElementSource === 'function') {
      try {
        this.customSourceNode = this.ctx.createMediaElementSource(this.customAudio);
        this.customSourceNode.connect(this.musicGain);
      } catch { /* ignore */ }
    }
    if (this.isPlaying && !this.prefs.paused && !this.prefs.muted) {
      const p = this.customAudio.play();
      if (p && typeof p.catch === 'function') p.catch(() => { /* wait for user gesture */ });
    } else {
      try { this.customAudio.pause(); } catch { /* ignore */ }
    }
  }

  start() {
    this.isPlaying = true;
    this._applyGain();
    this._syncAudioElement();
    if (!this.progressTimer && typeof setInterval !== 'undefined') {
      this.progressTimer = setInterval(() => {
        if (!this.isPlaying || this.prefs.paused || this.prefs.muted) return;
        const tr = this.getTrack();
        if (!tr?.isCustom) {
          this.elapsedSec += 0.5;
          if (this.elapsedSec >= (tr?.durationSec || 120)) {
            this.nextTrack(true);
            return;
          }
        }
        this._emit();
      }, 500);
    }
    if (this.ctx && this.musicGain && !this.schedulerTimer) {
      this.nextNoteTime = Math.max(this.ctx.currentTime + 0.04, this.nextNoteTime);
      this.schedulerTimer = setInterval(() => this._schedule(), 35);
    }
    this._emit();
  }

  stop() {
    this.isPlaying = false;
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.progressTimer) {
      clearInterval(this.progressTimer);
      this.progressTimer = null;
    }
    if (this.customAudio) {
      try { this.customAudio.pause(); } catch { /* ignore */ }
    }
    this._applyGain();
    this._emit();
  }

  _schedule() {
    const tr = this.getTrack();
    if (!this.ctx || !this.musicGain || this.prefs.paused || this.prefs.muted || !this.isPlaying || tr?.isCustom) {
      if (this.ctx) this.nextNoteTime = this.ctx.currentTime + 0.05;
      return;
    }
    const lookahead = 0.14;
    while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
      const sixteenth = 60 / (tr.bpm || 104) / 4;
      this._playStep(tr, this.step, this.nextNoteTime, sixteenth);
      this.nextNoteTime += sixteenth;
      this.step = (this.step + 1) % 64;
    }
  }

  _playStep(tr, step, time, sixteenth) {
    const bar = Math.floor(step / 16) % tr.chords.length;
    const beat = step % 16;
    const bassFreq = tr.bass[bar];
    const chord = tr.chords[bar];
    const leadFreq = tr.lead[beat];

    if (tr.style === 'punjabi') {
      // Energetic Dhol + Tumbi driving groove
      if (beat === 0 || beat === 3 || beat === 6 || beat === 8 || beat === 11 || beat === 14) {
        const heavy = beat === 0 || beat === 8;
        this._dholLow(time, heavy ? 0.44 : 0.28, heavy ? 115 : 138);
      }
      if (beat === 2 || beat === 4 || beat === 7 || beat === 10 || beat === 12 || beat === 15) {
        this._dholHigh(time, (beat === 4 || beat === 12) ? 0.22 : 0.12);
      }
      if (beat % 2 === 1) this._hat(time, 0.04, 0.04);
      if (beat === 0 || beat === 6 || beat === 8 || beat === 14) {
        this._tone(time, bassFreq, sixteenth * 2.4, 'triangle', 0.25, 250 + this.speedRatio * 240);
      }
      if (beat === 0) {
        chord.forEach((f) => this._tone(time, f, sixteenth * 15.0, 'sawtooth', 0.036, 760 + this.speedRatio * 420));
      }
      if (leadFreq > 0) this._tumbiPluck(time, leadFreq, sixteenth * 1.45, 0.09);
      return;
    }

    if (tr.style === 'bollywood') {
      // Catchy Tabla/Dholki + lush cinematic road-trip strings
      if (beat === 0 || beat === 6 || beat === 8) {
        this._dholLow(time, beat === 0 ? 0.34 : 0.22, 130);
      }
      if (beat === 3 || beat === 4 || beat === 10 || beat === 12 || beat === 14) {
        this._dholHigh(time, (beat === 4 || beat === 12) ? 0.18 : 0.10);
      }
      if (beat % 2 === 0) this._hat(time, 0.036, 0.038);
      if (beat === 0 || beat === 8) {
        this._tone(time, bassFreq, sixteenth * 6.5, 'sine', 0.24, 240);
      }
      if (beat === 0) {
        chord.forEach((f) => this._tone(time, f, sixteenth * 15.4, 'triangle', 0.052, 920 + this.speedRatio * 420));
      }
      if (leadFreq > 0) {
        this._tone(time, leadFreq, sixteenth * 2.1, 'triangle', 0.068, 1650 + this.speedRatio * 750);
      }
      return;
    }

    // Haryanvi Swag: Heavy desi sub-bass + sharp dholak claps + brass riff
    if (beat === 0 || beat === 5 || beat === 8 || beat === 14) {
      this._dholLow(time, beat === 0 ? 0.50 : 0.34, 98);
    }
    if (beat === 4 || beat === 12) {
      this._dholHigh(time, 0.25);
      this._snare(time, 0.14);
    }
    if (beat % 2 === 0 || beat === 15) this._hat(time, 0.032, 0.045);
    if (beat === 0 || beat === 3 || beat === 8 || beat === 11) {
      this._tone(time, bassFreq, sixteenth * 2.6, 'sawtooth', 0.26, 220 + this.speedRatio * 260);
    }
    if (beat === 0) {
      chord.forEach((f) => this._tone(time, f, sixteenth * 14.5, 'sawtooth', 0.03, 620));
    }
    if (leadFreq > 0) {
      this._tumbiPluck(time, leadFreq, sixteenth * 1.9, 0.095);
    }
  }

  _dholLow(time, vol, startFreq = 115) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, time);
    osc.frequency.exponentialRampToValueAtTime(46, time + 0.14);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.28);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.30);
  }

  _dholHigh(time, vol) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(360, time);
    osc.frequency.exponentialRampToValueAtTime(195, time + 0.07);
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.12);
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2100, time);
      bp.Q.value = 1.4;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(vol * 0.65, time);
      ng.gain.exponentialRampToValueAtTime(0.0001, time + 0.07);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.musicGain);
      src.start(time);
      src.stop(time + 0.08);
    }
  }

  _tumbiPluck(time, freq, dur, vol) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq * 1.01, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.03);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(Math.min(2800, freq * 2.5 + this.speedRatio * 600), time);
    filter.Q.value = 1.9;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(0.06, dur));
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.04);
  }

  _tone(time, freq, dur, type, vol, cutoff = 1200) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(0.04, dur));
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  _snare(time, vol) {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1450, time);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.12);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    src.start(time);
    src.stop(time + 0.14);
  }

  _hat(time, dur, vol) {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6800, time);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    src.start(time);
    src.stop(time + dur + 0.02);
  }
}

export const PalmRadio = new PalmRadioEngine();
