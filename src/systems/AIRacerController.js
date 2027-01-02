function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Steering & throttle controller for competitive AI neon racers.
 * Uses spline look-ahead, corner curvature braking, drifting on tight bends,
 * lane variation, and gentle rubber-banding so races remain close & exciting.
 */
export class AIRacerController {
  constructor(car, opts = {}) {
    this.car = car;
    this.baseSkill = opts.skill ?? 0.9; // 0.82 - 1.02
    this.laneOffset = opts.laneOffset ?? 0; // -0.5 to 0.5 of halfWidth
    this.laneTimer = 1 + Math.random() * 2.5;
    this.targetLane = this.laneOffset;
  }

  updateInput(dt, circuit, playerProgress = 0, aiProgress = 0) {
    const samples = circuit.samples;
    const n = samples.length;
    const curIdx = this.car.sampleIndex >= 0 ? this.car.sampleIndex : 0;

    // Periodically shift racing line slightly so AI cars feel alive
    this.laneTimer -= dt;
    if (this.laneTimer <= 0) {
      this.laneTimer = 2.0 + Math.random() * 2.8;
      this.targetLane = (Math.random() - 0.5) * 0.72;
    }
    this.laneOffset += (this.targetLane - this.laneOffset) * Math.min(1, dt * 1.4);

    // Look ahead distance proportional to speed
    const lookSteps = Math.max(6, Math.min(16, Math.round(7 + (this.car.speed || 0) / 85)));
    const targetIdx = (curIdx + lookSteps) % n;
    const smp = samples[targetIdx];

    const lat = this.laneOffset * (circuit.halfWidth - 48);
    const tx = smp.x + smp.nx * lat;
    const ty = smp.y + smp.ny * lat;

    const desiredAngle = Math.atan2(ty - this.car.y, tx - this.car.x);
    const angleError = normalizeAngle(desiredAngle - this.car.rotation);

    // Check upcoming corner sharpness
    const farIdx = (curIdx + 12) % n;
    const sharp = Math.max(Math.abs(samples[targetIdx].curvature), Math.abs(samples[farIdx].curvature));

    // Gentle rubber banding so pack stays fun
    const progressGap = playerProgress - aiProgress;
    let skillMod = this.baseSkill;
    if (progressGap > 0.12) skillMod += Math.min(0.14, progressGap * 0.5);
    if (progressGap < -0.18) skillMod -= Math.min(0.16, Math.abs(progressGap) * 0.45);
    skillMod = Math.max(0.74, Math.min(1.06, skillMod));

    // Apply temporary speed scaling via baseMaxSpeed
    if (!this.car.baseMaxSpeed) this.car.baseMaxSpeed = this.car.stats.maxSpeed;
    this.car.stats.maxSpeed = this.car.baseMaxSpeed * skillMod;

    const steer = Math.max(-1, Math.min(1, angleError * 2.4));
    const handbrake = Math.abs(angleError) > 0.58 && (this.car.speed || 0) > 220;
    const throttle = sharp > 0.34 && (this.car.speed || 0) > this.car.stats.maxSpeed * 0.78 ? 0.55 : 1;
    const boost = Math.abs(angleError) < 0.18 && sharp < 0.14 && this.car.boostCharge >= 65;

    this.car.input.steer = steer;
    this.car.input.throttle = throttle;
    this.car.input.handbrake = handbrake;
    this.car.input.boost = boost;
  }
}
