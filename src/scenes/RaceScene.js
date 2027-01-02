import { Car } from '../entities/Car.js';
import { CARS, TRACKS, resolveCarPaint, loadPrefs, savePrefs, formatTime } from '../data/catalog.js';
import { CircuitBuilder } from '../systems/CircuitBuilder.js';
import { TrackRenderer } from '../systems/TrackRenderer.js';
import { ArcadePhysics } from '../systems/ArcadePhysics.js';
import { AIRacerController } from '../systems/AIRacerController.js';
import { ComboScoreSystem } from '../systems/ComboScoreSystem.js';
import { GhostRecordSystem } from '../systems/GhostRecordSystem.js';
import { SaveManager } from '../managers/SaveManager.js';
import { InputManager } from '../managers/InputManager.js';
import { SoundManager } from '../managers/SoundManager.js';

export class RaceScene extends Phaser.Scene {
  constructor() {
    super({ key: 'RaceScene' });
  }

  init(data) {
    const prefs = loadPrefs();
    this.carIndex = (data?.carIndex ?? prefs.carIndex ?? 0) % CARS.length;
    this.paintIndex = data?.paintIndex ?? prefs.paintIndex ?? 0;
    this.trackIndex = (data?.trackIndex ?? prefs.trackIndex ?? 0) % TRACKS.length;
    this.proceduralSeed = data?.proceduralSeed ?? null;
    this.lapsOverride = data?.laps ?? prefs.laps ?? 3;
    this.mode = data?.mode ?? prefs.mode ?? 'race'; // 'race' | 'timetrial'
    this.demoMode = Boolean(data?.demoMode);
  }

