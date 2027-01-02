import * as THREE from 'three';

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function finalizeTex(canvas, isSRGB, repeatX = 1, repeatY = 1) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = 8;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

function makeCanvas(size = 512) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return { c, ctx: c.getContext('2d') };
}

/**
 * Generates crisp 512×512 PBR maps (albedo, roughness, bump, night emissive)
 * for a modern reflective curtain-wall glass office skyscraper.
 */
function buildGlassTowerMaps(seed = 1) {
  const S = 512;
  const alb = makeCanvas(S);
  const rgh = makeCanvas(S);
  const bmp = makeCanvas(S);
  const emi = makeCanvas(S);

  // Dark anodized aluminum mullion frame base
  alb.ctx.fillStyle = '#1b222c';
  alb.ctx.fillRect(0, 0, S, S);
  rgh.ctx.fillStyle = '#999999'; // matte metal spandrels
  rgh.ctx.fillRect(0, 0, S, S);
  bmp.ctx.fillStyle = '#d8d8d8'; // raised mullions & spandrels
  bmp.ctx.fillRect(0, 0, S, S);
  emi.ctx.fillStyle = '#000000';
  emi.ctx.fillRect(0, 0, S, S);

  const cols = 8;
  const rows = 10;
  const cw = S / cols;
  const rh = S / rows;

  for (let r = 0; r < rows; r++) {
    // Crisp horizontal spandrel panel band
    alb.ctx.fillStyle = r % 5 === 0 ? '#273140' : '#1e2734';
    alb.ctx.fillRect(0, r * rh, S, 11);
    rgh.ctx.fillStyle = '#b0b0b0';
    rgh.ctx.fillRect(0, r * rh, S, 11);
    bmp.ctx.fillStyle = '#efefef';
    bmp.ctx.fillRect(0, r * rh, S, 11);

    // Subtle interior horizontal blind / office strip brightness per floor
    const floorActive = hash(r * 7.3 + seed * 19.1) > 0.34;
    const warmFloor = hash(r * 4.1 + seed * 3.7) > 0.42;

    for (let c = 0; c < cols; c++) {
      const px = c * cw + 4;
      const py = r * rh + 12;
      const pw = cw - 8;
      const ph = rh - 14;
      const h = hash(r * 13.7 + c * 29.3 + seed * 7.1);

      // Subtle glass pane reflection gradient (sky-blue to deep slate)
      const g = alb.ctx.createLinearGradient(px, py, px, py + ph);
      if (h > 0.6) {
        g.addColorStop(0, '#4e7396');
        g.addColorStop(0.55, '#2b435c');
        g.addColorStop(1, '#1c2b3c');
      } else if (h > 0.3) {
        g.addColorStop(0, '#3e5e7a');
        g.addColorStop(0.6, '#233648');
        g.addColorStop(1, '#16222e');
      } else {
        g.addColorStop(0, '#5a7a92');
        g.addColorStop(0.5, '#2d465a');
        g.addColorStop(1, '#1b2c3b');
      }
      alb.ctx.fillStyle = g;
      alb.ctx.fillRect(px, py, pw, ph);

      // Crisp inner vertical mullion dividing each window bay
      alb.ctx.fillStyle = '#182029';
      alb.ctx.fillRect(px + pw * 0.5 - 1, py, 2, ph);

      // Smooth reflective glass in roughness map (dark = glossy!)
      rgh.ctx.fillStyle = '#242424';
      rgh.ctx.fillRect(px, py, pw, ph);
      // Recessed glass in bump map (darker = deeper than frame)
      bmp.ctx.fillStyle = '#404040';
      bmp.ctx.fillRect(px, py, pw, ph);

      // Crisp realistic lit office windows (never solid orange blocks!)
      if (floorActive && hash(r * 19.1 + c * 5.7 + seed * 11.3) > 0.42) {
        const bright = 0.52 + h * 0.46;
        emi.ctx.globalAlpha = bright;
        emi.ctx.fillStyle = warmFloor
          ? (h > 0.5 ? '#ffe3b0' : '#ffcf88')
          : (h > 0.5 ? '#d6e9ff' : '#f4f7fc');
        emi.ctx.fillRect(px + 2, py + 4, pw - 4, ph - 8);
        // Subtle ceiling light strip + desk silhouette for authentic depth
        emi.ctx.fillStyle = '#202630';
        emi.ctx.globalAlpha = 0.35;
        emi.ctx.fillRect(px + 2, py + ph * 0.72, pw - 4, ph * 0.28);
        emi.ctx.globalAlpha = 1.0;
      }
    }
  }

  return {
    map: finalizeTex(alb.c, true, 1.5, 2.0),
    roughnessMap: finalizeTex(rgh.c, false, 1.5, 2.0),
    bumpMap: finalizeTex(bmp.c, false, 1.5, 2.0),
    emissiveMap: finalizeTex(emi.c, true, 1.5, 2.0)
  };
}

