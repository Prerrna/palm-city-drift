import { DriftPhysicsSystem } from './DriftPhysicsSystem.js';

const RAD_TO_DEG = 180 / Math.PI;

export const ComboScoreSystem = {
  multiplier: 1.0,
  decayRate: 0.1,
  maxMultiplier: 12.0,
  sessionScore: 0,

  addDriftScore(car, dt) {
    if (car.driftState !== 'DRIFT' && car.driftState !== 'BOOST') return;

    const angleFactor = this.getAngleFactor(car);
    const speedFactor = Phaser.Math.Clamp(car.body.speed / car.stats.maxSpeed, 0.3, 1.5);
    const base = 10 * 60 * dt; // 10 pts/frame at 60fps

    car.sessionScore += base * angleFactor * speedFactor * this.multiplier;

    // Build multiplier
    if (DriftPhysicsSystem.inSweetSpot(car)) {
      this.multiplier = Math.min(this.maxMultiplier, this.multiplier + dt * 0.8);
    } else {
      this.multiplier = Math.max(1.0, this.multiplier - dt * this.decayRate);
    }
  },

  onNearMiss(car) {
    this.multiplier = Math.min(this.maxMultiplier, this.multiplier + 0.5);
    car.sessionScore += 500 * this.multiplier;
  },

  onSectorClean() {
    this.multiplier *= 1.25;
  },

  onCrash(car) {
    car.sessionScore *= 0.5;
    this.multiplier = 1.0;
  },

  getAngleFactor(car) {
    const angle = typeof car.driftAngleDeg === 'number'
      ? Math.abs(car.driftAngleDeg)
      : Math.abs(car.body.rotation) * RAD_TO_DEG;
    if (angle >= 35 && angle <= 55) return 1.5;
    if (angle >= 20 && angle <= 70) return 1.0;
    return 0.3;
  }
};