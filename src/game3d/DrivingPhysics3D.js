import { OCEAN_X } from './CityBuilder.js';

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Satisfying GTA / Forza Horizon arcade 3D driving physics.
 * Forward direction is (+sin(yaw), 0, +cos(yaw)) matching Three.js car models (+Z forward).
 */
export const DrivingPhysics3D = {
  step(dt, state, input, stats, colliders, events = {}) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));

    // Scale car catalog stats (built for 2D px/s) to crisp real-world m/s (1 m/s = 3.6 km/h)
    const maxSpeedMs = (stats.maxSpeed || 560) * 0.145; // ~75-90 m/s (~270-324 km/h)
    const accelMs = (stats.accel || 560) * 0.048;       // Punchy 0-100 feeling!
    const steerRate = (stats.handling || 3.2) * 0.72;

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

    const boostMult = state.boostActive ? 1.32 : 1.0;
    const drifting = Boolean(input.handbrake) && speed > 10;

    // Steering response with smooth wheel angle visual
    const targetWheelSteer = (input.steer || 0) * 0.42;
    state.steerAngle += (targetWheelSteer - state.steerAngle) * Math.min(1, safeDt * 12);

    const speedTurnFactor = Math.min(1, speed / 12);
    const reverseSign = forwardSpeed < -1.5 ? -1 : 1;
    const turnDir = -(input.steer || 0); // Right steer turns yaw negative (clockwise from above)
    state.yaw = normalizeAngle(
      state.yaw + turnDir * steerRate * (drifting ? 1.38 : 1.0) * speedTurnFactor * reverseSign * safeDt
    );

    // Recompute basis after turning
    const nFwdX = Math.sin(state.yaw);
    const nFwdZ = Math.cos(state.yaw);
    const nRightX = Math.cos(state.yaw);
    const nRightZ = -Math.sin(state.yaw);

    // Acceleration / Braking / Reverse
    const throttle = input.throttle || 0;
    const cap = maxSpeedMs * boostMult * (drifting ? 0.94 : 1.0);
    if (throttle > 0 || state.boostActive) {
      forwardSpeed += accelMs * (state.boostActive ? 1.65 : throttle) * safeDt;
    } else if (throttle < 0) {
      if (forwardSpeed > 2) {
        forwardSpeed -= accelMs * 2.1 * safeDt;
      } else {
        forwardSpeed -= accelMs * 0.85 * safeDt;
      }
    } else {
      forwardSpeed *= Math.pow(0.55, safeDt);
    }

    if (forwardSpeed > cap) forwardSpeed += (cap - forwardSpeed) * Math.min(1, safeDt * 5);
    if (forwardSpeed < -20) forwardSpeed = -20;

    // Lateral grip (drops dramatically while holding Space to drift!)
    const grip = drifting ? 1.65 : 6.8 + (stats.grip || 60) * 0.04;
    if (drifting && Math.abs(input.steer || 0) > 0.1) {
      lateralSpeed += (input.steer || 0) * 14 * safeDt;
    }
    lateralSpeed *= Math.exp(-grip * safeDt);

    // World velocity
    state.vx = nFwdX * forwardSpeed + nRightX * lateralSpeed;
    state.vz = nFwdZ * forwardSpeed + nRightZ * lateralSpeed;

    // Integrate position
    state.x += state.vx * safeDt;
    state.z += state.vz * safeDt;

    // Compute drift slip angle & charge nitro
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

    // Suspension pitch & body roll animation values
    const targetRoll = (input.steer || 0) * Math.min(1, finalSpeed / 30) * (drifting ? 0.095 : 0.055);
    const targetPitch = state.boostActive ? -0.05 : throttle > 0 ? -0.025 : throttle < 0 && forwardSpeed > 4 ? 0.042 : 0;
    state.roll += (targetRoll - state.roll) * Math.min(1, safeDt * 10);
    state.pitch += (targetPitch - state.pitch) * Math.min(1, safeDt * 10);

    // Wheel spin angle
    state.wheelSpin += (forwardSpeed / 0.37) * safeDt;

    // World bounds (city + beach edge, keep out of deep ocean!)
    const maxBeachX = OCEAN_X + 108;
    if (state.x > maxBeachX) {
      state.x = maxBeachX;
      if (state.vx > 0) state.vx *= -0.25;
    }
    if (state.x < -348) { state.x = -348; if (state.vx < 0) state.vx *= -0.25; }
    if (state.z > 450) { state.z = 450; if (state.vz > 0) state.vz *= -0.25; }
    if (state.z < -450) { state.z = -450; if (state.vz < 0) state.vz *= -0.25; }

    // Smooth building AABB collisions
    const r = 1.65;
    for (const c of colliders) {
      const closestX = Math.max(c.minX, Math.min(state.x, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(state.z, c.maxZ));
      const dx = state.x - closestX;
      const dz = state.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < r * r) {
        const dist = Math.sqrt(distSq) || 0.001;
        const nx = dx / dist;
        const nz = dz / dist;
        const push = r - dist;
        state.x += nx * push;
        state.z += nz * push;
        const vn = state.vx * nx + state.vz * nz;
        if (vn < 0) {
          state.vx -= nx * vn * 1.32;
          state.vz -= nz * vn * 1.32;
          state.vx *= 0.8;
          state.vz *= 0.8;
          if (events.onHit && Math.abs(vn) > 6) {
            events.onHit(Math.min(1, Math.abs(vn) / 38));
          }
        }
      }
    }
  }
};