/**
 * Generates crisp 512×512 PBR maps for a Mumbai coastal luxury apartment building
 * with projecting concrete floor slabs, shadowed balcony recesses, railings & curtains.
 */
function buildResidentialMaps(seed = 2) {
  const S = 512;
  const alb = makeCanvas(S);
  const rgh = makeCanvas(S);
  const bmp = makeCanvas(S);
  const emi = makeCanvas(S);

  // Clean sunlit warm stone/concrete stucco wall
  alb.ctx.fillStyle = '#cfc4b4';
  alb.ctx.fillRect(0, 0, S, S);
  // Subtle micro-plaster grain so close-up walls feel textured, never plastic
  for (let i = 0; i < 4200; i++) {
    const v = 185 + Math.floor(hash(i * 1.7 + seed) * 32);
    alb.ctx.fillStyle = `rgba(${v},${v - 8},${v - 18},0.16)`;
    alb.ctx.fillRect(hash(i * 3.1) * S, hash(i * 5.7) * S, 2, 2);
  }
  rgh.ctx.fillStyle = '#dcdcdc'; // matte stucco
  rgh.ctx.fillRect(0, 0, S, S);
  bmp.ctx.fillStyle = '#c8c8c8';
  bmp.ctx.fillRect(0, 0, S, S);
  emi.ctx.fillStyle = '#000000';
  emi.ctx.fillRect(0, 0, S, S);

  const cols = 6;
  const rows = 9;
  const cw = S / cols;
  const rh = S / rows;

  for (let r = 0; r < rows; r++) {
    const y0 = r * rh;
    // Projecting concrete floor slab + crisp underside shadow!
    alb.ctx.fillStyle = '#e2d9cb';
    alb.ctx.fillRect(0, y0, S, 9);
    alb.ctx.fillStyle = 'rgba(22, 24, 30, 0.42)';
    alb.ctx.fillRect(0, y0 + 9, S, 7);
    bmp.ctx.fillStyle = '#ffffff';
    bmp.ctx.fillRect(0, y0, S, 9);

    for (let c = 0; c < cols; c++) {
      const x0 = c * cw;
      const h = hash(r * 17.3 + c * 9.1 + seed * 13.3);
      const isBalcony = (c % 3 !== 1);
      const px = x0 + 6;
      const pw = cw - 12;

      if (isBalcony) {
        // Deep shadowed balcony opening
        alb.ctx.fillStyle = '#252b35';
        alb.ctx.fillRect(px, y0 + 13, pw, rh - 17);
        bmp.ctx.fillStyle = '#222222';
        bmp.ctx.fillRect(px, y0 + 13, pw, rh - 17);
        // Glass sliding door reflection
        alb.ctx.fillStyle = h > 0.5 ? '#3b5369' : '#2e4152';
        alb.ctx.fillRect(px + 6, y0 + 16, pw - 12, rh - 24);
        rgh.ctx.fillStyle = '#363636';
        rgh.ctx.fillRect(px + 6, y0 + 16, pw - 12, rh - 24);
        // Crisp balcony glass railing + top metal handrail
        alb.ctx.fillStyle = '#9aa6b2';
        alb.ctx.fillRect(px, y0 + rh - 18, pw, 2);
        alb.ctx.fillStyle = 'rgba(130, 165, 190, 0.45)';
        alb.ctx.fillRect(px, y0 + rh - 16, pw, 12);
        // Vertical railing posts
        alb.ctx.fillStyle = '#65707d';
        for (let k = 0; k <= 3; k++) {
          alb.ctx.fillRect(px + (pw / 3) * k - 1, y0 + rh - 18, 2, 14);
        }
        // Subtle warm apartment interior glow
        if (h > 0.54) {
          emi.ctx.fillStyle = h > 0.78 ? '#ffd69a' : '#ffead0';
          emi.ctx.globalAlpha = 0.55 + (h - 0.54) * 0.9;
          emi.ctx.fillRect(px + 8, y0 + 18, pw - 16, rh - 30);
          emi.ctx.globalAlpha = 1.0;
        }
      } else {
        // Recessed paired bedroom windows with sills & mullions
        const wy = y0 + 18;
        const wh = rh - 29;
        alb.ctx.fillStyle = '#243140';
        alb.ctx.fillRect(px + 4, wy, pw - 8, wh);
        alb.ctx.fillStyle = '#dad2c4';
        alb.ctx.fillRect(px + 2, wy + wh, pw - 4, 4); // stone sill
        alb.ctx.fillStyle = '#d4cdc0';
        alb.ctx.fillRect(px + pw * 0.5 - 1.5, wy, 3, wh); // center mullion
        rgh.ctx.fillStyle = '#2e2e2e';
        rgh.ctx.fillRect(px + 4, wy, pw - 8, wh);
        bmp.ctx.fillStyle = '#383838';
        bmp.ctx.fillRect(px + 4, wy, pw - 8, wh);
        if (h > 0.62) {
          emi.ctx.fillStyle = h > 0.8 ? '#dcebff' : '#ffdca4';
          emi.ctx.globalAlpha = 0.62;
          emi.ctx.fillRect(px + 6, wy + 2, pw - 12, wh - 4);
          emi.ctx.globalAlpha = 1.0;
        }
      }
    }
  }

  return {
    map: finalizeTex(alb.c, true, 1.5, 1.8),
    roughnessMap: finalizeTex(rgh.c, false, 1.5, 1.8),
    bumpMap: finalizeTex(bmp.c, false, 1.5, 1.8),
    emissiveMap: finalizeTex(emi.c, true, 1.5, 1.8)
  };
}

