import { CrazyGamesSDK } from './CrazyGamesSDK.js';

const STORAGE_KEY = 'palm_mobile_settings_v1';

export const DEFAULT_MOBILE_SETTINGS = {
  handlingPreset: 'balanced', // 'arcade' | 'balanced' | 'simulation'
  steeringSensitivity: 0.65, // 65% default — calm, predictable steering
  steeringSmoothness: 0.70,  // 70% default — silky turn-in & fast center return
  joystickDeadzone: 0.05,    // 5% default — clean neutral deadzone
  steeringAssist: true,      // high-speed straight-line stability
  driftAssist: true,         // smooth slip cap & counter-steer recovery
  joystickSize: 1.0,
  buttonSize: 1.0,
  buttonOpacity: 0.80,
  layout: 'default', // 'default' (stick left) | 'swap' (stick right)
  joystickOffsetX: 0, // -40..40 px
  cameraSensitivity: 1.0,
  gyroEnabled: false
};

export function loadMobileSettings() {
  try {
    const raw = CrazyGamesSDK.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_MOBILE_SETTINGS };
    const parsed = JSON.parse(raw);
    const validPreset = ['arcade', 'balanced', 'simulation'].includes(parsed.handlingPreset)
      ? parsed.handlingPreset
      : DEFAULT_MOBILE_SETTINGS.handlingPreset;
    return {
      handlingPreset: validPreset,
      steeringSensitivity: clampNum(parsed.steeringSensitivity, 0.25, 1.4, DEFAULT_MOBILE_SETTINGS.steeringSensitivity),
      steeringSmoothness: clampNum(parsed.steeringSmoothness, 0.10, 1.0, DEFAULT_MOBILE_SETTINGS.steeringSmoothness),
      joystickDeadzone: clampNum(parsed.joystickDeadzone, 0.0, 0.20, DEFAULT_MOBILE_SETTINGS.joystickDeadzone),
      steeringAssist: typeof parsed.steeringAssist === 'boolean' ? parsed.steeringAssist : DEFAULT_MOBILE_SETTINGS.steeringAssist,
      driftAssist: typeof parsed.driftAssist === 'boolean' ? parsed.driftAssist : DEFAULT_MOBILE_SETTINGS.driftAssist,
      joystickSize: clampNum(parsed.joystickSize, 0.8, 1.35, DEFAULT_MOBILE_SETTINGS.joystickSize),
      buttonSize: clampNum(parsed.buttonSize, 0.8, 1.3, DEFAULT_MOBILE_SETTINGS.buttonSize),
      buttonOpacity: clampNum(parsed.buttonOpacity, 0.35, 1.0, DEFAULT_MOBILE_SETTINGS.buttonOpacity),
      layout: parsed.layout === 'swap' ? 'swap' : 'default',
      joystickOffsetX: clampNum(parsed.joystickOffsetX, -40, 40, DEFAULT_MOBILE_SETTINGS.joystickOffsetX),
      cameraSensitivity: clampNum(parsed.cameraSensitivity, 0.5, 1.8, DEFAULT_MOBILE_SETTINGS.cameraSensitivity),
      gyroEnabled: Boolean(parsed.gyroEnabled)
    };
  } catch {
    return { ...DEFAULT_MOBILE_SETTINGS };
  }
}

