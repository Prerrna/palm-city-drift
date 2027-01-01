/**
 * CrazyGames SDK v3 wrapper for cloud-synced Data Module saves,
 * platform muteAudio sync, and gameplay lifecycle hooks.
 * Falls back gracefully to localStorage when running outside CrazyGames.
 */
class CrazyGamesSDKWrapper {
  constructor() {
    this.sdk = null;
    this.ready = false;
    this.usingDataModule = false;
    this.muteListeners = [];
    this.platformMuted = false;
  }

  async init() {
    if (this.ready) return this.usingDataModule;
    try {
      const sdk = window.CrazyGames && window.CrazyGames.SDK;
      if (sdk && typeof sdk.init === 'function') {
        // Race with a 3s timeout so offline/sandboxed browsers never hang
        await Promise.race([
          sdk.init(),
          new Promise((_, reject) => setTimeout(() => reject(new Error('SDK timeout')), 3000))
        ]);
        this.sdk = sdk;
        if (sdk.data && typeof sdk.data.getItem === 'function') {
          this.usingDataModule = true;
        }
        // Subscribe to CrazyGames platform audio mute setting
        if (sdk.game && sdk.game.settings) {
          this.platformMuted = Boolean(sdk.game.settings.muteAudio);
          if (typeof sdk.game.addSettingsChangeListener === 'function') {
            sdk.game.addSettingsChangeListener((newSettings) => {
              if (newSettings && typeof newSettings.muteAudio === 'boolean') {
                this.platformMuted = newSettings.muteAudio;
                for (const cb of this.muteListeners) cb(this.platformMuted);
              }
            });
          }
        }
      }
    } catch {
      this.sdk = null;
      this.usingDataModule = false;
    }
    this.ready = true;
    return this.usingDataModule;
  }

  getItem(key) {
    try {
      if (this.usingDataModule && this.sdk?.data) {
        return this.sdk.data.getItem(key);
      }
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  setItem(key, value) {
    const str = String(value);
    try {
      if (this.usingDataModule && this.sdk?.data) {
        this.sdk.data.setItem(key, str);
        return;
      }
      window.localStorage.setItem(key, str);
    } catch {
      // Ignore quota / dataLimitExcedeed errors cleanly
    }
  }

  removeItem(key) {
    try {
      if (this.usingDataModule && this.sdk?.data) {
        this.sdk.data.removeItem(key);
        return;
      }
      window.localStorage.removeItem(key);
    } catch {
      // Ignore
    }
  }

  onMuteChange(cb) {
    this.muteListeners.push(cb);
    if (this.platformMuted) cb(true);
  }

  gameplayStart() {
    try {
      this.sdk?.game?.gameplayStart?.();
    } catch {
      // Ignore
    }
  }

  gameplayStop() {
    try {
      this.sdk?.game?.gameplayStop?.();
    } catch {
      // Ignore
    }
  }

  loadingStart() {
    try {
      this.sdk?.game?.loadingStart?.();
    } catch {
      // Ignore
    }
  }

  loadingStop() {
    try {
      this.sdk?.game?.loadingStop?.();
    } catch {
      // Ignore
    }
  }

  /**
   * Celebratory CrazyGames moment (confetti/highlight) on 1st-place race win.
   */
  happytime() {
    try {
      this.sdk?.game?.happytime?.();
    } catch {
      // Ignore
    }
  }

  isAdReady() {
    return Boolean(this.sdk?.ad && typeof this.sdk.ad.requestAd === 'function');
  }

  async hasAdblock() {
    try {
      if (this.sdk?.ad && typeof this.sdk.ad.hasAdblock === 'function') {
        return Boolean(await this.sdk.ad.hasAdblock());
      }
    } catch {
      // Ignore
    }
    return false;
  }

  /**
   * Requests a CrazyGames Midgame Ad between races.
   * Safe for Basic Launch: silently calls onDone() if ads are unavailable, disabled, or on cooldown.
   */
  requestMidgameAd({ onMute, onDone } = {}) {
    if (!this.isAdReady()) {
      onDone?.();
      return;
    }
    let settled = false;
    let started = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      if (started) onMute?.(false);
      onDone?.();
    };
    try {
      this.sdk.ad.requestAd('midgame', {
        adStarted: () => {
          started = true;
          onMute?.(true);
        },
        adFinished: () => finish(),
        adError: () => finish()
      });
    } catch {
      finish();
    }
  }

  /**
   * Requests a CrazyGames Rewarded Ad (e.g. 2x race cash).
   * Strictly grants reward ONLY inside adFinished; never rewards on adError or adblock.
   */
  requestRewardedAd({ onMute, onReward, onError, onDone } = {}) {
    if (!this.isAdReady()) {
      onError?.({ code: 'unavailable' });
      onDone?.();
      return;
    }
    let settled = false;
    let started = false;
    const cleanup = () => {
      if (settled) return;
      settled = true;
      if (started) onMute?.(false);
      onDone?.();
    };
    try {
      this.sdk.ad.requestAd('rewarded', {
        adStarted: () => {
          started = true;
          onMute?.(true);
        },
        adFinished: () => {
          if (!settled) onReward?.();
          cleanup();
        },
        adError: (err) => {
          if (!settled) onError?.(err);
          cleanup();
        }
      });
    } catch (err) {
      onError?.(err);
      cleanup();
    }
  }

  /**
   * Uses CrazyGames SDK systemInfo.device.type ('mobile' | 'tablet' | 'desktop')
   * so touchscreen laptops are never misclassified as mobile devices.
   */
  getDeviceType() {
    try {
      const t = this.sdk?.user?.systemInfo?.device?.type;
      if (t === 'mobile' || t === 'tablet' || t === 'desktop') return t;
    } catch {
      // Ignore
    }
    return null;
  }
}

export const CrazyGamesSDK = new CrazyGamesSDKWrapper();
