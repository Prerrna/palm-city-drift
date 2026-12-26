import './game3d/styles.css';
import { CrazyGamesSDK } from './game3d/CrazyGamesSDK.js';
import { ViceCityGame } from './game3d/ViceCityGame.js';

const container = document.getElementById('game-container');

async function boot() {
  // Initialize CrazyGames SDK (preloads cloud Data Module + muteAudio setting)
  await CrazyGamesSDK.init();
  window.__palmCityGame = new ViceCityGame(container);
}

boot();
