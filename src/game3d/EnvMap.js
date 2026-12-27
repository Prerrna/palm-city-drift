import * as THREE from 'three';

const envCache = new Map();

/**
 * Generates a high-contrast 1024x512 automotive studio + coastal-horizon PMREM
 * environment map with sharp curved softbox lightbanks and rich horizon reflections.
 * Gives metallic clearcoat paint, chrome rims, and tinted glass authentic
 * glossy Need for Speed Heat / Forza Horizon liquid-metal reflections.
 */
export function getCarEnvMap(renderer, presetKey = 'sunset') {
  if (envCache.has(presetKey)) return envCache.get(presetKey);

  const palettes = {
    sunset: {
      top: '#0c0f2d',
      midHigh: '#6a1e62',
      horizonHi: '#ff9e52',
      horizonGlow: '#fff1c9',
      darkBand: '#10081c',
      ground: '#1d1228',
      softboxMain: '#fff4e0',
      softboxCyan: '#5cf5ff',
      softboxPink: '#ff52b8'
    },
    night: {
      top: '#02040e',
      midHigh: '#10143c',
      horizonHi: '#7b2288',
      horizonGlow: '#d8efff',
      darkBand: '#06050e',
      ground: '#090612',
      softboxMain: '#e8f4ff',
      softboxCyan: '#29f0ff',
      softboxPink: '#ff2ea6'
    },
    day: {
      top: '#0f5fd4',
      midHigh: '#59b9ff',
      horizonHi: '#e4f5ff',
      horizonGlow: '#ffffff',
      darkBand: '#2b313d',
      ground: '#434854',
      softboxMain: '#ffffff',
      softboxCyan: '#c2ecff',
      softboxPink: '#fff5e6'
    }
  };

  const p = palettes[presetKey] || palettes.sunset;
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // High-dynamic-range-style sky-to-ground gradient with sharp horizon contrast
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, p.top);
  grad.addColorStop(0.28, p.midHigh);
  grad.addColorStop(0.46, p.horizonHi);
  grad.addColorStop(0.5, p.horizonGlow);
  grad.addColorStop(0.525, p.darkBand);
  grad.addColorStop(0.68, p.ground);
  grad.addColorStop(1.0, '#07050c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical dark silhouette gaps on horizon (creates realistic city/tree glint breakup!)
  ctx.fillStyle = p.darkBand;
  ctx.globalAlpha = 0.55;
  for (let x = 0; x < w; x += 68) {
    const bw = 18 + ((x * 13) % 24);
    const bh = 16 + ((x * 7) % 34);
    ctx.fillRect(x, h * 0.5 - bh, bw, bh + 4);
  }
  ctx.globalAlpha = 1.0;

  // Razor-sharp studio overhead softbox strips (classic glossy car specular ribbons!)
  const drawSoftbox = (x, y, bw, bh, color, blur = 18, alpha = 0.96) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, bw, bh, bh * 0.45);
    ctx.fill();
    // Bright crisp core
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = alpha * 0.85;
    ctx.beginPath();
    ctx.roundRect(x + 8, y + bh * 0.28, Math.max(10, bw - 16), Math.max(4, bh * 0.44), bh * 0.22);
    ctx.fill();
    ctx.restore();
  };

  // Top sweeping studio lightbanks
  drawSoftbox(60, 48, 340, 26, p.softboxMain, 22, 0.98);
  drawSoftbox(560, 56, 360, 24, p.softboxMain, 22, 0.96);

  // Mid-angle colored neon reflection strips (wrap cleanly along car doors & fenders!)
  drawSoftbox(110, 128, 280, 16, p.softboxCyan, 20, 0.88);
  drawSoftbox(610, 136, 310, 16, p.softboxPink, 20, 0.86);

  // Thin crisp lower shoulder glint strip right above horizon
  drawSoftbox(24, 212, 420, 10, p.horizonGlow, 12, 0.9);
  drawSoftbox(540, 210, 440, 10, p.softboxMain, 12, 0.85);

  // Intense solar specular hotspot
  const sunX = w * 0.72;
  const sunY = h * 0.44;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 105);
  sunGrad.addColorStop(0.0, '#ffffff');
  sunGrad.addColorStop(0.18, p.horizonGlow);
  sunGrad.addColorStop(0.45, p.horizonHi + 'aa');
  sunGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(sunX - 120, sunY - 120, 240, 240);

  // Secondary cool fill glow on opposite side for dramatic two-tone clearcoat rim
  const rimX = w * 0.22;
  const rimY = h * 0.42;
  const rimGrad = ctx.createRadialGradient(rimX, rimY, 4, rimX, rimY, 95);
  rimGrad.addColorStop(0.0, p.softboxCyan);
  rimGrad.addColorStop(0.5, p.softboxCyan + '33');
  rimGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(rimX - 105, rimY - 105, 210, 210);

  // Reflected neon road ribbons on lower hemisphere (gleam across lower sills & rims)
  drawSoftbox(80, 294, 340, 9, p.softboxPink, 16, 0.5);
  drawSoftbox(540, 308, 380, 8, p.softboxCyan, 16, 0.48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envMap = pmrem.fromEquirectangular(tex).texture;
  tex.dispose();
  pmrem.dispose();

  envCache.set(presetKey, envMap);
  return envMap;
}
