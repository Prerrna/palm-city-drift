import { CrazyGamesSDK } from './CrazyGamesSDK.js';

export const RADIO_STORAGE_KEY = 'palm_radio_v1';

/**
 * 100% original, royalty-free procedural instrumental radio stations.
 * Gapless sample-accurate Web Audio lookahead scheduling (0 external files, 0 extra MB).
 */
export const RADIO_STATIONS = [
  {
    id: 'synthwave',
    name: 'SEA LINK FM',
    track: 'Coastal Mirage',
    genre: 'SYNTHWAVE',
    bpm: 108,
    accent: '#38bdf8',
    chords: [
      [220.0, 261.63, 329.63], // Am
      [174.61, 220.0, 261.63], // F
      [261.63, 329.63, 392.0], // C
      [196.0, 246.94, 293.66]  // G
    ],
    bass: [55.0, 43.65, 65.41, 49.0],
    lead: [440, 0, 523.25, 0, 659.25, 0, 587.33, 523.25, 440, 0, 392, 0, 440, 0, 523.25, 0]
  },
  {
    id: 'chill',
    name: 'PALM CHILL',
    track: 'Breeze Over Worli',
    genre: 'CHILL ELECTRONIC',
    bpm: 84,
    accent: '#34d399',
    chords: [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [130.81, 164.81, 196.0, 246.94]  // Cmaj7
    ],
    bass: [43.65, 41.2, 36.71, 32.7],
    lead: [523.25, 0, 0, 493.88, 0, 440, 0, 0, 392, 0, 0, 440, 0, 0, 329.63, 0]
  },
  {
    id: 'deep_house',
    name: 'MIDNIGHT BAY',
    track: 'Velvet Tide',
    genre: 'DEEP HOUSE',
    bpm: 120,
    accent: '#a78bfa',
    chords: [
      [146.83, 174.61, 220.0, 261.63, 329.63], // Dm9
      [233.08, 293.66, 349.23, 440.0],         // Bbmaj7
      [196.0, 233.08, 293.66, 349.23],         // Gm7
      [220.0, 277.18, 329.63, 392.0]           // A7
    ],
    bass: [73.42, 58.27, 49.0, 55.0],
    lead: [0, 0, 349.23, 0, 0, 0, 392.0, 0, 440.0, 0, 0, 392.0, 0, 349.23, 0, 0]
  },
  {
    id: 'cinematic',
    name: 'HORIZON DRIVE',
    track: 'Monsoon Skyline',
    genre: 'CINEMATIC ELECTRONIC',
    bpm: 96,
    accent: '#f5c84c',
    chords: [
      [130.81, 155.56, 196.0, 261.63], // Cm
      [103.83, 130.81, 155.56, 207.65], // Ab
      [155.56, 196.0, 233.08, 311.13], // Eb
      [116.54, 146.83, 174.61, 233.08] // Bb
    ],
    bass: [65.41, 51.91, 77.78, 58.27],
    lead: [261.63, 311.13, 392.0, 523.25, 392.0, 311.13, 261.63, 0, 207.65, 261.63, 311.13, 392.0, 466.16, 0, 392.0, 0]
  },
  {
    id: 'racing',
    name: 'APEX PULSE',
    track: 'Redline Rush',
    genre: 'ENERGETIC RACING',
    bpm: 132,
    accent: '#fb7185',
    chords: [
      [164.81, 196.0, 246.94], // Em
      [130.81, 164.81, 196.0], // C
      [146.83, 185.0, 220.0],  // D
      [123.47, 146.83, 185.0]  // Bm
    ],
    bass: [82.41, 65.41, 73.42, 61.74],
    lead: [659.25, 0, 659.25, 783.99, 659.25, 0, 587.33, 659.25, 783.99, 0, 739.99, 0, 659.25, 587.33, 493.88, 0]
  }
];

export const DEFAULT_RADIO_PREFS = {
  stationIdx: 0,
  volume: 0.65,
  muted: false,
  paused: false,
  autoMode: true
};