/**
 * Generates crisp 512×512 PBR maps for a classic limestone/terracotta commercial mid-rise
 * with vertical stone pilasters, cornices, recessed windows & subtle weathering.
 */
function buildCommercialMaps(seed = 3) {
  const S = 512;
  const alb = makeCanvas(S);
  const rgh = makeCanvas(S);
  const bmp = makeCanvas(S);
  const emi = makeCanvas(S);

  alb.ctx.fillStyle = '#a89382';
  alb.ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 4200; i++) {
    const v = 135 + Math.floor(hash(i * 2.3 + seed) * 38);
    alb.ctx.fillStyle = `rgba(${v},${v - 14},${v - 24},0.16)`;
    alb.ctx.fillRect(hash(i * 4.1) * S, hash(i * 7.3) * S, 2, 2);
  }
  rgh.ctx.fillStyle = '#e0e0e0';
  rgh.ctx.fillRect(0, 0, S, S);
  bmp.ctx.fillStyle = '#d4d4d4';
  bmp.ctx.fillRect(0, 0, S, S);
  emi.ctx.fillStyle = '#000000';
  emi.ctx.fillRect(0, 0, S, S);

  const cols = 8;
  const rows = 8;
  const cw = S / cols;
  const rh = S / rows;

  for (let c = 0; c < cols; c++) {
    // Crisp vertical stone pilasters
    alb.ctx.fillStyle = '#bca996';
    alb.ctx.fillRect(c * cw, 0, 8, S);
    bmp.ctx.fillStyle = '#f5f5f5';
    bmp.ctx.fillRect(c * cw, 0, 8, S);
  }
  for (let r = 0; r < rows; r++) {
    const y0 = r * rh;
    // Stone cornice band
    alb.ctx.fillStyle = '#c4b19e';
    alb.ctx.fillRect(0, y0, S, 9);
    alb.ctx.fillStyle = 'rgba(20, 18, 16, 0.35)';
    alb.ctx.fillRect(0, y0 + 9, S, 5);
    bmp.ctx.fillStyle = '#ffffff';
    bmp.ctx.fillRect(0, y0, S, 9);

    for (let c = 0; c < cols; c++) {
      const px = c * cw + 12;
      const py = y0 + 16;
      const pw = cw - 16;
      const ph = rh - 24;
      const h = hash(r * 11.9 + c * 23.1 + seed * 5.3);

      // Deep bronze-tinted commercial glass
      alb.ctx.fillStyle = h > 0.5 ? '#2c3d4f' : '#3d4c59';
      alb.ctx.fillRect(px, py, pw, ph);
      alb.ctx.fillStyle = '#9aa2ab';
      alb.ctx.fillRect(px + pw * 0.5 - 1, py, 2, ph);
      alb.ctx.fillRect(px, py + ph * 0.62, pw, 2);
      // Stone lintel & sill
      alb.ctx.fillStyle = '#d4c4b4';
      alb.ctx.fillRect(px - 2, py + ph, pw + 4, 4);

      rgh.ctx.fillStyle = '#262626';
      rgh.ctx.fillRect(px, py, pw, ph);
      bmp.ctx.fillStyle = '#363636';
      bmp.ctx.fillRect(px, py, pw, ph);

      if (h > 0.58) {
        emi.ctx.fillStyle = h > 0.78 ? '#ffdca4' : '#d8e8fa';
        emi.ctx.globalAlpha = 0.56 + (h - 0.58) * 0.85;
        emi.ctx.fillRect(px + 2, py + 2, pw - 4, ph - 4);
        emi.ctx.globalAlpha = 1.0;
      }
    }
  }

  return {
    map: finalizeTex(alb.c, true, 1.5, 1.5),
    roughnessMap: finalizeTex(rgh.c, false, 1.5, 1.5),
    bumpMap: finalizeTex(bmp.c, false, 1.5, 1.5),
    emissiveMap: finalizeTex(emi.c, true, 1.5, 1.5)
  };
}

