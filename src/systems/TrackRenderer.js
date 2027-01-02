import { FXAssets } from './FXAssets.js';

/**
 * High-end 2.5D synthwave circuit renderer:
 * - Procedural grid + wet-sheen atmosphere
 * - Extruded 2.5D skyline towers with glowing window grids & live parallax roof shift
 * - Grandstands along start/finish straight with animated crowd lights
 * - Layered road ribbon with racing groove, apex rumble curbs, painted corner chevrons
 * - Additive neon reflection pools under light pylons & boost pads
 * - Multiple overhead neon light arches framing key corners
 */
export class TrackRenderer {
  static drawCircuit(scene, circuit) {
    FXAssets.ensureAll(scene);
    const { palette, samples, width, height } = circuit;
    const n = samples.length;

    // 1. Background fill + atmospheric grid
    const bg = scene.add.graphics().setDepth(-24);
    bg.fillStyle(palette.bg, 1);
    bg.fillRect(-500, -500, width + 1000, height + 1000);

    // Subtle tiled texture across the whole ground for rich depth
    const groundTile = scene.add.tileSprite(width / 2, height / 2, width + 1000, height + 1000, 'fx-asphalt')
      .setDepth(-23)
      .setAlpha(0.55);

    bg.lineStyle(1, palette.grid, 0.52);
    const gridSize = 100;
    for (let x = -500; x <= width + 500; x += gridSize) {
      bg.lineBetween(x, -500, x, height + 500);
    }
    for (let y = -500; y <= height + 500; y += gridSize) {
      bg.lineBetween(-500, y, width + 500, y);
    }
    bg.lineStyle(2, palette.gridAccent, 0.5);
    for (let x = -500; x <= width + 500; x += gridSize * 4) {
      bg.lineBetween(x, -500, x, height + 500);
    }
    for (let y = -500; y <= height + 500; y += gridSize * 4) {
      bg.lineBetween(-500, y, width + 500, y);
    }

    // 2. Deterministic RNG for skyline & atmosphere
    const seedBase = circuit.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 17);
    let s = (seedBase * 2654435761) >>> 0;
    const rand = () => {
      let t = (s += 0x6d2b79f5) | 0;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    // 3. Collect extruded 2.5D skyline towers (drawn dynamically with subtle parallax roof shift!)
    const towers = [];
    for (let i = 0; i < 125; i++) {
      const bx = 60 + rand() * (width - 120);
      const by = 60 + rand() * (height - 120);
      const bw = 62 + rand() * 112;
      const bh = 62 + rand() * 112;
      const cx = bx + bw / 2;
      const cy = by + bh / 2;

      let tooClose = false;
      const minClear = circuit.halfWidth + Math.max(bw, bh) * 0.68 + 64;
      for (let j = 0; j < n; j += 3) {
        const sp = samples[j];
        if (Math.hypot(cx - sp.x, cy - sp.y) < minClear) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      const accent = rand() > 0.48 ? palette.edgeOuter : palette.edgeInner;
      towers.push({
        cx,
        cy,
        bw,
        bh,
        heightFactor: 0.045 + rand() * 0.075,
        accent,
        hasBeacon: rand() > 0.45,
        hasPad: rand() > 0.65,
        seed: rand()
      });
    }

    const towerBaseGraphics = scene.add.graphics().setDepth(-14);
    for (const t of towers) {
      towerBaseGraphics.fillStyle(0x020208, 0.55);
      towerBaseGraphics.fillRoundedRect(t.cx - t.bw / 2 + 12, t.cy - t.bh / 2 + 16, t.bw, t.bh, 6);
      towerBaseGraphics.fillStyle(palette.skyline, 0.96);
      towerBaseGraphics.fillRoundedRect(t.cx - t.bw / 2, t.cy - t.bh / 2, t.bw, t.bh, 5);
      towerBaseGraphics.lineStyle(1.5, t.accent, 0.25);
      towerBaseGraphics.strokeRoundedRect(t.cx - t.bw / 2, t.cy - t.bh / 2, t.bw, t.bh, 5);
    }
    const towerRoofGraphics = scene.add.graphics().setDepth(-12);

    // 4. Road surface ribbons (wide outer apron, dark asphalt, subtle racing groove)
    const road = scene.add.graphics().setDepth(-5);

    road.fillStyle(palette.shoulder, 1);
    this.fillRibbon(road, samples, circuit.halfWidth + 32);

    // Subtle dark bevel rim
    road.fillStyle(0x04040a, 0.85);
    this.fillRibbon(road, samples, circuit.halfWidth + 10);

    // Main asphalt
    road.fillStyle(palette.asphalt, 1);
    this.fillRibbon(road, samples, circuit.halfWidth);

    // Inner high-grip racing groove
    road.fillStyle(palette.asphaltStripe, 0.72);
    this.fillRibbon(road, samples, circuit.halfWidth * 0.58);

    // Subtle longitudinal wear lines inside racing groove
    this.strokeClosedEdge(road, samples, circuit.halfWidth * 0.42, 0xffffff, 1.5, 0.04, 1);
    this.strokeClosedEdge(road, samples, circuit.halfWidth * 0.42, 0xffffff, 1.5, 0.04, -1);

    // 5. Apex rumble curbs on curved corners
    for (let i = 0; i < n; i++) {
      const s0 = samples[i];
      const s1 = samples[(i + 1) % n];
      const curveAbs = Math.abs(s0.curvature);
      if (curveAbs < 0.13) continue;

      const sign = s0.curvature > 0 ? 1 : -1;
      const curbColor = i % 2 === 0 ? palette.curbA : palette.curbB;
      const outerR = circuit.halfWidth + 1;
      const innerR = circuit.halfWidth - 17;

      road.fillStyle(curbColor, 0.94);
      road.beginPath();
      road.moveTo(s0.x + s0.nx * sign * innerR, s0.y + s0.ny * sign * innerR);
      road.lineTo(s0.x + s0.nx * sign * outerR, s0.y + s0.ny * sign * outerR);
      road.lineTo(s1.x + s1.nx * sign * outerR, s1.y + s1.ny * sign * outerR);
      road.lineTo(s1.x + s1.nx * sign * innerR, s1.y + s1.ny * sign * innerR);
      road.closePath();
      road.fillPath();
    }

    // 6. Painted racing-line corner entry chevrons before sharp turns
    for (let i = 0; i < n; i += 4) {
      const ahead = samples[(i + 7) % n];
      if (Math.abs(ahead.curvature) < 0.24) continue;
      const cur = samples[i];
      if (Math.abs(cur.curvature) > 0.28) continue; // only on entry

      const arrowColor = Math.abs(ahead.curvature) > 0.34 ? 0xff3b5c : 0xffb800;
      const cos = Math.cos(cur.angle);
      const sin = Math.sin(cur.angle);
      const tipX = cur.x + cos * 16;
      const tipY = cur.y + sin * 16;
      const backL = { x: cur.x - cos * 14 - sin * 28, y: cur.y - sin * 14 + cos * 28 };
      const backR = { x: cur.x - cos * 14 + sin * 28, y: cur.y - sin * 14 - cos * 28 };
      road.lineStyle(4, arrowColor, 0.36);
      road.beginPath();
      road.moveTo(backL.x, backL.y);
      road.lineTo(tipX, tipY);
      road.lineTo(backR.x, backR.y);
      road.strokePath();
    }

    // 7. Dashed neon centerline + sector checkpoint stripes
    road.lineStyle(3, palette.centerLine, 0.28);
    for (let i = 0; i < n; i += 2) {
      const s0 = samples[i];
      const s1 = samples[(i + 1) % n];
      road.lineBetween(s0.x, s0.y, s1.x, s1.y);
    }

    // Subtle sector timing lines on road
    if (circuit.checkpoints) {
      for (const cpIdx of circuit.checkpoints) {
        const cp = samples[cpIdx];
        const hw = circuit.halfWidth - 6;
        road.lineStyle(4, palette.edgeInner, 0.35);
        road.lineBetween(cp.x - cp.nx * hw, cp.y - cp.ny * hw, cp.x + cp.nx * hw, cp.y + cp.ny * hw);
        road.lineStyle(2, 0xffffff, 0.4);
        road.lineBetween(cp.x - cp.nx * hw, cp.y - cp.ny * hw, cp.x + cp.nx * hw, cp.y + cp.ny * hw);
      }
    }

    // 8. Layered glowing neon guardrail walls
    const rails = scene.add.graphics().setDepth(-3);
    this.strokeClosedEdge(rails, samples, circuit.halfWidth, palette.edgeOuter, 26, 0.1, 1);
    this.strokeClosedEdge(rails, samples, circuit.halfWidth, palette.edgeOuter, 12, 0.26, 1);
    this.strokeClosedEdge(rails, samples, circuit.halfWidth, palette.edgeOuter, 5.5, 0.65, 1);
    this.strokeClosedEdge(rails, samples, circuit.halfWidth, 0xffffff, 2.2, 0.95, 1);

    this.strokeClosedEdge(rails, samples, circuit.halfWidth, palette.edgeInner, 26, 0.1, -1);
    this.strokeClosedEdge(rails, samples, circuit.halfWidth, palette.edgeInner, 12, 0.26, -1);
    this.strokeClosedEdge(rails, samples, circuit.halfWidth, palette.edgeInner, 5.5, 0.65, -1);
    this.strokeClosedEdge(rails, samples, circuit.halfWidth, 0xffffff, 2.2, 0.95, -1);

    // 9. Additive wet-road glow pools under roadside pylons + crisp pylon lamps
    const pylons = scene.add.graphics().setDepth(19);
    const pylonGlows = [];
    for (let i = 0; i < n; i += 7) {
      const smp = samples[i];
      const offset = circuit.halfWidth + 24;
      const lx = smp.x + smp.nx * offset;
      const ly = smp.y + smp.ny * offset;
      const rx = smp.x - smp.nx * offset;
      const ry = smp.y - smp.ny * offset;

      // Wet reflection bloom sprites hitting the road surface
      const gL = scene.add.image(smp.x + smp.nx * (circuit.halfWidth - 18), smp.y + smp.ny * (circuit.halfWidth - 18), 'fx-glow')
        .setDepth(-2)
        .setScale(1.15)
        .setTint(palette.edgeOuter)
        .setAlpha(0.18)
        .setBlendMode(Phaser.BlendModes.ADD);
      const gR = scene.add.image(smp.x - smp.nx * (circuit.halfWidth - 18), smp.y - smp.ny * (circuit.halfWidth - 18), 'fx-glow')
        .setDepth(-2)
        .setScale(1.15)
        .setTint(palette.edgeInner)
        .setAlpha(0.18)
        .setBlendMode(Phaser.BlendModes.ADD);
      pylonGlows.push(gL, gR);

      // Pylon fixtures
      pylons.fillStyle(0x0c0e1d, 0.95);
      pylons.fillCircle(lx, ly, 6);
      pylons.fillStyle(palette.edgeOuter, 0.45);
      pylons.fillCircle(lx, ly, 11);
      pylons.fillStyle(0xffffff, 0.95);
      pylons.fillCircle(lx, ly, 2.8);

      pylons.fillStyle(0x0c0e1d, 0.95);
      pylons.fillCircle(rx, ry, 6);
      pylons.fillStyle(palette.edgeInner, 0.45);
      pylons.fillCircle(rx, ry, 11);
      pylons.fillStyle(0xffffff, 0.95);
      pylons.fillCircle(rx, ry, 2.8);
    }

    // 10. Start/Finish Grandstands with shimmering crowd lights
    const start = samples[0];
    const grandstands = scene.add.graphics().setDepth(-8);
    const crowdGraphics = scene.add.graphics().setDepth(-7);
    const crowdNodes = [];
    for (const side of [-1, 1]) {
      const standOffset = circuit.halfWidth + 78;
      const gx = start.x + start.nx * side * standOffset;
      const gy = start.y + start.ny * side * standOffset;
      grandstands.save();
      grandstands.translateCanvas(gx, gy);
      grandstands.rotateCanvas(start.angle);
      grandstands.fillStyle(0x0a0b1c, 0.95);
      grandstands.fillRoundedRect(-170, -34, 340, 68, 8);
      grandstands.lineStyle(2, side === 1 ? palette.edgeOuter : palette.edgeInner, 0.55);
      grandstands.strokeRoundedRect(-170, -34, 340, 68, 8);
      grandstands.restore();

      // Store crowd dot coordinates in world space
      const cos = Math.cos(start.angle);
      const sin = Math.sin(start.angle);
      for (let lx = -148; lx <= 148; lx += 16) {
        for (let ly = -18; ly <= 18; ly += 12) {
          crowdNodes.push({
            x: gx + lx * cos - ly * sin,
            y: gy + lx * sin + ly * cos,
            phase: rand() * Math.PI * 2,
            color: rand() > 0.5 ? palette.edgeOuter : rand() > 0.4 ? palette.edgeInner : 0xffffff
          });
        }
      }
    }

    // 11. Checkered start/finish line + starting box markings
    const startG = scene.add.graphics().setDepth(-2);
    startG.setPosition(start.x, start.y);
    startG.setRotation(start.angle);
    const cols = 2;
    const rows = 14;
    const cellW = 15;
    const cellH = circuit.roadWidth / rows;
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        startG.fillStyle((c + r) % 2 === 0 ? 0xffffff : 0x090a14, 0.96);
        startG.fillRect(-cellW + c * cellW, -circuit.halfWidth + r * cellH, cellW, cellH);
      }
    }
    startG.lineStyle(3, palette.edgeOuter, 0.92);
    startG.strokeRect(-cellW, -circuit.halfWidth, cellW * 2, circuit.roadWidth);

