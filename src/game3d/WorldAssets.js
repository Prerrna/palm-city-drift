import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { sampleBridgeStation } from './CityBridge.js';

/**
 * Reusable Asset Expansion Registry for PALM CITY DRIFT.
 * Original optimized runtime GLBs kept separate from raw source assets.
 *
 * Asset Attributions & Provenance:
 * - police_cvpi.glb : Ford Crown Victoria Police Interceptor 2005 (BlendSwap #89245, CC-BY 3.0; original Palm City PD PBR finish)
 * - road_barriers.glb : Optimized from road_barrier_collection.glb (20.7 MB -> 235 KB, 3,719 tris)
 * - street_props.glb : Optimized from street_and_city_props_dumpster_traffic_light.glb (11.3 MB -> 713 KB)
 * - char_adam.glb : Mixamo Ch08 humanoid rig ("Adam", 83 MB FBX -> 601 KB, 8,090 tris)
 * - char_sophie.glb : Mixamo Ch02 humanoid rig ("Sophie", 47.5 MB FBX -> 507 KB, 7,880 tris)
 * - boulder_coast.glb : Already integrated coastal rock formation (344 KB)
 *
 * Excluded from runtime bundle:
 * - connor_rk900_-_detroit_become_human.glb & north_-_detroit_become_human.glb (copyrighted third-party game IP)
 * - miami_city_scene_gameready.glb (125.6 MB, 895,153 tris — too heavy for web/mobile; Mumbai skyline retained)
 */
export const ASSET_REGISTRY = {
  police: {
    cvpi: './models/police_cvpi.glb'
  },
  props: {
    barriers: './models/road_barriers.glb',
    streetProps: './models/street_props.glb',
    boulder: './models/boulder_coast.glb'
  },
  characters: {
    adam: './models/char_adam.glb',
    sophie: './models/char_sophie.glb'
  },
  vehicles: {
    redwing: './models/car_redwing.glb',
    cyber: './models/car_cyber.glb'
  }
};

const sharedLoader = new GLTFLoader();
const glbCache = new Map();
const glbPromises = new Map();

export function loadAssetGLB(url) {
  if (glbCache.has(url)) return Promise.resolve(glbCache.get(url));
  if (glbPromises.has(url)) return glbPromises.get(url);
  const p = new Promise((resolve) => {
    sharedLoader.load(
      url,
      (gltf) => {
        glbCache.set(url, gltf.scene);
        resolve(gltf.scene);
      },
      undefined,
      () => resolve(null)
    );
  });
  glbPromises.set(url, p);
  return p;
}

function fitToHeight(obj, targetHeight) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const h = Math.max(0.001, size.y);
  const s = targetHeight / h;
  obj.scale.multiplyScalar(s);
  obj.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(obj);
  const c2 = new THREE.Vector3();
  b2.getCenter(c2);
  obj.position.x -= c2.x;
  obj.position.z -= c2.z;
  obj.position.y -= b2.min.y;
}

function extractByName(root, pattern) {
  let found = null;
  root.traverse((child) => {
    if (!found && child.isMesh && pattern.test(child.name)) found = child;
  });
  if (!found) return null;
  const g = new THREE.Group();
  const clone = found.clone(true);
  clone.position.set(0, 0, 0);
  clone.castShadow = true;
  clone.receiveShadow = true;
  g.add(clone);
  return g;
}

function findMixamoBones(root) {
  const bones = {};
  root.traverse((child) => {
    if (!child.isBone) return;
    const n = child.name.replace(/^mixamorig[:_]?/i, '');
    if (/^(Spine|Spine1|Neck|Head|LeftArm|RightArm|LeftForeArm|RightForeArm|Hips)$/i.test(n)) {
      bones[n] = child;
    }
  });
  return bones;
}

function poseHumanRelaxed(bones) {
  // Lower Mixamo T-pose arms down cleanly to relaxed standing sides
  if (bones.LeftArm) bones.LeftArm.rotation.z = -1.18;
  if (bones.RightArm) bones.RightArm.rotation.z = 1.18;
  if (bones.LeftForeArm) bones.LeftForeArm.rotation.z = -0.14;
  if (bones.RightForeArm) bones.RightForeArm.rotation.z = 0.14;
}

/**
 * Manages lazy-loaded optimized world assets:
 * - Road barriers & safety cones along Bandra Approach start/finish staging
 * - Traffic light gantry with cycling glowing signal lamps
 * - Adam & Sophie rigged characters in the Showroom Bay with procedural idle animations
 */
