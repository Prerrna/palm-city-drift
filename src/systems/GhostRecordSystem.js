// src/systems/GhostRecordSystem.js
// Deterministic input replay system for ghost racing

const GhostRecordSystem = {
  recording: false,
  frames: [], // { t, x, y, r, ds, b, steer }
  startTime: 0,

  start() {
    this.recording = true;
    this.frames = [];
    this.startTime = performance.now();
  },

  record(car) {
    if (!this.recording || !car) return;
    const t = performance.now() - this.startTime;
    this.frames.push({
      t: Math.round(t),
      x: Math.round(car.x * 100) / 100,
      y: Math.round(car.y * 100) / 100,
      r: Math.round(car.rotation * 1000) / 1000,
      ds: car.driftState,
      b: Boolean(car.boostActive),
      steer: car.input ? car.input.steer : 0
    });
  },

  stop() {
    this.recording = false;
    const duration = this.frames[this.frames.length - 1]?.t || 0;
    const framesCopy = [...this.frames];
    this.frames = [];
    return { frames: framesCopy, duration };
  },

  // Playback: deterministic interpolation across recorded frames
  createGhostCar(scene, ghostData, color = 0xff2ea6) {
    let ghost;
    // Use procedural neon ghost silhouette when running in a real Phaser scene,
    // while gracefully supporting lightweight mock scenes in unit tests.
    if (scene.add && typeof scene.add.graphics === 'function') {
      const g = scene.add.graphics();
      g.fillStyle(color, 0.28);
      g.lineStyle(2, color, 0.72);
      g.fillRoundedRect(-24, -12, 48, 24, 6);
      g.strokeRoundedRect(-24, -12, 48, 24, 6);
      g.fillStyle(0xffffff, 0.45);
      g.fillRect(6, -8, 10, 16);
      g.setDepth(8);
      ghost = g;
    } else {
      ghost = scene.add.sprite(0, 0, 'cars', 'ghost_frame').setAlpha(0.4).setTint(color);
    }

    ghost.frames = ghostData.frames || [];
    ghost.frameIndex = 0;
    ghost.elapsed = 0;
    ghost.update = (dt) => {
      if (ghost.frames.length < 2) return;
      ghost.elapsed += dt;

      // Advance frameIndex smoothly if playback has passed next frame
      while (
        ghost.frameIndex < ghost.frames.length - 2 &&
        ghost.elapsed > ghost.frames[ghost.frameIndex + 1].t
      ) {
        ghost.frameIndex++;
      }

      if (ghost.frameIndex >= ghost.frames.length - 1) {
        ghost.frameIndex = ghost.frames.length - 1;
        return;
      }

      const frame = ghost.frames[ghost.frameIndex];
      const nextFrame = ghost.frames[ghost.frameIndex + 1];
      const span = Math.max(1, nextFrame.t - frame.t);
      const progress = (ghost.elapsed - frame.t) / span;
      const p = Math.max(0, Math.min(1, progress));
      ghost.x = frame.x + (nextFrame.x - frame.x) * p;
      ghost.y = frame.y + (nextFrame.y - frame.y) * p;
      ghost.rotation = frame.r + (nextFrame.r - frame.r) * p;
      ghost.driftState = frame.ds;
      ghost.boostActive = frame.b;
    };
    return ghost;
  }
};

export { GhostRecordSystem };