export function loadRadioPrefs() {
  try {
    const raw = CrazyGamesSDK.getItem(RADIO_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_RADIO_PREFS };
    const p = JSON.parse(raw);
    return {
      stationIdx: clampInt(p.stationIdx, 0, RADIO_STATIONS.length - 1, DEFAULT_RADIO_PREFS.stationIdx),
      volume: typeof p.volume === 'number' && Number.isFinite(p.volume) ? Math.max(0, Math.min(1, p.volume)) : DEFAULT_RADIO_PREFS.volume,
      muted: Boolean(p.muted),
      paused: Boolean(p.paused),
      autoMode: typeof p.autoMode === 'boolean' ? p.autoMode : DEFAULT_RADIO_PREFS.autoMode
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

function clampInt(v, lo, hi, fallback) {
  return Number.isInteger(v) ? Math.max(lo, Math.min(hi, v)) : fallback;
}

/**
 * Picks the best radio station automatically for the current driving context.
 */
export function pickStationForContext(ctx = {}) {
  if (ctx.phase === 'menu' || ctx.phase === 'garage') return 1; // Palm Chill
  if (ctx.missionType === 'explorer') return 1; // Chill Electronic
  if (ctx.missionType === 'time_attack' || ctx.missionType === 'championship') return 3; // Cinematic Electronic
  if (ctx.missionType === 'drift') return 0; // Synthwave
  if (ctx.timeKey === 'night' || ctx.missionType === 'traffic') return 2; // Deep House
  if (ctx.mode === 'race' || ctx.missionType === 'race') return 4; // Energetic Racing
  return 0; // Synthwave default
}

/**
 * Sample-accurate gapless Web Audio radio scheduler with dedicated music bus
 * and gentle auto-ducking so engine, tires, horns, and SFX always stay clear.
 */
export class PalmRadioEngine {
  constructor() {
    this.prefs = loadRadioPrefs();
    this.ctx = null;
    this.musicGain = null;
    this.noiseBuffer = null;
    this.isPlaying = false;
    this.step = 0;
    this.nextNoteTime = 0;
    this.schedulerTimer = null;
    this.duckFactor = 1.0;
    this.listeners = [];
    this.speedRatio = 0;
  }

  getStation() {
    return RADIO_STATIONS[this.prefs.stationIdx % RADIO_STATIONS.length] || RADIO_STATIONS[0];
  }

  onChange(cb) {
    this.listeners.push(cb);
  }

  _emit() {
    const info = { station: this.getStation(), ...this.prefs, active: this.isPlaying && !this.prefs.paused };
    for (const cb of this.listeners) cb(info);
  }

  attach(audioCtx, destination, noiseBuffer) {
    if (!audioCtx || !destination) return;
    if (this.ctx === audioCtx && this.musicGain) return;
    this.ctx = audioCtx;
    this.noiseBuffer = noiseBuffer;
    this.musicGain = audioCtx.createGain();
    this.musicGain.connect(destination);
    this._applyGain();
  }

  _applyGain() {
    if (!this.musicGain || !this.ctx) return;
    // Balanced headroom (max ~0.42 on the master bus) so engine/tires/horns stay crisp above music!
    const target = (this.prefs.muted || this.prefs.paused || !this.isPlaying)
      ? 0
      : this.prefs.volume * 0.42 * this.duckFactor;
    this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.045);
  }

  setDucking(active) {
    this.duckFactor = active ? 0.68 : 1.0;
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

  toggleMute() {
    this.prefs.muted = !this.prefs.muted;
    saveRadioPrefs(this.prefs);
    this._applyGain();
    this._emit();
  }

  togglePause() {
    this.prefs.paused = !this.prefs.paused;
    saveRadioPrefs(this.prefs);
    this._applyGain();
    if (!this.prefs.paused && this.ctx && !this.schedulerTimer) {
      this.start();
    }
    this._emit();
  }

  setAutoMode(on) {
    this.prefs.autoMode = Boolean(on);
    saveRadioPrefs(this.prefs);
    this._emit();
  }

  setStation(idx, fromAuto = false) {
    const next = ((idx % RADIO_STATIONS.length) + RADIO_STATIONS.length) % RADIO_STATIONS.length;
    if (next === this.prefs.stationIdx && fromAuto) return;
    this.prefs.stationIdx = next;
    if (!fromAuto) this.prefs.autoMode = false;
    this.step = 0; // crisp transition right on bar 1
    saveRadioPrefs(this.prefs);
    this._emit();
  }

  nextStation() {
    this.setStation(this.prefs.stationIdx + 1, false);
  }

  prevStation() {
    this.setStation(this.prefs.stationIdx - 1, false);
  }

  applyContext(ctx = {}) {
    if (!this.prefs.autoMode) return;
    const idx = pickStationForContext(ctx);
    if (idx !== this.prefs.stationIdx) {
      this.setStation(idx, true);
    }
  }

  start() {
    this.isPlaying = true;
    this._applyGain();
    if (!this.ctx || !this.musicGain || this.schedulerTimer) {
      this._emit();
      return;
    }
    this.nextNoteTime = Math.max(this.ctx.currentTime + 0.04, this.nextNoteTime);
    // Lookahead scheduler guarantees gapless, rock-solid looping without setInterval drift
    this.schedulerTimer = setInterval(() => this._schedule(), 35);
    this._emit();
  }

  stop() {
    this.isPlaying = false;
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this._applyGain();
    this._emit();
  }

  _schedule() {
    if (!this.ctx || !this.musicGain || this.prefs.paused || this.prefs.muted || !this.isPlaying) {
      if (this.ctx) this.nextNoteTime = this.ctx.currentTime + 0.05;
      return;
    }
    const lookahead = 0.14;
    while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
      const st = this.getStation();
      const sixteenth = 60 / st.bpm / 4;
      this._playStep(st, this.step, this.nextNoteTime, sixteenth);
      this.nextNoteTime += sixteenth;
      this.step = (this.step + 1) % 64;
    }
  }

  _playStep(st, step, time, sixteenth) {
    const bar = Math.floor(step / 16) % st.chords.length;
    const beat = step % 16;
    const bassFreq = st.bass[bar];
    const chord = st.chords[bar];
    const leadFreq = st.lead[beat];

    // 1. Kick drum (distinct groove per genre!)
    const isKick = st.id === 'deep_house' || st.id === 'racing'
      ? (beat % 4 === 0)
      : st.id === 'synthwave'
        ? (beat === 0 || beat === 4 || beat === 8 || beat === 12)
        : st.id === 'cinematic'
          ? (beat === 0 || beat === 6 || beat === 8)
          : (beat === 0 || beat === 10);
    if (isKick) {
      this._kick(time, st.id === 'chill' ? 0.24 : st.id === 'racing' ? 0.44 : 0.36);
    }

    // 2. Snare / Clap
    const isSnare = (st.id === 'synthwave' || st.id === 'racing' || st.id === 'deep_house')
      ? (beat === 4 || beat === 12)
      : (beat === 12);
    if (isSnare) {
      this._snare(time, st.id === 'chill' ? 0.09 : 0.17);
    }

    // 3. Hi-hat groove
    const isHat = st.id === 'deep_house'
      ? (beat % 4 === 2)
      : st.id === 'racing'
        ? (beat % 2 === 0 || beat === 15)
        : st.id === 'synthwave'
          ? (beat % 2 === 0)
          : (beat % 4 === 2);
    if (isHat) {
      this._hat(time, st.id === 'deep_house' && beat % 4 === 2 ? 0.11 : 0.035, st.id === 'chill' ? 0.035 : 0.06);
    }

    // 4. Rolling Bassline
    if (st.id === 'synthwave' || st.id === 'racing') {
      if (beat % 2 === 0) {
        const oct = (beat % 4 === 2 && st.id === 'racing') ? 2.0 : 1.0;
        this._tone(time, bassFreq * oct, sixteenth * 1.7, 'sawtooth', 0.18, 280 + this.speedRatio * 340);
      }
    } else if (st.id === 'deep_house') {
      if (beat === 0 || beat === 3 || beat === 6 || beat === 10 || beat === 14) {
        this._tone(time, bassFreq, sixteenth * 2.1, 'triangle', 0.24, 240);
      }
    } else if (beat === 0 || beat === 8) {
      this._tone(time, bassFreq, sixteenth * 7.5, 'sine', 0.24, 210);
    }

    // 5. Lush Warm Pad / Chords
    if (beat === 0) {
      const padType = st.id === 'chill' ? 'sine' : st.id === 'deep_house' ? 'triangle' : 'sawtooth';
      const padDur = st.id === 'deep_house' ? sixteenth * 3.2 : sixteenth * 15.2;
      const padCut = st.id === 'cinematic' ? 760 : st.id === 'chill' ? 680 : 920 + this.speedRatio * 480;
      const padVol = st.id === 'cinematic' ? 0.055 : st.id === 'chill' ? 0.045 : 0.038;
      chord.forEach((f) => this._tone(time, f, padDur, padType, padVol, padCut));
    } else if (st.id === 'deep_house' && (beat === 6 || beat === 11)) {
      chord.forEach((f) => this._tone(time, f, sixteenth * 2.0, 'triangle', 0.035, 860));
    }

    // 6. Signature Melody / Arpeggio
    if (leadFreq > 0) {
      const wave = st.id === 'chill' ? 'sine' : st.id === 'cinematic' ? 'triangle' : 'sawtooth';
      const vol = st.id === 'chill' ? 0.055 : st.id === 'racing' ? 0.068 : 0.052;
      this._tone(time, leadFreq, sixteenth * (st.id === 'chill' ? 2.6 : 1.8), wave, vol, 1450 + this.speedRatio * 900);
    }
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

  _kick(time, vol) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.24);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.26);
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
