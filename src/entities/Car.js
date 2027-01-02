import { CARS } from '../data/catalog.js';
import { FXAssets } from '../systems/FXAssets.js';

function traceBodyPath(ctx, style) {
  ctx.beginPath();
  switch (style) {
    case 'porsche':
      // Wide rear hips, sculpted sloping front fenders
      ctx.moveTo(30, -5);
      ctx.quadraticCurveTo(33, 0, 30, 5);
      ctx.quadraticCurveTo(25, 13.5, 13, 14);
      ctx.lineTo(2, 13);
      ctx.quadraticCurveTo(-11, 16.8, -22, 16);
      ctx.quadraticCurveTo(-29, 13.5, -28, 7);
      ctx.lineTo(-28, -7);
      ctx.quadraticCurveTo(-29, -13.5, -22, -16);
      ctx.quadraticCurveTo(-11, -16.8, 2, -13);
      ctx.lineTo(13, -14);
      ctx.quadraticCurveTo(25, -13.5, 30, -5);
      break;
    case 'gtr':
      // Crisp, boxy iconic R34 JDM coupe silhouette
      ctx.moveTo(30, -10);
      ctx.lineTo(31, -4);
      ctx.lineTo(31, 4);
      ctx.lineTo(30, 10);
      ctx.lineTo(24, 14);
      ctx.lineTo(-24, 14.5);
      ctx.lineTo(-28, 12.5);
      ctx.lineTo(-28, -12.5);
      ctx.lineTo(-24, -14.5);
      ctx.lineTo(24, -14);
      break;
    case 'lambo':
      // Sharp jagged stealth wedge (Aventador SVJ)
      ctx.moveTo(32, -4.5);
      ctx.lineTo(32, 4.5);
      ctx.lineTo(19, 14);
      ctx.lineTo(5, 16.5);
      ctx.lineTo(-14, 17);
      ctx.lineTo(-27, 13.5);
      ctx.lineTo(-29, 8);
      ctx.lineTo(-29, -8);
      ctx.lineTo(-27, -13.5);
      ctx.lineTo(-14, -17);
      ctx.lineTo(5, -16.5);
      ctx.lineTo(19, -14);
      break;
    case 'f40':
      // Iconic low boxy 80s wedge with crisp squared rear
      ctx.moveTo(31, -6);
      ctx.lineTo(32, 0);
      ctx.lineTo(31, 6);
      ctx.lineTo(18, 14.5);
      ctx.lineTo(-22, 16);
      ctx.lineTo(-29, 15.5);
      ctx.lineTo(-29, -15.5);
      ctx.lineTo(-22, -16);
      ctx.lineTo(18, -14.5);
      break;
    case 'bugatti':
      // Sleek curved widebody hypercar (Chiron)
      ctx.moveTo(32, 0);
      ctx.quadraticCurveTo(28, -12, 13, -15.5);
      ctx.lineTo(-13, -17);
      ctx.quadraticCurveTo(-28, -16, -28, -6);
      ctx.lineTo(-28, 6);
      ctx.quadraticCurveTo(-28, 16, -13, 17);
      ctx.lineTo(13, 15.5);
      ctx.quadraticCurveTo(28, 12, 32, 0);
      break;
    case 'mustang':
      // Wide aggressive muscle coupe with long squared hood
      ctx.moveTo(31, -9);
      ctx.lineTo(32, -4);
      ctx.lineTo(32, 4);
      ctx.lineTo(31, 9);
      ctx.lineTo(25, 14.8);
      ctx.lineTo(-19, 15.5);
      ctx.lineTo(-28, 13.5);
      ctx.lineTo(-29, 0);
      ctx.lineTo(-28, -13.5);
      ctx.lineTo(-19, -15.5);
      ctx.lineTo(25, -14.8);
      break;
    case 'supra':
      // Smooth flowing 90s curves (Supra MK4)
      ctx.moveTo(30, -5);
      ctx.quadraticCurveTo(33, 0, 30, 5);
      ctx.quadraticCurveTo(23, 14, 10, 14.5);
      ctx.lineTo(-16, 15.2);
      ctx.quadraticCurveTo(-27, 14, -28, 6);
      ctx.lineTo(-28, -6);
      ctx.quadraticCurveTo(-27, -14, -16, -15.2);
      ctx.lineTo(10, -14.5);
      ctx.quadraticCurveTo(23, -14, 30, -5);
      break;
    case 'mclaren':
    default:
      // Sculpted aero teardrop hypercar (McLaren P1)
      ctx.moveTo(32, 0);
      ctx.quadraticCurveTo(25, -13, 10, -15.5);
      ctx.quadraticCurveTo(-2, -13.5, -10, -16.5);
      ctx.quadraticCurveTo(-26, -16, -28, -7);
      ctx.lineTo(-28, 7);
      ctx.quadraticCurveTo(-26, 16, -10, 16.5);
      ctx.quadraticCurveTo(-2, 13.5, 10, 15.5);
      ctx.quadraticCurveTo(25, 13, 32, 0);
      break;
  }
  ctx.closePath();
}