    // Painted starting grid boxes
    const gridBoxes = scene.add.graphics().setDepth(-2);
    for (const slot of circuit.startGrid) {
      gridBoxes.save();
      gridBoxes.translateCanvas(slot.x, slot.y);
      gridBoxes.rotateCanvas(slot.angle);
      gridBoxes.lineStyle(2.5, 0xffffff, 0.42);
      gridBoxes.beginPath();
      gridBoxes.moveTo(14, -20);
      gridBoxes.lineTo(32, -20);
      gridBoxes.lineTo(32, 20);
      gridBoxes.lineTo(14, 20);
      gridBoxes.strokePath();
      gridBoxes.restore();
    }

    // Overhead neon start gantry + 3 F1-style countdown light orbs
    const arch = scene.add.graphics().setDepth(22);
    arch.setPosition(start.x, start.y);
    arch.setRotation(start.angle);
    arch.fillStyle(0x0b0d20, 0.94);
    arch.fillRect(-12, -circuit.halfWidth - 22, 24, circuit.roadWidth + 44);
    arch.lineStyle(3, palette.edgeOuter, 0.95);
    arch.strokeRect(-12, -circuit.halfWidth - 22, 24, circuit.roadWidth + 44);
    arch.fillStyle(palette.edgeInner, 0.85);
    arch.fillRect(-3, -circuit.halfWidth, 6, circuit.roadWidth);