/**
 * Generates crisp 256×256 weathered rooftop concrete/gravel material so rooftops
 * NEVER show stretched sideways window dots!
 */
function buildRoofMaterial() {
  const { c, ctx } = makeCanvas(256);
  ctx.fillStyle = '#3a3d44';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const v = 45 + Math.floor(hash(i * 3.7) * 34);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 4})`;
    ctx.fillRect(hash(i * 5.1) * 256, hash(i * 9.3) * 256, 2, 2);
  }
  ctx.strokeStyle = 'rgba(20,22,26,0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 248);
  return new THREE.MeshStandardMaterial({
    map: finalizeTex(c, true, 2, 2),
    roughness: 0.92,
    metalness: 0.06,
    envMapIntensity: 0.16
  });
}

/**
 * Returns 3 distinct ultra-crisp PBR building material sets (side+roof arrays)
 * plus the shared dark concrete trim/podium/penthouse material and emissive list.
 */
export function createCrispCityMaterials(presetId) {
  const initGlow = presetId === 'night' ? 0.92 : presetId === 'sunset' ? 0.24 : 0.0;
  const roofMat = buildRoofMaterial();
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x2c3038, roughness: 0.84, metalness: 0.18, envMapIntensity: 0.25 });

  const glassMaps = buildGlassTowerMaps(1);
  const glassSide = new THREE.MeshStandardMaterial({
    ...glassMaps,
    emissive: 0xffffff,
    emissiveIntensity: initGlow,
    bumpScale: 0.35,
    roughness: 0.9,
    metalness: 0.42,
    envMapIntensity: 0.85
  });

  const resMaps = buildResidentialMaps(2);
  const resSide = new THREE.MeshStandardMaterial({
    ...resMaps,
    emissive: 0xffffff,
    emissiveIntensity: initGlow,
    bumpScale: 0.42,
    roughness: 0.95,
    metalness: 0.08,
    envMapIntensity: 0.38
  });

  const comMaps = buildCommercialMaps(3);
  const comSide = new THREE.MeshStandardMaterial({
    ...comMaps,
    emissive: 0xffffff,
    emissiveIntensity: initGlow,
    bumpScale: 0.38,
    roughness: 0.92,
    metalness: 0.12,
    envMapIntensity: 0.42
  });

  return {
    roofMat,
    trimMat,
    emissiveMats: [glassSide, resSide, comSide],
    families: [
      [glassSide, glassSide, roofMat, roofMat, glassSide, glassSide],
      [resSide, resSide, roofMat, roofMat, resSide, resSide],
      [comSide, comSide, roofMat, roofMat, comSide, comSide]
    ]
  };
}
