/**
 * Procedural offscreen-canvas texture cache for ultra-crisp, zero-asset
 * high-end neon visuals (bloom halos, wet asphalt grain, smoke, sparks).
 */
export const FXAssets = {
  ensureAll(scene) {
    this.ensureGlowTexture(scene);
    this.ensureAsphaltTexture(scene);
    this.ensureSmokeTexture(scene);
    this.ensureSparkTexture(scene);
  },

  ensureGlowTexture(scene) {
    const key = 'fx-glow';
    if (scene.textures.exists(key)) return key;
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const c = size / 2;
    const grad = ctx.createRadialGradient(c, c, 2, c, c, c);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.22, 'rgba(255,255,255,0.52)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.14)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    scene.textures.addCanvas(key, canvas);
    return key;
  },

  ensureAsphaltTexture(scene) {
    const key = 'fx-asphalt';
    if (scene.textures.exists(key)) return key;
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#0e101f';
    ctx.fillRect(0, 0, size, size);

    // Subtle aggregate asphalt speckle
    let s = 918273;
    const rand = () => {
      let t = (s += 0x6d2b79f5) | 0;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    for (let i = 0; i < 1600; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const bright = rand() > 0.5;
      ctx.fillStyle = bright ? 'rgba(180,210,255,0.035)' : 'rgba(0,0,0,0.18)';
      const w = 1 + rand() * 2;
      ctx.fillRect(x, y, w, w);
    }

    // Fine wet-sheen micro streaks
    for (let i = 0; i < 24; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 18 + rand() * 44;
      ctx.fillStyle = 'rgba(120,180,255,0.025)';
      ctx.fillRect(x, y, len, 1.5);
    }

    scene.textures.addCanvas(key, canvas);
    return key;
  },

  ensureSmokeTexture(scene) {
    const key = 'fx-smoke';
    if (scene.textures.exists(key)) return key;
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const c = size / 2;
    const grad = ctx.createRadialGradient(c, c, 2, c, c, c);
    grad.addColorStop(0, 'rgba(235,245,255,0.55)');
    grad.addColorStop(0.45, 'rgba(170,200,235,0.22)');
    grad.addColorStop(1, 'rgba(120,150,200,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    scene.textures.addCanvas(key, canvas);
    return key;
  },

  ensureSparkTexture(scene) {
    const key = 'fx-spark';
    if (scene.textures.exists(key)) return key;
    const w = 32;
    const h = 8;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, h / 2, w, h / 2);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.6, 'rgba(255,255,255,0.85)');
    grad.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 2, w, h - 4);
    scene.textures.addCanvas(key, canvas);
    return key;
  }
};