/**
 * Shared crisp multi-layer real-car artwork renderer (used both for
 * live racing sprites AND the rotating showroom garage / card grid!).
 */
export function drawCarArt(ctx, carDef, cx, cy, scale = 1, steerAngle = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const primary = `#${carDef.primaryColor.toString(16).padStart(6, '0')}`;
  const secondary = `#${carDef.secondaryColor.toString(16).padStart(6, '0')}`;
  const accent = `#${carDef.accentColor.toString(16).padStart(6, '0')}`;

  // Subtle neon ambient halo
  const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 38);
  glow.addColorStop(0, primary + '70');
  glow.addColorStop(0.55, primary + '26');
  glow.addColorStop(1, primary + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(-44, -32, 88, 64);

  // Rear wide tires
  ctx.fillStyle = '#05060b';
  ctx.fillRect(-21, -18.5, 13.5, 6);
  ctx.fillRect(-21, 12.5, 13.5, 6);

  // Front steerable tires
  for (const wy of [-15, 15]) {
    ctx.save();
    ctx.translate(15.5, wy);
    ctx.rotate(steerAngle);
    ctx.fillStyle = '#05060b';
    ctx.fillRect(-6, -2.7, 12, 5.4);
    ctx.fillStyle = '#2b3048';
    ctx.fillRect(-2.5, -1.6, 5, 3.2);
    ctx.restore();
  }

  // Main painted body
  traceBodyPath(ctx, carDef.style);
  const isLightBody = carDef.style === 'mustang' && carDef.paintId === 'factory';
  const bodyGrad = ctx.createLinearGradient(-28, -16, 32, 16);
  if (carDef.style === 'bugatti') {
    bodyGrad.addColorStop(0, secondary);
    bodyGrad.addColorStop(0.46, secondary);
    bodyGrad.addColorStop(0.52, primary);
    bodyGrad.addColorStop(1, primary);
  } else if (isLightBody) {
    bodyGrad.addColorStop(0, '#cfd8e8');
    bodyGrad.addColorStop(0.5, '#f5f8ff');
    bodyGrad.addColorStop(1, '#dce4f4');
  } else {
    bodyGrad.addColorStop(0, secondary);
    bodyGrad.addColorStop(0.4, primary);
    bodyGrad.addColorStop(1, primary);
  }
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Crisp glowing outline edge
  ctx.lineWidth = 1.9;
  ctx.strokeStyle = primary;
  ctx.shadowColor = primary;
  ctx.shadowBlur = 7;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Model-specific iconic liveries, ducts, stripes, and engine covers
  switch (carDef.style) {
    case 'porsche':
      // Hood race stripe + side GT3 decal stripes + black louver vents
      ctx.fillStyle = secondary;
      ctx.fillRect(-10, -14.2, 24, 1.8);
      ctx.fillRect(-10, 12.4, 24, 1.8);
      ctx.fillStyle = accent;
      ctx.fillRect(15, -10.5, 4, 2.2);
      ctx.fillRect(15, 8.3, 4, 2.2);
      // Iconic sloping decklid vent louvers
      ctx.fillStyle = '#0d1018';
      for (let x = -22; x <= -14; x += 2.6) {
        ctx.fillRect(x, -6.5, 1.5, 13);
      }
      break;

    case 'gtr':
      // Twin subtle Nismo/Bayside hood stripes + twin hood vents
      ctx.fillStyle = accent + 'bb';
      ctx.fillRect(-20, -2.2, 46, 1.2);
      ctx.fillRect(-20, 1.0, 46, 1.2);
      ctx.fillStyle = '#080b14';
      ctx.fillRect(16, -6, 6, 3);
      ctx.fillRect(16, 3, 6, 3);
      break;

    case 'lambo':
      // Center matte carbon spine + stealth hexagonal engine louvers
      ctx.fillStyle = '#11141d';
      ctx.fillRect(-24, -4.5, 14, 9);
      ctx.fillRect(13, -7, 8, 2.2);
      ctx.fillRect(13, 4.8, 8, 2.2);
      ctx.strokeStyle = primary;
      ctx.lineWidth = 0.9;
      for (let x = -22; x <= -12; x += 3) {
        ctx.beginPath();
        ctx.moveTo(x, -3.5);
        ctx.lineTo(x + 2, 3.5);
        ctx.stroke();
      }
      break;

    case 'f40':
      // Iconic F40 NACA hood ducts & louvered Lexan rear V8 bay
      ctx.fillStyle = '#12080a';
      ctx.beginPath();
      ctx.moveTo(22, -6); ctx.lineTo(14, -7.5); ctx.lineTo(14, -4.5); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(22, 6); ctx.lineTo(14, 4.5); ctx.lineTo(14, 7.5); ctx.closePath(); ctx.fill();
      // Rear black louvers showing V8
      ctx.fillStyle = '#100c10';
      ctx.fillRect(-23, -8.5, 13, 17);
      ctx.fillStyle = primary + 'aa';
      for (let x = -22; x <= -12; x += 2.6) {
        ctx.fillRect(x, -7.5, 1.1, 15);
      }
      break;

    case 'bugatti':
      // Signature Chiron C-curve division + quad exhaust rear trim + horseshoe nose
      ctx.strokeStyle = accent + 'dd';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-2, -16);
      ctx.quadraticCurveTo(8, 0, -2, 16);
      ctx.stroke();
      ctx.fillStyle = '#090b12';
      ctx.fillRect(28, -4.5, 3, 9);
      break;

    case 'mustang':
      // Twin bold Shelby Le Mans racing stripes down the whole length!
      ctx.fillStyle = secondary;
      ctx.fillRect(-27, -5.2, 58, 3.8);
      ctx.fillRect(-27, 1.4, 58, 3.8);
      // Aggressive hood power bulge vent
      ctx.fillStyle = '#0c101a';
      ctx.fillRect(13, -4.2, 9, 8.4);
      break;

    case 'supra':
      // Smooth hood scoop vent + side skirt accents
      ctx.fillStyle = '#18100c';
      ctx.fillRect(14, -3.5, 7, 2.2);
      ctx.fillRect(-6, -14.2, 14, 1.5);
      ctx.fillRect(-6, 12.7, 14, 1.5);
      break;

    case 'mclaren':
    default:
      // Signature carbon teardrop hood & side aero blades
      ctx.fillStyle = '#0c0f17';
      ctx.beginPath();
      ctx.moveTo(26, -5);
      ctx.lineTo(14, -8);
      ctx.lineTo(14, 8);
      ctx.lineTo(26, 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-16, -15, 18, 2.6);
      ctx.fillRect(-16, 12.4, 18, 2.6);
      break;
  }

  // Glossy metallic clearcoat highlight ribbon
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(24, -10.5);
  ctx.lineTo(-16, -12);
  ctx.lineTo(-16, -8.5);
  ctx.lineTo(24, -7.2);
  ctx.closePath();
  ctx.fill();

  // Tinted canopy / greenhouse windshield
  ctx.beginPath();
  if (carDef.style === 'mclaren' || carDef.style === 'bugatti') {
    // Teardrop canopy
    ctx.moveTo(13, -8.2);
    ctx.quadraticCurveTo(19, 0, 13, 8.2);
    ctx.lineTo(-8, 7.6);
    ctx.quadraticCurveTo(-16, 0, -8, -7.6);
  } else if (carDef.style === 'mustang' || carDef.style === 'gtr') {
    // Crisp coupe cabin
    ctx.moveTo(9, -9.8);
    ctx.lineTo(13, 0);
    ctx.lineTo(9, 9.8);
    ctx.lineTo(-13, 9.5);
    ctx.lineTo(-15, 0);
    ctx.lineTo(-13, -9.5);
  } else {
    ctx.moveTo(11, -9);
    ctx.quadraticCurveTo(17, 0, 11, 9);
    ctx.lineTo(-9, 9.2);
    ctx.quadraticCurveTo(-15, 0, -9, -9.2);
  }
  ctx.closePath();
  const glassGrad = ctx.createLinearGradient(-12, -9, 14, 9);
  glassGrad.addColorStop(0, '#050a14');
  glassGrad.addColorStop(0.55, '#132f50');
  glassGrad.addColorStop(1, '#265c8c');
  ctx.fillStyle = glassGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Glass diagonal reflection streak
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.moveTo(8, -6.5);
  ctx.lineTo(12, -2);
  ctx.lineTo(2, 5.5);
  ctx.lineTo(-2, 2);
  ctx.closePath();
  ctx.fill();

  // Rear spoilers / wings matching each real car!
  ctx.fillStyle = '#090b12';
  ctx.strokeStyle = primary;
  ctx.lineWidth = 1.4;
  if (carDef.style === 'porsche') {
    // Huge swan-neck GT3 RS wing
    ctx.fillRect(-31, -17, 7, 34);
    ctx.strokeRect(-31, -17, 7, 34);
    ctx.fillStyle = primary;
    ctx.fillRect(-32, -17.5, 9, 2.2);
    ctx.fillRect(-32, 15.3, 9, 2.2);
  } else if (carDef.style === 'f40') {
    // Iconic integrated full-width boxy F40 wing
    ctx.fillStyle = primary;
    ctx.fillRect(-30, -16.2, 6, 32.4);
    ctx.strokeStyle = '#380409';
    ctx.strokeRect(-30, -16.2, 6, 32.4);
  } else if (carDef.style === 'supra') {
    // Curved iconic hoop spoiler
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(-25, -15);
    ctx.quadraticCurveTo(-30, 0, -25, 15);
    ctx.lineTo(-21, 14);
    ctx.quadraticCurveTo(-25, 0, -21, -14);
    ctx.closePath();
    ctx.fill();
  } else if (carDef.style === 'lambo' || carDef.style === 'gtr' || carDef.style === 'mclaren') {
    // Wide carbon aero GT wing
    ctx.fillRect(-30, -15.5, 6.2, 31);
    ctx.strokeRect(-30, -15.5, 6.2, 31);
  } else if (carDef.style === 'mustang') {
    // Sleek ducktail lip spoiler
    ctx.fillStyle = secondary;
    ctx.fillRect(-29, -13, 3.8, 26);
  }

  // Headlights (distinct shape per car!)
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = 8;
  if (carDef.style === 'porsche') {
    // Iconic oval headlights
    ctx.beginPath(); ctx.ellipse(24.5, -9.5, 3.2, 2.4, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(24.5, 9.5, 3.2, 2.4, -0.25, 0, Math.PI * 2); ctx.fill();
  } else if (carDef.style === 'bugatti') {
    // Quad mini-LED strips
    ctx.fillRect(25, -10, 4, 2); ctx.fillRect(25, -7, 4, 1.8);
    ctx.fillRect(25, 5.2, 4, 1.8); ctx.fillRect(25, 8, 4, 2);
  } else {
    ctx.fillRect(24, -11.5, 5, 3.6);
    ctx.fillRect(24, 7.9, 5, 3.6);
  }

  // Taillights (quad lamps for GTR/F40, full light bar for Bugatti/Porsche!)
  ctx.fillStyle = '#ff1744';
  ctx.shadowColor = '#ff1744';
  ctx.shadowBlur = 9;
  if (carDef.style === 'bugatti' || carDef.style === 'porsche') {
    ctx.fillRect(-28.5, -11.5, 2.4, 23);
  } else if (carDef.style === 'gtr' || carDef.style === 'f40') {
    ctx.beginPath(); ctx.arc(-27.8, -9.5, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-27.8, -5, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-27.8, 5, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-27.8, 9.5, 2.2, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillRect(-28.2, -11.5, 2.8, 6.8);
    ctx.fillRect(-28.2, 4.7, 2.8, 6.8);
  }

  ctx.restore();
}

function ensureCarTexture(scene, carDef) {
  const key = `car-real-${carDef.id}-${carDef.primaryColor.toString(16)}-${carDef.secondaryColor.toString(16)}`;
  if (scene.textures.exists(key)) return key;

  const w = 100;
  const h = 68;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  drawCarArt(ctx, carDef, w / 2, h / 2, 1.0, 0);
  scene.textures.addCanvas(key, canvas);
  return key;
}

export class Car extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, carDef = CARS[0], options = {}) {
    FXAssets.ensureAll(scene);
    const texKey = ensureCarTexture(scene, carDef);
    super(scene, x, y, texKey);

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.carDef = carDef;
    this.isPlayer = Boolean(options.isPlayer);
    this.name = options.name || carDef.shortName || carDef.name;
    this.primaryColor = carDef.primaryColor;
    this.baseMaxSpeed = carDef.stats.maxSpeed;

