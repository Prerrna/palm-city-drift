import { OCEAN_X } from './CityBuilder.js';

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Resolves a circle (x, z, r) solidly against an axis-aligned rectangle (c).
 * Handles both exterior edge contact AND exact interior containment so a car
 * can NEVER ghost through any building, pole, fountain, or wall at any speed.
 */
export function resolveCircleAABB(state, r, c, events = {}) {
  const closestX = Math.max(c.minX, Math.min(state.x, c.maxX));
  const closestZ = Math.max(c.minZ, Math.min(state.z, c.maxZ));
  let dx = state.x - closestX;
  let dz = state.z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= r * r) return;

  let nx = 0;
  let nz = 0;
  let push = 0;

  if (distSq < 1e-6) {
    // Car center is strictly INSIDE the box — eject cleanly out the nearest face!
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
    // Smooth grounded wall-slide physics (no chaotic violent pinball bounce!)
    state.vx -= nx * vn * 1.12;
    state.vz -= nz * vn * 1.12;
    state.vx *= 0.84;
    state.vz *= 0.84;
    if (events.onHit && Math.abs(vn) > 4.0) {
      events.onHit(Math.min(1, Math.abs(vn) / 34));
    }
  }
}

/**
 * Satisfying GTA / NFS arcade 3D driving physics with sub-stepped solid
 * collision resolution so cars never tunnel or ghost through obstacles.
 * Forward direction is (+sin(yaw), 0, +cos(yaw)) matching Three.js (+Z forward).
 */
