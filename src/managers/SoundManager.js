// Procedural Web Audio synth sound manager — SFX (engine, dual-bank exhaust,
// gear shifts, tire screech, drifting, collisions, braking, horns, UI clicks)
// plus the custom looping PALM CITY DRIFT background music track.

const BGM_SRC = './audio/palm_city_bgm.m4a';
const BGM_VOL_KEY = 'palm_bgm_vol_v1';

class SoundManagerImpl {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engineFilter = null;
    this.engineOsc = null;
    this.engineSub = null;
    this.engineHarm = null;
    this.engineGain = null;
    this.driftSource = null;
    this.driftFilter = null;
    this.driftGain = null;
    this.muted = false;
    this.initialized = false;
    this.currentSpeedRatio = 0;
    this.enginePitchMult = 1.0;
    this.lastGear = 1;
    this.noiseBuffer = null;
    this.bgm = null;
    this.bgmStarted = false;
    this.bgmVolume = this._loadBgmVolume();
    this._bindIOSResume();
  }

  _loadBgmVolume() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(BGM_VOL_KEY) : null;
      const n = Number(raw);
      if (raw !== null && Number.isFinite(n)) return Math.max(0, Math.min(1, n));
    } catch { /* ignore */ }
    return 0.34;
  }

  _ensureBgm() {
    if (this.bgm || typeof Audio === 'undefined') return this.bgm;
    try {
      const a = new Audio(BGM_SRC);
      a.loop = true;
      a.preload = 'auto';
      a.volume = this.muted ? 0 : this.bgmVolume;
      this.bgm = a;
    } catch {
      this.bgm = null;
    }
    return this.bgm;
  }

  startBgm() {
    const a = this._ensureBgm();
    if (!a) return;
    a.volume = this.muted ? 0 : this.bgmVolume;
    if (this.muted) return;
    if (!a.paused) {
      this.bgmStarted = true;
      return;
    }
    const p = a.play();
    if (p && typeof p.then === 'function') {
      p.then(() => { this.bgmStarted = true; }).catch(() => {});
    } else {
      this.bgmStarted = true;
    }
  }

  setMusicVolume(vol = 0.34) {
    this.bgmVolume = Math.max(0, Math.min(1, Number(vol) || 0));
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(BGM_VOL_KEY, String(this.bgmVolume));
    } catch { /* ignore */ }
    if (this.bgm && !this.muted) {
      this.bgm.volume = this.bgmVolume;
    }
  }

  getMusicVolume() {
    return this.bgmVolume;
  }

  // CrazyGames / iOS WebKit fix: resume interrupted/suspended AudioContext & BGM on user gesture
  _bindIOSResume() {
    if (typeof document === 'undefined' || this._resumeBound) return;
    this._resumeBound = true;
    const resumeIfNeeded = () => {
      if (this.ctx && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted')) {
        this.ctx.resume().catch(() => {});
      }
      if (!this.muted && !document.hidden) {
        this.startBgm();
      }
    };
    document.addEventListener('touchend', resumeIfNeeded, { passive: true });
    document.addEventListener('click', resumeIfNeeded, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (!this.bgm) return;
      if (document.hidden) {
        this.bgm.pause();
      } else if (!this.muted && this.bgmStarted) {
        this.startBgm();
      }
    });
  }

  setEnginePitch(mult = 1.0) {
    this.enginePitchMult = Math.max(0.6, Math.min(1.5, mult || 1.0));
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted')) {
        this.ctx.resume().catch(() => {});
      }
      if (!this.muted) this.startBgm();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.72;
      this.master.connect(this.ctx.destination);

      // Shared noise buffer for screech, snare & hi-hat
      const bufferSize = this.ctx.sampleRate * 1.5;
      this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Rich warm sports-car engine synth (dual detuned chorus + deep sub-rumble, zero harsh buzz!)
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 280;
      this.engineFilter.Q.value = 1.8;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 54;
      const oscGain = this.ctx.createGain();
      oscGain.gain.value = 0.28;

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'sawtooth';
      this.engineOsc2.frequency.value = 54.9; // gentle dual-bank exhaust detune
      const osc2Gain = this.ctx.createGain();
      osc2Gain.gain.value = 0.24;

      this.engineSub = this.ctx.createOscillator();
      this.engineSub.type = 'sine';
      this.engineSub.frequency.value = 27;
      const subGain = this.ctx.createGain();
      subGain.gain.value = 0.65;

      this.engineHarm = this.ctx.createOscillator();
      this.engineHarm.type = 'triangle';
      this.engineHarm.frequency.value = 108;
      const harmGain = this.ctx.createGain();
      harmGain.gain.value = 0.14;

      this.engineOsc.connect(oscGain);
      oscGain.connect(this.engineFilter);
      this.engineOsc2.connect(osc2Gain);
      osc2Gain.connect(this.engineFilter);
      this.engineSub.connect(subGain);
      subGain.connect(this.engineFilter);
      this.engineHarm.connect(harmGain);
      harmGain.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.master);
      this.engineOsc.start();
      this.engineOsc2.start();
      this.engineSub.start();
      this.engineHarm.start();

      // Gentle tire screech noise loop
      this.driftSource = this.ctx.createBufferSource();
      this.driftSource.buffer = this.noiseBuffer;
      this.driftSource.loop = true;

      this.driftFilter = this.ctx.createBiquadFilter();
      this.driftFilter.type = 'bandpass';
      this.driftFilter.frequency.value = 1280;
      this.driftFilter.Q.value = 3.2;

      this.driftGain = this.ctx.createGain();
      this.driftGain.gain.value = 0;

      this.driftSource.connect(this.driftFilter);
      this.driftFilter.connect(this.driftGain);
      this.driftGain.connect(this.master);
      this.driftSource.start();

      // Real-world aerodynamic wind-rush loop (sweeps smoothly above 90 KM/H!)
      this.windSource = this.ctx.createBufferSource();
      this.windSource.buffer = this.noiseBuffer;
      this.windSource.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'lowpass';
      this.windFilter.frequency.value = 320;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      this.windSource.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.master);
      this.windSource.start();

      this.initialized = true;
      if (!this.muted) this.startBgm();
    } catch {
      // Web Audio blocked or unavailable
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.master && this.ctx) {
      if (!this.muted && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.03);
    }
    if (this.bgm) {
      if (this.muted) {
        this.bgm.volume = 0;
        this.bgm.pause();
      } else {
        this.bgm.volume = this.bgmVolume;
        this.startBgm();
      }
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  getGearFromRatio(ratio) {
    const clamped = Math.max(0, Math.min(1.35, ratio));
    return Math.min(6, Math.max(1, Math.floor(clamped * 4.5) + 1));
  }

  updateContinuous(speedRatio, isDrifting, isBoosting) {
    this.currentSpeedRatio = Math.max(0, Math.min(1, speedRatio || 0));
    this.currentSpeedRatio = Math.max(0, Math.min(1.5, speedRatio));
    if (!this.initialized || !this.ctx) return;
    if (this.ctx.state === 'suspended' && !this.muted) {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const r = this.currentSpeedRatio;
    const gear = this.getGearFromRatio(r);

    // Realistic smooth dual-bank engine RPM across virtual gears
    const gearSpan = 1 / 4.5;
    const gearProg = Math.min(1, ((r - (gear - 1) * gearSpan) / gearSpan));
    const rpmPitch = (48 + gear * 11 + gearProg * 58 + (isBoosting ? 28 : 0)) * (this.enginePitchMult || 1.0);

    // Subtle soft upshift pop
    if (gear > this.lastGear && r > 0.34) {
      this.playBackfire();
    }
    this.lastGear = gear;

    this.engineOsc.frequency.setTargetAtTime(rpmPitch, now, 0.055);
    if (this.engineOsc2) this.engineOsc2.frequency.setTargetAtTime(rpmPitch * 1.014, now, 0.055);
    this.engineSub.frequency.setTargetAtTime(rpmPitch * 0.5, now, 0.055);
    this.engineHarm.frequency.setTargetAtTime(rpmPitch * 2.0, now, 0.055);
    this.engineFilter.frequency.setTargetAtTime(240 + r * 540 + (isBoosting ? 360 : 0), now, 0.07);
    this.engineGain.gain.setTargetAtTime(0.08 + r * 0.14 + (isBoosting ? 0.06 : 0), now, 0.07);

    const driftVol = isDrifting && r > 0.24 ? Math.min(0.14, r * 0.12) : 0;
    this.driftGain.gain.setTargetAtTime(driftVol, now, 0.05);
    if (driftVol > 0) {
      this.driftFilter.frequency.setTargetAtTime(1060 + r * 420, now, 0.06);
    }

    // Subtle real aerodynamic wind roar rushing past cabin windows at high speed
    if (this.windGain && this.windFilter) {
      const windLevel = r > 0.28 ? Math.min(0.13, (r - 0.28) * 0.16 + (isBoosting ? 0.04 : 0)) : 0;
      this.windGain.gain.setTargetAtTime(windLevel, now, 0.08);
      this.windFilter.frequency.setTargetAtTime(260 + r * 920 + (isBoosting ? 340 : 0), now, 0.08);
    }
  }

  silenceContinuous() {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(0, now, 0.08);
    this.driftGain.gain.setTargetAtTime(0, now, 0.08);
    if (this.windGain) this.windGain.gain.setTargetAtTime(0, now, 0.08);
  }

  playTone(freq, duration = 0.16, type = 'sine', volume = 0.2, slideTo = null, filterFreq = null) {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    if (filterFreq) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(filterFreq, now);
      osc.connect(f);
      f.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNoiseBurst(duration = 0.08, centerFreq = 2200, volume = 0.08) {
    if (!this.initialized || !this.ctx || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = centerFreq;
    filter.Q.value = 1.6;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now, Math.random() * 0.5, duration + 0.02);
  }

  playCountdown(go = false) {
    if (go) {
      this.playTone(880, 0.34, 'sawtooth', 0.16, 1320, 2600);
      this.playTone(440, 0.38, 'triangle', 0.22);
      this.playTone(110, 0.3, 'sine', 0.25, 55);
    } else {
      this.playTone(440, 0.15, 'triangle', 0.19);
    }
  }

  playBoost() {
    this.playTone(140, 0.4, 'sawtooth', 0.16, 620, 2200);
    this.playTone(85, 0.42, 'sine', 0.24, 38);
    this.playNoiseBurst(0.28, 1200, 0.14);
  }

  playBoostPad() {
    this.playTone(540, 0.13, 'triangle', 0.17, 1080);
    setTimeout(() => this.playTone(810, 0.18, 'sine', 0.15, 1620), 55);
  }

  playSectorSplit(faster = true) {
    if (faster) {
      this.playTone(660, 0.09, 'triangle', 0.13);
      setTimeout(() => this.playTone(990, 0.14, 'triangle', 0.14), 60);
    } else {
      this.playTone(420, 0.11, 'triangle', 0.1);
    }
  }

  playBump(intensity = 0.5) {
    const k = Math.max(0.2, Math.min(1.0, intensity));
    const vol = Math.min(0.38, 0.12 + k * 0.26);
    // 1. Deep sub-bass body mass thud
    this.playTone(98, 0.18, 'triangle', vol * 1.1, 26, 420);
    // 2. Mid-range steel crumple crunch
    this.playNoiseBurst(0.14, 480 + k * 420, vol * 0.72);
    // 3. High metallic scrape / bumper rattle on medium-to-hard hits
    if (k > 0.35) {
      this.playNoiseBurst(0.11, 2800 + k * 2000, vol * 0.42);
      setTimeout(() => {
        this.playNoiseBurst(0.08, 1250, vol * 0.28);
      }, 48);
    }
  }

  playNearMiss() {
    this.playTone(720, 0.08, 'sine', 0.12, 1180);
  }

  playLap(isFinal = false) {
    const notes = isFinal ? [523, 659, 784, 1047] : [440, 554, 659];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.22, 'triangle', 0.16), idx * 70);
    });
  }

  playFinish(won = false) {
    const notes = won ? [523, 659, 784, 1047, 1319] : [392, 494, 587, 784];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.36, 'sawtooth', 0.13, null, 2400), idx * 95);
    });
  }

  playClick() {
    this.playTone(680, 0.055, 'triangle', 0.11, 940);
  }

  playBackfire() {
    if (!this.initialized || !this.ctx || this.muted) return;
    this.playNoiseBurst(0.07, 680, 0.11);
    this.playTone(95, 0.06, 'sawtooth', 0.09, 42);
  }

  playSpeedTrap() {
    this.playTone(1040, 0.08, 'sine', 0.16);
    setTimeout(() => this.playTone(1560, 0.14, 'triangle', 0.15), 55);
  }

  playPursuitStart() {
    this.playTone(620, 0.18, 'sawtooth', 0.12, 880, 1800);
    setTimeout(() => this.playTone(880, 0.2, 'sawtooth', 0.12, 620, 1800), 190);
  }

  playSirenBlip(high = true) {
    if (!this.initialized || !this.ctx || this.muted) return;
    const start = high ? 680 : 960;
    const end = high ? 980 : 640;
    this.playTone(start, 0.36, 'triangle', 0.13, end);
  }

  play808(freq, duration = 0.55, volume = 0.28) {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    // Punchy 808 attack drop straight into booming sub fundamental
    osc.frequency.setValueAtTime(freq * 2.1, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq), now + 0.055);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 185;

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  playTrapClap(volume = 0.16) {
    if (!this.initialized || !this.ctx || !this.noiseBuffer || this.muted) return;
    // Layered micro-delayed bursts emulate a real studio hip-hop clap + snare snap
    [0, 12, 24].forEach((delayMs, i) => {
      setTimeout(() => {
        this.playNoiseBurst(i === 2 ? 0.13 : 0.032, i === 2 ? 1950 : 3200, i === 2 ? volume : volume * 0.65);
      }, delayMs);
    });
    this.playTone(188, 0.09, 'triangle', volume * 0.72, 112);
  }

  playHiHat(open = false, volume = 0.055) {
    this.playNoiseBurst(open ? 0.12 : 0.028, open ? 6800 : 8800, volume);
  }
}

export const SoundManager = new SoundManagerImpl();
