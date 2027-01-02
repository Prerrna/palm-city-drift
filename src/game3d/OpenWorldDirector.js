/**
 * PALM CITY DRIFT — Real Open World Director
 * Populates the single connected Sea Link <-> Miami City map with:
 *  - Spline-following civilian traffic with glancing collision physics
 *  - 8 Persistent golden hidden collectibles across all 6 districts
 *  - 3 Live speed traps (strobe flash + high-speed bounty + natural police alert)
 *  - 3 Glowing drift zones with instant drift payouts
 *  - 1 Physical Garage return portal beacon on the Sea Link approach
 *  - Natural Open-World police detection & escape loop
 *  - Clean minimap marker coordinates for the live circular GPS radar
 */
import * as THREE from 'three';
import { sampleBridgeStation, getBridgeCurve } from './CityBridge.js';
import { buildTrafficCar } from './CarModel3D.js';

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export const OW_COLLECTIBLE_SPOTS = [
  { id: 'col_sealink_n', station: 32, lane: 3.4, label: 'Sea Link North Tower' },
  { id: 'col_sealink_apex', station: 105, lane: -3.4, label: 'Arabian Sea Apex' },
  { id: 'col_coastal', station: 185, lane: 3.2, label: 'Coastal Highway Ramp' },
  { id: 'col_city_entry', station: 240, lane: -3.2, label: 'City Entry Archway' },
  { id: 'col_industrial_s', station: 300, lane: 3.6, label: 'Industrial Docks' },
  { id: 'col_industrial_n', station: 365, lane: -3.4, label: 'Warehouse Corridor' },
  { id: 'col_main_city', station: 430, lane: 3.2, label: 'Downtown Skyline Plaza' },
  { id: 'col_onramp', station: 495, lane: -3.2, label: 'Sea Link On-Ramp' }
];

export const OW_SPEED_TRAPS = [
  { id: 'ow_trap_bridge', station: 68, targetKmh: 205, rewardCash: 1200, label: 'SEA LINK TRAP' },
  { id: 'ow_trap_ind', station: 332, targetKmh: 195, rewardCash: 1400, label: 'INDUSTRIAL TRAP' },
  { id: 'ow_trap_city', station: 455, targetKmh: 190, rewardCash: 1500, label: 'MAIN CITY TRAP' }
];

export const OW_DRIFT_ZONES = [
  { id: 'ow_dz_sealink', station: 140, radius: 34, label: 'OCEAN SWEEP DRIFT' },
  { id: 'ow_dz_entry', station: 268, radius: 34, label: 'CITY ENTRY DRIFT' },
  { id: 'ow_dz_downtown', station: 405, radius: 34, label: 'DOWNTOWN DRIFT' }
];

export const OW_GARAGE_STATION = 12;

