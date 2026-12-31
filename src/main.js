import './game3d/styles.css';
import { CrazyGamesSDK } from './game3d/CrazyGamesSDK.js';
import { preloadCarGLBs } from './game3d/CarModel3D.js';
import { ViceCityGame } from './game3d/ViceCityGame.js';

const container = document.getElementById('game-container');
const loaderEl = document.getElementById('boot-loader');
const barFillEl = document.getElementById('boot-bar-fill');
const statusEl = document.getElementById('boot-status');

function setBootProgress(fraction) {
  const pct = Math.round(Math.max(0, Math.min(1, fraction)) * 100);
  if (barFillEl) barFillEl.style.width = `${pct}%`;
  if (statusEl) statusEl.textContent = pct >= 100 ? 'LAUNCHING...' : `LOADING VEHICLES · ${pct}%`;
}

async function boot() {
  const sdkReady = CrazyGamesSDK.init().then(() => {
    CrazyGamesSDK.loadingStart();
  });
  await Promise.all([
    sdkReady,
    preloadCarGLBs(setBootProgress)
  ]);
  setBootProgress(1);
  window.__palmCityGame = new ViceCityGame(container);
  CrazyGamesSDK.loadingStop();
  if (loaderEl) {
    loaderEl.classList.add('is-done');
    setTimeout(() => loaderEl.remove(), 380);
  }
}

boot();
