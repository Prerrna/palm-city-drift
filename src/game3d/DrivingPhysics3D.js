import { OCEAN_X } from './CityBuilder.js';

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export const SURFACE_PROFILES = {
  asphalt:  { id: 'asphalt',  label: 'ASPHALT',  gripMult: 1.00, dragMult: 1.00, bumpAmp: 0.00 },
  wet:      { id: 'wet',      label: 'WET ROAD', gripMult: 0.86, dragMult: 1.02, bumpAmp: 0.005 },
  shoulder: { id: 'shoulder', label: 'SHOULDER', gripMult: 0.84, dragMult: 1.08, bumpAmp: 0.024 },
  dirt:     { id: 'dirt',     label: 'DIRT',     gripMult: 0.72, dragMult: 1.16, bumpAmp: 0.036 },
  grass:    { id: 'grass',    label: 'GRASS',    gripMult: 0.66, dragMult: 1.24, bumpAmp: 0.042 },
  sand:     { id: 'sand',     label: 'SAND',     gripMult: 0.62, dragMult: 1.32, bumpAmp: 0.048 }
};

export const HANDLING_PRESETS = {
  arcade: {
    id: 'arcade',
    label: 'ARCADE',
    desc: 'Forgiving grip & easy drifts',
    steeringSensitivity: 0.72,
    steeringSmoothness: 0.62,
    steeringAssist: true,
    driftAssist: true,
    gripScale: 1.18,
    brakeScale: 1.12,
    turnScale: 1.06
  },
  balanced: {
    id: 'balanced',
    label: 'BALANCED',
    desc: 'Responsive sports-car feel',
    steeringSensitivity: 0.65,
    steeringSmoothness: 0.70,
    steeringAssist: true,
    driftAssist: true,
    gripScale: 1.0,
    brakeScale: 1.0,
    turnScale: 1.0
  },
  simulation: {
    id: 'simulation',
    label: 'SIM',
    desc: 'Direct steering & full slip',
    steeringSensitivity: 0.58,
    steeringSmoothness: 0.52,
    steeringAssist: false,
    driftAssist: false,
    gripScale: 0.90,
    brakeScale: 0.94,
    turnScale: 0.95
  }
};

export const DEFAULT_DRIVING_SETTINGS = {
  handlingPreset: 'balanced',
  steeringSensitivity: 0.65, // 65% default — calm, predictable, precise
  steeringSmoothness: 0.70,  // 70% default — progressive turn-in, fast return
  joystickDeadzone: 0.05,    // 5% default — prevents drift on center
  steeringAssist: true,      // subtle straight-line stability & yaw damping
  driftAssist: true          // prevents spinouts, helps smooth counter-steer recovery
};

/**
 * Resolves a circle (x, z, r) solidly against an axis-aligned rectangle (c).
 * Handles both exterior edge contact AND exact interior containment so a car
 * can NEVER ghost through any building, pole, fountain, or wall at any speed.
 */
export function resolveCircleAABB(state, r, c, events = {}) {
  const closestX = Math.max(c.minX, Math.min(state.x, c.maxX));
  const closestZ = Math.max(c.minZ, Math.min(state.z, c.maxZ));
  const dx = state.x - closestX;
  const dz = state.z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= r * r) return;

  let nx = 0;
  let nz = 0;
  let push = 0;

  if (distSq < 1e-6) {
    const dLeft = Math.abs(state.x - c.minX);
    const dRight = Math.abs(c.maxX - state.x);
    const dFront = Math.abs(c.maxZ - state.z);
    const dBack = Math.abs(state.z - c.minZ);
    const minD = Math.min(dLeft, dRight, dFront, dBack);
    if (minD === dLeft) { nx = -1; push = dLeft + r; }
    else if (minD === dRight) { nx = 1; push = dRight + r; }
    else if (minD === dBack) { nz = -1; push = dBack + r; }
    else { nz = 1; push = dFront + r; }
  } else {
    const dist = Math.sqrt(distSq);
    nx = dx / dist;
    nz = dz / dist;
    push = r - dist;
  }

  state.x += nx * push;
  state.z += nz * push;

  const vn = state.vx * nx + state.vz * nz;
  if (vn < 0) {
    state.vx -= nx * vn * 1.12;
    state.vz -= nz * vn * 1.12;
    state.vx *= 0.84;
    state.vz *= 0.84;
    if (typeof state.yawVel === 'number') state.yawVel *= 0.4;
    if (events.onHit && Math.abs(vn) > 4.0) {
      events.onHit(Math.min(1, Math.abs(vn) / 34));
    }
  }
}

