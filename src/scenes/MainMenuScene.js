import { CARS, PAINT_SWATCHES, TRACKS, resolveCarPaint, loadPrefs, savePrefs, formatTime } from '../data/catalog.js';
import { CircuitBuilder } from '../systems/CircuitBuilder.js';
import { drawCarArt } from '../entities/Car.js';
import { SoundManager } from '../managers/SoundManager.js';

export class MainMenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MainMenuScene' });
  }

  create() {
    const { width, height } = this.scale;
    this.prefs = loadPrefs();
    this.carIndex = this.prefs.carIndex % CARS.length;
    this.paintIndex = this.prefs.paintIndex % PAINT_SWATCHES.length;
    this.trackIndex = this.prefs.trackIndex % TRACKS.length;
    this.mode = this.prefs.mode === 'timetrial' ? 'timetrial' : 'race';
    this.laps = this.prefs.laps === 5 ? 5 : 3;
    this.useProcedural = false;
    this.proceduralSeed = 4042;
    this.previewAngle = -0.35;
    this.garageModal = null;

    if (this.scene.isActive('UIOverlayScene')) {
      this.scene.stop('UIOverlayScene');
    }

    // Live animated AI supercar race background
    this.scene.launch('RaceScene', {
      carIndex: this.carIndex,
      paintIndex: this.paintIndex,
      trackIndex: this.trackIndex,
      demoMode: true
    });
    this.scene.bringToTop('MainMenuScene');

    const veil = this.add.graphics();
    veil.fillStyle(0x040511, 0.56);
    veil.fillRect(0, 0, width, height);
    veil.fillStyle(0x00f0ff, 0.22);
    veil.fillRect(0, 0, width, 3);
    veil.fillStyle(0xff2ea6, 0.25);
    veil.fillRect(0, height - 3, width, 3);

    // Top bar
    const muteBtn = this.add.text(28, 22, this.prefs.muted ? 'AUDIO: OFF [M]' : 'AUDIO: ON [M]', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '13px',
      fontStyle: '900',
      color: '#9adfff',
      stroke: '#05050b',
      strokeThickness: 4
    }).setInteractive({ useHandCursor: true });

    muteBtn.on('pointerdown', () => {
      SoundManager.unlock();
      const muted = SoundManager.toggleMute();
      this.prefs.muted = muted;
      savePrefs(this.prefs);
      muteBtn.setText(muted ? 'AUDIO: OFF [M]' : 'AUDIO: ON [M]');
      SoundManager.playClick();
    });

    const statsStr = `WINS: ${this.prefs.wins || 0}   ·   BEST DRIFT: ${(this.prefs.bestDriftScore || 0).toLocaleString()}   ·   ${this.prefs.credits || 0} NC`;
    this.add.text(width - 28, 22, statsStr, {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '13px',
      fontStyle: '900',
      color: '#ffdd00',
      stroke: '#05050b',
      strokeThickness: 4
    }).setOrigin(1, 0);

    // Title
    const titleGlow = this.add.text(width / 2, 86, 'NEON DRIFT', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '72px',
      fontStyle: '900',
      color: '#00f0ff',
      stroke: '#005d78',
      strokeThickness: 14
    }).setOrigin(0.5).setAlpha(0.4);

    this.add.text(width / 2, 86, 'NEON DRIFT', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '70px',
      fontStyle: '900',
      color: '#f0fdff',
      stroke: '#00d9ff',
      strokeThickness: 4
    }).setOrigin(0.5);

    this.tweens.add({
      targets: titleGlow,
      alpha: { from: 0.25, to: 0.65 },
      duration: 1350,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });

    this.add.text(width / 2, 138, '— C I R C U I T —', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '18px',
      fontStyle: '900',
      color: '#ff2ea6',
      stroke: '#070713',
      strokeThickness: 5
    }).setOrigin(0.5);

    // Cards
    this.buildTrackSelector(width / 2 - 268, 308);
    this.buildCarSelector(width / 2 + 268, 308);

    // Mode & Laps Pills
    this.buildSessionPills(width / 2, 480);

    // Big glowing START RACE button
    const btnY = 552;
    const btnW = 360;
    const btnH = 66;
    const btnGlow = this.add.graphics();
    btnGlow.fillStyle(0x00f0ff, 0.26);
    btnGlow.fillRoundedRect(width / 2 - btnW / 2 - 12, btnY - btnH / 2 - 10, btnW + 24, btnH + 20, 18);

    const startBg = this.add.graphics();
    const drawBtn = (hovered) => {
      startBg.clear();
      startBg.fillStyle(hovered ? 0x45fbff : 0x00e6ff, 1);
      startBg.fillRoundedRect(width / 2 - btnW / 2, btnY - btnH / 2, btnW, btnH, 12);
      startBg.lineStyle(3, 0xffffff, hovered ? 0.98 : 0.72);
      startBg.strokeRoundedRect(width / 2 - btnW / 2, btnY - btnH / 2, btnW, btnH, 12);
    };
    drawBtn(false);

    const startZone = this.add.zone(width / 2, btnY, btnW, btnH).setInteractive({ useHandCursor: true });
    this.startLabel = this.add.text(width / 2, btnY, this.mode === 'timetrial' ? 'START TIME TRIAL' : 'START RACE', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '26px',
      fontStyle: '900',
      color: '#070713'
    }).setOrigin(0.5);

    this.tweens.add({
      targets: btnGlow,
      alpha: { from: 0.45, to: 1.0 },
      duration: 950,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });

    startZone.on('pointerover', () => { if (!this.garageModal) drawBtn(true); });
    startZone.on('pointerout', () => drawBtn(false));
    startZone.on('pointerdown', () => { if (!this.garageModal) this.startRace(); });

    // Controls legend bar
    const legendBg = this.add.graphics();
    legendBg.fillStyle(0x060714, 0.8);
    legendBg.fillRoundedRect(width / 2 - 440, 628, 880, 42, 21);
    legendBg.lineStyle(1, 0x00f0ff, 0.38);
    legendBg.strokeRoundedRect(width / 2 - 440, 628, 880, 42, 21);

    this.add.text(
      width / 2,
      649,
      'W / ↑ DRIVE   ·   A / D  ← / → STEER   ·   SPACE DRIFT   ·   SHIFT NITRO   ·   P PAUSE   ·   R RESTART',
      {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '13px',
        fontStyle: '900',
        color: '#b8e8ff'
      }
    ).setOrigin(0.5);

    this.onKey = (event) => {
      const k = event.key.toLowerCase();
      if (this.garageModal) {
        if (k === 'escape') this.closeGarageModal();
        return;
      }
      if (k === 'enter' || k === ' ') {
        this.startRace();
      } else if (k === 'm') {
        SoundManager.unlock();
        const muted = SoundManager.toggleMute();
        this.prefs.muted = muted;
        savePrefs(this.prefs);
        muteBtn.setText(muted ? 'AUDIO: OFF [M]' : 'AUDIO: ON [M]');
      }
    };
    this.input.keyboard.on('keydown', this.onKey);
    this.events.once('shutdown', () => {
      if (this.onKey && this.input.keyboard) {
        this.input.keyboard.off('keydown', this.onKey);
      }
    });
  }

  buildSessionPills(cx, cy) {
    this.pillGraphics = this.add.graphics();
    this.pillLabels = [];

    const specs = [
      { id: 'race', label: 'RACE vs AI', x: cx - 190, w: 132 },
      { id: 'timetrial', label: 'TIME TRIAL', x: cx - 44, w: 132 },
      { id: 'lap3', label: '3 LAPS', x: cx + 102, w: 94 },
      { id: 'lap5', label: '5 LAPS', x: cx + 206, w: 94 }
    ];

    this.pillSpecs = specs;
    specs.forEach((s) => {
      const txt = this.add.text(s.x, cy, s.label, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: '900',
        color: '#ffffff'
      }).setOrigin(0.5);
      const zone = this.add.zone(s.x, cy, s.w, 34).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => {
        if (this.garageModal) return;
        SoundManager.unlock();
        SoundManager.playClick();
        if (s.id === 'race' || s.id === 'timetrial') {
          this.mode = s.id;
          this.prefs.mode = s.id;
          if (this.startLabel) {
            this.startLabel.setText(s.id === 'timetrial' ? 'START TIME TRIAL' : 'START RACE');
          }
        } else {
          this.laps = s.id === 'lap5' ? 5 : 3;
          this.prefs.laps = this.laps;
        }
        savePrefs(this.prefs);
        this.drawSessionPills(cy);
      });
      this.pillLabels.push({ id: s.id, txt });
    });

    this.drawSessionPills(cy);
  }

  drawSessionPills(cy) {
    const g = this.pillGraphics;
    g.clear();
    this.pillSpecs.forEach((s, i) => {
      const active =
        (s.id === 'race' && this.mode === 'race') ||
        (s.id === 'timetrial' && this.mode === 'timetrial') ||
        (s.id === 'lap3' && this.laps === 3) ||
        (s.id === 'lap5' && this.laps === 5);

      const fill = active ? (s.id.startsWith('lap') ? 0xff2ea6 : 0x00e6ff) : 0x0a0d22;
      g.fillStyle(fill, active ? 0.95 : 0.8);
      g.fillRoundedRect(s.x - s.w / 2, cy - 17, s.w, 34, 17);
      g.lineStyle(1.5, active ? 0xffffff : 0x3b4d78, active ? 0.9 : 0.6);
      g.strokeRoundedRect(s.x - s.w / 2, cy - 17, s.w, 34, 17);
      this.pillLabels[i].txt.setColor(active && !s.id.startsWith('lap') ? '#070713' : active ? '#ffffff' : '#9bb4d8');
    });
  }

  buildTrackSelector(cx, cy) {
    const w = 474;
    const h = 280;
    const g = this.add.graphics();
    g.fillStyle(0x07091b, 0.88);
    g.fillRoundedRect(cx - w / 2, cy - h / 2, w, h, 16);
    g.lineStyle(2, 0x00f0ff, 0.6);
    g.strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, 16);

    this.add.text(cx, cy - 116, 'SELECT CIRCUIT', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '12px',
      fontStyle: '900',
      color: '#00f0ff'
    }).setOrigin(0.5);

    this.trackPreviewGraphics = this.add.graphics();
    this.trackPreviewCx = cx;
    this.trackPreviewCy = cy - 18;

    this.trackNameText = this.add.text(cx, cy + 62, '', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '28px',
      fontStyle: '900',
      color: '#ffffff'
    }).setOrigin(0.5);

    this.trackBestText = this.add.text(cx, cy + 92, '', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '12px',
      fontStyle: '900',
      color: '#ffdd00'
    }).setOrigin(0.5);

    this.makeArrowBtn(cx - 202, cy - 18, '‹', () => this.cycleTrack(-1));
    this.makeArrowBtn(cx + 202, cy - 18, '›', () => this.cycleTrack(1));

    this.procChip = this.add.text(cx, cy + 120, '🎲 RANDOM PROCEDURAL TRACK', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '12px',
      fontStyle: '900',
      color: '#ff2ea6'
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    this.procChip.on('pointerdown', () => {
      if (this.garageModal) return;
      SoundManager.unlock();
      SoundManager.playClick();
      this.useProcedural = true;
      this.proceduralSeed = Math.floor(1000 + Math.random() * 8999);
      this.refreshTrackInfo();
    });

    this.refreshTrackInfo();
  }

  cycleTrack(dir) {
    if (this.garageModal) return;
    SoundManager.unlock();
    SoundManager.playClick();
    this.useProcedural = false;
    this.trackIndex = (this.trackIndex + dir + TRACKS.length) % TRACKS.length;
    this.prefs.trackIndex = this.trackIndex;
    savePrefs(this.prefs);
    this.refreshTrackInfo();
    this.restartDemo();
  }

  refreshTrackInfo() {
    const circuit = this.useProcedural
      ? CircuitBuilder.buildProcedural(this.proceduralSeed)
      : CircuitBuilder.buildFromPreset(TRACKS[this.trackIndex]);

    const g = this.trackPreviewGraphics;
    g.clear();
    const boxW = 260;
    const boxH = 114;
    const scale = Math.min(boxW / circuit.width, boxH / circuit.height);
    const ox = this.trackPreviewCx - (circuit.width * scale) / 2;
    const oy = this.trackPreviewCy - (circuit.height * scale) / 2;
    const s = circuit.samples;

    g.lineStyle(10, circuit.palette.edgeOuter, 0.24);
    g.beginPath();
    g.moveTo(ox + s[0].x * scale, oy + s[0].y * scale);
    for (let i = 2; i < s.length; i += 2) {
      g.lineTo(ox + s[i].x * scale, oy + s[i].y * scale);
    }
    g.closePath();
    g.strokePath();

    g.lineStyle(3.4, circuit.palette.edgeOuter, 0.96);
    g.strokePath();

    g.fillStyle(0xffffff, 1);
    g.fillCircle(ox + s[0].x * scale, oy + s[0].y * scale, 4.2);

    if (this.useProcedural) {
      this.trackNameText.setText(`GRID #${this.proceduralSeed}`);
      this.trackBestText.setText('FRESH PROCEDURAL CIRCUIT');
      this.procChip.setColor('#39ff14');
      return;
    }

    const t = TRACKS[this.trackIndex];
    this.trackNameText.setText(t.name);
    const best = this.prefs.bestTimes[t.id];
    const bestLap = this.prefs.bestLaps[t.id];
    this.trackBestText.setText(
      best
        ? `BEST: ${formatTime(best)}${bestLap ? `  ·  LAP: ${formatTime(bestLap)}` : ''}`
        : 'NO RECORD YET'
    );
    this.procChip.setColor('#ff2ea6');
  }

  buildCarSelector(cx, cy) {
    const w = 474;
    const h = 280;
    const g = this.add.graphics();
    g.fillStyle(0x07091b, 0.88);
    g.fillRoundedRect(cx - w / 2, cy - h / 2, w, h, 16);
    g.lineStyle(2, 0xff2ea6, 0.6);
    g.strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, 16);

    this.add.text(cx - 104, cy - 116, 'SHOWROOM GARAGE', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '12px',
      fontStyle: '900',
      color: '#ff2ea6'
    }).setOrigin(0.5);

    // Button to open full 8-car showroom grid
    const gridBtn = this.add.text(cx + 132, cy - 116, '⊞ ALL 8 CARS', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '11px',
      fontStyle: '900',
      color: '#00f0ff',
      backgroundColor: '#0e1b33',
      padding: { x: 8, y: 4 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    gridBtn.on('pointerover', () => gridBtn.setColor('#ffffff'));
    gridBtn.on('pointerout', () => gridBtn.setColor('#00f0ff'));
    gridBtn.on('pointerdown', () => this.openGarageModal());

    // Rotating car turntable preview
    this.turntableRing = this.add.graphics();
    this.turntableCx = cx;
    this.turntableCy = cy - 48;
    this.previewCanvas = document.createElement('canvas');
    this.previewCanvas.width = 240;
    this.previewCanvas.height = 128;
    this.previewTexKey = 'menu-car-preview';
    if (this.textures.exists(this.previewTexKey)) {
      this.textures.remove(this.previewTexKey);
    }
    this.previewTex = this.textures.addCanvas(this.previewTexKey, this.previewCanvas);
    this.previewImg = this.add.image(this.turntableCx, this.turntableCy, this.previewTexKey);

    this.carNameText = this.add.text(cx, cy + 12, '', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '23px',
      fontStyle: '900',
      color: '#00f0ff'
    }).setOrigin(0.5);

    this.carSpecText = this.add.text(cx, cy + 36, '', {
      fontFamily: 'ui-monospace, Menlo, monospace',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#b8d0ec'
    }).setOrigin(0.5);

    // 2x2 stat bars
    this.statBars = this.add.graphics();
    this.statCx = cx;
    this.statCy = cy + 62;
    ['SPD', 'ACC', 'DRF', 'GRP'].forEach((lbl, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const lx = cx + (col === 0 ? -182 : 12);
      const ly = this.statCy + row * 20;
      this.add.text(lx, ly, lbl, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '11px',
        fontStyle: '900',
        color: '#d4e6ff'
      }).setOrigin(0, 0.5);
    });

    // Paint swatches row
    this.add.text(cx - 182, cy + 116, 'PAINT', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '10px',
      fontStyle: '900',
      color: '#88a6cc'
    }).setOrigin(0, 0.5);

    this.paintSwatchGraphics = this.add.graphics();
    this.paintSwatchY = cy + 116;
    this.paintSwatchX0 = cx - 120;
    PAINT_SWATCHES.forEach((sw, idx) => {
      const sx = this.paintSwatchX0 + idx * 46;
      const z = this.add.zone(sx, this.paintSwatchY, 36, 28).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => {
        if (this.garageModal) return;
        SoundManager.unlock();
        SoundManager.playClick();
        this.paintIndex = idx;
        this.prefs.paintIndex = idx;
        savePrefs(this.prefs);
        this.refreshCarInfo();
        this.restartDemo();
      });
    });

    this.makeArrowBtn(cx - 202, cy - 48, '‹', () => this.cycleCar(-1));
    this.makeArrowBtn(cx + 202, cy - 48, '›', () => this.cycleCar(1));

    this.refreshCarInfo();
  }

  cycleCar(dir) {
    if (this.garageModal) return;
    SoundManager.unlock();
    SoundManager.playClick();
    this.carIndex = (this.carIndex + dir + CARS.length) % CARS.length;
    this.prefs.carIndex = this.carIndex;
    savePrefs(this.prefs);
    this.refreshCarInfo();
    this.restartDemo();
  }

  refreshCarInfo() {
    const raw = CARS[this.carIndex];
    const car = resolveCarPaint(raw, this.paintIndex);
    this.carNameText.setText(car.name).setColor(car.glowColor);
    this.carSpecText.setText(`${car.engine}  ·  0-100: ${car.zeroTo100}  ·  ${car.drivetrain}`);

    // Turntable neon ring
    const rg = this.turntableRing;
    rg.clear();
    rg.lineStyle(2.2, car.primaryColor, 0.5);
    rg.strokeEllipse(this.turntableCx, this.turntableCy + 8, 196, 68);
    rg.lineStyle(1, car.primaryColor, 0.24);
    rg.strokeEllipse(this.turntableCx, this.turntableCy + 8, 224, 80);

    // 2x2 stat bars
    const vals = [car.ratings.speed, car.ratings.accel, car.ratings.drift, car.ratings.grip];
    const g = this.statBars;
    g.clear();
    vals.forEach((v, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const bx = this.statCx + (col === 0 ? -144 : 48);
      const by = this.statCy + row * 20 - 4;
      const bw = 128;
      g.fillStyle(0x181c36, 1);
      g.fillRoundedRect(bx, by, bw, 8, 4);
      g.fillStyle(car.primaryColor, 0.95);
      g.fillRoundedRect(bx, by, (bw * v) / 100, 8, 4);
    });

    // Paint swatches
    const pg = this.paintSwatchGraphics;
    pg.clear();
    PAINT_SWATCHES.forEach((sw, idx) => {
      const sx = this.paintSwatchX0 + idx * 46;
      const color = sw.primary === null ? raw.primaryColor : sw.primary;
      const selected = idx === this.paintIndex;
      pg.fillStyle(color, 1);
      pg.fillCircle(sx, this.paintSwatchY, selected ? 10.5 : 8);
      if (selected) {
        pg.lineStyle(2.5, 0xffffff, 1);
        pg.strokeCircle(sx, this.paintSwatchY, 13.5);
      } else {
        pg.lineStyle(1.2, 0xffffff, 0.4);
        pg.strokeCircle(sx, this.paintSwatchY, 8);
      }
    });
  }

  openGarageModal() {
    if (this.garageModal) return;
    SoundManager.unlock();
    SoundManager.playClick();

    const { width, height } = this.scale;
    const container = this.add.container(0, 0).setDepth(50);
    this.garageModal = container;

    const dim = this.add.graphics();
    dim.fillStyle(0x03040d, 0.86);
    dim.fillRect(0, 0, width, height);
    container.add(dim);

    const panelW = 1080;
    const panelH = 540;
    const px = width / 2 - panelW / 2;
    const py = height / 2 - panelH / 2;
    const panel = this.add.graphics();
    panel.fillStyle(0x080a1c, 0.98);
    panel.fillRoundedRect(px, py, panelW, panelH, 20);
    panel.lineStyle(2.5, 0x00f0ff, 0.75);
    panel.strokeRoundedRect(px, py, panelW, panelH, 20);
    container.add(panel);

    container.add(this.add.text(width / 2, py + 40, 'SELECT YOUR SUPERCAR', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '28px',
      fontStyle: '900',
      color: '#00f0ff'
    }).setOrigin(0.5));

    const closeBtn = this.add.text(px + panelW - 36, py + 34, '✕', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#ff2ea6'
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => this.closeGarageModal());
    container.add(closeBtn);

    // 4x2 grid of all 8 real cars with live procedural top-down thumbnails
    const cols = 4;
    const cardW = 236;
    const cardH = 196;
    const gapX = 20;
    const gapY = 20;
    const startX = width / 2 - ((cols * cardW + (cols - 1) * gapX) / 2) + cardW / 2;
    const startY = py + 186;

    CARS.forEach((rawCar, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = startX + col * (cardW + gapX);
      const cy = startY + row * (cardH + gapY);
      const isSelected = idx === this.carIndex;
      const car = resolveCarPaint(rawCar, this.paintIndex);

      const cg = this.add.graphics();
      cg.fillStyle(isSelected ? 0x101c38 : 0x0c1026, 1);
      cg.fillRoundedRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH, 14);
      cg.lineStyle(isSelected ? 3 : 1.5, isSelected ? car.primaryColor : 0x2c3b64, isSelected ? 1 : 0.7);
      cg.strokeRoundedRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH, 14);
      container.add(cg);

      // Unique miniature canvas thumbnail
      const texKey = `garage-thumb-${rawCar.id}-${this.paintIndex}`;
      if (this.textures.exists(texKey)) this.textures.remove(texKey);
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 84;
      const ctx = c.getContext('2d');
      drawCarArt(ctx, car, 80, 42, 1.48, 0);
      this.textures.addCanvas(texKey, c);
      container.add(this.add.image(cx, cy - 30, texKey));

      container.add(this.add.text(cx, cy + 28, rawCar.shortName, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: '900',
        color: car.glowColor
      }).setOrigin(0.5));

      container.add(this.add.text(cx, cy + 50, rawCar.engine, {
        fontFamily: 'ui-monospace, Menlo, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#a8c2e2'
      }).setOrigin(0.5));

      container.add(this.add.text(cx, cy + 72, `${rawCar.origin} · ${rawCar.drivetrain} · 0-100 ${rawCar.zeroTo100}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#7da2c8'
      }).setOrigin(0.5));

      const z = this.add.zone(cx, cy, cardW, cardH).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => {
        SoundManager.playClick();
        this.carIndex = idx;
        this.prefs.carIndex = idx;
        savePrefs(this.prefs);
        this.closeGarageModal();
        this.refreshCarInfo();
        this.restartDemo();
      });
      container.add(z);
    });
  }

  closeGarageModal() {
    if (this.garageModal) {
      this.garageModal.destroy(true);
      this.garageModal = null;
    }
  }

  update(_time, delta) {
    if (!this.previewCanvas || !this.previewTex) return;
    const dt = Math.min(0.05, delta / 1000);
    this.previewAngle += dt * 0.65;
    const car = resolveCarPaint(CARS[this.carIndex], this.paintIndex);
    const ctx = this.previewCanvas.getContext('2d');
    ctx.clearRect(0, 0, this.previewCanvas.width, this.previewCanvas.height);
    ctx.save();
    ctx.translate(120, 64);
    ctx.rotate(this.previewAngle);
    drawCarArt(ctx, car, 0, 0, 2.0, Math.sin(this.previewAngle * 2) * 0.24);
    ctx.restore();
    this.previewTex.refresh();
  }

  makeArrowBtn(x, y, glyph, onClick) {
    const btn = this.add.text(x, y, glyph, {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '46px',
      fontStyle: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    btn.on('pointerover', () => { if (!this.garageModal) btn.setColor('#00f0ff').setScale(1.14); });
    btn.on('pointerout', () => btn.setColor('#ffffff').setScale(1));
    btn.on('pointerdown', onClick);
    return btn;
  }

  restartDemo() {
    if (this.scene.isActive('RaceScene')) {
      this.scene.stop('RaceScene');
    }
    this.scene.launch('RaceScene', {
      carIndex: this.carIndex,
      paintIndex: this.paintIndex,
      trackIndex: this.trackIndex,
      demoMode: true
    });
    this.scene.bringToTop('MainMenuScene');
  }

  startRace() {
    SoundManager.unlock();
    SoundManager.playClick();
    if (this.scene.isActive('RaceScene')) {
      this.scene.stop('RaceScene');
    }
    this.scene.start('RaceScene', {
      carIndex: this.carIndex,
      paintIndex: this.paintIndex,
      trackIndex: this.trackIndex,
      proceduralSeed: this.useProcedural ? this.proceduralSeed : null,
      laps: this.laps,
      mode: this.mode,
      demoMode: false
    });
  }
}
