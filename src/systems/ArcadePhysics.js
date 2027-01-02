import { CircuitBuilder } from './CircuitBuilder.js';

const RAD_TO_DEG = 180 / Math.PI;

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Arcade slip-angle drift physics for top-down neon racing.
 * Separates car heading (rotation) from velocity direction so drifting
 * feels crisp, controllable, and deeply satisfying on both keyboard & touch.
 */
export const ArcadePhysics = {
  step(dt, car, circuit, events = {}) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const stats = car.stats;
    const input = car.input || { steer: 0, throttle: 0, handbrake: false, boost: false };

    const heading = car.rotation;
    const fwdX = Math.cos(heading);
    const fwdY = Math.sin(heading);
    const rightX = -fwdY;
    const rightY = fwdX;

    // Decompose current velocity into car-local forward and lateral components
    let forwardSpeed = car.vx * fwdX + car.vy * fwdY;
    let lateralSpeed = car.vx * rightX + car.vy * rightY;
    const speed = Math.hypot(car.vx, car.vy);

    // Boost activation & duration
    if (car.boostPadTimer > 0) {
      car.boostPadTimer = Math.max(0, car.boostPadTimer - safeDt);
    }
    if (car.boostTimer > 0) {
      car.boostTimer = Math.max(0, car.boostTimer - safeDt);
      if (car.boostTimer <= 0) {
        car.boostActive = false;
      }
    }

    // Manual nitro boost: can trigger anytime charge >= 25%
    if (input.boost && !car.boostActive && car.boostCharge >= 25) {
      car.boostActive = true;
      car.boostTimer = 0.8 + (car.boostCharge / 100) * 1.4;
      car.boostCharge = Math.max(0, car.boostCharge - 38);
      if (events.onBoostStart) events.onBoostStart(car);
    }

    // Active continuous boost drain if holding boost while boosting
    const isBoosting = car.boostActive || car.boostPadTimer > 0;
    const boostMult = car.boostPadTimer > 0
      ? 1.48
      : car.boostActive
        ? (stats.boostPower || 1.55)
        : 1.0;

    // Determine drift state
    const canDrift = speed > 135;
    const wantsDrift = Boolean(input.handbrake) && canDrift;
    const prevDriftState = car.driftState;

    if (wantsDrift) {
      car.driftDuration = (car.driftDuration || 0) + safeDt;
      car.driftState = isBoosting ? 'BOOST' : 'DRIFT';
    } else {
      // Drift exit mini-turbo reward!
      if ((prevDriftState === 'DRIFT' || prevDriftState === 'INIT') && (car.driftDuration || 0) > 0.55) {
        const miniBoost = Math.min(0.95, 0.3 + car.driftDuration * 0.28);
        car.boostPadTimer = Math.max(car.boostPadTimer || 0, miniBoost);
        car.boostCharge = Math.min(100, car.boostCharge + 10);
        if (events.onMiniTurbo) events.onMiniTurbo(car, car.driftDuration);
      }
      car.driftDuration = 0;
      car.driftState = isBoosting ? 'BOOST' : Math.abs(car.driftAngleDeg) > 10 ? 'RECOVERY' : 'GRIP';
    }

    // Steering response
    const speedFactor = Math.min(1, speed / 210);
    const reverseSign = forwardSpeed < -25 ? -1 : 1;
    const turnRate = (stats.handling || 3.1) * (wantsDrift ? 1.38 : 1.0);
    const steerAmount = input.steer || 0;

    // When drifting, add slight kick in steer direction + natural angle hold
    let angularVel = steerAmount * turnRate * (0.28 + 0.72 * speedFactor) * reverseSign;
    if (wantsDrift && Math.abs(steerAmount) < 0.05) {
      // Slight gentle hold while coasting in drift
      angularVel *= 0.4;
    }
    car.rotation = normalizeAngle(heading + angularVel * safeDt);

    // Recompute basis after rotation
    const newFwdX = Math.cos(car.rotation);
    const newFwdY = Math.sin(car.rotation);
    const newRightX = -newFwdY;
    const newRightY = newFwdX;

    // Acceleration / braking / reverse
    const maxSpeed = stats.maxSpeed * boostMult * (wantsDrift ? 0.96 : 1.0);
    const accel = (stats.accel || 540) * (isBoosting ? 1.65 : 1.0);
    const throttle = input.throttle ?? 0;

    if (throttle > 0 || isBoosting) {
      const targetThrottle = isBoosting ? 1 : throttle;
      forwardSpeed += accel * targetThrottle * safeDt;
    } else if (throttle < 0) {
      if (forwardSpeed > 30) {
        forwardSpeed -= accel * 1.45 * safeDt; // crisp braking
      } else {
        forwardSpeed -= accel * 0.65 * safeDt; // reverse
      }
    } else {
      // Natural coasting drag
      forwardSpeed *= Math.pow(0.45, safeDt);
    }

    // Drift slightly slows forward speed unless boosting, keeping corners controllable
    if (wantsDrift && !isBoosting) {
      forwardSpeed *= Math.pow(0.84, safeDt);
    }

    // Cap speed smoothly
    if (forwardSpeed > maxSpeed) {
      forwardSpeed += (maxSpeed - forwardSpeed) * Math.min(1, safeDt * 6);
    }
    const maxReverse = -190;
    if (forwardSpeed < maxReverse) {
      forwardSpeed = maxReverse;
    }

    // Lateral friction: low during drift (big awesome slides!), high during grip
    const gripStrength = wantsDrift
      ? 1.55 + (stats.grip || 50) * 0.012
      : 7.4 + (stats.grip || 50) * 0.055;

    // When initiating drift and steering, kick the rear slightly outward for instant slide feel
    if (wantsDrift && Math.abs(steerAmount) > 0.1 && speed > 140) {
      lateralSpeed -= steerAmount * 185 * safeDt;
    }

    lateralSpeed *= Math.exp(-gripStrength * safeDt);

    // Clamp excessive sideways slide so car stays fun and never spins helplessly
    const maxLat = wantsDrift ? 320 : 190;
    lateralSpeed = Math.max(-maxLat, Math.min(maxLat, lateralSpeed));

    // Convert back to world velocity
    car.vx = newFwdX * forwardSpeed + newRightX * lateralSpeed;
    car.vy = newFwdY * forwardSpeed + newRightY * lateralSpeed;

    // Integrate position
    car.x += car.vx * safeDt;
    car.y += car.vy * safeDt;

    // Compute true slip angle (between car nose and velocity direction)
    const finalSpeed = Math.hypot(car.vx, car.vy);
    car.speed = finalSpeed;
    if (finalSpeed > 40) {
      const velAngle = Math.atan2(car.vy, car.vx);
      car.driftAngle = normalizeAngle(car.rotation - velAngle);
      car.driftAngleDeg = car.driftAngle * RAD_TO_DEG;
    } else {
      car.driftAngle = 0;
      car.driftAngleDeg = 0;
    }

    // Charge boost while drifting (sweet spot 30°-58° charges twice as fast!)
    const absAngle = Math.abs(car.driftAngleDeg);
    car.inSweetSpot = wantsDrift && absAngle >= 30 && absAngle <= 58;
    if (wantsDrift && finalSpeed > 150) {
      const chargeRate = car.inSweetSpot ? 26 : 13;
      car.boostCharge = Math.min(100, car.boostCharge + chargeRate * safeDt);
    } else if (!isBoosting) {
      // Gentle trickle charge at high speed so players can boost often
      car.boostCharge = Math.min(100, car.boostCharge + (finalSpeed / stats.maxSpeed) * 2.2 * safeDt);
    }

    // Track boundary collision & near-miss check
    let wallHit = false;
    if (circuit) {
      const closest = CircuitBuilder.findClosestSample(circuit, car.x, car.y, car.sampleIndex);
      car.prevSampleIndex = car.sampleIndex ?? closest.index;
      car.sampleIndex = closest.index;
      car.trackOffset = closest.signedOffset;

      const wallLimit = circuit.halfWidth - 20;
      const absOffset = Math.abs(closest.signedOffset);

      if (absOffset > wallLimit) {
        wallHit = true;
        const sign = closest.signedOffset >= 0 ? 1 : -1;
        const smp = closest.sample;
        // Clamp back cleanly inside the rail
        car.x = smp.x + smp.nx * sign * wallLimit;
        car.y = smp.y + smp.ny * sign * wallLimit;

        // Bounce / slide velocity along the wall tangent
        const vDotN = car.vx * smp.nx * sign + car.vy * smp.ny * sign;
        if (vDotN > 0) {
          const bounce = 0.35;
          car.vx -= smp.nx * sign * vDotN * (1 + bounce);
          car.vy -= smp.ny * sign * vDotN * (1 + bounce);
          // Slight scrub penalty on hard wall slam
          car.vx *= 0.88;
          car.vy *= 0.88;
          if (events.onWallHit) {
            events.onWallHit(car, Math.min(1, vDotN / 260), { x: car.x, y: car.y });
          }
        }
        // Gently align car away from wall so players never get stuck pointing into barrier
        const tangentAngle = smp.angle;
        const angleDiff = normalizeAngle(tangentAngle - car.rotation);
        if (Math.abs(angleDiff) > 0.75) {
          car.rotation = normalizeAngle(car.rotation + angleDiff * Math.min(1, safeDt * 6));
        }
      } else if (
        absOffset > wallLimit - 24 &&
        absOffset <= wallLimit - 2 &&
        finalSpeed > 260 &&
        (car.nearMissCooldown || 0) <= 0
      ) {
        car.nearMissCooldown = 1.6;
        if (events.onNearMiss) {
          events.onNearMiss(car);
        }
      }

      if (car.nearMissCooldown > 0) {
        car.nearMissCooldown = Math.max(0, car.nearMissCooldown - safeDt);
      }

      // Boost pad pickup
      if (circuit.boostPads && (car.padCooldown || 0) <= 0) {
        for (const pad of circuit.boostPads) {
          if (Math.hypot(car.x - pad.x, car.y - pad.y) < pad.radius + 18) {
            car.boostPadTimer = 1.35;
            car.boostCharge = Math.min(100, car.boostCharge + 22);
            car.padCooldown = 0.8;
            if (events.onBoostPad) events.onBoostPad(car, pad);
            break;
          }
        }
      }
      if (car.padCooldown > 0) {
        car.padCooldown = Math.max(0, car.padCooldown - safeDt);
      }
    }

    // Keep visual graphics synced (skip Arcade body override since we integrate cleanly)
    if (car.body) {
      car.body.velocity.x = car.vx;
      car.body.velocity.y = car.vy;
      car.body.speed = finalSpeed;
    }

    return {
      speed: finalSpeed,
      isDrifting: wantsDrift && finalSpeed > 135,
      isBoosting,
      inSweetSpot: car.inSweetSpot,
      wallHit
    };
  },

  resolveCarCollision(a, b, onBump) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    const minDist = 38;
    if (dist <= 0 || dist >= minDist) return false;

    const nx = dx / dist;
    const ny = dy / dist;
    const overlap = (minDist - dist) * 0.52;
    a.x -= nx * overlap;
    a.y -= ny * overlap;
    b.x += nx * overlap;
    b.y += ny * overlap;

    const rvx = b.vx - a.vx;
    const rvy = b.vy - a.vy;
    const velAlongNormal = rvx * nx + rvy * ny;
    if (velAlongNormal < 0) {
      const restitution = 0.55;
      const impulse = -(1 + restitution) * velAlongNormal * 0.5;
      a.vx -= nx * impulse;
      a.vy -= ny * impulse;
      b.vx += nx * impulse;
      b.vy += ny * impulse;
      if (onBump) onBump(a, b, Math.min(1, Math.abs(velAlongNormal) / 220));
    }
    return true;
  }
};
