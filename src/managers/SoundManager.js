// Procedural Web Audio synth sound manager with speed-reactive synthwave music,
// virtual 6-gear engine resonance, tire screech, and crisp racing SFX.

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
    this.beatTimer = null;
    this.beatStep = 0;
    this.musicActive = false;
    this.currentSpeedRatio = 0;
    this.enginePitchMult = 1.0;
    this.lastGear = 1;
    this.noiseBuffer = null;
    this._bindIOSResume();
  }

  // CrazyGames / iOS WebKit fix: resume interrupted/suspended AudioContext on user gesture
  _bindIOSResume() {
    if (typeof document === 'undefined' || this._resumeBound) return;
    this._resumeBound = true;
    const resumeIfNeeded = () => {
      if (this.ctx && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted')) {
        this.ctx.resume().catch(() => {});
      }
    };
    document.addEventListener('touchend', resumeIfNeeded, { passive: true });
    document.addEventListener('click', resumeIfNeeded, { passive: true });
  }

  setEnginePitch(mult = 1.0) {
    this.enginePitchMult = Math.max(0.6, Math.min(1.5, mult || 1.0));
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted')) {
        this.ctx.resume().catch(() => {});
      }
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
    const vol = Math.min(0.28, 0.08 + intensity * 0.2);
    this.playTone(120, 0.14, 'square', vol, 40, 600);
    this.playNoiseBurst(0.09, 650, vol * 0.55);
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

  startMusic() {
    if (this.musicActive) return;
    this.musicActive = true;
    // Head-nodding 86 BPM Miami / West Coast Rap & 808 Trap instrumental (C minor -> Ab -> Fm -> G)
    const bass808 = [65.41, 51.91, 43.65, 49.0]; // C2, Ab1, F1, G1
    const chords = [
      [261.63, 311.13, 392.0], // Cm
      [207.65, 261.63, 311.13], // Ab
      [174.61, 207.65, 261.63], // Fm
      [196.0, 246.94, 293.66] // G
    ];
    // Iconic laid-back minor piano / Rhodes riff (null = rest for groove pocket!)
    const keysBarA = [
      523.25, null, null, 622.25, null, 587.33, null, null,
      523.25, null, 466.16, null, 392.0, null, null, null
    ];
    const keysBarB = [
      415.3, null, null, 523.25, null, 466.16, null, null,
      392.0, null, 349.23, null, 311.13, null, 392.0, null
    ];
    // High West-Coast style smooth sine whistle accent on bar transitions
    const whistleLead = [null, null, null, null, null, null, null, null, 783.99, null, null, null, 622.25, null, 587.33, null];

    this.beatTimer = setInterval(() => {
      if (!this.initialized || !this.ctx || this.ctx.state !== 'running' || this.muted || !this.musicActive) return;
      const step = this.beatStep % 16;
      const bar = Math.floor((this.beatStep % 64) / 16);
      const isAltBar = bar % 2 === 1;
      const root808 = bass808[bar % bass808.length];

      // 1. Punchy booming 808 kick/bass pattern (classic laid-back trap bounce)
      if (step === 0) {
        this.play808(root808, 0.72, 0.34);
      } else if (step === 6 && !isAltBar) {
        this.play808(root808 * 1.12, 0.42, 0.25);
      } else if (step === 7 && isAltBar) {
        this.play808(root808, 0.4, 0.26);
      } else if (step === 10) {
        this.play808(root808, 0.52, 0.3);
      } else if (step === 14 && isAltBar) {
        this.play808(root808 * 1.19, 0.28, 0.22);
      }

      // 2. Crisp layered clap + snare on beats 2 & 4
      if (step === 4 || step === 12) {
        this.playTrapClap(0.16);
      }

      // 3. Steady trap hi-hats + crisp triplet roll into the turnaround!
      if (step === 14 || step === 15) {
        // Rapid signature trap hi-hat roll
        [0, 58, 116].forEach((ms) => {
          setTimeout(() => this.playHiHat(false, 0.044), ms);
        });
      } else if (step === 8 && isAltBar) {
        this.playHiHat(true, 0.055);
      } else if (step % 2 === 0 || (step === 11 && !isAltBar)) {
        this.playHiHat(false, step % 4 === 0 ? 0.058 : 0.036);
      }

      // 4. Warm moody Rhodes minor chord stabs on beat 1 (soft, low-passed!)
      if (step === 0) {
        const chord = chords[bar % chords.length];
        chord.forEach((freq) => {
          this.playTone(freq, 2.2, 'triangle', 0.032, null, 980);
        });
      }

      // 5. Laid-back minor piano riff
      const riffNote = (isAltBar ? keysBarB : keysBarA)[step];
      if (riffNote) {
        this.playTone(riffNote, 0.42, 'triangle', 0.055, null, 1380 + this.currentSpeedRatio * 750);
      }

      // 6. Subtle West-Coast smooth whistle glide on bar 4
      if (bar === 3) {
        const w = whistleLead[step];
        if (w) this.playTone(w, 0.48, 'sine', 0.028, w * 0.985, 1900);
      }

      this.beatStep++;
    }, 174); // ~86 BPM 16th-note groove (perfect laid-back cruising rap tempo!)
  }

  stopMusic() {
    this.musicActive = false;
    if (this.beatTimer) {
      clearInterval(this.beatTimer);
      this.beatTimer = null;
    }
  }
}

export const SoundManager = new SoundManagerImpl();