  create() {
    const prefs = loadPrefs();
    SoundManager.setMuted(prefs.muted);

    // Build circuit
    if (this.proceduralSeed !== null) {
      this.circuit = CircuitBuilder.buildProcedural(this.proceduralSeed);
    } else {
      const trackDef = TRACKS[this.trackIndex % TRACKS.length];
      this.circuit = CircuitBuilder.buildFromPreset(trackDef);
    }
    if (!this.demoMode) {
      this.circuit.laps = this.lapsOverride;
    }

    // World & camera bounds
    this.physics.world.setBounds(0, 0, this.circuit.width, this.circuit.height);
    this.cameras.main.setBounds(-300, -300, this.circuit.width + 600, this.circuit.height + 600);

    // Draw high-end 2.5D neon circuit
    this.trackVisuals = TrackRenderer.drawCircuit(this, this.circuit);

    // Dedicated ground skid-mark layer
    this.skidGraphics = this.add.graphics().setDepth(2);
    this.skidSegments = [];

    // Shockwave ring effects (boosts, pads, finish)
    this.ringGraphics = this.add.graphics().setDepth(15);
    this.shockwaves = [];

    // Particle graphics (sparks + smoke + confetti)
    this.particleGraphics = this.add.graphics().setDepth(16);
    this.particles = [];

    // Screen-space atmospheric rain/dust streaks, speed lines & neon vignette pulse
    this.rainGraphics = this.add.graphics().setScrollFactor(0).setDepth(24);
    this.speedLineGraphics = this.add.graphics().setScrollFactor(0).setDepth(25);
    this.vignetteGraphics = this.add.graphics().setScrollFactor(0).setDepth(26);
    this.vignetteColor = 0x00f0ff;
    this.vignetteAlpha = 0;

    this.rainMotes = Array.from({ length: 42 }, () => ({
      x: Math.random() * this.scale.width,
      y: Math.random() * this.scale.height,
      len: 10 + Math.random() * 18,
      speed: 220 + Math.random() * 320,
      alpha: 0.08 + Math.random() * 0.14
    }));

    // Reset combo state
    ComboScoreSystem.multiplier = 1.0;
    ComboScoreSystem.sessionScore = 0;
    this.maxCombo = 1.0;

    // Spawn player (+ 3 AI rivals unless Time Trial)
    const rawPlayerDef = CARS[this.carIndex % CARS.length];
    const playerDef = resolveCarPaint(rawPlayerDef, this.paintIndex);
    const rivalDefs = CARS.filter((_, i) => i !== this.carIndex % CARS.length);
    if (!this.demoMode) {
      SoundManager.setEnginePitch(playerDef.pitchMult || 1.0);
    }
    this.racers = [];
    this.aiControllers = [];

    const grid = this.circuit.startGrid;
    const isSolo = this.mode === 'timetrial' && !this.demoMode;
    const playerSlot = this.demoMode || isSolo ? 0 : 3;
    const slotOrder = this.demoMode ? [0, 1, 2, 3] : [3, 0, 1, 2];

    const pStart = grid[playerSlot];
    this.playerCar = new Car(this, pStart.x, pStart.y, playerDef, {
      isPlayer: true,
      name: playerDef.shortName || playerDef.name,
      showLabel: false
    });
    this.playerCar.rotation = pStart.angle;
    this.playerCar.sampleIndex = pStart.sampleIndex;
    this.playerCar.prevSampleIndex = pStart.sampleIndex;
    this.racers.push(this.playerCar);

    if (this.demoMode) {
      this.aiControllers.push(
        new AIRacerController(this.playerCar, { skill: 0.96, laneOffset: -0.2 })
      );
    }

    if (!isSolo) {
      // Pick 3 diverse iconic rivals
      const shuffledRivals = [...rivalDefs].sort(() => 0.5 - Math.random());
      for (let i = 0; i < 3; i++) {
        const slot = slotOrder[i + 1];
        const rStart = grid[slot];
        const rDef = shuffledRivals[i % shuffledRivals.length];
        const aiCar = new Car(this, rStart.x, rStart.y, rDef, {
          isPlayer: false,
          name: rDef.shortName || rDef.name
        });
        aiCar.rotation = rStart.angle;
        aiCar.sampleIndex = rStart.sampleIndex;
        aiCar.prevSampleIndex = rStart.sampleIndex;
        this.racers.push(aiCar);

        const skills = [0.99, 0.93, 0.87];
        this.aiControllers.push(
          new AIRacerController(aiCar, {
            skill: skills[i % skills.length],
            laneOffset: (i - 1) * 0.3
          })
        );
      }
    }

    // Camera swoop intro (slightly wide during countdown -> zooms smoothly into race)
    this.cameras.main.centerOn(this.playerCar.x, this.playerCar.y);
    this.cameras.main.setZoom(this.demoMode ? 0.72 : 1.18);
    this.camLookX = this.playerCar.x;
    this.camLookY = this.playerCar.y;

    // Input manager
    this.inputManager = new InputManager();
    this.inputManager.registerKeyboardEvents(this.input.keyboard);

    // Hotkeys
    this.paused = false;
    this.onKeyDown = (event) => {
      if (this.demoMode) return;
      const key = event.key.toLowerCase();
      SoundManager.unlock();
      if (key === 'r') {
        this.restartRace();
      } else if (key === 'm') {
        const muted = SoundManager.toggleMute();
        const cur = loadPrefs();
        cur.muted = muted;
        savePrefs(cur);
        this.emitCallout(muted ? 'AUDIO MUTED' : 'AUDIO ON', '#00f0ff');
      } else if (key === 'escape' || key === 'p') {
        if (this.racePhase !== 'FINISHED') {
          this.togglePause();
        }
      }
    };
    this.input.keyboard.on('keydown', this.onKeyDown);

    // Race lifecycle state
    this.racePhase = this.demoMode ? 'RACING' : 'COUNTDOWN';
    this.countdownTimer = this.demoMode ? 0 : 3.4;
    this.lastCountdownNum = 4;
    this.raceElapsedMs = 0;
    this.finished = false;
    this.playerPosition = this.racers.length;
    this.standings = [];
    this.sectorBest = [Infinity, Infinity, Infinity];
    this.upcomingTurn = null;
    this.hitstopTimer = 0;

    // Ghost replay
    this.ghostCar = null;
    if (!this.demoMode) {
      GhostRecordSystem.stop();
      SaveManager.init()
        .then(async () => {
          const ghosts = await SaveManager.loadGhosts(this.circuit.id);
          if (ghosts.length > 0 && this.scene.isActive('RaceScene')) {
            const latest = ghosts[ghosts.length - 1];
            const data = latest && Array.isArray(latest.frames) ? latest : null;
            if (data && data.frames.length > 4) {
              this.spawnGhost(data, 0xff2ea6);
            }
          }
        })
        .catch(() => {});

      if (!this.scene.isActive('UIOverlayScene')) {
        this.scene.launch('UIOverlayScene');
      }
      this.uiOverlay = this.scene.get('UIOverlayScene');
      if (this.uiOverlay) {
        this.uiOverlay.attachRace(this);
      }
      SoundManager.unlock();
    }

    this.events.once('shutdown', () => this.cleanup());
  }

