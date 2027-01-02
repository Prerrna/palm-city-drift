import { ComboScoreSystem } from '../systems/ComboScoreSystem.js';
import { SoundManager } from '../managers/SoundManager.js';
import { formatTime, loadPrefs, savePrefs } from '../data/catalog.js';

function ordinal(pos) {
  if (pos === 1) return '1ST';
  if (pos === 2) return '2ND';
  if (pos === 3) return '3RD';
  return `${pos}TH`;
}

export class UIOverlayScene extends Phaser.Scene {
  constructor() {
    super({ key: 'UIOverlayScene' });
    this.raceScene = null;
    this.car = null;
    this.resultsGroup = null;
    this.pauseGroup = null;
  }

  setCar(car) {
    this.car = car;
  }

  attachRace(raceScene) {
    this.raceScene = raceScene;
    this.car = raceScene.playerCar;
    this.resultsShown = false;
    if (this.resultsGroup) {
      this.resultsGroup.destroy(true);
      this.resultsGroup = null;
    }
    if (this.pauseGroup) {
      this.pauseGroup.destroy(true);
      this.pauseGroup = null;
    }
    if (this.trackNameText && raceScene.circuit) {
      this.trackNameText.setText(raceScene.circuit.name);
    }
  }

  create() {
    const { width, height } = this.scale;

    // ─── TOP-LEFT: Glassmorphic Position, Lap & Timer ───
    const tl = this.add.graphics();
    tl.fillStyle(0x060715, 0.78);
    tl.fillRoundedRect(18, 16, 260, 96, 12);
    tl.lineStyle(1.6, 0x00f0ff, 0.65);
    tl.strokeRoundedRect(18, 16, 260, 96, 12);
    tl.fillStyle(0x00f0ff, 0.85);
    tl.fillRect(18, 28, 3, 72);

    this.posText = this.add.text(36, 22, '4TH', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '42px',
      fontStyle: '900',
      color: '#ffdd00'
    });
    this.posSub = this.add.text(124, 42, '/ 4', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '17px',
      fontStyle: 'bold',
      color: '#9db4d8'
    });
    this.lapText = this.add.text(174, 32, 'LAP 1/3', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '15px',
      fontStyle: '900',
      color: '#00f0ff'
    });
    this.timeText = this.add.text(36, 78, 'TIME 00:00.00', {
      fontFamily: 'ui-monospace, Menlo, monospace',
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#eef6ff'
    });

    // ─── LEFT-MID: Live Leaderboard Tower ───
    this.lbGraphics = this.add.graphics();
    this.lbRows = Array.from({ length: 4 }, (_, i) => {
      const y = 132 + i * 24;
      return {
        name: this.add.text(44, y, '', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          fontStyle: '900',
          color: '#ffffff'
        }).setOrigin(0, 0.5),
        gap: this.add.text(210, y, '', {
          fontFamily: 'ui-monospace, Menlo, monospace',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#a8c6e8'
        }).setOrigin(1, 0.5)
      };
    });

    // ─── TOP-RIGHT: Live Minimap ───
    this.mapW = 198;
    this.mapH = 144;
    this.mapX = width - this.mapW - 18;
    this.mapY = 16;

    const mapBg = this.add.graphics();
    mapBg.fillStyle(0x060715, 0.8);
    mapBg.fillRoundedRect(this.mapX, this.mapY, this.mapW, this.mapH, 12);
    mapBg.lineStyle(1.6, 0xff2ea6, 0.6);
    mapBg.strokeRoundedRect(this.mapX, this.mapY, this.mapW, this.mapH, 12);

    this.trackNameText = this.add.text(this.mapX + this.mapW / 2, this.mapY + this.mapH - 12, '', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '10px',
      fontStyle: '900',
      color: '#b8d4f0'
    }).setOrigin(0.5);

    this.minimapGraphics = this.add.graphics();

    this.add.text(width - 20, this.mapY + this.mapH + 10, 'P: Pause · R: Restart · M: Audio', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#96b4d8',
      stroke: '#05050b',
      strokeThickness: 3
    }).setOrigin(1, 0);

    // ─── BOTTOM-LEFT: Drift Score & Combo ───
    const bl = this.add.graphics();
    bl.fillStyle(0x060715, 0.78);
    bl.fillRoundedRect(18, height - 114, 258, 96, 12);
    bl.lineStyle(1.6, 0xff2ea6, 0.65);
    bl.strokeRoundedRect(18, height - 114, 258, 96, 12);
    bl.fillStyle(0xff2ea6, 0.85);
    bl.fillRect(18, height - 102, 3, 72);

    this.comboText = this.add.text(34, height - 102, '1.0x', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '36px',
      fontStyle: '900',
      color: '#ff2ea6'
    });
    this.driftBadge = this.add.text(146, height - 90, 'GRIP', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '12px',
      fontStyle: '900',
      color: '#7da2c8'
    });
    this.angleText = this.add.text(146, height - 70, '0° SLIP', {
      fontFamily: 'ui-monospace, Menlo, monospace',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#6b85a8'
    });
    this.scoreText = this.add.text(34, height - 52, 'SCORE  0', {
      fontFamily: 'ui-monospace, Menlo, monospace',
      fontSize: '17px',
      fontStyle: 'bold',
      color: '#ffdd00'
    });

    // ─── BOTTOM-RIGHT: Radial RPM Arc Gauge, Gear, Speed & Nitro Bar ───
    const br = this.add.graphics();
    br.fillStyle(0x060715, 0.8);
    br.fillRoundedRect(width - 282, height - 126, 264, 108, 12);
    br.lineStyle(1.6, 0x00f0ff, 0.65);
    br.strokeRoundedRect(width - 282, height - 126, 264, 108, 12);

    this.gaugeGraphics = this.add.graphics();

    this.gearText = this.add.text(width - 230, height - 76, 'G1', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '20px',
      fontStyle: '900',
      color: '#ffdd00'
    }).setOrigin(0.5);

    this.speedText = this.add.text(width - 82, height - 80, '0', {
      fontFamily: 'ui-monospace, Menlo, monospace',
      fontSize: '46px',
      fontStyle: '900',
      color: '#00f0ff'
    }).setOrigin(1, 0.5);

    this.add.text(width - 74, height - 74, 'KM/H', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#8cc4e4'
    }).setOrigin(0, 0.5);

    this.add.text(width - 264, height - 45, 'NITRO [SHIFT]', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '10px',
      fontStyle: '900',
      color: '#b8e8ff'
    });
    this.boostBarGraphics = this.add.graphics();

    // ─── CENTER: F1 3-Light Start Gantry Countdown ───
    this.gantryGraphics = this.add.graphics();
    this.goText = this.add.text(width / 2, height / 2 - 46, 'GO!', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '112px',
      fontStyle: '900',
      color: '#39ff14',
      stroke: '#070713',
      strokeThickness: 12
    }).setOrigin(0.5).setAlpha(0);

    // ─── CENTER-TOP: Upcoming Corner Signifier, Sector Split & Callouts ───
    this.turnBanner = this.add.text(width / 2, 54, '', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '22px',
      fontStyle: '900',
      color: '#ffdd00',
      stroke: '#070713',
      strokeThickness: 6
    }).setOrigin(0.5).setAlpha(0);

    this.splitText = this.add.text(width / 2, 92, '', {
      fontFamily: 'ui-monospace, Menlo, monospace',
      fontSize: '18px',
      fontStyle: '900',
      color: '#39ff14',
      stroke: '#070713',
      strokeThickness: 5
    }).setOrigin(0.5).setAlpha(0);

    this.calloutText = this.add.text(width / 2, 146, '', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '30px',
      fontStyle: '900',
      color: '#00f0ff',
      stroke: '#070713',
      strokeThickness: 6
    }).setOrigin(0.5).setAlpha(0);

    // Touch controls for mobile/tablet
    if (this.sys.game.device.input.touch && !this.sys.game.device.os.desktop) {
      this.createTouchControls();
    }

    if (this.raceScene && this.raceScene.circuit) {
      this.trackNameText.setText(this.raceScene.circuit.name);
    }
  }

  createTouchControls() {
    const { width, height } = this.scale;
    const makeBtn = (x, y, label, onChange, color = 0x00f0ff) => {
      const g = this.add.graphics();
      g.fillStyle(color, 0.25);
      g.fillCircle(x, y, 36);
      g.lineStyle(2, color, 0.75);
      g.strokeCircle(x, y, 36);
      this.add.text(x, y, label, { fontSize: '18px', fontStyle: 'bold', color: '#fff' }).setOrigin(0.5);
      const z = this.add.zone(x, y, 76, 76).setInteractive();
      z.on('pointerdown', () => onChange(true));
      z.on('pointerup', () => onChange(false));
      z.on('pointerout', () => onChange(false));
    };
    const im = () => this.raceScene && this.raceScene.inputManager;
    makeBtn(68, height - 186, '◀', (v) => im() && (im().touchState.left = v));
    makeBtn(158, height - 186, '▶', (v) => im() && (im().touchState.right = v));
    makeBtn(width - 158, height - 186, 'DRF', (v) => im() && (im().touchState.drift = v), 0xff2ea6);
    makeBtn(width - 68, height - 186, 'NOS', (v) => im() && (im().touchState.boost = v), 0xffdd00);
    if (im()) im().touchState.throttle = true;
  }

  showCountdownLights(litCount, isGo) {
    const { width, height } = this.scale;
    const g = this.gantryGraphics;
    g.clear();
    if (isGo) {
      // Flash green GO lights briefly then clear
      const barW = 240;
      const barH = 68;
      const bx = width / 2 - barW / 2;
      const by = height / 2 - 150;
      g.fillStyle(0x0a0c1e, 0.92);
      g.fillRoundedRect(bx, by, barW, barH, 16);
      g.lineStyle(2.5, 0x39ff14, 0.9);
      g.strokeRoundedRect(bx, by, barW, barH, 16);
      for (let i = 0; i < 3; i++) {
        g.fillStyle(0x39ff14, 1);
        g.fillCircle(width / 2 + (i - 1) * 66, by + barH / 2, 20);
      }
      this.time.delayedCall(620, () => g.clear());

      this.goText.setAlpha(1).setScale(1.45);
      this.tweens.killTweensOf(this.goText);
      this.tweens.add({
        targets: this.goText,
        scale: 0.95,
        alpha: 0,
        duration: 850,
        ease: 'Cubic.easeOut'
      });
      return;
    }

    const barW = 240;
    const barH = 68;
    const bx = width / 2 - barW / 2;
    const by = height / 2 - 150;
    g.fillStyle(0x0a0c1e, 0.92);
    g.fillRoundedRect(bx, by, barW, barH, 16);
    g.lineStyle(2.5, 0xff2ea6, 0.75);
    g.strokeRoundedRect(bx, by, barW, barH, 16);
    for (let i = 0; i < 3; i++) {
      const active = i < litCount;
      g.fillStyle(active ? 0xff264e : 0x241624, 1);
      g.fillCircle(width / 2 + (i - 1) * 66, by + barH / 2, 20);
      if (active) {
        g.lineStyle(3, 0xff9bb0, 0.8);
        g.strokeCircle(width / 2 + (i - 1) * 66, by + barH / 2, 20);
      }
    }
  }

  showSplit(deltaMs) {
    const faster = deltaMs <= 0;
    const sec = (Math.abs(deltaMs) / 1000).toFixed(2);
    this.splitText
      .setText(`${faster ? '-' : '+'}${sec}s SECTOR`)
      .setColor(faster ? '#39ff14' : '#ff4d6d')
      .setAlpha(1);
    this.tweens.killTweensOf(this.splitText);
    this.tweens.add({
      targets: this.splitText,
      alpha: 0,
      duration: 1700,
      delay: 600,
      ease: 'Cubic.easeOut'
    });
  }

  showCallout(text, color = '#00f0ff') {
    this.calloutText.setText(text).setColor(color).setAlpha(1).setY(156).setScale(1.15);
    this.tweens.killTweensOf(this.calloutText);
    this.tweens.add({
      targets: this.calloutText,
      y: 118,
      scale: 1.0,
      alpha: 0,
      duration: 1050,
      ease: 'Cubic.easeOut'
    });
  }

  setPaused(paused) {
    if (this.pauseGroup) {
      this.pauseGroup.destroy(true);
      this.pauseGroup = null;
    }
    if (!paused) return;

    const { width, height } = this.scale;
    const grp = this.add.container(0, 0);
    this.pauseGroup = grp;

    const dim = this.add.graphics();
    dim.fillStyle(0x04040e, 0.72);
    dim.fillRect(0, 0, width, height);
    grp.add(dim);

    const cx = width / 2;
    const cy = height / 2;
    const card = this.add.graphics();
    card.fillStyle(0x0a0d22, 0.96);
    card.fillRoundedRect(cx - 190, cy - 175, 380, 350, 18);
    card.lineStyle(2.5, 0x00f0ff, 0.85);
    card.strokeRoundedRect(cx - 190, cy - 175, 380, 350, 18);
    grp.add(card);

    grp.add(this.add.text(cx, cy - 122, 'PAUSED', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '36px',
      fontStyle: '900',
      color: '#00f0ff'
    }).setOrigin(0.5));

    const prefs = loadPrefs();
    const btns = [
      ['RESUME', 0x00f0ff, '#070713', () => this.raceScene.togglePause()],
      ['RESTART', 0xff2ea6, '#ffffff', () => this.raceScene.restartRace()],
      [prefs.muted ? 'AUDIO: OFF' : 'AUDIO: ON', 0x20264a, '#d8ebff', (txt) => {
        const m = SoundManager.toggleMute();
        const cur = loadPrefs();
        cur.muted = m;
        savePrefs(cur);
        txt.setText(m ? 'AUDIO: OFF' : 'AUDIO: ON');
      }],
      ['MAIN MENU', 0x1a1e38, '#a8c2e2', () => this.raceScene.returnToMenu()]
    ];

    btns.forEach(([label, fill, color, onClick], i) => {
      const by = cy - 48 + i * 58;
      const g = this.add.graphics();
      g.fillStyle(fill, 1);
      g.fillRoundedRect(cx - 125, by - 21, 250, 42, 10);
      grp.add(g);
      const t = this.add.text(cx, by, label, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: '900',
        color
      }).setOrigin(0.5);
      grp.add(t);
      const z = this.add.zone(cx, by, 250, 42).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => onClick(t));
      grp.add(z);
    });
  }

  showResults(data) {
    if (this.resultsShown) return;
    this.resultsShown = true;

    const { width, height } = this.scale;
    const grp = this.add.container(0, 0);
    this.resultsGroup = grp;

    const backdrop = this.add.graphics();
    backdrop.fillStyle(0x04040e, 0.76);
    backdrop.fillRect(0, 0, width, height);
    grp.add(backdrop);

    const cw = 540;
    const ch = 430;
    const cx = width / 2;
    const cy = height / 2;

    const card = this.add.graphics();
    card.fillStyle(0x0a0d24, 0.96);
    card.fillRoundedRect(cx - cw / 2, cy - ch / 2, cw, ch, 18);
    card.lineStyle(3, data.position === 1 ? 0xffdd00 : 0x00f0ff, 0.95);
    card.strokeRoundedRect(cx - cw / 2, cy - ch / 2, cw, ch, 18);
    grp.add(card);

    const titleColor = data.isSolo ? '#00f0ff' : data.position === 1 ? '#ffdd00' : data.position === 2 ? '#00f0ff' : '#ff2ea6';
    const title = data.isSolo
      ? 'SESSION COMPLETE'
      : data.position === 1
        ? 'VICTORY!'
        : `FINISHED ${ordinal(data.position)}`;
    grp.add(this.add.text(cx, cy - 160, title, {
      fontFamily: 'system-ui, sans-serif',
      fontSize: data.isSolo ? '36px' : '48px',
      fontStyle: '900',
      color: titleColor
    }).setOrigin(0.5));

    grp.add(this.add.text(cx, cy - 114, data.trackName + (data.isNewBest ? '  ·  NEW RECORD!' : ''), {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '14px',
      fontStyle: '900',
      color: data.isNewBest ? '#39ff14' : '#a8c2e2'
    }).setOrigin(0.5));

    const rows = [
      ['TOTAL TIME', data.totalTime, '#ffffff'],
      ['BEST LAP', data.bestLap, '#00f0ff'],
      ['DRIFT SCORE', data.score.toLocaleString(), '#ff2ea6'],
      ['MAX COMBO', `${data.maxCombo}x`, '#39ff14'],
      ['CREDITS EARNED', `+${data.credits} NC`, '#ffdd00']
    ];
    rows.forEach(([label, value, color], idx) => {
      const ry = cy - 58 + idx * 38;
      grp.add(this.add.text(cx - 190, ry, label, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#8ca6cc'
      }).setOrigin(0, 0.5));
      grp.add(this.add.text(cx + 190, ry, value, {
        fontFamily: 'ui-monospace, Menlo, monospace',
        fontSize: '19px',
        fontStyle: 'bold',
        color
      }).setOrigin(1, 0.5));
    });

    const addBtn = (bx, by, bw, label, fill, textColor, cb) => {
      const bg = this.add.graphics();
      bg.fillStyle(fill, 1);
      bg.fillRoundedRect(bx - bw / 2, by - 23, bw, 46, 10);
      grp.add(bg);
      grp.add(this.add.text(bx, by, label, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '14px',
        fontStyle: '900',
        color: textColor
      }).setOrigin(0.5));
      const zone = this.add.zone(bx, by, bw, 46).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', cb);
      grp.add(zone);
    };

    const by = cy + 162;
    addBtn(cx - 154, by, 140, 'RACE AGAIN', 0x00f0ff, '#070713', () => this.raceScene.restartRace());
    addBtn(cx, by, 140, 'NEXT TRACK', 0xff2ea6, '#ffffff', () => this.raceScene.nextTrack());
    addBtn(cx + 154, by, 140, 'MENU', 0x262a4c, '#e0eeff', () => this.raceScene.returnToMenu());
  }

  update() {
    if (!this.raceScene || !this.car) return;

    const rs = this.raceScene;
    const car = this.car;
    const total = rs.racers.length;

    // Position / Lap / Timer
    this.posText.setText(total === 1 ? 'SOLO' : ordinal(rs.playerPosition));
    this.posText.setColor(total === 1 ? '#00f0ff' : rs.playerPosition === 1 ? '#ffdd00' : rs.playerPosition === 2 ? '#00f0ff' : '#ffffff');
    this.posSub.setText(total === 1 ? '' : `/ ${total}`);
    this.lapText.setText(`LAP ${Math.min(car.lap, rs.circuit.laps)}/${rs.circuit.laps}`);
    this.timeText.setText(`TIME ${formatTime(rs.raceElapsedMs)}`);

    // Live leaderboard tower (hidden in solo time trial)
    this.lbGraphics.clear();
    if (total > 1 && rs.standings.length > 0) {
      this.lbGraphics.fillStyle(0x060715, 0.72);
      this.lbGraphics.fillRoundedRect(18, 120, 200, rs.standings.length * 24 + 8, 10);
      rs.standings.forEach((entry, i) => {
        const y = 132 + i * 24;
        const cInt = parseInt(entry.color.replace('#', ''), 16);
        this.lbGraphics.fillStyle(cInt, entry.isPlayer ? 1 : 0.75);
        this.lbGraphics.fillRect(26, y - 7, 4, 14);
        if (entry.isPlayer) {
          this.lbGraphics.fillStyle(0xffffff, 0.08);
          this.lbGraphics.fillRect(30, y - 10, 184, 20);
        }
        this.lbRows[i].name.setText(`${entry.pos}. ${entry.name}`).setColor(entry.isPlayer ? '#ffffff' : '#b8d0ec');
        this.lbRows[i].gap.setText(i === 0 ? 'LEAD' : `+${entry.gapSec.toFixed(1)}s`);
      });
    } else {
      this.lbRows.forEach((r) => { r.name.setText(''); r.gap.setText(''); });
    }

    // Score, Combo & Drift Slip Angle
    const mult = ComboScoreSystem.multiplier;
    this.comboText.setText(`${mult.toFixed(1)}x`);
    this.comboText.setColor(mult >= 4 ? '#ffdd00' : mult >= 2 ? '#ff2ea6' : '#00f0ff');
    this.scoreText.setText(`SCORE  ${Math.floor(ComboScoreSystem.sessionScore).toLocaleString()}`);
    this.angleText.setText(`${Math.round(Math.abs(car.driftAngleDeg || 0))}° SLIP`);

    if (car.boostActive || car.boostPadTimer > 0) {
      this.driftBadge.setText('BOOST!').setColor('#39ff14');
    } else if (car.inSweetSpot) {
      this.driftBadge.setText('SWEET SPOT').setColor('#ffdd00');
    } else if (car.driftState === 'DRIFT') {
      this.driftBadge.setText('DRIFTING').setColor('#ff2ea6');
    } else {
      this.driftBadge.setText('GRIP').setColor('#7da2c8');
    }

    // Radial RPM Arc Gauge + Digital Speed + Virtual Gear
    const { width, height } = this.scale;
    const speedRatio = Math.min(1.3, car.speed / (car.stats.maxSpeed || 540));
    const gear = SoundManager.getGearFromRatio(speedRatio);
    this.gearText.setText(`G${gear}`);
    const kmh = Math.round(car.speed * 0.42);
    this.speedText.setText(String(kmh));
    this.speedText.setColor(car.boostActive || car.boostPadTimer > 0 ? '#39ff14' : '#00f0ff');

    const gCx = width - 230;
    const gCy = height - 76;
    const gR = 29;
    const gg = this.gaugeGraphics;
    gg.clear();
    gg.lineStyle(5, 0x1a1e3a, 1);
    gg.beginPath();
    gg.arc(gCx, gCy, gR, Math.PI * 0.78, Math.PI * 2.22, false);
    gg.strokePath();

    const activeRatio = Math.min(1, speedRatio);
    const arcColor = car.boostActive || car.boostPadTimer > 0 ? 0x39ff14 : activeRatio > 0.85 ? 0xff2ea6 : 0x00f0ff;
    gg.lineStyle(5, arcColor, 1);
    gg.beginPath();
    gg.arc(gCx, gCy, gR, Math.PI * 0.78, Math.PI * 0.78 + Math.PI * 1.44 * activeRatio, false);
    gg.strokePath();

    // Nitro Boost Bar
    const bx = width - 264;
    const by = height - 29;
    const bw = 228;
    const bh = 11;
    const bg = this.boostBarGraphics;
    bg.clear();
    bg.fillStyle(0x181b36, 1);
    bg.fillRoundedRect(bx, by, bw, bh, 5.5);
    const ratio = Math.max(0, Math.min(1, car.boostCharge / 100));
    const ready = car.boostCharge >= 25;
    bg.fillStyle(car.boostActive ? 0x39ff14 : ready ? 0x00f0ff : 0x4b5d85, 1);
    bg.fillRoundedRect(bx, by, bw * ratio, bh, 5.5);
    bg.fillStyle(0xffffff, 0.75);
    bg.fillRect(bx + bw * 0.25, by, 2, bh);

    // Upcoming sharp turn banner
    if (rs.upcomingTurn) {
      const arrow = rs.upcomingTurn.dir === 'RIGHT' ? '↱' : '↰';
      this.turnBanner
        .setText(`${arrow}  ${rs.upcomingTurn.severity} ${rs.upcomingTurn.dir}  ${arrow}`)
        .setColor(rs.upcomingTurn.severity === 'HAIRPIN' ? '#ff3b5c' : '#ffdd00')
        .setAlpha(0.7 + 0.3 * Math.sin(this.time.now * 0.014));
    } else {
      this.turnBanner.setAlpha(0);
    }

    // Live Minimap
    this.drawMinimap(rs);
  }

  drawMinimap(rs) {
    const circuit = rs.circuit;
    if (!circuit) return;
    const g = this.minimapGraphics;
    g.clear();

    const pad = 16;
    const availW = this.mapW - pad * 2;
    const availH = this.mapH - pad * 2 - 14;
    const scale = Math.min(availW / circuit.width, availH / circuit.height);
    const offsetX = this.mapX + (this.mapW - circuit.width * scale) / 2;
    const offsetY = this.mapY + (this.mapH - 14 - circuit.height * scale) / 2;

    const samples = circuit.samples;
    g.lineStyle(6, circuit.palette.edgeOuter, 0.22);
    g.beginPath();
    g.moveTo(offsetX + samples[0].x * scale, offsetY + samples[0].y * scale);
    for (let i = 2; i < samples.length; i += 2) {
      g.lineTo(offsetX + samples[i].x * scale, offsetY + samples[i].y * scale);
    }
    g.closePath();
    g.strokePath();

    g.lineStyle(2.8, circuit.palette.edgeOuter, 0.9);
    g.strokePath();

    g.fillStyle(0xffffff, 0.95);
    g.fillCircle(offsetX + samples[0].x * scale, offsetY + samples[0].y * scale, 3.2);

    if (rs.ghostCar) {
      g.fillStyle(0xff2ea6, 0.72);
      g.fillCircle(offsetX + rs.ghostCar.x * scale, offsetY + rs.ghostCar.y * scale, 3.5);
    }

    for (const racer of rs.racers) {
      if (racer.isPlayer) continue;
      g.fillStyle(racer.primaryColor, 0.95);
      g.fillCircle(offsetX + racer.x * scale, offsetY + racer.y * scale, 3.6);
    }

    const px = offsetX + rs.playerCar.x * scale;
    const py = offsetY + rs.playerCar.y * scale;
    g.fillStyle(0x00f0ff, 0.55);
    g.fillCircle(px, py, 7.5);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(px, py, 3.8);
  }
}