export function createOpenWorldDirector(scene, opts = {}) {
  const isPhone = Boolean(opts.isPhone);
  const group = new THREE.Group();
  group.name = 'PalmCity_OpenWorldDirector';
  group.visible = false;
  scene.add(group);

  // 1. Smooth continuous spline-following civilian traffic fleet (delta-time + safe following distance!)
  const curve = getBridgeCurve();
  const curveLen = Math.max(1, curve.getLength());
  const traffic = [];
  const trafficCount = isPhone ? 6 : 10;
  const colors = [0xe2e8f0, 0x3b82f6, 0x64748b, 0xef4444, 0x10b981, 0xf59e0b, 0x1e293b, 0xd97706];
  const lanes = [-5.8, -2.6, 2.6, 5.8];
  const tmpPt = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();

  for (let i = 0; i < trafficCount; i++) {
    const isSuv = i % 3 === 0;
    const mesh = buildTrafficCar(colors[i % colors.length], isSuv);
    const lane = lanes[i % lanes.length];
    const dir = lane > 0 ? 1 : -1;
    const u = i / trafficCount;
    curve.getPointAt(u, tmpPt);
    curve.getTangentAt(u, tmpTan);
    const hLen = Math.hypot(tmpTan.x, tmpTan.z) || 1;
    const tx = tmpTan.x / hLen;
    const tz = tmpTan.z / hLen;
    const nx = -tz;
    const nz = tx;
    const yaw = Math.atan2(tx * dir, tz * dir);
    const baseSpeed = 14 + (i % 4) * 2.8;
    mesh.position.set(tmpPt.x + nx * lane, tmpPt.y, tmpPt.z + nz * lane);
    mesh.rotation.y = yaw;
    group.add(mesh);
    traffic.push({
      mesh,
      u,
      lane,
      dir,
      baseSpeed,
      curSpeed: baseSpeed,
      x: mesh.position.x,
      y: tmpPt.y,
      z: mesh.position.z,
      yaw,
      pitch: 0,
      hitCd: 0
    });
  }

  // 2. 8 Spinning golden hidden collectibles
  const collectibles = [];
  const colGeo = new THREE.TorusGeometry(1.75, 0.28, 10, 22);
  const colMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.72,
    metalness: 0.85,
    roughness: 0.18
  });
  for (const spot of OW_COLLECTIBLE_SPOTS) {
    const st = sampleBridgeStation(spot.station);
    const x = st.x + st.nx * spot.lane;
    const z = st.z + st.nz * spot.lane;
    const mesh = new THREE.Mesh(colGeo, colMat);
    mesh.position.set(x, st.y + 1.85, z);
    group.add(mesh);
    collectibles.push({ ...spot, x, y: st.y + 1.85, z, mesh, collected: false });
  }

  // 3. 3 Live Open-World Speed Trap markers (glowing cyan side pylons)
  const traps = [];
  const trapPillarGeo = new THREE.BoxGeometry(0.55, 6.2, 0.55);
  const trapMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  for (const t of OW_SPEED_TRAPS) {
    const st = sampleBridgeStation(t.station);
    const g = new THREE.Group();
    g.position.set(st.x, st.y, st.z);
    g.rotation.y = Math.atan2(st.tx, st.tz);
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(trapPillarGeo, trapMat);
      p.position.set(side * 11.4, 3.1, 0);
      g.add(p);
    }
    group.add(g);
    traps.push({ ...t, x: st.x, y: st.y, z: st.z, cooldown: 0 });
  }

  // 4. 3 Glowing Drift Zone marker strips (subtle magenta roadside rails)
  const driftZones = [];
  const dzGeo = new THREE.BoxGeometry(0.45, 0.6, 18);
  const dzMat = new THREE.MeshBasicMaterial({ color: 0xff2ea6, transparent: true, opacity: 0.72 });
  for (const dz of OW_DRIFT_ZONES) {
    const st = sampleBridgeStation(dz.station);
    const g = new THREE.Group();
    g.position.set(st.x, st.y + 0.35, st.z);
    g.rotation.y = Math.atan2(st.tx, st.tz);
    for (const side of [-1, 1]) {
      const bar = new THREE.Mesh(dzGeo, dzMat);
      bar.position.set(side * 11.1, 0, 0);
      g.add(bar);
    }
    group.add(g);
    driftZones.push({ ...dz, x: st.x, y: st.y, z: st.z, cooldown: 0 });
  }

  // 5. Garage Return Portal Beacon on the Sea Link shoulder (drive close to return to Garage!)
  const gSt = sampleBridgeStation(OW_GARAGE_STATION);
  const garagePos = {
    x: gSt.x + gSt.nx * 8.6,
    y: gSt.y,
    z: gSt.z + gSt.nz * 8.6
  };
  const garageRing = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 3.3, 28),
    new THREE.MeshBasicMaterial({ color: 0x22e58b, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  garageRing.rotation.x = -Math.PI / 2;
  garageRing.position.set(garagePos.x, garagePos.y + 0.14, garagePos.z);
  group.add(garageRing);

  return {
    group,
    traffic,
    collectibles,
    traps,
    driftZones,
    garagePos,

    setActive(active, collectedIds = []) {
      group.visible = Boolean(active);
      if (active) {
        const set = new Set(collectedIds || []);
        for (const c of collectibles) {
          c.collected = set.has(c.id);
          c.mesh.visible = !c.collected;
        }
      }
    },

    update(dt, tSec, ctx) {
      if (!group.visible) return;
      const { player, isPlaying, onTrafficHit, onCollect, onTrap, onDriftZone } = ctx;

      // Animate collectibles & garage beacon ring
      for (const c of collectibles) {
        if (c.collected) continue;
        c.mesh.rotation.y = tSec * 1.9;
        c.mesh.position.y = c.y + Math.sin(tSec * 2.8 + c.x * 0.05) * 0.25;
        if (isPlaying && player) {
          const d = Math.hypot(player.x - c.x, player.z - c.z);
          if (d < 4.2 && Math.abs((player.y || 0) - (c.y - 1.85)) < 4.0) {
            c.collected = true;
            c.mesh.visible = false;
            onCollect?.(c);
          }
        }
      }
      garageRing.scale.setScalar(0.95 + Math.sin(tSec * 3.0) * 0.06);

      // Continuous arc-length traffic simulation with smooth accel/braking & safe following distance!
      const dtSafe = Math.min(0.05, Math.max(0.001, dt));
      for (let i = 0; i < traffic.length; i++) {
        const tc = traffic[i];
        if (tc.hitCd > 0) tc.hitCd -= dtSafe;

        // Check nearest vehicle ahead in the same lane to brake smoothly & avoid clipping
        let targetSpeed = tc.baseSpeed;
        for (let j = 0; j < traffic.length; j++) {
          if (i === j) continue;
          const other = traffic[j];
          if (other.lane !== tc.lane || other.dir !== tc.dir) continue;
          let du = (other.u - tc.u) * tc.dir;
          if (du < 0) du += 1;
          const gapMeters = du * curveLen;
          if (gapMeters > 0 && gapMeters < 22) {
            targetSpeed = Math.min(targetSpeed, gapMeters < 10 ? 0 : other.curSpeed * 0.85);
          }
        }
        // Also gently slow if player car is directly ahead inside the same lane
        if (player) {
          const fx = Math.sin(tc.yaw);
          const fz = Math.cos(tc.yaw);
          const pdx = player.x - tc.x;
          const pdz = player.z - tc.z;
          const along = pdx * fx + pdz * fz;
          const side = Math.abs(-pdx * fz + pdz * fx);
          if (along > 3.5 && along < 18 && side < 2.6) {
            targetSpeed = Math.min(targetSpeed, along < 9 ? 2 : 8);
          }
        }

        const accel = targetSpeed < tc.curSpeed ? 14.0 : 5.5;
        tc.curSpeed += Math.sign(targetSpeed - tc.curSpeed) * Math.min(Math.abs(targetSpeed - tc.curSpeed), accel * dtSafe);
        tc.u = (tc.u + (tc.dir * tc.curSpeed * dtSafe) / curveLen + 1) % 1;

        curve.getPointAt(tc.u, tmpPt);
        curve.getTangentAt(tc.u, tmpTan);
        const hLen = Math.hypot(tmpTan.x, tmpTan.z) || 1;
        const tx = tmpTan.x / hLen;
        const tz = tmpTan.z / hLen;
        const nx = -tz;
        const nz = tx;

        tc.x = tmpPt.x + nx * tc.lane;
        tc.y = tmpPt.y;
        tc.z = tmpPt.z + nz * tc.lane;
        const desiredYaw = Math.atan2(tx * tc.dir, tz * tc.dir);
        const desiredPitch = -Math.atan2(tmpTan.y * tc.dir, hLen);
        tc.yaw += wrapAngle(desiredYaw - tc.yaw) * Math.min(1, dtSafe * 8.0);
        tc.pitch += (desiredPitch - tc.pitch) * Math.min(1, dtSafe * 6.0);
        tc.mesh.position.set(tc.x, tc.y, tc.z);
        tc.mesh.rotation.order = 'YXZ';
        tc.mesh.rotation.set(tc.pitch, tc.yaw, 0);

        if (isPlaying && player && tc.hitCd <= 0) {
          const dx = player.x - tc.x;
          const dz = player.z - tc.z;
          const d = Math.hypot(dx, dz);
          if (d < 3.6 && Math.abs((player.y || 0) - tc.y) < 3.5) {
            const pnx = dx / (d || 1);
            const pnz = dz / (d || 1);
            player.x += pnx * (3.6 - d);
            player.z += pnz * (3.6 - d);
            player.vx *= 0.72;
            player.vz *= 0.72;
            tc.curSpeed *= 0.45;
            tc.hitCd = 0.7;
            onTrafficHit?.(tc, Math.min(1, (player.speed || 20) / 55));
          }
        }
      }

      if (!isPlaying || !player) return;
      const kmh = (player.speed || 0) * 3.6;

      // Speed traps
      for (const tr of traps) {
        if (tr.cooldown > 0) tr.cooldown -= dt;
        if (tr.cooldown <= 0 && Math.hypot(player.x - tr.x, player.z - tr.z) < 13.5 && Math.abs((player.y || 0) - tr.y) < 4.5) {
          tr.cooldown = 16;
          onTrap?.(tr, kmh);
        }
      }

      // Drift zones
      for (const dz of driftZones) {
        if (dz.cooldown > 0) dz.cooldown -= dt;
        if (dz.cooldown <= 0 && player.isDrifting && kmh > 60 && Math.hypot(player.x - dz.x, player.z - dz.z) < dz.radius) {
          dz.cooldown = 14;
          onDriftZone?.(dz, kmh);
        }
      }
    },

    getMinimapMarkers() {
      return {
        collectibles: collectibles.filter((c) => !c.collected).map((c) => ({ x: c.x, z: c.z })),
        traps: traps.map((t) => ({ x: t.x, z: t.z })),
        driftZones: driftZones.map((d) => ({ x: d.x, z: d.z })),
        garage: garagePos
      };
    }
  };
}
