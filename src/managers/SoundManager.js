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
  }

  setEnginePitch(mult = 1.0) {
    this.enginePitchMult = Math.max(0.6, Math.min(1.5, mult || 1.0));
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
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

      // Rich multi-oscillator engine synth
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 420;
      this.engineFilter.Q.value = 3.2;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 60;

      this.engineSub = this.ctx.createOscillator();
      this.engineSub.type = 'triangle';
      this.engineSub.frequency.value = 30;

      this.engineHarm = this.ctx.createOscillator();
      this.engineHarm.type = 'square';
      this.engineHarm.frequency.value = 120;
      const harmGain = this.ctx.createGain();
      harmGain.gain.value = 0.22;

      this.engineOsc.connect(this.engineFilter);
      this.engineSub.connect(this.engineFilter);
      this.engineHarm.connect(harmGain);
      harmGain.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.master);
      this.engineOsc.start();
      this.engineSub.start();
      this.engineHarm.start();

      // Tire screech noise loop
      this.driftSource = this.ctx.createBufferSource();
      this.driftSource.buffer = this.noiseBuffer;
      this.driftSource.loop = true;

      this.driftFilter = this.ctx.createBiquadFilter();
      this.driftFilter.type = 'bandpass';
      this.driftFilter.frequency.value = 1450;
      this.driftFilter.Q.value = 4.6;

      this.driftGain = this.ctx.createGain();
      this.driftGain.gain.value = 0;

      this.driftSource.connect(this.driftFilter);
      this.driftFilter.connect(this.driftGain);
      this.driftGain.connect(this.master);
      this.driftSource.start();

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

    // Sawtooth RPM cycle across virtual gears
    const gearSpan = 1 / 4.5;
    const gearProg = Math.min(1, ((r - (gear - 1) * gearSpan) / gearSpan));
    const rpmPitch = (62 + gear * 14 + gearProg * 84 + (isBoosting ? 46 : 0)) * (this.enginePitchMult || 1.0);

    // Subtle gear-shift exhaust pop / backfire crackle
    if (gear > this.lastGear && r > 0.28) {
      this.playBackfire();
    }
    this.lastGear = gear;

    this.engineOsc.frequency.setTargetAtTime(rpmPitch, now, 0.035);
    this.engineSub.frequency.setTargetAtTime(rpmPitch * 0.5, now, 0.035);
    this.engineHarm.frequency.setTargetAtTime(rpmPitch * 1.5, now, 0.035);
    this.engineFilter.frequency.setTargetAtTime(420 + r * 920 + (isBoosting ? 650 : 0), now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.13 + r * 0.14 + (isBoosting ? 0.08 : 0), now, 0.05);

    const driftVol = isDrifting && r > 0.22 ? Math.min(0.22, r * 0.18) : 0;
    this.driftGain.gain.setTargetAtTime(driftVol, now, 0.04);
    if (driftVol > 0) {
      this.driftFilter.frequency.setTargetAtTime(1180 + r * 640, now, 0.05);
    }
  }

  silenceContinuous() {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(0, now, 0.08);
    this.driftGain.gain.setTargetAtTime(0, now, 0.08);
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

  startMusic() {
    if (this.musicActive) return;
    this.musicActive = true;
    // Driving outrun / synthwave 16-step sequence (A minor -> F -> C -> G feel)
    const bassSeq = [
      55, 55, 110, 55, 55, 55, 110, 55,
      43.65, 43.65, 87.3, 43.65, 49, 49, 98, 49
    ];
    const arpSeq = [
      440, 523.25, 659.25, 523.25, 440, 523.25, 659.25, 783.99,
      349.23, 440, 523.25, 440, 392, 493.88, 587.33, 659.25
    ];

    this.beatTimer = setInterval(() => {
      if (!this.initialized || !this.ctx || this.ctx.state !== 'running' || this.muted || !this.musicActive) return;
      const step = this.beatStep % 16;
      const speedCutoff = 480 + this.currentSpeedRatio * 1400;

      // Driving bassline
      const bNote = bassSeq[step];
      this.playTone(bNote, 0.125, 'sawtooth', 0.15, bNote * 0.99, speedCutoff);

      // Synthwave kick (4-on-the-floor)
      if (step % 4 === 0) {
        this.playTone(138, 0.14, 'sine', 0.26, 38);
      }
      // Crisp snare on 4 & 12
      if (step % 8 === 4) {
        this.playNoiseBurst(0.11, 1850, 0.13);
        this.playTone(190, 0.07, 'triangle', 0.09, 95);
      }
      // Hi-hat ticks on off-beats
      if (step % 2 === 1) {
        this.playNoiseBurst(0.03, 7200, 0.052);
      }
      // Shimmering neon arpeggio opens up as speed climbs
      if (this.currentSpeedRatio > 0.15 || step % 2 === 0) {
        const aNote = arpSeq[step];
        const aVol = 0.055 + Math.min(0.055, this.currentSpeedRatio * 0.05);
        this.playTone(aNote, 0.095, 'triangle', aVol, null, speedCutoff + 1100);
      }

      this.beatStep++;
    }, 125); // ~120 BPM 16th-note pulse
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
