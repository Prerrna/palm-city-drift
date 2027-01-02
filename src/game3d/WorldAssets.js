import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { sampleBridgeStation, isNearRoadCorridor } from './CityBridge.js';
import { captureRigBindPose, applyRelaxedStandPose } from './RealisticPedestrians.js';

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
    const n = child.name.replace(/^mixamorig\d*[:_]?/i, '');
    if (/^(Spine|Spine1|Neck|Head|LeftArm|RightArm|LeftForeArm|RightForeArm|Hips)$/i.test(n)) {
      bones[n] = child;
    }
  });
  return bones;
}

function poseHumanRelaxed(wrap, bones) {
  const poseState = captureRigBindPose(wrap, bones);
  applyRelaxedStandPose(poseState);
  return poseState;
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

    // 1. User-supplied road_barriers.glb: CementBarrier, MetalBarrier, WoodenBarrier & Cone
    // Lined cleanly along the outer shoulders & zone transitions so every real obstacle is visible without blocking center lanes!
    loadAssetGLB(ASSET_REGISTRY.props.barriers).then((src) => {
      if (disposed || !src) return;
      const prepPart = (regex, heightM) => {
        const part = extractByName(src, regex);
        if (!part) return null;
        part.children[0].rotation.x = -Math.PI / 2;
        fitToHeight(part, heightM);
        return part;
      };
      const coneSrc = prepPart(/Cone/i, 0.78);
      const cementSrc = prepPart(/CementBarrier/i, 1.05);
      const metalSrc = prepPart(/MetalBarrier/i, 1.05);
      const woodSrc = prepPart(/WoodenBarrier/i, 1.08);

      const placeRow = (proto, stations, latAbs, yawOffset = 0) => {
        if (!proto) return;
        stations.forEach((stIdx, i) => {
          const st = sampleBridgeStation(stIdx);
          const yaw = Math.atan2(st.tx, st.tz) + yawOffset;
          for (const side of [-1, 1]) {
            const obj = proto.clone(true);
            obj.position.set(st.x + st.nx * (side * latAbs), st.y, st.z + st.nz * (side * latAbs));
            obj.rotation.y = yaw + (i % 2 === 0 ? 0 : Math.PI);
            group.add(obj);
          }
        });
      };

      // Staging cones right at Sea Link start & on-ramp shoulders
      placeRow(coneSrc, isPhone ? [4, 12, 18, 526, 534] : [4, 8, 12, 16, 22, 518, 524, 530, 535], 10.6, 0);
      // Real Cement Jersey barriers framing Sea Link approach, Coastal Highway & City Entry
      placeRow(cementSrc, isPhone ? [14, 180, 240, 420] : [6, 14, 24, 172, 182, 232, 242, 412, 424], 9.9, 0);
      // Real Metal crowd/road barriers framing Main City & Industrial transition shoulders
      placeRow(metalSrc, isPhone ? [255, 315, 455] : [252, 260, 308, 318, 448, 460], 9.8, 0);
      // Real Wooden hazard barriers flanking Industrial construction bays
      placeRow(woodSrc, isPhone ? [290, 345] : [288, 296, 340, 352, 366], 9.95, 0);
      status.barriers = true;
    });

    // 2. Street & city props — traffic light pole placed cleanly on the EAST COASTAL PROMENADE (never across bridge lanes!)
    loadAssetGLB(ASSET_REGISTRY.props.streetProps).then((src) => {
      if (disposed || !src) return;
      const gantry = extractByName(src, /low poly_metal street props_0$/i);
      if (gantry) {
        fitToHeight(gantry, 6.2);
        gantry.position.set(-51.5, 2.0, -40);
        gantry.rotation.y = 0;
        group.add(gantry);

        const bulbGeo = new THREE.SphereGeometry(0.16, 10, 10);
        const colors = [0xff2a3c, 0xf5b942, 0x22e58b];
        colors.forEach((colHex, bIdx) => {
          const bMat = new THREE.MeshBasicMaterial({ color: colHex });
          const bulb = new THREE.Mesh(bulbGeo, bMat);
          bulb.position.set(-51.5 + (bIdx - 1) * 0.45, 7.1, -40);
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
          const poseState = poseHumanRelaxed(wrap, bones);
          animatedChars.push({ wrap, bones, poseState, phase, baseY: showroomPos.y });
          status[key] = true;
        });
      };

      mountChar(ASSET_REGISTRY.characters.adam, 'adam', 'Adam', 1.78, -2.95, 1.55, 0.72, 0.0);
      mountChar(ASSET_REGISTRY.characters.sophie, 'sophie', 'Sophie', 1.68, 3.05, 1.45, -0.78, 1.85);
    }

    // 4. Poly Haven boulder_01.glb coastal cliff formations (strictly off-road on rocky islands & seawall!)
    loadAssetGLB('./models/boulder_01.glb').then((src) => {
      if (disposed || !src) return;
      const bTemplate = src.clone(true);
      fitToHeight(bTemplate, 3.2);
      const rockSpots = [
        [478, 86, 1.35, 0.4], [546, 98, 1.75, 1.7], [558, 146, 1.55, 2.6],
        [488, 168, 1.9, 0.9], [-20, -145, 1.25, 3.5], [-20, 125, 1.45, 1.2],
        [-22, 240, 1.3, 2.1], [65, -528, 1.65, 0.7]
      ];
      for (const [rx, rz, sc, ry] of rockSpots) {
        if (isNearRoadCorridor(rx, rz, 26)) continue;
        const rock = bTemplate.clone(true);
        rock.position.set(rx, -0.6, rz);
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
    update(dt, tSec, inGarage = true) {
      // Only animate & render rigged Showroom characters while actually inside the Garage bay!
      for (const ch of animatedChars) {
        ch.wrap.visible = inGarage;
        if (!inGarage) continue;
        // Keep exact relaxed arms-down bind pose (zero T-pose!) with subtle breathing & head turn
        applyRelaxedStandPose(ch.poseState);
        const p = tSec * 1.35 + ch.phase;
        if (ch.poseState?.Spine) {
          ch.poseState.Spine.bone.quaternion.copy(ch.poseState.Spine.restQ);
          ch.poseState.Spine.bone.rotateX(Math.sin(p) * 0.022);
        }
        if (ch.poseState?.Head) {
          ch.poseState.Head.bone.quaternion.copy(ch.poseState.Head.restQ);
          ch.poseState.Head.bone.rotateY(Math.sin(tSec * 0.55 + ch.phase) * 0.14);
        }
      }

      // Cycle glowing traffic signal light every 3.5 seconds (Green -> Amber -> Red)
      if (!inGarage && signalLamps.length === 3) {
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