    // Extra sleek overhead neon arches at quarter marks around circuit
    for (const frac of [0.25, 0.5, 0.75]) {
      const smp = samples[Math.floor(frac * n)];
      const subArch = scene.add.graphics().setDepth(21);
      subArch.setPosition(smp.x, smp.y);
      subArch.setRotation(smp.angle);
      subArch.fillStyle(0x090c1d, 0.86);
      subArch.fillRect(-6, -circuit.halfWidth - 16, 12, circuit.roadWidth + 32);
      subArch.lineStyle(2.2, palette.edgeInner, 0.82);
      subArch.strokeRect(-6, -circuit.halfWidth - 16, 12, circuit.roadWidth + 32);
    }

    // 12. Animated boost pads with additive floor glow
    const padGraphics = circuit.boostPads.map((pad) => {
      const glow = scene.add.image(pad.x, pad.y, 'fx-glow')
        .setDepth(-2)
        .setScale(1.75)
        .setTint(palette.boostPad)
        .setAlpha(0.32)
        .setBlendMode(Phaser.BlendModes.ADD);
      const g = scene.add.graphics().setDepth(-1);
      g.setPosition(pad.x, pad.y);
      g.setRotation(pad.angle);
      return { g, glow, pad };
    });

    return {
      bg,
      groundTile,
      towers,
      towerBaseGraphics,
      towerRoofGraphics,
      crowdGraphics,
      crowdNodes,
      road,
      rails,
      pylons,
      pylonGlows,
      startG,
      arch,
      padGraphics,
      palette
    };
  }

  static updateAtmosphere(visuals, camera, timeMs) {
    if (!visuals) return;
    const { palette, padGraphics, towers, towerRoofGraphics, crowdGraphics, crowdNodes } = visuals;

    // 1. Animate boost pads & glow pulse
    const pulse = (timeMs * 0.0045) % 1;
    for (const item of padGraphics) {
      const { g, glow } = item;
      g.clear();
      const beat = 0.2 + Math.sin(timeMs * 0.009) * 0.08;
      glow.setAlpha(0.24 + Math.sin(timeMs * 0.009) * 0.1);

      g.fillStyle(palette.boostPad, beat);
      g.fillRoundedRect(-46, -25, 92, 50, 9);
      g.lineStyle(2.5, palette.boostPad, 0.9);
      g.strokeRoundedRect(-46, -25, 92, 50, 9);

      for (let i = 0; i < 3; i++) {
        const phase = (pulse + i / 3) % 1;
        const x = -30 + phase * 60;
        const alpha = Math.sin(phase * Math.PI);
        g.lineStyle(4.5, 0xffffff, alpha * 0.98);
        g.beginPath();
        g.moveTo(x - 10, -14);
        g.lineTo(x + 5, 0);
        g.lineTo(x - 10, 14);
        g.strokePath();
      }
    }

    // 2. Shimmering grandstand crowd lights
    if (crowdGraphics && crowdNodes.length > 0) {
      crowdGraphics.clear();
      const t = timeMs * 0.005;
      for (const dot of crowdNodes) {
        const a = 0.25 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(t + dot.phase), 2);
        crowdGraphics.fillStyle(dot.color, a);
        crowdGraphics.fillCircle(dot.x, dot.y, 2.6);
      }
    }

    // 3. Extruded 2.5D skyline tower roofs with subtle parallax relative to camera!
    if (towerRoofGraphics && towers && camera) {
      const camCx = camera.worldView.centerX;
      const camCy = camera.worldView.centerY;
      const cullX = camera.worldView.width * 0.8 + 180;
      const cullY = camera.worldView.height * 0.8 + 180;

      towerRoofGraphics.clear();
      const blink = Math.sin(timeMs * 0.004) > 0.2;

      for (const t of towers) {
        const dx = t.cx - camCx;
        const dy = t.cy - camCy;
        if (Math.abs(dx) > cullX || Math.abs(dy) > cullY) continue;

        const ox = Math.max(-34, Math.min(34, dx * t.heightFactor));
        const oy = Math.max(-34, Math.min(34, dy * t.heightFactor));
        const rx = t.cx + ox - t.bw / 2;
        const ry = t.cy + oy - t.bh / 2;

        // Subtle side wall connecting base corner to roof corner
        towerRoofGraphics.fillStyle(palette.skylineRim, 0.28);
        towerRoofGraphics.fillRect(rx + 6, ry + 6, t.bw - 12, t.bh - 12);

        // Roof deck
        towerRoofGraphics.fillStyle(palette.skyline, 0.96);
        towerRoofGraphics.fillRoundedRect(rx, ry, t.bw, t.bh, 5);
        towerRoofGraphics.lineStyle(1.8, t.accent, 0.45);
        towerRoofGraphics.strokeRoundedRect(rx, ry, t.bw, t.bh, 5);

        // Lit rooftop accent windows / frame
        towerRoofGraphics.fillStyle(palette.skylineRim, 0.42);
        towerRoofGraphics.fillRect(rx + 12, ry + 12, t.bw - 24, t.bh - 24);

        if (t.hasPad) {
          towerRoofGraphics.lineStyle(1.4, t.accent, 0.45);
          towerRoofGraphics.strokeCircle(t.cx + ox, t.cy + oy, Math.min(t.bw, t.bh) * 0.22);
        }
        if (t.hasBeacon) {
          towerRoofGraphics.fillStyle(blink ? 0xff2ea6 : t.accent, blink ? 0.9 : 0.45);
          towerRoofGraphics.fillCircle(rx + 14, ry + 14, 3);
          towerRoofGraphics.fillCircle(rx + t.bw - 14, ry + t.bh - 14, 3);
        }
      }
    }
  }

  static fillRibbon(graphics, samples, halfWidth) {
    const n = samples.length;
    for (let i = 0; i < n; i++) {
      const a = samples[i];
      const b = samples[(i + 1) % n];
      graphics.beginPath();
      graphics.moveTo(a.x + a.nx * halfWidth, a.y + a.ny * halfWidth);
      graphics.lineTo(b.x + b.nx * halfWidth, b.y + b.ny * halfWidth);
      graphics.lineTo(b.x - b.nx * halfWidth, b.y - b.ny * halfWidth);
      graphics.lineTo(a.x - a.nx * halfWidth, a.y - a.ny * halfWidth);
      graphics.closePath();
      graphics.fillPath();
    }
  }

  static strokeClosedEdge(graphics, samples, halfWidth, color, lineWidth, alpha, side) {
    const n = samples.length;
    graphics.lineStyle(lineWidth, color, alpha);
    graphics.beginPath();
    const first = samples[0];
    graphics.moveTo(first.x + first.nx * side * halfWidth, first.y + first.ny * side * halfWidth);
    for (let i = 1; i <= n; i++) {
      const p = samples[i % n];
      graphics.lineTo(p.x + p.nx * side * halfWidth, p.y + p.ny * side * halfWidth);
    }
    graphics.strokePath();
  }
}