  togglePause() {
    this.paused = !this.paused;
    SoundManager.playClick();
    if (this.paused) {
      SoundManager.silenceContinuous();
    }
    if (this.uiOverlay && this.uiOverlay.setPaused) {
      this.uiOverlay.setPaused(this.paused);
    }
  }

  pulseVignette(color, alpha = 0.42) {
    this.vignetteColor = color;
    this.vignetteAlpha = Math.max(this.vignetteAlpha, alpha);
  }

  spawnShockwave(x, y, color, maxRadius = 110, life = 0.42) {
    this.shockwaves.push({ x, y, color, maxRadius, life, maxLife: life });
  }

  spawnGhost(ghostData, color) {
    if (this.ghostCar) {
      this.ghostCar.destroy();
    }
    this.ghostCar = GhostRecordSystem.createGhostCar(this, ghostData, color);
  }

  restartRace() {
    SoundManager.playClick();
    this.scene.restart({
      carIndex: this.carIndex,
      paintIndex: this.paintIndex,
      trackIndex: this.trackIndex,
      proceduralSeed: this.proceduralSeed,
      laps: this.lapsOverride,
      mode: this.mode,
      demoMode: false
    });
  }

  nextTrack() {
    SoundManager.playClick();
    const nextIdx = (this.trackIndex + 1) % TRACKS.length;
    const prefs = loadPrefs();
    prefs.trackIndex = nextIdx;
    savePrefs(prefs);
    this.scene.restart({
      carIndex: this.carIndex,
      paintIndex: this.paintIndex,
      trackIndex: nextIdx,
      proceduralSeed: null,
      laps: this.lapsOverride,
      mode: this.mode,
      demoMode: false
    });
  }

  returnToMenu() {
    SoundManager.silenceContinuous();
    if (this.scene.isActive('UIOverlayScene')) {
      this.scene.stop('UIOverlayScene');
    }
    this.scene.start('MainMenuScene');
  }

  emitCallout(text, color = '#00f0ff') {
    if (this.uiOverlay && this.uiOverlay.showCallout) {
      this.uiOverlay.showCallout(text, color);
    }
  }