export const DrivingPhysics3D = {
  step(dt, state, input, stats, colliders, events = {}) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));

    const maxSpeedMs = (stats.maxSpeed || 560) * 0.145;
    const accelMs = (stats.accel || 560) * 0.044;
    // Grand Vegas Police Simulator style calm, weighty, forgiving steering!
    const baseSteerRate = (stats.handling || 3.2) * 0.44;

    const fwdX = Math.sin(state.yaw);
    const fwdZ = Math.cos(state.yaw);
    const rightX = Math.cos(state.yaw);
    const rightZ = -Math.sin(state.yaw);

    let forwardSpeed = state.vx * fwdX + state.vz * fwdZ;
    let lateralSpeed = state.vx * rightX + state.vz * rightZ;
    const speed = Math.hypot(state.vx, state.vz);

    // Boost logic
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

    const boostMult = state.boostActive ? 1.3 : 1.0;
    const drifting = Boolean(input.handbrake) && speed > 10;

    // Progressive keyboard steering smoothing (no twitchy snap-turns at high speed!)
    const rawSteer = input.steer || 0;
    const targetSteerInput = rawSteer;
    const rampRate = rawSteer === 0 ? 9.0 : 4.2; // snaps back fast when released, ramps in smoothly
    state.smoothSteer = (state.smoothSteer || 0) + (targetSteerInput - (state.smoothSteer || 0)) * Math.min(1, safeDt * rampRate);

    // Visual front wheel angle
    state.steerAngle = state.smoothSteer * 0.34;

    // Speed-sensitive steering curve: agile at low speed, steady & planted at 220+ KM/H
    const speedRatio = Math.min(1, speed / Math.max(20, maxSpeedMs));
    const speedDamp = 1.0 - speedRatio * 0.44;
    const speedTurnFactor = Math.min(1, speed / 10);
    const reverseSign = forwardSpeed < -1.5 ? -1 : 1;
    const turnDir = -state.smoothSteer;
    state.yaw = normalizeAngle(
      state.yaw + turnDir * baseSteerRate * speedDamp * (drifting ? 1.3 : 1.0) * speedTurnFactor * reverseSign * safeDt
    );

    const nFwdX = Math.sin(state.yaw);
    const nFwdZ = Math.cos(state.yaw);
    const nRightX = Math.cos(state.yaw);
    const nRightZ = -Math.sin(state.yaw);

    const throttle = input.throttle || 0;
    const isTouchBrake = Boolean(input.brake);
    const reverseHold = Boolean(input.reverseHold); // keyboard S / ArrowDown holds to brake & reverse
    const cap = maxSpeedMs * boostMult * (drifting ? 0.94 : 1.0);
    const maxReverseMs = 22;

    if (!state.gearMode) state.gearMode = 'D';
    state.reverseHoldTimer = state.reverseHoldTimer || 0;

    // ─── COMPLETE REVERSE GEAR STATE MACHINE (mobile + keyboard) ───
    if (isTouchBrake) {
      // Dedicated mobile BRAKE pedal:
      if (forwardSpeed > 1.8) {
        // Moving forward: strong braking, never snap into reverse at high speed
        forwardSpeed -= accelMs * 2.4 * safeDt;
        state.reverseHoldTimer = 0;
      } else if (forwardSpeed < -1.8) {
        // Moving backwards: slow/brake the reverse motion back to 0
        forwardSpeed += accelMs * 2.1 * safeDt;
        state.reverseHoldTimer = 0;
      } else {
        // Stationary: hold BRAKE briefly to engage R (or toggle back to D if already in R)
        forwardSpeed *= Math.pow(0.08, safeDt);
        state.reverseHoldTimer += safeDt;
        if (state.reverseHoldTimer >= 0.24) {
          state.gearMode = state.gearMode === 'R' ? 'D' : 'R';
          state.reverseHoldTimer = -999; // require releasing BRAKE before toggling again
        }
      }
    } else if (reverseHold) {
      // Keyboard S / ArrowDown: brakes forward motion, engages R near stop, and drives backwards while held
      state.reverseHoldTimer = 0;
      if (forwardSpeed > 1.8) {
        forwardSpeed -= accelMs * 2.4 * safeDt;
      } else {
        state.gearMode = 'R';
        forwardSpeed -= accelMs * 0.92 * safeDt;
      }
    } else {
      state.reverseHoldTimer = 0;
      if (throttle > 0 || state.boostActive) {
        if (state.gearMode === 'R' && !input.autoForwardFromReverse) {
          // Mobile: pressing GAS while R is engaged physically accelerates backwards!
          forwardSpeed -= accelMs * 0.94 * safeDt;
        } else if (state.gearMode === 'R' && forwardSpeed < -1.6) {
          // Keyboard W/Up while reversing: brake to stop before shifting smoothly into D
          forwardSpeed += accelMs * 2.5 * safeDt;
        } else {
          // Restore forward gear cleanly and accelerate
          state.gearMode = 'D';
          forwardSpeed += accelMs * (state.boostActive ? 1.65 : throttle) * safeDt;
        }
      } else if (throttle < 0) {
        // Backward-compat fallback when callers only pass { throttle: -1 }
        if (forwardSpeed > 1.8) {
          forwardSpeed -= accelMs * 2.2 * safeDt;
        } else {
          state.gearMode = 'R';
          forwardSpeed -= accelMs * 0.88 * safeDt;
        }
      } else {
        // Coast naturally (no throttle/brake held)
        forwardSpeed *= Math.pow(state.gearMode === 'R' ? 0.42 : 0.55, safeDt);
        if (Math.abs(forwardSpeed) < 0.2) forwardSpeed = 0;
      }
    }

    if (forwardSpeed > cap) forwardSpeed += (cap - forwardSpeed) * Math.min(1, safeDt * 5);
    if (forwardSpeed < -maxReverseMs) forwardSpeed = -maxReverseMs;
    state.isReversing = state.gearMode === 'R';

    // Stronger planted lateral grip so normal cornering stays smooth & controlled (drifting stays fun!)
    const gripMult = events.gripMult || 1.0;
    const grip = (drifting ? 2.1 : 8.6 + (stats.grip || 60) * 0.05) * gripMult;
    if (drifting && Math.abs(state.smoothSteer) > 0.1) {
      lateralSpeed += state.smoothSteer * 10.5 * safeDt;
    }
    lateralSpeed *= Math.exp(-grip * safeDt);

    state.vx = nFwdX * forwardSpeed + nRightX * lateralSpeed;
    state.vz = nFwdZ * forwardSpeed + nRightZ * lateralSpeed;

    // Sub-step integration so even 320 KM/H never tunnels through any wall or building!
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

      // Full-track Sky-Bridge curved guardrail containment OR ground world bounds + AABBs!
      if (events.bridgeConstrain) {
        events.bridgeConstrain(state, r, events);
      } else {
        if (state.x > maxBeachX) { state.x = maxBeachX; if (state.vx > 0) state.vx *= -0.22; }
        if (state.x < minWorldX) { state.x = minWorldX; if (state.vx < 0) state.vx *= -0.22; }
        if (state.z > maxWorldZ) { state.z = maxWorldZ; if (state.vz > 0) state.vz *= -0.22; }
        if (state.z < minWorldZ) { state.z = minWorldZ; if (state.vz < 0) state.vz *= -0.22; }

        // Multi-pass solid building / fountain / pillar AABB resolution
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
    state.isDrifting = drifting && finalSpeed > 12;

    if (finalSpeed > 4) {
      const velYaw = Math.atan2(state.vx, state.vz);
      state.slipAngle = normalizeAngle(state.yaw - velYaw);
    } else {
      state.slipAngle = 0;
    }

    if (state.isDrifting) {
      state.boostCharge = Math.min(100, state.boostCharge + 24 * safeDt);
    } else if (!state.boostActive) {
      state.boostCharge = Math.min(100, state.boostCharge + (finalSpeed / maxSpeedMs) * 4 * safeDt);
    }

    const targetRoll = (input.steer || 0) * Math.min(1, finalSpeed / 30) * (drifting ? 0.095 : 0.055);
    const targetPitch = state.boostActive ? -0.05 : throttle > 0 ? -0.025 : throttle < 0 && forwardSpeed > 4 ? 0.042 : 0;
    state.roll += (targetRoll - state.roll) * Math.min(1, safeDt * 10);
    state.pitch += (targetPitch - state.pitch) * Math.min(1, safeDt * 10);
    state.wheelSpin += (forwardSpeed / 0.37) * safeDt;
  }
};