    // Velocity & drift state
    this.vx = 0;
    this.vy = 0;
    this.speed = 0;
    this.driftState = 'GRIP';
    this.driftAngle = 0;
    this.driftAngleDeg = 0;
    this.driftDuration = 0;
    this.inSweetSpot = false;
    this.boostCharge = options.isPlayer ? 45 : 25;
    this.boostTimer = 0;
    this.boostPadTimer = 0;
    this.boostActive = false;
    this.nearMissCooldown = 0;
    this.padCooldown = 0;

    // Race progress state
    this.sampleIndex = -1;
    this.prevSampleIndex = -1;
    this.trackOffset = 0;
    this.lap = 1;
    this.checkpointMask = 0;
    this.totalProgress = 0;
    this.finished = false;
    this.finishTime = 0;
    this.lapStartTime = 0;
    this.lastSectorTime = 0;
    this.bestLapTime = Infinity;
    this.sessionScore = 0;
    this.lightTrail = [];

    this.stats = { ...carDef.stats };
    this.input = {
      steer: 0,
      throttle: 0,
      brake: false,
      handbrake: false,
      boost: false
    };

    this.setDepth(options.isPlayer ? 12 : 10);
    this.setOrigin(0.5, 0.5);
    this.body.setCircle(18, 32, 16);

