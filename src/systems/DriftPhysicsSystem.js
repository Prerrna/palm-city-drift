const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

// State machine: GRIP -> INIT -> DRIFT -> RECOVERY -> BOOST
const DRIFT_STATES = {
  GRIP: 'GRIP',
  INIT: 'INIT',
  DRIFT: 'DRIFT',
  RECOVERY: 'RECOVERY',
  BOOST: 'BOOST'
};

export const DriftPhysicsSystem = {
  state: DRIFT_STATES.GRIP,

  update(dt, car) {
    const { body, driftState, stats } = car;
    const inputs = car.input;

    this.state = driftState;

    switch (driftState) {
      case 'GRIP':
        // High traction mode, high drag
        body.setDrag(stats.grip * 0.8);
        // Forward acceleration in direction of rotation when not handbraking
        if (!inputs.handbrake) {
          const forwardX = Math.cos(body.rotation);
          const forwardY = Math.sin(body.rotation);
          // Accelerate toward maxSpeed, eased
          const currentSpeed = Math.hypot(body.velocity.x, body.velocity.y);
          if (currentSpeed < stats.maxSpeed) {
            const speedDiff = stats.maxSpeed - currentSpeed;
            const accel = speedDiff * 0.1;
            body.setVelocityX(body.velocity.x + forwardX * accel);
            body.setVelocityY(body.velocity.y + forwardY * accel);
          }
        }
        // If handbrake pressed, initiate drift
        if (inputs.handbrake) {
          this.transitionTo('INIT', car);
        }
        break;

      case 'INIT':
        // Rear slip initiation - set angular velocity based on steer
        body.setAngularVelocity(inputs.steer * stats.drift * 0.15);
        // If car is sufficiently rotated, enter drift state
        if (Math.abs(body.rotation) > 0.15) {
          this.transitionTo('DRIFT', car);
        }
        break;

      case 'DRIFT': {
        // Sustained drift - angle controlled by steer input
        const targetAngle = inputs.steer * stats.drift * DEG_TO_RAD * 0.8;
        const angleDiff = Phaser.Math.Angle.ShortestBetween(body.rotation, targetAngle);
        body.setAngularVelocity(angleDiff * 8 * dt);

        // Boost charge - sweet spot charges faster
        if (this.inSweetSpot(car)) {
          car.boostCharge += dt * 2;
        } else {
          car.boostCharge += dt;
        }

        // Enter boost when charge is full and boost is requested
        if (inputs.boost && car.boostCharge >= 100) {
          this.transitionTo('BOOST', car);
        }

        // Release handbrake -> recovery
        if (!inputs.handbrake) {
          this.transitionTo('RECOVERY', car);
        }
        break;
      }

      case 'RECOVERY':
        // Natural straightening - proportional to current rotation
        body.setAngularVelocity(-body.rotation * 12 * dt);
        // When nearly straight, return to grip
        if (Math.abs(body.rotation) < 0.02) {
          this.transitionTo('GRIP', car);
        }
        break;

      case 'BOOST':
        // Double velocity for boost effect
        body.setVelocity(body.velocity.x * 2, body.velocity.y * 2);
        car.boostTimer -= dt;
        // Boost duration expired, return to drift
        if (car.boostTimer <= 0) {
          this.transitionTo('DRIFT', car);
        }
        break;
    }
  },

  inSweetSpot(car) {
    const angle = typeof car.driftAngleDeg === 'number'
      ? Math.abs(car.driftAngleDeg)
      : Math.abs(car.body.rotation) * RAD_TO_DEG;
    return angle >= 35 && angle <= 55;
  },

  transitionTo(newState, car) {
    car.driftState = newState;
    this.state = newState;
  }
};