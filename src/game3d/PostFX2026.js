import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * Sets up a modern 2026 filmic post-processing pipeline:
 *  - RenderPass -> subtle half-res UnrealBloomPass (threshold 0.92) -> ACES OutputPass
 * Only genuine emissive lights, neon signage, sparks, taillights, and solar glare bloom;
 * shadows, asphalt, and buildings stay razor-sharp with rich photographic contrast!
 */
export function createPostFX2026(renderer, scene, camera) {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);

  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // Ultra-subtle real-camera bloom: ONLY true direct sun/headlights/taillights kiss softly!
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.floor(w * 0.5), Math.floor(h * 0.5)),
    0.14, // subtle strength — real matte look, zero washed-out shine!
    0.25, // tight radius
    1.18  // high threshold — roads, cars, and buildings NEVER bloom!
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  return {
    composer,
    bloomPass,
    resize(nw, nh) {
      composer.setSize(nw, nh);
      bloomPass.resolution.set(Math.floor(nw * 0.5), Math.floor(nh * 0.5));
    },
    render() {
      composer.render();
    }
  };
}

/**
 * Generates realistic normal-mapped + roughness-mapped + albedo PBR asphalt
 * with micro-aggregate gravel grain, worn dark tire tracks, and mirror-wet puddles.
 */
export function makePBRAsphaltMaps() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  const r = document.createElement('canvas');
  r.width = size;
  r.height = size;
  const rctx = r.getContext('2d');

  const n = document.createElement('canvas');
  n.width = size;
  n.height = size;
  const nctx = n.getContext('2d');

  // Rich deep charcoal base asphalt (not washed-out gray!)
  ctx.fillStyle = '#181a20';
  ctx.fillRect(0, 0, size, size);

  rctx.fillStyle = '#8e8e8e';
  rctx.fillRect(0, 0, size, size);

  nctx.fillStyle = '#8080ff'; // flat normal base
  nctx.fillRect(0, 0, size, size);

  // Subtle longitudinal worn rubber tire track lanes
  for (const tx of [120, 175, 336, 392]) {
    const tg = ctx.createLinearGradient(tx - 26, 0, tx + 26, 0);
    tg.addColorStop(0, 'rgba(0,0,0,0)');
    tg.addColorStop(0.5, 'rgba(8,9,12,0.42)');
    tg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = tg;
    ctx.fillRect(tx - 26, 0, 52, size);

    const trg = rctx.createLinearGradient(tx - 26, 0, tx + 26, 0);
    trg.addColorStop(0, 'rgba(142,142,142,0)');
    trg.addColorStop(0.5, 'rgba(62,62,62,0.65)');
    trg.addColorStop(1, 'rgba(142,142,142,0)');
    rctx.fillStyle = trg;
    rctx.fillRect(tx - 26, 0, 52, size);
  }

  // Mirror-wet rain puddle patches (low roughness + smooth normal!)
  for (let i = 0; i < 16; i++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    const rad = 28 + Math.random() * 68;
    const pg = rctx.createRadialGradient(px, py, 4, px, py, rad);
    pg.addColorStop(0, '#121212');
    pg.addColorStop(0.65, '#2a2a2a');
    pg.addColorStop(1, 'rgba(142,142,142,0)');
    rctx.fillStyle = pg;
    rctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);

    const dg = ctx.createRadialGradient(px, py, 4, px, py, rad);
    dg.addColorStop(0, 'rgba(8,10,16,0.56)');
    dg.addColorStop(1, 'rgba(8,10,16,0)');
    ctx.fillStyle = dg;
    ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }

  // Fine asphalt stone aggregate grain + normal-map micro bumps
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 18 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 4})`;
    ctx.fillRect(x, y, 2, 2);

    const nx = 108 + Math.floor(Math.random() * 42);
    const ny = 108 + Math.floor(Math.random() * 42);
    nctx.fillStyle = `rgb(${nx},${ny},248)`;
    nctx.fillRect(x, y, 2, 2);
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 22);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(r);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1, 22);

  const normalMap = new THREE.CanvasTexture(n);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(1, 22);

  return { map, roughnessMap, normalMap };
}

/**
 * Generates a lush feathered alpha-cutout tropical palm frond texture so
 * palm trees look organic and photographic instead of stiff flat green sticks!
 */
let cachedPalmTex = null;
export function getFeatheredPalmTexture() {
  if (cachedPalmTex) return cachedPalmTex;
  const w = 128;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Central woody midrib spine
  const spineGrad = ctx.createLinearGradient(0, h, 0, 0);
  spineGrad.addColorStop(0, '#5a6e31');
  spineGrad.addColorStop(1, '#3b732e');
  ctx.strokeStyle = spineGrad;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h);
  ctx.lineTo(w * 0.5, 10);
  ctx.stroke();

  // Feathered swaying leaflets tapering gracefully toward the tip
  const pairs = 26;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const y = h - 18 - t * (h - 32);
    const leafLen = Math.sin(Math.pow(t, 0.72) * Math.PI) * 58 + 8;
    const shade = Math.floor(72 + t * 44 + (Math.random() - 0.5) * 18);
    const green = Math.floor(118 + t * 42 + (Math.random() - 0.5) * 20);
    ctx.fillStyle = `rgb(${Math.floor(shade * 0.62)}, ${green}, ${Math.floor(shade * 0.45)})`;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5, y);
      ctx.quadraticCurveTo(w * 0.5 + side * leafLen * 0.55, y - 6, w * 0.5 + side * leafLen, y + 6);
      ctx.quadraticCurveTo(w * 0.5 + side * leafLen * 0.45, y + 4, w * 0.5, y + 4);
      ctx.closePath();
      ctx.fill();
    }
  }

  cachedPalmTex = new THREE.CanvasTexture(c);
  cachedPalmTex.colorSpace = THREE.SRGBColorSpace;
  return cachedPalmTex;
}