    // Grounded 2.5D drop shadow beneath car
    this.shadowSprite = scene.add.graphics();
    this.shadowSprite.fillStyle(0x000000, 0.48);
    this.shadowSprite.fillRoundedRect(-29, -15, 60, 30, 10);
    this.shadowSprite.setDepth(this.depth - 3);

    // Dynamic additive neon underglow halo
    this.glowSprite = scene.add.image(x, y, 'fx-glow')
      .setDepth(this.depth - 2)
      .setScale(1.2)
      .setTint(this.primaryColor)
      .setAlpha(0.32)
      .setBlendMode(Phaser.BlendModes.ADD);

    this.fxGraphics = scene.add.graphics().setDepth(this.depth - 1);
    this.trailGraphics = scene.add.graphics().setDepth(this.depth - 4);

    if (!this.isPlayer && options.showLabel !== false) {
      this.labelText = scene.add.text(x, y - 36, this.name, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '11px',
        fontStyle: '900',
        color: carDef.glowColor,
        stroke: '#05050b',
        strokeThickness: 3
      }).setOrigin(0.5).setDepth(16).setAlpha(0.92);
    }

    this.update();
  }

  getRearTirePositions() {
    const cos = Math.cos(this.rotation);
    const sin = Math.sin(this.rotation);
    const back = -18;
    const spread = 13;
    return [
      { x: this.x + cos * back - sin * spread, y: this.y + sin * back + cos * spread },
      { x: this.x + cos * back + sin * spread, y: this.y + sin * back - cos * spread }
    ];
  }

  getTaillightPositions() {
    const cos = Math.cos(this.rotation);
    const sin = Math.sin(this.rotation);
    const back = -28;
    const spread = 8.5;
    return [
      { x: this.x + cos * back - sin * spread, y: this.y + sin * back + cos * spread },
      { x: this.x + cos * back + sin * spread, y: this.y + sin * back - cos * spread }
    ];
  }

  update() {
    if (this.shadowSprite) {
      this.shadowSprite.setPosition(this.x + 7, this.y + 9);
      this.shadowSprite.setRotation(this.rotation);
    }

    const isBoosting = this.boostActive || this.boostPadTimer > 0;

    if (this.glowSprite) {
      this.glowSprite.setPosition(this.x, this.y);
      this.glowSprite.setScale(isBoosting ? 1.58 : this.inSweetSpot ? 1.42 : 1.15);
      this.glowSprite.setAlpha(isBoosting ? 0.56 : this.inSweetSpot ? 0.48 : 0.28);
      this.glowSprite.setTint(this.inSweetSpot && !isBoosting ? 0xffdd00 : this.primaryColor);
    }

    if (this.trailGraphics) {
      const showTrail = isBoosting || this.driftState === 'DRIFT' || this.speed > 435;
      if (showTrail) {
        const [tl, tr] = this.getTaillightPositions();
        this.lightTrail.push({
          lx: tl.x,
          ly: tl.y,
          rx: tr.x,
          ry: tr.y,
          color: isBoosting ? this.primaryColor : this.inSweetSpot ? 0xffdd00 : 0xff1744
        });
        if (this.lightTrail.length > (isBoosting ? 20 : 12)) {
          this.lightTrail.shift();
        }
      } else if (this.lightTrail.length > 0) {
        this.lightTrail.shift();
      }

      const tg = this.trailGraphics;
      tg.clear();
      for (let i = 1; i < this.lightTrail.length; i++) {
        const p0 = this.lightTrail[i - 1];
        const p1 = this.lightTrail[i];
        if (Math.hypot(p1.lx - p0.lx, p1.ly - p0.ly) > 70) continue;
        const frac = i / this.lightTrail.length;
        tg.lineStyle(isBoosting ? 4.5 : 2.8, p1.color, frac * (isBoosting ? 0.65 : 0.42));
        tg.lineBetween(p0.lx, p0.ly, p1.lx, p1.ly);
        tg.lineBetween(p0.rx, p0.ry, p1.rx, p1.ry);
      }
    }

    const g = this.fxGraphics;
    if (g) {
      g.clear();
      g.setPosition(this.x, this.y);
      g.setRotation(this.rotation);

      g.fillStyle(0xffffff, 0.055);
      g.beginPath();
      g.moveTo(26, -10);
      g.lineTo(165, -46);
      g.lineTo(165, -2);
      g.closePath();
      g.fillPath();

      g.beginPath();
      g.moveTo(26, 10);
      g.lineTo(165, 2);
      g.lineTo(165, 46);
      g.closePath();
      g.fillPath();

      const isAccel = (this.input && this.input.throttle > 0) || isBoosting;
      if (isBoosting) {
        const flicker = 28 + Math.random() * 24;
        g.fillStyle(this.primaryColor, 0.88);
        g.beginPath();
        g.moveTo(-28, -10);
        g.lineTo(-28 - flicker, -6.5);
        g.lineTo(-28, -3);
        g.closePath();
        g.fillPath();

        g.beginPath();
        g.moveTo(-28, 3);
        g.lineTo(-28 - flicker, 6.5);
        g.lineTo(-28, 10);
        g.closePath();
        g.fillPath();

        g.fillStyle(0xffffff, 0.95);
        g.beginPath();
        g.moveTo(-28, -8);
        g.lineTo(-28 - flicker * 0.58, -6.5);
        g.lineTo(-28, -5);
        g.closePath();
        g.fillPath();

        g.beginPath();
        g.moveTo(-28, 5);
        g.lineTo(-28 - flicker * 0.58, 6.5);
        g.lineTo(-28, 8);
        g.closePath();
        g.fillPath();
      } else if (isAccel && this.speed > 55) {
        const flicker = 10 + Math.random() * 8;
        g.fillStyle(0x00f0ff, 0.58);
        g.fillRect(-28 - flicker, -8, flicker, 3.2);
        g.fillRect(-28 - flicker, 4.8, flicker, 3.2);
      }

      if (this.input.brake || this.driftState === 'DRIFT') {
        g.fillStyle(0xff1744, 0.48);
        g.fillCircle(-30, -8, 11);
        g.fillCircle(-30, 8, 11);
      }

      if (this.isPlayer && this.inSweetSpot) {
        g.lineStyle(2.5, 0xffdd00, 0.78);
        g.strokeCircle(0, 0, 35);
      }
    }

    if (this.labelText) {
      this.labelText.setPosition(this.x, this.y - 36);
    }
  }

  getState() {
    return {
      driftState: this.driftState,
      driftAngle: this.driftAngleDeg,
      boostCharge: this.boostCharge,
      speed: this.speed,
      stats: { ...this.stats }
    };
  }

  destroy(fromScene) {
    if (this.shadowSprite) { this.shadowSprite.destroy(); this.shadowSprite = null; }
    if (this.glowSprite) { this.glowSprite.destroy(); this.glowSprite = null; }
    if (this.fxGraphics) { this.fxGraphics.destroy(); this.fxGraphics = null; }
    if (this.trailGraphics) { this.trailGraphics.destroy(); this.trailGraphics = null; }
    if (this.labelText) { this.labelText.destroy(); this.labelText = null; }
    super.destroy(fromScene);
  }
}
