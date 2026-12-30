import * as THREE from 'three';

/**
 * Pure supercar cinematic launch sequence (NFS / Forza Horizon style — zero cartoon characters!):
 *   0.0 - 1.5s : Dramatic low-angle dolly sweep along the glossy side & forged wheels
 *   1.5 - 2.6s : Headlight ignition flash + rear exhaust flame rev pop!
 *   2.6 - 3.4s : Smooth crane whip-pan behind the rear spoiler into live chase camera!
 *
 * Also ready to attach a real rigged GLB driver model when placed at /models/driver.glb.
 */
export class IntroCutscene {
  constructor(scene) {
    this.scene = scene;
    this.active = false;
    this.t = 0;
    this.duration = 3.2;
    this.engineFired = false;
    this.doorOpened = false;
  }

  start(carState, carModel, callbacks = {}) {
    this.active = true;
    this.t = 0;
    this.carState = carState;
    this.carModel = carModel;
    this.callbacks = callbacks;
    this.engineFired = false;
    this.doorOpened = false;
    if (this.carModel && this.carModel.doorPivot) {
      this.carModel.doorPivot.rotation.y = 0;
    }
  }

  finish() {
    this.active = false;
    if (this.carModel && this.carModel.doorPivot) {
      this.carModel.doorPivot.rotation.y = 0;
    }
    if (this.callbacks && this.callbacks.onDone) this.callbacks.onDone();
  }

  update(dt, camera) {
    if (!this.active) return false;
    this.t += dt;
    const t = this.t;
    const p = this.carState;

    const yaw = p.yaw;
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const leftX = Math.cos(yaw);
    const leftZ = -Math.sin(yaw);

    const baseY = p.y || 0;
    const toWorld = (lx, ly, lz) => new THREE.Vector3(
      p.x + leftX * lx + fwdX * lz,
      baseY + ly,
      p.z + leftZ * lx + fwdZ * lz
    );

    if (t < 1.5) {
      // Dramatic low-angle glossy fender, forged rim & front-3/4 dolly sweep
      const u = t / 1.5;
      const ease = u * u * (3 - 2 * u);
      const camPos = toWorld(3.8 - ease * 0.7, 0.92 + ease * 0.35, 3.8 - ease * 4.4);
      camera.position.copy(camPos);
      camera.lookAt(toWorld(0, 0.62, 0.35 - ease * 0.7));
    } else if (t < 2.35) {
      // Rear-3/4 hero reveal + engine ignition roar & exhaust flame pop!
      if (!this.engineFired) {
        this.engineFired = true;
        if (this.callbacks?.onEngineRoar) this.callbacks.onEngineRoar();
      }
      const u = (t - 1.5) / 0.85;
      const ease = u * u * (3 - 2 * u);
      const camPos = toWorld(3.1 - ease * 1.4, 1.27 + ease * 0.45, -0.6 - ease * 3.8);
      camera.position.copy(camPos);
      camera.lookAt(toWorld(0, 0.72, -0.2 + ease * 1.2));
    } else if (t < this.duration) {
      // Smooth crane whip-pan straight behind the spoiler into live chase camera
      const u = (t - 2.35) / (this.duration - 2.35);
      const ease = 1 - Math.pow(1 - u, 3);
      const camPos = toWorld(1.7 * (1 - ease), 1.72 + ease * 1.48, -4.4 - ease * 4.2);
      camera.position.copy(camPos);
      camera.lookAt(toWorld(0, 1.1, 1.0 + ease * 13));
    } else {
      this.finish();
      return false;
    }

    return true;
  }
}