export function saveMobileSettings(settings) {
  try {
    CrazyGamesSDK.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch { /* ignore storage errors */ }
}

function clampNum(v, lo, hi, fallback) {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : fallback;
}

/**
 * Full-featured mobile driving controls & portrait orientation guard:
 * - Animated portrait "ROTATE YOUR DEVICE" overlay (no forced lock dependency)
 * - Smooth Pointer-Event virtual analog joystick with deadzone, curve, capture & auto-center
 * - Multi-touch GAS, BRAKE/REV, NOS, DRIFT/HB, and CAM buttons via per-button pointerId Sets
 * - Working gyroscope steering (with iOS 13+ permission flow)
 * - Live Mobile Control Settings drawer persisted locally via CrazyGamesSDK
 */
export class MobileControls {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.settings = loadMobileSettings();

    // Live analog & multitouch state read by ViceCityGame.readInput()
    this.state = {
      steer: 0,
      gas: false,
      brake: false,
      drift: false,
      nos: false
    };

    this.gyroSteer = 0;
    this.gyroListening = false;
    this.joyPointerId = null;
    this.joyCenterX = 0;
    this.joyCenterY = 0;
    this.joyMaxRadius = 46;
    this.buttonPointers = {
      gas: new Set(),
      brake: new Set(),
      drift: new Set(),
      nos: new Set()
    };

    // Prefer CrazyGames SDK systemInfo.device.type so touchscreen laptops never get mobile HUD.
    const sdkDevice = CrazyGamesSDK.getDeviceType();
    if (sdkDevice === 'mobile' || sdkDevice === 'tablet') {
      this.isTouchDevice = true;
    } else if (sdkDevice === 'desktop') {
      this.isTouchDevice = false;
    } else {
      const coarseOnly = Boolean(window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches);
      const mobileUA = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
      this.isTouchDevice = coarseOnly || mobileUA;
    }
    document.body.classList.toggle('vc-is-touch', this.isTouchDevice);

    // Enable touch controls on real finger touch only when not explicitly classified as desktop
    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' && !this.isTouchDevice && CrazyGamesSDK.getDeviceType() !== 'desktop') {
        if (Math.min(window.innerWidth, window.innerHeight) <= 820 || /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '')) {
          this.isTouchDevice = true;
          document.body.classList.add('vc-is-touch');
          this.updateOrientation();
        }
      }
    }, { passive: true });

    this._onOrientationBound = () => this.updateOrientation();
    this._onDeviceOrientBound = (e) => this._handleDeviceOrientation(e);

    this.buildRotateOverlay();
    this.buildTouchOverlay();
    this.buildSettingsModal();
    this.applySettings();
    this.updateOrientation();

    window.addEventListener('resize', this._onOrientationBound);
    window.addEventListener('orientationchange', () => {
      setTimeout(this._onOrientationBound, 120);
      setTimeout(this._onOrientationBound, 380);
    });

    if (this.settings.gyroEnabled) {
      this.enableGyro(true);
    }
  }

  buildRotateOverlay() {
    // Non-blocking, optional rotate tip pill — gameplay works smoothly in BOTH portrait & landscape!
    this.rotateTipDismissed = false;
    this.rotateEl = document.createElement('div');
    this.rotateEl.className = 'vc-rotate-tip hidden';
    this.rotateEl.innerHTML = `
      <span>Rotate sideways for a wider view</span>
      <button type="button" id="vc-rotate-dismiss" aria-label="Dismiss tip">✕</button>
    `;
    this.rotateEl.querySelector('#vc-rotate-dismiss').onclick = () => {
      this.rotateTipDismissed = true;
      this.rotateEl.classList.add('hidden');
    };
    this.container.appendChild(this.rotateEl);
  }

  buildTouchOverlay() {
    this.padEl = document.createElement('div');
    this.padEl.className = 'vc-mob-pad';
    this.padEl.id = 'hud-touch-pad';
    this.padEl.innerHTML = `
      <div class="vc-mob-cluster vc-mob-left" id="mob-steer-cluster">
        <div class="vc-joy-wrap" id="mob-joy-wrap">
          <div class="vc-joy-base" id="mob-joy-base" aria-label="Steering joystick">
            <span class="vc-joy-tick vc-joy-tick-l"></span>
            <span class="vc-joy-tick vc-joy-tick-r"></span>
            <div class="vc-joy-ring"></div>
            <div class="vc-joy-thumb" id="mob-joy-thumb">
              <div class="vc-joy-thumb-dot"></div>
            </div>
          </div>
          <div class="vc-joy-hint" id="mob-joy-hint">STEER</div>
        </div>
        <button class="vc-mbtn vc-mbtn-hb" id="mob-btn-hb" type="button" aria-label="Handbrake">
          <span class="vc-mbtn-icon">P</span>
          <span class="vc-mbtn-lbl">HB</span>
        </button>
      </div>

      <div class="vc-mob-cluster vc-mob-right" id="mob-pedal-cluster">
        <div class="vc-mob-util-row">
          <button class="vc-mbtn vc-mbtn-gear" id="mob-btn-gear" type="button" aria-label="Shift Drive or Reverse">
            <span class="vc-mbtn-lbl" id="mob-gear-lbl">D</span>
            <span class="vc-mbtn-sub">GEAR</span>
          </button>
          <button class="vc-mbtn vc-mbtn-util" id="mob-btn-cam" type="button" aria-label="Switch Camera">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
          </button>
          <button class="vc-mbtn vc-mbtn-nos" id="mob-btn-nos" type="button" aria-label="Nitro Boost">
            <span class="vc-nos-ring" id="mob-nos-ring"></span>
            <span class="vc-mbtn-icon">⚡</span>
            <span class="vc-mbtn-lbl">NOS</span>
          </button>
          <button class="vc-mbtn vc-mbtn-drift" id="mob-btn-drift" type="button" aria-label="Drift">
            <span class="vc-mbtn-lbl">DRIFT</span>
          </button>
        </div>
        <div class="vc-mob-pedal-row">
          <button class="vc-mbtn vc-mbtn-brake" id="mob-btn-brake" type="button" aria-label="Brake and Reverse">
            <span class="vc-mbtn-pedal-bars"></span>
            <span class="vc-mbtn-lbl" id="mob-brake-lbl">BRAKE</span>
            <span class="vc-mbtn-sub" id="mob-brake-sub">HOLD: R</span>
          </button>
          <button class="vc-mbtn vc-mbtn-gas" id="mob-btn-gas" type="button" aria-label="Gas Accelerator">
            <span class="vc-mbtn-pedal-bars"></span>
            <span class="vc-mbtn-lbl" id="mob-gas-lbl">GAS</span>
            <span class="vc-mbtn-sub" id="mob-gas-sub">FWD</span>
          </button>
        </div>
      </div>
    `;
    this.container.appendChild(this.padEl);

    this.joyBaseEl = this.padEl.querySelector('#mob-joy-base');
    this.joyThumbEl = this.padEl.querySelector('#mob-joy-thumb');
    this.nosRingEl = this.padEl.querySelector('#mob-nos-ring');
    this.brakeBtnEl = this.padEl.querySelector('#mob-btn-brake');
    this.brakeSubEl = this.padEl.querySelector('#mob-brake-sub');
    this.gasSubEl = this.padEl.querySelector('#mob-gas-sub');
    this.gearBtnEl = this.padEl.querySelector('#mob-btn-gear');
    this.gearLblEl = this.padEl.querySelector('#mob-gear-lbl');

    this._bindJoystick();
    this._bindMultiTouchButton('#mob-btn-gas', 'gas');
    this._bindMultiTouchButton('#mob-btn-brake', 'brake');
    this._bindMultiTouchButton('#mob-btn-drift', 'drift');
    this._bindMultiTouchButton('#mob-btn-hb', 'drift');
    this._bindMultiTouchButton('#mob-btn-nos', 'nos');

    const gearBtn = this.gearBtnEl;
    if (gearBtn) {
      gearBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        gearBtn.classList.add('is-pressed');
        this.callbacks.onToggleReverse?.();
      });
      const releaseGear = () => gearBtn.classList.remove('is-pressed');
      gearBtn.addEventListener('pointerup', releaseGear);
      gearBtn.addEventListener('pointercancel', releaseGear);
    }

    const camBtn = this.padEl.querySelector('#mob-btn-cam');
    if (camBtn) {
      camBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        camBtn.classList.add('is-pressed');
        this.callbacks.onCamera?.();
      });
      const release = () => camBtn.classList.remove('is-pressed');
      camBtn.addEventListener('pointerup', release);
      camBtn.addEventListener('pointercancel', release);
    }
  }

  _bindJoystick() {
    const base = this.joyBaseEl;
    const thumb = this.joyThumbEl;
    if (!base || !thumb) return;

    const updateFromPointer = (clientX, clientY) => {
      const dx = clientX - this.joyCenterX;
      const dy = clientY - this.joyCenterY;
      const dist = Math.hypot(dx, dy);
      const maxR = this.joyMaxRadius;
      const clampedDist = Math.min(dist, maxR);
      const ang = Math.atan2(dy, dx);
      const tx = Math.cos(ang) * clampedDist;
      const ty = Math.sin(ang) * clampedDist * 0.35; // subtle vertical feel while prioritizing crisp left/right steer

      thumb.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;

      const normX = Math.max(-1, Math.min(1, dx / Math.max(1, maxR)));
      const absX = Math.abs(normX);
      const deadzone = this.settings.joystickDeadzone;
      if (absX < deadzone) {
        this.state.steer = 0;
      } else {
        const rescaled = (absX - deadzone) / Math.max(0.05, 1 - deadzone);
        // Normalized -1..+1 analog output with gentle center precision curve
        // (sensitivity & smoothness are applied uniformly in DrivingPhysics3D!)
        const curved = Math.pow(rescaled, 1.32);
        this.state.steer = Math.max(-1, Math.min(1, Math.sign(normX) * curved));
      }
    };

    const resetStick = () => {
      this.joyPointerId = null;
      this.state.steer = 0;
      thumb.style.transform = 'translate3d(0px, 0px, 0px)';
      base.classList.remove('is-active');
    };

    base.addEventListener('pointerdown', (e) => {
      if (this.joyPointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      this.joyPointerId = e.pointerId;
      try { base.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      const rect = base.getBoundingClientRect();
      this.joyCenterX = rect.left + rect.width * 0.5;
      this.joyCenterY = rect.top + rect.height * 0.5;
      this.joyMaxRadius = Math.max(30, rect.width * 0.36);
      base.classList.add('is-active');
      updateFromPointer(e.clientX, e.clientY);
    });

    base.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      updateFromPointer(e.clientX, e.clientY);
    });

    const endStick = (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      try { base.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
      resetStick();
    };
    base.addEventListener('pointerup', endStick);
    base.addEventListener('pointercancel', endStick);
    base.addEventListener('lostpointercapture', resetStick);
  }

  _bindMultiTouchButton(selector, key) {
    const el = this.padEl.querySelector(selector);
    if (!el) return;
    const set = this.buttonPointers[key];

    const sync = () => {
      this.state[key] = set.size > 0;
      el.classList.toggle('is-pressed', set.size > 0);
    };

    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      set.add(e.pointerId);
      sync();
    });

    const end = (e) => {
      if (!set.has(e.pointerId)) return;
      e.preventDefault();
      set.delete(e.pointerId);
      try { el.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
      sync();
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('lostpointercapture', () => {
      set.clear();
      sync();
    });
  }

  buildSettingsModal() {
    this.settingsEl = document.createElement('div');
    this.settingsEl.className = 'vc-mob-settings-modal hidden';
    this.settingsEl.innerHTML = `
      <div class="vc-mob-settings-card">
        <div class="vc-ms-head">
          <div>
            <div class="vc-ms-eyebrow">TOUCH &amp; STEERING</div>
            <h3 class="vc-ms-title">MOBILE CONTROLS</h3>
          </div>
          <button class="vc-ms-close" id="ms-close" type="button" aria-label="Close">✕</button>
        </div>

        <div class="vc-ms-body">
          <div class="vc-ms-toggle-row">
            <span>Handling Preset</span>
            <div class="vc-ms-seg">
              <button type="button" data-hpreset="arcade">ARCADE</button>
              <button type="button" data-hpreset="balanced">BALANCED</button>
              <button type="button" data-hpreset="simulation">SIM</button>
            </div>
          </div>
          <div class="vc-ms-row">
            <label><span>Steering Sensitivity</span><b id="ms-val-steer">65%</b></label>
            <input type="range" id="ms-steer" min="0.25" max="1.40" step="0.05" />
          </div>
          <div class="vc-ms-row">
            <label><span>Steering Smoothness</span><b id="ms-val-smooth">70%</b></label>
            <input type="range" id="ms-smooth" min="0.10" max="1.00" step="0.05" />
          </div>
          <div class="vc-ms-row">
            <label><span>Joystick Deadzone</span><b id="ms-val-dz">5%</b></label>
            <input type="range" id="ms-dz" min="0.00" max="0.20" step="0.01" />
          </div>
          <div class="vc-ms-toggle-row">
            <span>Steering Assist</span>
            <button type="button" class="vc-ms-switch is-on" id="ms-sa">ON</button>
          </div>
          <div class="vc-ms-toggle-row">
            <span>Drift Assist</span>
            <button type="button" class="vc-ms-switch is-on" id="ms-da">ON</button>
          </div>
          <div class="vc-ms-row">
            <label><span>Joystick Size</span><b id="ms-val-joy">100%</b></label>
            <input type="range" id="ms-joy" min="0.8" max="1.35" step="0.05" />
          </div>
          <div class="vc-ms-row">
            <label><span>Button Size</span><b id="ms-val-btn">100%</b></label>
            <input type="range" id="ms-btn" min="0.8" max="1.3" step="0.05" />
          </div>
          <div class="vc-ms-row">
            <label><span>Button Opacity</span><b id="ms-val-op">78%</b></label>
            <input type="range" id="ms-op" min="0.35" max="1.0" step="0.05" />
          </div>
          <div class="vc-ms-row">
            <label><span>Joystick Offset</span><b id="ms-val-ox">0 px</b></label>
            <input type="range" id="ms-ox" min="-40" max="40" step="4" />
          </div>
          <div class="vc-ms-row">
            <label><span>Camera Sensitivity</span><b id="ms-val-cam">1.0×</b></label>
            <input type="range" id="ms-cam" min="0.5" max="1.8" step="0.05" />
          </div>

          <div class="vc-ms-toggle-row">
            <span>Control Layout</span>
            <div class="vc-ms-seg">
              <button type="button" id="ms-layout-default">LEFT STICK</button>
              <button type="button" id="ms-layout-swap">RIGHT STICK</button>
            </div>
          </div>

          <div class="vc-ms-toggle-row">
            <span>Gyroscope Steering</span>
            <button type="button" class="vc-ms-switch" id="ms-gyro">OFF</button>
          </div>
          <div class="vc-ms-note" id="ms-gyro-note">Tilt phone left/right in landscape to steer smoothly.</div>
        </div>

        <div class="vc-ms-foot">
          <button type="button" class="vc-modal-btn" id="ms-reset">RESET</button>
          <button type="button" class="vc-modal-btn primary" id="ms-done">DONE</button>
        </div>
      </div>
    `;
    this.container.appendChild(this.settingsEl);

    const bindRange = (id, key, fmt) => {
      const inp = this.settingsEl.querySelector(id);
      inp.addEventListener('input', () => {
        this.settings[key] = parseFloat(inp.value);
        this.applySettings();
        saveMobileSettings(this.settings);
        this.syncSettingsUI();
      });
      this[`_fmt_${key}`] = fmt;
    };
    bindRange('#ms-steer', 'steeringSensitivity', (v) => `${Math.round(v * 100)}%`);
    bindRange('#ms-smooth', 'steeringSmoothness', (v) => `${Math.round(v * 100)}%`);
    bindRange('#ms-dz', 'joystickDeadzone', (v) => `${Math.round(v * 100)}%`);
    bindRange('#ms-joy', 'joystickSize', (v) => `${Math.round(v * 100)}%`);
    bindRange('#ms-btn', 'buttonSize', (v) => `${Math.round(v * 100)}%`);
    bindRange('#ms-op', 'buttonOpacity', (v) => `${Math.round(v * 100)}%`);
    bindRange('#ms-ox', 'joystickOffsetX', (v) => `${v > 0 ? '+' : ''}${Math.round(v)} px`);
    bindRange('#ms-cam', 'cameraSensitivity', (v) => `${v.toFixed(2)}×`);

    this.settingsEl.querySelectorAll('[data-hpreset]').forEach((btn) => {
      btn.onclick = () => {
        this.setHandlingPreset(btn.dataset.hpreset);
      };
    });

    this.settingsEl.querySelector('#ms-sa').onclick = () => {
      this.settings.steeringAssist = !this.settings.steeringAssist;
      saveMobileSettings(this.settings);
      this.syncSettingsUI();
    };
    this.settingsEl.querySelector('#ms-da').onclick = () => {
      this.settings.driftAssist = !this.settings.driftAssist;
      saveMobileSettings(this.settings);
      this.syncSettingsUI();
    };

    this.settingsEl.querySelector('#ms-layout-default').onclick = () => {
      this.settings.layout = 'default';
      this.applySettings();
      saveMobileSettings(this.settings);
      this.syncSettingsUI();
    };
    this.settingsEl.querySelector('#ms-layout-swap').onclick = () => {
      this.settings.layout = 'swap';
      this.applySettings();
      saveMobileSettings(this.settings);
      this.syncSettingsUI();
    };
    this.settingsEl.querySelector('#ms-gyro').onclick = async () => {
      if (this.settings.gyroEnabled) {
        this.disableGyro();
      } else {
        await this.enableGyro(false);
      }
      saveMobileSettings(this.settings);
      this.syncSettingsUI();
    };
    this.settingsEl.querySelector('#ms-reset').onclick = () => {
      this.settings = { ...DEFAULT_MOBILE_SETTINGS };
      this.disableGyro();
      this.applySettings();
      saveMobileSettings(this.settings);
      this.syncSettingsUI();
    };
    const close = () => this.closeSettings();
    this.settingsEl.querySelector('#ms-close').onclick = close;
    this.settingsEl.querySelector('#ms-done').onclick = close;
    this.syncSettingsUI();
  }

  syncSettingsUI() {
    const s = this.settings;
    const setVal = (inpSel, lblSel, val, text) => {
      const i = this.settingsEl.querySelector(inpSel);
      const l = this.settingsEl.querySelector(lblSel);
      if (i) i.value = String(val);
      if (l) l.textContent = text;
    };
    setVal('#ms-steer', '#ms-val-steer', s.steeringSensitivity, `${Math.round(s.steeringSensitivity * 100)}%`);
    setVal('#ms-smooth', '#ms-val-smooth', s.steeringSmoothness, `${Math.round(s.steeringSmoothness * 100)}%`);
    setVal('#ms-dz', '#ms-val-dz', s.joystickDeadzone, `${Math.round(s.joystickDeadzone * 100)}%`);
    setVal('#ms-joy', '#ms-val-joy', s.joystickSize, `${Math.round(s.joystickSize * 100)}%`);
    const saBtn = this.settingsEl.querySelector('#ms-sa');
    if (saBtn) { saBtn.textContent = s.steeringAssist ? 'ON' : 'OFF'; saBtn.classList.toggle('is-on', s.steeringAssist); }
    const daBtn = this.settingsEl.querySelector('#ms-da');
    if (daBtn) { daBtn.textContent = s.driftAssist ? 'ON' : 'OFF'; daBtn.classList.toggle('is-on', s.driftAssist); }
    setVal('#ms-btn', '#ms-val-btn', s.buttonSize, `${Math.round(s.buttonSize * 100)}%`);
    setVal('#ms-op', '#ms-val-op', s.buttonOpacity, `${Math.round(s.buttonOpacity * 100)}%`);
    setVal('#ms-ox', '#ms-val-ox', s.joystickOffsetX, `${s.joystickOffsetX > 0 ? '+' : ''}${Math.round(s.joystickOffsetX)} px`);
    setVal('#ms-cam', '#ms-val-cam', s.cameraSensitivity, `${s.cameraSensitivity.toFixed(2)}×`);

    this.settingsEl.querySelector('#ms-layout-default')?.classList.toggle('active', s.layout !== 'swap');
    this.settingsEl.querySelector('#ms-layout-swap')?.classList.toggle('active', s.layout === 'swap');
    this.settingsEl.querySelectorAll('[data-hpreset]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.hpreset === (s.handlingPreset || 'balanced'));
    });
    const gyroBtn = this.settingsEl.querySelector('#ms-gyro');
    if (gyroBtn) {
      gyroBtn.textContent = s.gyroEnabled ? 'ON' : 'OFF';
      gyroBtn.classList.toggle('is-on', s.gyroEnabled);
    }
  }

  applySettings() {
    const s = this.settings;
    this.padEl.style.setProperty('--joy-scale', String(s.joystickSize));
    this.padEl.style.setProperty('--btn-scale', String(s.buttonSize));
    this.padEl.style.setProperty('--ctrl-opacity', String(s.buttonOpacity));
    this.padEl.style.setProperty('--joy-offset-x', `${s.joystickOffsetX}px`);
    this.padEl.classList.toggle('is-swapped', s.layout === 'swap');
  }

  async enableGyro(silent = false) {
    const noteEl = this.settingsEl?.querySelector('#ms-gyro-note');
    if (typeof window.DeviceOrientationEvent === 'undefined') {
      this.settings.gyroEnabled = false;
      if (noteEl && !silent) noteEl.textContent = 'Gyroscope not supported on this device/browser.';
      return;
    }
    if (typeof window.DeviceOrientationEvent.requestPermission === 'function') {
      try {
        const res = await window.DeviceOrientationEvent.requestPermission();
        if (res !== 'granted') {
          this.settings.gyroEnabled = false;
          if (noteEl && !silent) noteEl.textContent = 'Motion permission denied. Allow it in browser settings.';
          return;
        }
      } catch {
        this.settings.gyroEnabled = false;
        if (noteEl && !silent) noteEl.textContent = 'Could not request motion permission.';
        return;
      }
    }
    this.settings.gyroEnabled = true;
    if (!this.gyroListening) {
      window.addEventListener('deviceorientation', this._onDeviceOrientBound, true);
      this.gyroListening = true;
    }
    if (noteEl) noteEl.textContent = 'Gyroscope active — tilt phone sideways to steer.';
  }

  disableGyro() {
    this.settings.gyroEnabled = false;
    this.gyroSteer = 0;
    if (this.gyroListening) {
      window.removeEventListener('deviceorientation', this._onDeviceOrientBound, true);
      this.gyroListening = false;
    }
    const noteEl = this.settingsEl?.querySelector('#ms-gyro-note');
    if (noteEl) noteEl.textContent = 'Tilt phone left/right in landscape to steer smoothly.';
  }

  _handleDeviceOrientation(e) {
    if (!this.settings.gyroEnabled) return;
    // In landscape, beta gives left/right tilt (invert depending on screen orientation angle)
    const angle = (window.screen?.orientation?.angle ?? window.orientation ?? 0);
    const beta = typeof e.beta === 'number' ? e.beta : 0;
    const rawTilt = angle === -90 || angle === 270 ? -beta : beta;
    const dead = 2.5;
    if (Math.abs(rawTilt) < dead) {
      this.gyroSteer = 0;
    } else {
      const n = (Math.abs(rawTilt) - dead) / 26;
      // Normalized -1..+1 tilt output (DrivingPhysics3D applies sensitivity & smoothing uniformly!)
      const v = Math.min(1, n);
      this.gyroSteer = Math.max(-1, Math.min(1, Math.sign(rawTilt) * v));
    }
  }

  openSettings() {
    this.syncSettingsUI();
    this.settingsEl.classList.remove('hidden');
  }

  closeSettings() {
    this.settingsEl.classList.add('hidden');
  }

  getSteerInput() {
    if (Math.abs(this.state.steer) > 0.01) return this.state.steer;
    return this.settings.gyroEnabled ? this.gyroSteer : 0;
  }

  getCameraSensitivity() {
    return this.settings.cameraSensitivity;
  }

  setHandlingPreset(preset) {
    const valid = ['arcade', 'balanced', 'simulation'].includes(preset) ? preset : 'balanced';
    this.settings.handlingPreset = valid;
    if (valid === 'arcade') {
      this.settings.steeringSensitivity = 0.72;
      this.settings.steeringSmoothness = 0.62;
      this.settings.steeringAssist = true;
      this.settings.driftAssist = true;
    } else if (valid === 'simulation') {
      this.settings.steeringSensitivity = 0.58;
      this.settings.steeringSmoothness = 0.52;
      this.settings.steeringAssist = false;
      this.settings.driftAssist = false;
    } else {
      this.settings.steeringSensitivity = 0.65;
      this.settings.steeringSmoothness = 0.70;
      this.settings.steeringAssist = true;
      this.settings.driftAssist = true;
    }
    saveMobileSettings(this.settings);
    this.syncSettingsUI();
    this.callbacks.onPresetChange?.(valid);
  }

  getDrivingSettings() {
    return {
      handlingPreset: this.settings.handlingPreset || 'balanced',
      steeringSensitivity: this.settings.steeringSensitivity,
      steeringSmoothness: this.settings.steeringSmoothness,
      joystickDeadzone: this.settings.joystickDeadzone,
      steeringAssist: this.settings.steeringAssist,
      driftAssist: this.settings.driftAssist
    };
  }

  tryLockLandscape() {
    // Intentionally no forced fullscreen / orientation lock takeover
  }

  updateOrientation() {
    const isPortrait = window.innerHeight > window.innerWidth && (this.isTouchDevice || window.innerWidth <= 900);
    const wasPortrait = this.isPortraitBlocked;
    this.isPortraitBlocked = false; // NEVER block portrait gameplay!
    this.isPortrait = isPortrait;
    document.body.classList.remove('vc-portrait-blocked');
    document.body.classList.toggle('vc-is-portrait', isPortrait);
    if (this.rotateEl) {
      this.rotateEl.classList.toggle('hidden', !isPortrait || this.rotateTipDismissed);
    }
    if (wasPortrait !== isPortrait) {
      this.callbacks.onOrientationChange?.(isPortrait);
    }
  }

  clearInputs() {
    this.joyPointerId = null;
    this.state.steer = 0;
    this.gyroSteer = 0;
    if (this.joyThumbEl) this.joyThumbEl.style.transform = 'translate3d(0px, 0px, 0px)';
    this.joyBaseEl?.classList.remove('is-active');
    for (const k of Object.keys(this.buttonPointers)) {
      this.buttonPointers[k].clear();
      this.state[k] = false;
    }
    this.padEl?.querySelectorAll('.is-pressed').forEach((el) => el.classList.remove('is-pressed'));
  }

  updateVisuals(playerState) {
    if (!this.padEl) return;
    const isRev = playerState.gearMode === 'R';
    if (this.brakeBtnEl) this.brakeBtnEl.classList.toggle('is-reverse', isRev);
    if (this.brakeSubEl) this.brakeSubEl.textContent = isRev ? 'REV ON · D' : 'HOLD: R';
    if (this.gasSubEl) this.gasSubEl.textContent = isRev ? 'BACK' : 'FWD';
    if (this.gearBtnEl) this.gearBtnEl.classList.toggle('is-reverse', isRev);
    if (this.gearLblEl) this.gearLblEl.textContent = isRev ? 'R' : 'D';
    if (this.nosRingEl) {
      const pct = Math.max(0, Math.min(100, playerState.boostCharge || 0));
      this.nosRingEl.style.setProperty('--nos-pct', `${pct}%`);
    }
  }

  setVisible(visible) {
    this.padEl?.classList.toggle('active', Boolean(visible));
  }
}