export function createWorldAssetManager(scene, showroomPos, opts = {}) {
  const group = new THREE.Group();
  group.name = 'PalmCity_WorldAssets';
  scene.add(group);

  const isPhone = Boolean(opts.isPhone);
  const animatedChars = [];
  const signalLamps = [];
  const status = { barriers: false, streetProps: false, adam: false, sophie: false };
  let disposed = false;

  // Lazy non-blocking stream after initial boot so CrazyGames initial download stays under 20 MB
  const startLazyLoad = () => {
    if (disposed) return;

    // 1. Road barriers & cones placed safely along the Bandra Approach outer shoulders
    loadAssetGLB(ASSET_REGISTRY.props.barriers).then((src) => {
      if (disposed || !src) return;
      const cementSrc = extractByName(src, /CementBarrier/i);
      const coneSrc = extractByName(src, /Cone/i);
      const metalSrc = extractByName(src, /MetalBarrier/i);
      if (cementSrc) fitToHeight(cementSrc, 1.02);
      if (coneSrc) {
        // Stand cone upright (source mesh exported tilted 90° around X)
        coneSrc.children[0].rotation.x = -Math.PI / 2;
        fitToHeight(coneSrc, 0.78);
      }
      if (metalSrc) {
        metalSrc.children[0].rotation.x = -Math.PI / 2;
        fitToHeight(metalSrc, 1.08);
      }

      // Place cleanly hugging the outer concrete parapet shoulder (never blocking racing lanes!)
      const stations = isPhone ? [4, 14, 198, 206] : [2, 6, 10, 14, 18, 194, 198, 202, 206];
      stations.forEach((stIdx, i) => {
        const st = sampleBridgeStation(stIdx % 210);
        const yaw = Math.atan2(st.tx, st.tz);
        for (const side of [-1, 1]) {
          const lat = side * 10.6;
          if (coneSrc && i % 2 === 0) {
            const c = coneSrc.clone(true);
            c.position.set(st.x + st.nx * lat, st.y, st.z + st.nz * lat);
            c.rotation.y = yaw + i * 0.4;
            group.add(c);
          } else if (cementSrc && i % 2 === 1) {
            const b = cementSrc.clone(true);
            b.position.set(st.x + st.nx * lat, st.y, st.z + st.nz * lat);
            b.rotation.y = yaw;
            group.add(b);
          } else if (metalSrc) {
            const mb = metalSrc.clone(true);
            mb.position.set(st.x + st.nx * lat, st.y, st.z + st.nz * lat);
            mb.rotation.y = yaw + Math.PI * 0.5;
            group.add(mb);
          }
        }
      });
      status.barriers = true;
    });

    // 2. Street & city props — traffic light gantry with live cycling red/amber/green signal bulbs!
    loadAssetGLB(ASSET_REGISTRY.props.streetProps).then((src) => {
      if (disposed || !src) return;
      const gantry = extractByName(src, /low poly_metal street props_0$/i);
      if (gantry) {
        fitToHeight(gantry, 6.2);
        const st = sampleBridgeStation(12);
        const yaw = Math.atan2(st.tx, st.tz);
        gantry.position.set(st.x + st.nx * 9.6, st.y, st.z + st.nz * 9.6);
        gantry.rotation.y = yaw;
        group.add(gantry);

        // Live emissive signal bulbs mounted on the traffic arm
        const bulbGeo = new THREE.SphereGeometry(0.16, 10, 10);
        const colors = [0xff2a3c, 0xf5b942, 0x22e58b];
        colors.forEach((colHex, bIdx) => {
          const bMat = new THREE.MeshBasicMaterial({ color: colHex });
          const bulb = new THREE.Mesh(bulbGeo, bMat);
          bulb.position.set(
            st.x + st.nx * (7.2 - bIdx * 0.45),
            st.y + 5.15,
            st.z + st.nz * (7.2 - bIdx * 0.45)
          );
          group.add(bulb);
          signalLamps.push({ mesh: bulb, mat: bMat, phaseIdx: bIdx, hex: colHex });
        });
      }
      status.streetProps = true;
    });

    // 3. Original Human Characters: Adam (Ch08) & Sophie (Ch02) flanking the hero car on the Showroom Bay turntable!
    if (showroomPos) {
      const mountChar = (url, key, label, targetH, offX, offZ, rotY, phase) => {
        loadAssetGLB(url).then((src) => {
          if (disposed || !src) return;
          const wrap = new THREE.Group();
          wrap.name = `Char_${label}`;
          const clone = src.clone(true);
          clone.traverse((ch) => {
            if (ch.isMesh) {
              ch.castShadow = !isPhone;
              ch.receiveShadow = true;
              // Never frustum-cull skinned meshes using stale bind-pose bounds
              ch.frustumCulled = false;
              if (ch.material && ch.material.isMeshStandardMaterial) {
                ch.material.envMapIntensity = 0.9;
              }
            }
          });
          // Normalize Mixamo SkinnedMesh height cleanly
          clone.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(clone);
          const sz = new THREE.Vector3();
          box.getSize(sz);
          const h = sz.y > 0.05 ? sz.y : 1.78;
          const s = targetH / h;
          clone.scale.multiplyScalar(s);
          clone.updateMatrixWorld(true);
          const b2 = new THREE.Box3().setFromObject(clone);
          const c2 = new THREE.Vector3();
          b2.getCenter(c2);
          clone.position.set(-c2.x, Number.isFinite(b2.min.y) ? -b2.min.y : 0, -c2.z);

          wrap.add(clone);
          wrap.position.set(showroomPos.x + offX, showroomPos.y, showroomPos.z + offZ);
          wrap.rotation.y = rotY;
          group.add(wrap);

          const bones = findMixamoBones(clone);
          poseHumanRelaxed(bones);
          animatedChars.push({ wrap, bones, phase, baseY: showroomPos.y });
          status[key] = true;
        });
      };

      mountChar(ASSET_REGISTRY.characters.adam, 'adam', 'Adam', 1.78, -2.95, 1.55, 0.72, 0.0);
      mountChar(ASSET_REGISTRY.characters.sophie, 'sophie', 'Sophie', 1.68, 3.05, 1.45, -0.78, 1.85);
    }

    // 4. Poly Haven boulder_01.glb coastal rock cluster along the shoreline
    loadAssetGLB('./models/boulder_01.glb').then((src) => {
      if (disposed || !src) return;
      const bTemplate = src.clone(true);
      fitToHeight(bTemplate, 2.8);
      const rockSpots = [
        [240, -140, 1.15, 0.4], [268, -95, 1.65, 1.7], [255, 18, 1.35, 2.6],
        [278, 120, 1.8, 0.9], [238, 196, 1.25, 3.5]
      ];
      for (const [rx, rz, sc, ry] of rockSpots) {
        const rock = bTemplate.clone(true);
        rock.position.set(rx, -0.4, rz);
        rock.scale.multiplyScalar(sc);
        rock.rotation.y = ry;
        group.add(rock);
      }
    });
  };

  // Trigger non-blocking load after initial showroom frame settles
  const timer = setTimeout(startLazyLoad, 1400);

  return {
    group,
    status,
    update(dt, tSec) {
      // Smooth procedural idle animation (breathing, subtle weight shift, gentle head turn)
      for (const ch of animatedChars) {
        const b = ch.bones;
        const p = tSec * 1.35 + ch.phase;
        if (b.Spine) b.Spine.rotation.x = Math.sin(p) * 0.025;
        if (b.Head) {
          b.Head.rotation.y = Math.sin(tSec * 0.55 + ch.phase) * 0.14;
          b.Head.rotation.x = Math.sin(tSec * 0.8 + ch.phase) * 0.04;
        }
        if (b.LeftArm) b.LeftArm.rotation.z = -1.18 + Math.sin(p) * 0.03;
        if (b.RightArm) b.RightArm.rotation.z = 1.18 - Math.sin(p) * 0.03;
      }

      // Cycle glowing traffic signal light every 3.5 seconds (Green -> Amber -> Red)
      if (signalLamps.length === 3) {
        const cycle = Math.floor(tSec / 3.5) % 3;
        const activeIdx = cycle === 0 ? 2 : cycle === 1 ? 1 : 0;
        for (const sl of signalLamps) {
          sl.mesh.visible = true;
          sl.mat.color.setHex(sl.phaseIdx === activeIdx ? sl.hex : 0x181c26);
        }
      }
      void dt;
    },
    dispose() {
      disposed = true;
      clearTimeout(timer);
      scene.remove(group);
    }
  };
}