/**
 * Polished, frame-rate-independent 3D arcade-sim driving physics.
 * - Speed-dependent steering curve (100% low / ~78% mid / ~56% high)
 * - Angular yaw velocity with inertia & Steering Assist straight-line stability
 * - Progressive drift grip transition + Drift Assist slip-angle cap & counter-steer
 * - Smooth progressive throttle/brake ramps + complete D/R reverse gear state machine
 * - Subtle AWD vs RWD handling differentiation
 * Forward direction is (+sin(yaw), 0, +cos(yaw)) matching Three.js (+Z forward).
 */
export const DrivingPhysics3D = {
  step(dt, state, input, stats, colliders, events = {}) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const rawDs = events.drivingSettings || {};
    const preset = HANDLING_PRESETS[rawDs.handlingPreset] || HANDLING_PRESETS.balanced;
    const ds = {
      ...DEFAULT_DRIVING_SETTINGS,
      ...rawDs,
      steeringAssist: typeof rawDs.steeringAssist === 'boolean' ? rawDs.steeringAssist : preset.steeringAssist,
      driftAssist: typeof rawDs.driftAssist === 'boolean' ? rawDs.driftAssist : preset.driftAssist
    };

    const maxSpeedMs = (stats.maxSpeed || 560) * 0.145;
    const accelMs = (stats.accel || 560) * 0.044;
    const brakeMult = (stats.brakeMult || 1.0) * preset.brakeScale;
    const drivetrain = events.drivetrain || stats.drivetrain || 'RWD';
    const isAWD = drivetrain === 'AWD';
    const surface = SURFACE_PROFILES[events.surface] || SURFACE_PROFILES.asphalt;
    const massRatio = clamp((stats.massKg || 1480) / 1480, 0.75, 1.35);
    const suspStiff = clamp(stats.suspensionStiff || 1.0, 0.7, 1.45);
    const boostPower = clamp(stats.boostPower || 1.65, 1.3, 2.25);

    // Car-specific baseline turn rate (AWD slightly calmer entry, RWD slightly sharper bite, lighter cars rotate nimbler)
    const weightAgility = 1 + (1 - massRatio) * 0.16;
    const handlingNorm = (stats.handling || 3.3) * (isAWD ? 0.355 : 0.38) * weightAgility * preset.turnScale;

    const fwdX = Math.sin(state.yaw);
    const fwdZ = Math.cos(state.yaw);
    const rightX = Math.cos(state.yaw);
    const rightZ = -Math.sin(state.yaw);

    let forwardSpeed = state.vx * fwdX + state.vz * fwdZ;
    let lateralSpeed = state.vx * rightX + state.vz * rightZ;
    const speed = Math.hypot(state.vx, state.vz);

    // ─── Boost logic ───
    if (state.boostTimer > 0) {
      state.boostTimer = Math.max(0, state.boostTimer - safeDt);
      if (state.boostTimer <= 0) state.boostActive = false;
    }
    if (input.boost && !state.boostActive && state.boostCharge >= 20) {
      state.boostActive = true;
      state.boostTimer = 1.0 + (state.boostCharge / 100) * 1.4;
      state.boostCharge = Math.max(0, state.boostCharge - 35);
      if (events.onBoost) events.onBoost();
    }

    // Connect Nitro upgrades, Turbo upgrades & NITRO BURST tuning directly to real speed/thrust!
    const boostMult = state.boostActive ? clamp(1.18 + (boostPower - 1.55) * 0.65, 1.22, 1.48) : 1.0;
    const driftRequested = Boolean(input.handbrake) && speed > 9;

    // ─── 1. Smooth, frame-rate-independent steering input filter ───
    const rawSteer = clamp(input.steer || 0, -1, 1);
    const sens = clamp(ds.steeringSensitivity, 0.25, 1.40);
    const smooth = clamp(ds.steeringSmoothness, 0.10, 1.00);
    const isReleasing = Math.abs(rawSteer) < 0.015;
    const isCounterSteering = Math.sign(rawSteer) !== 0 && Math.sign(rawSteer) !== Math.sign(state.smoothSteer || 0);

    // Higher smoothness => gentler turn-in; release/counter-steer stays crisp & responsive
    const turnInRate = 12.8 - smooth * 6.2;
    const returnRate = 17.0 - smooth * 5.8;
    const steerRate = isReleasing || isCounterSteering ? returnRate : turnInRate;
    const steerAlpha = 1 - Math.exp(-steerRate * safeDt);
    state.smoothSteer = (state.smoothSteer || 0) + (rawSteer - (state.smoothSteer || 0)) * steerAlpha;
    if (isReleasing && Math.abs(state.smoothSteer) < 0.004) {
      state.smoothSteer = 0;
    }

    // Visual front wheel steer angle
    const speedRatio = clamp(speed / Math.max(20, maxSpeedMs), 0, 1);
    const speedCurve = 1.0 - 0.34 * Math.pow(speedRatio, 0.92); // 100% low -> ~83% mid -> ~66% high (easier highway turns!)
    state.steerAngle = state.smoothSteer * (0.36 * (0.68 + 0.32 * speedCurve));

    // ─── 2. Progressive drift blend (smooth grip loss & recovery — zero binary snap!) ───
    const targetDriftBlend = driftRequested ? 1 : 0;
    const driftRamp = driftRequested ? 5.2 : (ds.driftAssist ? 7.2 : 4.5);
    state.driftBlend = (state.driftBlend || 0) + (targetDriftBlend - (state.driftBlend || 0)) * (1 - Math.exp(-driftRamp * safeDt));
    if (!driftRequested && state.driftBlend < 0.01) state.driftBlend = 0;
    const db = state.driftBlend;

    // ─── 3. Progressive throttle & brake smoothing ───
    const rawThrottle = input.throttle || 0;
    const isTouchBrake = Boolean(input.brake);
    const reverseHold = Boolean(input.reverseHold);
    const rawBrakeAmt = isTouchBrake || (reverseHold && forwardSpeed > 1.8) || (rawThrottle < 0 && forwardSpeed > 1.8) ? 1 : 0;
    state.smoothThrottle = (state.smoothThrottle || 0) + (clamp(rawThrottle, 0, 1) - (state.smoothThrottle || 0)) * (1 - Math.exp(-8.5 * safeDt));
    state.smoothBrake = (state.smoothBrake || 0) + (rawBrakeAmt - (state.smoothBrake || 0)) * (1 - Math.exp(-11.0 * safeDt));

    // ─── 4. Speed-dependent yaw velocity with Steering & Drift Assists ───
    // Sensitivity scales smoothly around default 65% (0.65 -> balanced 1.0x feel)
    const sensMult = clamp(0.45 + sens * 0.85, 0.55, 1.65);
    const lowSpeedRamp = clamp(speed / 9.5, 0, 1);
    const reverseSign = forwardSpeed < -1.2 ? -1 : 1;
    // Slight realistic understeer under heavy braking while turning (keeps car stable!)
    const brakeUndersteer = 1.0 - state.smoothBrake * 0.22;
    const driftTurnBoost = 1.0 + db * (isAWD ? 0.16 : 0.24);

    // Subtle steering curve for fine straight-line control near center
    const steerMag = Math.abs(state.smoothSteer);
    const shapedSteer = Math.sign(state.smoothSteer) * Math.pow(steerMag, 1.18);

    let targetYawVel = -shapedSteer * handlingNorm * sensMult * speedCurve * brakeUndersteer * driftTurnBoost * lowSpeedRamp * reverseSign;

    // Compute current slip angle before applying yaw velocity
    let currentSlip = 0;
    if (speed > 4) {
      currentSlip = normalizeAngle(state.yaw - Math.atan2(state.vx, state.vz));
    }

    // Drift Assist: softly caps maximum slip angle so holding DRIFT never spins uncontrollably
    if (db > 0.05 && speed > 10) {
      const maxSlip = ds.driftAssist ? (isAWD ? 0.62 : 0.72) : 1.08;
      const pushingDeeper = Math.sign(targetYawVel) === Math.sign(currentSlip);
      if (pushingDeeper && Math.abs(currentSlip) > maxSlip * 0.78) {
        const excess = clamp((Math.abs(currentSlip) - maxSlip * 0.78) / (maxSlip * 0.28), 0, 1);
        targetYawVel *= (1 - excess * (ds.driftAssist ? 0.86 : 0.45));
      }
      // Subtle counter-steer stabilization when driver releases drift
      if (!driftRequested && ds.driftAssist) {
        targetYawVel -= currentSlip * 2.4;
      }
    }

    // Steering Assist: stronger damping toward dead-straight when stick/keys are neutral
    const straightLock = ds.steeringAssist && isReleasing && db < 0.1;
    const yawDampRate = straightLock ? 15.5 : (db > 0.2 ? 6.8 : 11.2);
    state.yawVel = (state.yawVel || 0) + (targetYawVel - (state.yawVel || 0)) * (1 - Math.exp(-yawDampRate * safeDt));
    if (straightLock && Math.abs(state.yawVel) < 0.008) state.yawVel = 0;

    state.yaw = normalizeAngle(state.yaw + state.yawVel * safeDt);

    const nFwdX = Math.sin(state.yaw);
    const nFwdZ = Math.cos(state.yaw);
    const nRightX = Math.cos(state.yaw);
    const nRightZ = -Math.sin(state.yaw);

    // ─── 5. Acceleration, braking & complete D/R reverse gear state machine ───
    const cap = maxSpeedMs * boostMult * (1 - db * 0.07);
    const maxReverseMs = 22;

    if (!state.gearMode) state.gearMode = 'D';
    state.reverseHoldTimer = state.reverseHoldTimer || 0;

    if (isTouchBrake) {
      if (forwardSpeed > 1.8) {
        forwardSpeed -= accelMs * brakeMult * (1.8 + 0.65 * state.smoothBrake) * safeDt;
        state.reverseHoldTimer = 0;
      } else if (forwardSpeed < -1.8) {
        forwardSpeed += accelMs * brakeMult * (1.6 + 0.5 * state.smoothBrake) * safeDt;
        state.reverseHoldTimer = 0;
      } else {
        forwardSpeed *= Math.pow(0.08, safeDt);
        state.reverseHoldTimer += safeDt;
        if (state.reverseHoldTimer >= 0.24) {
          state.gearMode = state.gearMode === 'R' ? 'D' : 'R';
          state.reverseHoldTimer = -999;
        }
      }
    } else if (reverseHold) {
      state.reverseHoldTimer = 0;
      if (forwardSpeed > 1.8) {
        forwardSpeed -= accelMs * brakeMult * (1.8 + 0.65 * state.smoothBrake) * safeDt;
      } else {
        state.gearMode = 'R';
        forwardSpeed -= accelMs * 0.88 * safeDt;
      }
    } else {
      state.reverseHoldTimer = 0;
      if (rawThrottle > 0 || state.boostActive) {
        // Realistic torque curve: punchy launch, natural progressive taper near top speed
        const speedFrac = clamp(Math.abs(forwardSpeed) / Math.max(18, cap), 0, 1);
        const torqueCurve = 1.08 - 0.38 * Math.pow(speedFrac, 1.45);
        const effThrottle = state.boostActive ? clamp(1.42 + (boostPower - 1.55) * 0.75, 1.44, 1.88) : Math.max(0.22, state.smoothThrottle);
        if (state.gearMode === 'R' && !input.autoForwardFromReverse) {
          forwardSpeed -= accelMs * 0.88 * Math.max(0.35, state.smoothThrottle) * safeDt;
        } else if (state.gearMode === 'R' && forwardSpeed < -1.6) {
          forwardSpeed += accelMs * 2.2 * brakeMult * safeDt;
        } else {
          state.gearMode = 'D';
          forwardSpeed += accelMs * effThrottle * torqueCurve * safeDt;
        }
      } else if (rawThrottle < 0) {
        if (forwardSpeed > 1.8) {
          forwardSpeed -= accelMs * 2.2 * brakeMult * safeDt;
        } else {
          state.gearMode = 'R';
          forwardSpeed -= accelMs * 0.86 * safeDt;
        }
      } else {
        forwardSpeed *= Math.pow(state.gearMode === 'R' ? 0.42 : 0.58 * (1 / surface.dragMult), safeDt);
        if (Math.abs(forwardSpeed) < 0.2) forwardSpeed = 0;
      }
    }

    // Subtle rolling resistance on off-road surfaces (sand / grass / dirt / shoulder)
    if (surface.dragMult > 1.01 && Math.abs(forwardSpeed) > 1.0) {
      forwardSpeed *= Math.exp(-((surface.dragMult - 1) * 1.1) * safeDt);
    }

    if (forwardSpeed > cap) forwardSpeed += (cap - forwardSpeed) * (1 - Math.exp(-5.0 * safeDt));
    if (forwardSpeed < -maxReverseMs) forwardSpeed = -maxReverseMs;
    state.isReversing = state.gearMode === 'R';

    // ─── 6. Lateral tire friction, progressive drift slip & recovery ───
    const gripMult = (events.gripMult || 1.0) * surface.gripMult * preset.gripScale;
    const baseGrip = (isAWD ? 12.0 : 11.0) + (stats.grip || 60) * 0.065;
    const driftGrip = ds.driftAssist ? (isAWD ? 3.8 : 3.2) : (isAWD ? 2.8 : 2.3);
    const grip = (baseGrip * (1 - db) + driftGrip * db) * gripMult;

    // Gentle slip-driven lateral kick during active drift (never throws the car into a wild spin!)
    if (db > 0.15 && Math.abs(state.smoothSteer) > 0.12 && speed > 10) {
      const kick = Math.min(4.8, speed * 0.12) * db * (isAWD ? 0.8 : 1.0);
      lateralSpeed += shapedSteer * kick * safeDt;
    }
    // Steering Assist keeps normal driving glued cleanly with zero sideways wobble
    const extraStraightGrip = straightLock ? 3.2 : 0;
    lateralSpeed *= Math.exp(-(grip + extraStraightGrip) * safeDt);
    // Soft cap extreme sideways slide speed when Drift Assist is ON
    if (ds.driftAssist) {
      const maxLat = Math.max(4, speed * 0.62);
      lateralSpeed = clamp(lateralSpeed, -maxLat, maxLat);
    }

    state.vx = nFwdX * forwardSpeed + nRightX * lateralSpeed;
    state.vz = nFwdZ * forwardSpeed + nRightZ * lateralSpeed;

    // ─── 7. Sub-stepped solid collision integration ───
    const travel = Math.hypot(state.vx, state.vz) * safeDt;
    const subSteps = Math.max(1, Math.min(6, Math.ceil(travel / 0.85)));
    const subDt = safeDt / subSteps;
    const onBridgeCorridor = Boolean(events.bridgeOpen) && state.x >= 218 && Math.abs(state.z) <= 24;
    const maxBeachX = onBridgeCorridor ? 537 : (events.openCoast ? OCEAN_X + 104 : 222.5);
    const minWorldX = events.openCoast ? -344 : -326.5;
    const maxWorldZ = events.openCoast ? 448 : 430.5;
    const minWorldZ = events.openCoast ? -448 : -430.5;
    const r = 1.85;

    for (let s = 0; s < subSteps; s++) {
      state.x += state.vx * subDt;
      state.z += state.vz * subDt;

      if (events.bridgeConstrain) {
        events.bridgeConstrain(state, r, events);
      } else {
        if (state.x > maxBeachX) { state.x = maxBeachX; if (state.vx > 0) state.vx *= -0.22; }
        if (state.x < minWorldX) { state.x = minWorldX; if (state.vx < 0) state.vx *= -0.22; }
        if (state.z > maxWorldZ) { state.z = maxWorldZ; if (state.vz > 0) state.vz *= -0.22; }
        if (state.z < minWorldZ) { state.z = minWorldZ; if (state.vz < 0) state.vz *= -0.22; }

        for (let pass = 0; pass < 2; pass++) {
          for (const c of colliders) {
            resolveCircleAABB(state, r, c, events);
          }
        }
      }
    }

    const finalSpeed = Math.hypot(state.vx, state.vz);
    state.speed = finalSpeed;
    state.forwardSpeed = forwardSpeed;

    if (finalSpeed > 4) {
      const velYaw = Math.atan2(state.vx, state.vz);
      state.slipAngle = normalizeAngle(state.yaw - velYaw);
    } else {
      state.slipAngle = 0;
    }

    // Drift is true when intentionally sliding OR carrying noticeable lateral angle
    state.isDrifting = (db > 0.35 || Math.abs(state.slipAngle) > 0.24) && finalSpeed > 12;

    if (state.isDrifting) {
      state.boostCharge = Math.min(100, state.boostCharge + 24 * safeDt);
    } else if (!state.boostActive) {
      state.boostCharge = Math.min(100, state.boostCharge + (finalSpeed / maxSpeedMs) * 4 * safeDt);
    }

    // Vehicle-specific suspension roll, dive/squat & subtle surface bump response
    const rollScale = massRatio / suspStiff;
    const targetRoll = state.smoothSteer * Math.min(1, finalSpeed / 30) * (0.048 + db * 0.042) * rollScale;
    const targetPitch = (state.boostActive ? -0.045 : state.smoothThrottle > 0.1 ? -0.022 * state.smoothThrottle : state.smoothBrake > 0.1 && forwardSpeed > 4 ? 0.036 * state.smoothBrake : 0) * Math.min(1.25, rollScale);
    const suspDamp = 9.0 + suspStiff * 2.2;
    state.roll += (targetRoll - state.roll) * (1 - Math.exp(-suspDamp * safeDt));
    state.pitch += (targetPitch - state.pitch) * (1 - Math.exp(-suspDamp * safeDt));
    state.surface = surface.id;
    state.surfaceBump = surface.bumpAmp > 0 && finalSpeed > 4
      ? Math.sin((state.wheelSpin || 0) * 1.45) * surface.bumpAmp * Math.min(1, finalSpeed / 26)
      : 0;
    state.wheelSpin += (forwardSpeed / 0.37) * safeDt;
  }
};