  spawnParticles(x, y, count, color, speedMin, speedMax, size = 3, life = 0.45, dirAngle = null, spread = Math.PI * 2) {
    for (let i = 0; i < count; i++) {
      const ang = dirAngle !== null ? dirAngle + (Math.random() - 0.5) * spread : Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color,
        size: size * (0.7 + Math.random() * 0.7),
        life,
        maxLife: life
      });
    }
  }

  addSkidSegment(x1, y1, x2, y2, color, alpha = 0.48) {
    if (Math.hypot(x2 - x1, y2 - y1) > 48) return;
    this.skidSegments.push({ x1, y1, x2, y2, color, alpha });
    if (this.skidSegments.length > 600) {
      this.skidSegments.splice(0, this.skidSegments.length - 600);
    }
  }

  update(time, delta) {
    if (this.paused) return;

    const dt = Math.min(0.05, Math.max(0.001, delta / 1000));

    // Tiny impact hitstop for weighty collisions
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    // Animate 2.5D parallax towers, boost pads, and grandstands
    TrackRenderer.updateAtmosphere(this.trackVisuals, this.cameras.main, time);

    // F1-style 3-light launch countdown
    if (this.racePhase === 'COUNTDOWN') {
      this.countdownTimer -= dt;
      const num = Math.ceil(this.countdownTimer);
      if (num !== this.lastCountdownNum && num >= 1 && num <= 3) {
        this.lastCountdownNum = num;
        SoundManager.playCountdown(false);
        if (this.uiOverlay && this.uiOverlay.showCountdownLights) {
          this.uiOverlay.showCountdownLights(4 - num, false);
        }
      }
      if (this.countdownTimer <= 0) {
        this.racePhase = 'RACING';
        SoundManager.playCountdown(true);
        this.pulseVignette(0x39ff14, 0.36);
        this.spawnShockwave(this.playerCar.x, this.playerCar.y, 0x39ff14, 150, 0.5);
        if (this.uiOverlay && this.uiOverlay.showCountdownLights) {
          this.uiOverlay.showCountdownLights(3, true);
        }
        GhostRecordSystem.start();
        for (const r of this.racers) {
          r.lapStartTime = 0;
          r.lastSectorTime = 0;
        }
      }
      for (const r of this.racers) r.update();
      this.updateCamera(dt);
      this.renderAtmosphereScreen(dt);
      return;
    }

    if (this.racePhase === 'RACING') {
      this.raceElapsedMs += dt * 1000;
    }

    // Player inputs
    if (!this.demoMode && this.racePhase === 'RACING') {
      this.inputManager.update();
      const inp = this.inputManager.getInputs();
      this.playerCar.input.steer = inp.steer;
      this.playerCar.input.throttle = inp.throttle;
      this.playerCar.input.brake = inp.brake;
      this.playerCar.input.handbrake = inp.handbrake;
      this.playerCar.input.boost = inp.boost;
    } else if (!this.demoMode && this.racePhase === 'FINISHED') {
      this.playerCar.input.throttle = 0;
      this.playerCar.input.handbrake = true;
      this.playerCar.input.steer = 0.25;
      this.playerCar.input.boost = false;
    }

    // AI inputs
    for (const ai of this.aiControllers) {
      ai.updateInput(dt, this.circuit, this.playerCar.totalProgress, ai.car.totalProgress);
    }

    const events = {
      onBoostStart: (car) => {
        if (car.isPlayer && !this.demoMode) {
          SoundManager.playBoost();
          this.cameras.main.shake(190, 0.0055);
          this.pulseVignette(car.primaryColor, 0.34);
          this.emitCallout('NITRO!', car.carDef.glowColor);
        }
        this.spawnShockwave(car.x, car.y, car.primaryColor, 125, 0.38);
        this.spawnParticles(car.x, car.y, 16, car.primaryColor, 90, 260, 4, 0.42, car.rotation + Math.PI, 0.9);
      },
      onBoostPad: (car, pad) => {
        if (car.isPlayer && !this.demoMode) {
          SoundManager.playBoostPad();
          this.cameras.main.shake(140, 0.004);
          this.pulseVignette(this.circuit.palette.boostPad, 0.28);
          this.emitCallout('TURBO PAD!', '#39ff14');
        }
        this.spawnShockwave(pad.x, pad.y, this.circuit.palette.boostPad, 140, 0.44);
        this.spawnParticles(pad.x, pad.y, 16, this.circuit.palette.boostPad, 100, 290, 4, 0.46);
      },
      onMiniTurbo: (car, dur) => {
        if (car.isPlayer && !this.demoMode) {
          SoundManager.playBoostPad();
          const pts = Math.round(dur * 260 * ComboScoreSystem.multiplier);
          ComboScoreSystem.sessionScore += pts;
          this.playerCar.sessionScore = ComboScoreSystem.sessionScore;
          this.pulseVignette(0xffdd00, 0.22);
          this.emitCallout(`MINI-TURBO +${pts}`, '#ffdd00');
        }
        this.spawnShockwave(car.x, car.y, 0xffdd00, 95, 0.3);
      },
      onWallHit: (car, intensity, pos) => {
        if (car.isPlayer && !this.demoMode) {
          SoundManager.playBump(intensity);
          if (intensity > 0.35) {
            this.cameras.main.shake(130, 0.006 * intensity);
            this.pulseVignette(0xff2a55, Math.min(0.45, intensity * 0.45));
          }
          if (intensity > 0.65) {
            this.hitstopTimer = 0.024;
            ComboScoreSystem.multiplier = Math.max(1.0, ComboScoreSystem.multiplier * 0.65);
            this.emitCallout('WALL SCRAPE!', '#ff4d6d');
          }
        }
        this.spawnParticles(pos.x, pos.y, 8, 0xffdd55, 70, 240, 3, 0.34);
      },
      onNearMiss: (car) => {
        if (car.isPlayer && !this.demoMode) {
          SoundManager.playNearMiss();
          ComboScoreSystem.multiplier = Math.min(ComboScoreSystem.maxMultiplier, ComboScoreSystem.multiplier + 0.5);
          this.maxCombo = Math.max(this.maxCombo, ComboScoreSystem.multiplier);
          const bonus = Math.round(500 * ComboScoreSystem.multiplier);
          ComboScoreSystem.sessionScore += bonus;
          this.playerCar.sessionScore = ComboScoreSystem.sessionScore;
          this.emitCallout(`CLOSE CALL! +${bonus}`, '#ff2ea6');
        }
      }
    };

    for (const car of this.racers) {
      const prevTires = car.getRearTirePositions();
      const result = ArcadePhysics.step(dt, car, this.circuit, events);
      const nextTires = car.getRearTirePositions();

      if (car.isPlayer && !this.demoMode && this.racePhase === 'RACING') {
        if (result.isDrifting) {
          const prevScore = car.sessionScore;
          ComboScoreSystem.addDriftScore(car, dt);
          const gained = car.sessionScore - prevScore;
          ComboScoreSystem.sessionScore += gained;
          this.maxCombo = Math.max(this.maxCombo, ComboScoreSystem.multiplier);
          if (result.inSweetSpot) {
            this.pulseVignette(0xffdd00, 0.14);
            if (Math.random() < 0.55) {
              this.spawnParticles(nextTires[0].x, nextTires[0].y, 1, 0xffdd00, 45, 160, 2.8, 0.3);
              this.spawnParticles(nextTires[1].x, nextTires[1].y, 1, 0xffdd00, 45, 160, 2.8, 0.3);
            }
          }
        } else {
          ComboScoreSystem.multiplier = Math.max(1.0, ComboScoreSystem.multiplier - dt * 0.28);
        }
      }

      if (result.isDrifting && result.speed > 140) {
        const markColor = car.inSweetSpot ? 0xffdd00 : car.primaryColor;
        this.addSkidSegment(prevTires[0].x, prevTires[0].y, nextTires[0].x, nextTires[0].y, markColor, 0.46);
        this.addSkidSegment(prevTires[1].x, prevTires[1].y, nextTires[1].x, nextTires[1].y, markColor, 0.46);
        if (Math.random() < 0.42) {
          this.spawnParticles(nextTires[0].x, nextTires[0].y, 1, 0xc7e0f5, 12, 48, 4.4, 0.38);
          this.spawnParticles(nextTires[1].x, nextTires[1].y, 1, 0xc7e0f5, 12, 48, 4.4, 0.38);
        }
      }

      this.updateLapProgress(car);
      car.update();
    }

    // Car-to-car bumps
    for (let i = 0; i < this.racers.length; i++) {
      for (let j = i + 1; j < this.racers.length; j++) {
        ArcadePhysics.resolveCarCollision(this.racers[i], this.racers[j], (a, b, intensity) => {
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          this.spawnParticles(mx, my, 9, 0x00f0ff, 65, 200, 3, 0.28);
          this.spawnShockwave(mx, my, 0xffffff, 52, 0.22);
          if (!this.demoMode && (a.isPlayer || b.isPlayer)) {
            SoundManager.playBump(intensity * 0.75);
            this.cameras.main.shake(100, 0.0038 * intensity);
          }
        });
      }
    }

    // Live standings + gap estimation
    const sorted = [...this.racers].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });
    this.playerPosition = sorted.findIndex((r) => r.isPlayer) + 1;
    const leaderProg = sorted[0] ? sorted[0].totalProgress : 0;
    const avgLapSec = Math.max(12, this.circuit.totalLength / 430);
    this.standings = sorted.map((r, idx) => ({
      name: r.name,
      isPlayer: r.isPlayer,
      color: r.carDef.glowColor,
      pos: idx + 1,
      gapSec: idx === 0 ? 0 : Math.max(0.1, (leaderProg - r.totalProgress) * avgLapSec)
    }));

    // Detect upcoming sharp corner for player turn signifier
    this.updateUpcomingTurn();

    // Ghost record & playback
    if (!this.demoMode && this.racePhase === 'RACING') {
      GhostRecordSystem.record(this.playerCar);
    }
    if (this.ghostCar && this.ghostCar.update) {
      this.ghostCar.update(dt * 1000);
    }

    // Continuous engine + drift audio
    if (!this.demoMode) {
      const p = this.playerCar;
      SoundManager.updateContinuous(
        p.speed / p.stats.maxSpeed,
        p.driftState === 'DRIFT',
        p.boostActive || p.boostPadTimer > 0
      );
    }

    this.renderSkids();
    this.renderShockwaves(dt);
    this.renderParticles(dt);
    this.renderAtmosphereScreen(dt);
    this.updateCamera(dt);
  }

  updateUpcomingTurn() {
    if (this.demoMode || !this.circuit) {
      this.upcomingTurn = null;
      return;
    }
    const samples = this.circuit.samples;
    const n = samples.length;
    const cur = this.playerCar.sampleIndex >= 0 ? this.playerCar.sampleIndex : 0;
    let peak = 0;
    for (let d = 5; d <= 18; d++) {
      const c = samples[(cur + d) % n].curvature;
      if (Math.abs(c) > Math.abs(peak)) peak = c;
    }
    const abs = Math.abs(peak);
    if (abs > 0.25 && this.playerCar.speed > 210) {
      this.upcomingTurn = {
        dir: peak > 0 ? 'RIGHT' : 'LEFT',
        severity: abs > 0.36 ? 'HAIRPIN' : 'SHARP'
      };
    } else {
      this.upcomingTurn = null;
    }
  }

  updateLapProgress(car) {
    const n = this.circuit.samples.length;
    const prev = car.prevSampleIndex;
    const curr = car.sampleIndex;
    if (prev < 0 || curr < 0) return;

    const cps = this.circuit.checkpoints;
    cps.forEach((cpIdx, idx) => {
      const crossed = (prev < cpIdx && curr >= cpIdx) || (prev > curr && (curr >= cpIdx || prev < cpIdx));
      if (crossed && Math.abs(curr - prev) < n * 0.5 && (car.checkpointMask & (1 << idx)) === 0) {
        car.checkpointMask |= 1 << idx;
        if (car.isPlayer && !this.demoMode) {
          const secMs = this.raceElapsedMs - car.lastSectorTime;
          car.lastSectorTime = this.raceElapsedMs;
          const prevBest = this.sectorBest[idx];
          if (secMs > 1200) {
            if (prevBest < Infinity) {
              const deltaMs = secMs - prevBest;
              SoundManager.playSectorSplit(deltaMs <= 0);
              if (this.uiOverlay && this.uiOverlay.showSplit) {
                this.uiOverlay.showSplit(deltaMs);
              }
            }
            if (secMs < prevBest) this.sectorBest[idx] = secMs;
          }
        }
      }
    });

    const allCheckpoints = (1 << cps.length) - 1;
    if (prev > n * 0.78 && curr < n * 0.22 && (car.checkpointMask & allCheckpoints) === allCheckpoints) {
      const lapTime = this.raceElapsedMs - car.lapStartTime;
      car.lapStartTime = this.raceElapsedMs;
      car.lastSectorTime = this.raceElapsedMs;
      if (lapTime > 4000 && lapTime < car.bestLapTime) {
        car.bestLapTime = lapTime;
      }
      car.checkpointMask = 0;

      if (car.lap >= this.circuit.laps && !car.finished) {
        car.finished = true;
        car.finishTime = this.raceElapsedMs;
        if (car.isPlayer && !this.demoMode) {
          this.handlePlayerFinish();
        }
      } else if (!car.finished) {
        car.lap++;
        if (car.isPlayer && !this.demoMode) {
          const isFinal = car.lap === this.circuit.laps;
          SoundManager.playLap(isFinal);
          this.pulseVignette(isFinal ? 0xff2ea6 : 0x39ff14, 0.3);
          this.spawnShockwave(car.x, car.y, isFinal ? 0xff2ea6 : 0x39ff14, 150, 0.48);
          this.emitCallout(
            isFinal ? 'FINAL LAP!' : `LAP ${car.lap}/${this.circuit.laps}`,
            isFinal ? '#ff2ea6' : '#39ff14'
          );
          ComboScoreSystem.onSectorClean();
        }
      }
    }

    const frac = curr / n;
    const normalizedFrac = car.lap === 1 && car.checkpointMask === 0 && frac > 0.75 ? frac - 1 : frac;
    car.totalProgress = (car.lap - 1) + normalizedFrac;
  }

  handlePlayerFinish() {
    this.racePhase = 'FINISHED';
    this.finished = true;

    const ghostData = GhostRecordSystem.stop();
    if (ghostData.frames.length > 5) {
      SaveManager.saveGhost(this.circuit.id, ghostData).catch(() => {});
    }

    const prefs = loadPrefs();
    const prevBest = prefs.bestTimes[this.circuit.id];
    const isNewBest = !prevBest || this.playerCar.finishTime < prevBest;
    if (isNewBest) {
      prefs.bestTimes[this.circuit.id] = Math.round(this.playerCar.finishTime);
    }
    if (Number.isFinite(this.playerCar.bestLapTime)) {
      const prevLap = prefs.bestLaps[this.circuit.id];
      if (!prevLap || this.playerCar.bestLapTime < prevLap) {
        prefs.bestLaps[this.circuit.id] = Math.round(this.playerCar.bestLapTime);
      }
    }

    const score = Math.floor(ComboScoreSystem.sessionScore);
    if (score > (prefs.bestDriftScore || 0)) prefs.bestDriftScore = score;
    if (this.playerPosition === 1 && this.mode !== 'timetrial') {
      prefs.wins = (prefs.wins || 0) + 1;
    }

    const posReward = this.mode === 'timetrial'
      ? 450
      : [1200, 750, 450, 280][Math.max(0, this.playerPosition - 1)] || 220;
    const scoreReward = Math.round(score * 0.1);
    const totalCredits = posReward + scoreReward;
    prefs.credits = (prefs.credits || 0) + totalCredits;
    savePrefs(prefs);

    SoundManager.playFinish(this.playerPosition === 1);
    this.pulseVignette(this.playerPosition === 1 ? 0xffdd00 : 0x00f0ff, 0.45);
    this.spawnShockwave(this.playerCar.x, this.playerCar.y, 0xffdd00, 220, 0.75);
    this.spawnParticles(this.playerCar.x, this.playerCar.y, 44, 0x00f0ff, 95, 340, 4.5, 1.15);
    this.spawnParticles(this.playerCar.x, this.playerCar.y, 44, 0xff2ea6, 95, 340, 4.5, 1.15);
    this.spawnParticles(this.playerCar.x, this.playerCar.y, 34, 0xffdd00, 95, 320, 4.5, 1.15);

    if (this.uiOverlay && this.uiOverlay.showResults) {
      this.uiOverlay.showResults({
        position: this.playerPosition,
        isSolo: this.mode === 'timetrial',
        totalTime: formatTime(this.playerCar.finishTime),
        bestLap: Number.isFinite(this.playerCar.bestLapTime) ? formatTime(this.playerCar.bestLapTime) : '--:--.--',
        score,
        maxCombo: this.maxCombo.toFixed(1),
        credits: totalCredits,
        isNewBest,
        trackName: this.circuit.name
      });
    }
  }

  renderSkids() {
    const g = this.skidGraphics;
    g.clear();
    for (let i = 0; i < this.skidSegments.length; i++) {
      const seg = this.skidSegments[i];
      const fade = (i + 1) / this.skidSegments.length;
      g.lineStyle(5, seg.color, seg.alpha * fade);
      g.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);
    }
  }

  renderShockwaves(dt) {
    const g = this.ringGraphics;
    g.clear();
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const r = this.shockwaves[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const p = 1 - r.life / r.maxLife;
      const rad = 18 + r.maxRadius * p;
      const alpha = (1 - p) * 0.72;
      g.lineStyle(5 * (1 - p) + 1.5, r.color, alpha);
      g.strokeCircle(r.x, r.y, rad);
    }
  }

  renderParticles(dt) {
    const g = this.particleGraphics;
    g.clear();
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.18, dt);
      p.vy *= Math.pow(0.18, dt);
      const a = p.life / p.maxLife;
      g.fillStyle(p.color, a * 0.92);
      g.fillCircle(p.x, p.y, p.size * (0.4 + 0.6 * a));
    }
  }

  renderAtmosphereScreen(dt) {
    const w = this.scale.width;
    const h = this.scale.height;

    // 1. Subtle moody diagonal rain / neon dust streaks
    const rg = this.rainGraphics;
    rg.clear();
    if (!this.demoMode) {
      const streakColor = this.circuit.palette.edgeOuter;
      rg.lineStyle(1.2, streakColor, 0.14);
      for (const m of this.rainMotes) {
        m.x -= m.speed * 0.35 * dt;
        m.y += m.speed * dt;
        if (m.y > h + 30) { m.y = -20; m.x = Math.random() * (w + 180); }
        if (m.x < -30) { m.x = w + 20; }
        rg.lineBetween(m.x, m.y, m.x - m.len * 0.35, m.y + m.len);
      }
    }

    // 2. Speed lines during high speed / boost
    const sg = this.speedLineGraphics;
    sg.clear();
    if (!this.demoMode) {
      const car = this.playerCar;
      const ratio = car.speed / car.stats.maxSpeed;
      const boosting = car.boostActive || car.boostPadTimer > 0;
      if (ratio >= 0.86 || boosting) {
        const cx = w / 2;
        const cy = h / 2;
        const alpha = boosting ? 0.38 : (ratio - 0.86) * 1.6;
        sg.lineStyle(2.2, boosting ? car.primaryColor : 0xffffff, Math.min(0.48, alpha));
        const count = boosting ? 16 : 8;
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * Math.PI * 2 + Math.random() * 0.35;
          const r1 = 390 + Math.random() * 100;
          const r2 = r1 + 95 + Math.random() * 135;
          sg.lineBetween(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1, cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
        }
      }
    }

    // 3. Dynamic screen-edge neon vignette pulse
    const vg = this.vignetteGraphics;
    vg.clear();
    if (this.vignetteAlpha > 0.01) {
      this.vignetteAlpha = Math.max(0, this.vignetteAlpha - dt * 1.15);
      const thickness = 18;
      vg.lineStyle(thickness * 2, this.vignetteColor, this.vignetteAlpha * 0.45);
      vg.strokeRect(0, 0, w, h);
    }
  }

  updateCamera(dt) {
    const car = this.playerCar;
    const lookAhead = this.demoMode ? 0.16 : 0.25;
    const targetX = car.x + car.vx * lookAhead;
    const targetY = car.y + car.vy * lookAhead;
    const smooth = Math.min(1, dt * 6.5);
    this.camLookX += (targetX - this.camLookX) * smooth;
    this.camLookY += (targetY - this.camLookY) * smooth;
    this.cameras.main.centerOn(this.camLookX, this.camLookY);

    const speedRatio = Math.min(1.3, car.speed / (car.stats.maxSpeed || 540));
    const baseZoom = this.demoMode ? 0.72 : 1.0;
    const targetZoom = baseZoom - speedRatio * (this.demoMode ? 0.08 : 0.22);
    const curZoom = this.cameras.main.zoom;
    this.cameras.main.setZoom(curZoom + (targetZoom - curZoom) * Math.min(1, dt * 2.8));
  }

  cleanup() {
    if (this.inputManager) {
      this.inputManager.destroy();
      this.inputManager = null;
    }
    if (this.onKeyDown && this.input.keyboard) {
      this.input.keyboard.off('keydown', this.onKeyDown);
      this.onKeyDown = null;
    }
    if (!this.demoMode) {
      SoundManager.silenceContinuous();
      }
  }
}
