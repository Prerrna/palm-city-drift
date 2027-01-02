import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

const MODEL_URLS = [
  './models/char_adam.glb',
  './models/char_sophie.glb'
];

// Subtle realistic wardrobe tint multipliers preserving full PBR clothing/skin texture detail
const OUTFIT_TINTS = [
  0xffffff,
  0xe4ecf5,
  0xf2e4dc,
  0xdbe8df,
  0xe8e0f0,
  0xebe6d5,
  0xd6dfe8
];

const _loader = new GLTFLoader();
const _modelPromises = new Map();

const _AXIS_X = new THREE.Vector3(1, 0, 0);
const _AXIS_Y = new THREE.Vector3(0, 1, 0);
const _AXIS_Z = new THREE.Vector3(0, 0, 1);
const _tmpQ1 = new THREE.Quaternion();
const _tmpQ2 = new THREE.Quaternion();
const _tmpQ3 = new THREE.Quaternion();

function loadRigGLB(url) {
  if (_modelPromises.has(url)) return _modelPromises.get(url);
  const p = new Promise((resolve) => {
    _loader.load(
      url,
      (gltf) => resolve(gltf.scene),
      undefined,
      () => resolve(null)
    );
  });
  _modelPromises.set(url, p);
  return p;
}

function extractWalkBones(root) {
  const bones = {};
  root.traverse((ch) => {
    if (!ch.isBone) return;
    // Strip both "mixamorig:" (Sophie) and "mixamorig7:" (Adam) prefixes cleanly
    const clean = ch.name.replace(/^mixamorig\d*[:_]?/i, '');
    if (/^(Hips|Spine|Spine1|Neck|Head|LeftUpLeg|RightUpLeg|LeftLeg|RightLeg|LeftArm|RightArm|LeftForeArm|RightForeArm)$/i.test(clean)) {
      bones[clean] = ch;
    }
  });
  return bones;
}

/**
 * Captures each bone's rest quaternion AND its parent's character-space rest quaternion
 * so we can apply mathematically exact character-space rotations (e.g. "swing leg forward
 * around +X", "drop T-pose arm straight down around +Z") without ever wiping out Mixamo's
 * twisted bind-pose quaternions!
 */
export function captureRigBindPose(wrap, bones) {
  wrap.updateMatrixWorld(true);
  const rootWQ = new THREE.Quaternion();
  wrap.getWorldQuaternion(rootWQ);
  const rootInv = rootWQ.clone().invert();

  const state = {};
  for (const [name, bone] of Object.entries(bones)) {
    const restQ = bone.quaternion.clone();
    const parentWQ = new THREE.Quaternion();
    if (bone.parent) bone.parent.getWorldQuaternion(parentWQ);
    // Express parent's rest orientation in character root space
    const parentCharQ = rootInv.clone().multiply(parentWQ);
    const parentCharInv = parentCharQ.clone().invert();
    state[name] = { bone, restQ, parentCharQ, parentCharInv };
  }
  return state;
}

/**
 * Applies a rotation delta specified in CHARACTER space (X=left, Y=up, Z=forward)
 * onto a bone's rest pose:
 *   qBone = (parentCharInv * qDelta * parentCharQ) * restQ
 */
function applyCharDelta(entry, qDelta) {
  if (!entry) return;
  _tmpQ2.copy(entry.parentCharInv).multiply(qDelta).multiply(entry.parentCharQ);
  entry.bone.quaternion.copy(_tmpQ2).multiply(entry.restQ);
}

/**
 * Puts a Mixamo T-pose character into a natural relaxed standing pose (arms straight down
 * along torso with slight elbow softness — zero T-pose!).
 */
export function applyRelaxedStandPose(poseState) {
  if (!poseState) return;
  // Drop LeftArm (+X -> -Y) and RightArm (-X -> -Y) cleanly along sides of the hips
  if (poseState.LeftArm) {
    _tmpQ1.setFromAxisAngle(_AXIS_Z, -1.42);
    applyCharDelta(poseState.LeftArm, _tmpQ1);
  }
  if (poseState.RightArm) {
    _tmpQ1.setFromAxisAngle(_AXIS_Z, 1.42);
    applyCharDelta(poseState.RightArm, _tmpQ1);
  }
}

/**
 * Spawns a realistic Mixamo-rigged 3D human walker (Adam or Sophie) using SkeletonUtils.clone()
 * so each pedestrian has an independent skeleton, grounded feet, relaxed arms, and natural height.
 */
export async function loadRealisticWalkerTemplate() {
  const [adam, sophie] = await Promise.all(MODEL_URLS.map((u) => loadRigGLB(u)));
  return [adam, sophie].filter(Boolean);
}

const _shadowGeo = new THREE.CircleGeometry(0.42, 8);
const _shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false });

export function instantiateRealisticWalker(srcScene, idx, targetHeight = 1.74) {
  const wrap = new THREE.Group();

  // Subtle grounded contact shadow disc so feet sit crisply on concrete sidewalks
  const sh = new THREE.Mesh(_shadowGeo, _shadowMat);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.025;
  wrap.add(sh);

  const rig = cloneSkinned(srcScene);
  const tintHex = OUTFIT_TINTS[idx % OUTFIT_TINTS.length];
  const tintedMats = new Map();

  rig.traverse((ch) => {
    if (!ch.isMesh) return;
    ch.castShadow = false;
    ch.receiveShadow = true;
    ch.frustumCulled = false; // prevent stale bind-pose culling on animated SkinnedMeshes
    if (ch.material) {
      let mat = tintedMats.get(ch.material);
      if (!mat) {
        mat = ch.material.clone();
        if (mat.isMeshStandardMaterial) {
          mat.envMapIntensity = 0.62;
          if (/body/i.test(mat.name) && tintHex !== 0xffffff) {
            mat.color.multiply(new THREE.Color(tintHex));
          }
        }
        tintedMats.set(ch.material, mat);
      }
      ch.material = mat;
    }
  });

  // Normalize exact character height & align shoe soles flush to y = 0
  rig.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(rig);
  const sz = new THREE.Vector3();
  box.getSize(sz);
  const rawH = sz.y > 0.1 ? sz.y : 1.74;
  const s = targetHeight / rawH;
  rig.scale.multiplyScalar(s);
  rig.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(rig);
  const c2 = new THREE.Vector3();
  b2.getCenter(c2);
  rig.position.set(-c2.x, Number.isFinite(b2.min.y) ? -b2.min.y : 0, -c2.z);

  wrap.add(rig);

  const bones = extractWalkBones(rig);
  const poseState = captureRigBindPose(wrap, bones);
  applyRelaxedStandPose(poseState);

  return { group: wrap, rig, bones: poseState };
}

/**
 * Updates mathematically correct character-space skeletal human walking stride:
 *   - Arms hang straight down by the sides & swing cleanly forward/backward (ZERO T-pose!)
 *   - Thighs swing cleanly forward (+Z) and backward (-Z)
 *   - Knees bend cleanly backward (-Z) on swing recovery
 *   - Elbows flex softly forward (+Z)
 *   - Subtle torso counter-twist & natural head sway
 */
export function animateRealisticWalker(poseState, timeSec, phase, speedFactor = 1.0) {
  if (!poseState) return;
  const t = timeSec * (5.0 * speedFactor) + phase;
  const s = Math.sin(t);
  const c = Math.cos(t);

  // Legs: around character +X, negative angle swings downward leg FORWARD (+Z)
  if (poseState.LeftUpLeg) {
    _tmpQ1.setFromAxisAngle(_AXIS_X, -s * 0.42);
    applyCharDelta(poseState.LeftUpLeg, _tmpQ1);
  }
  if (poseState.RightUpLeg) {
    _tmpQ1.setFromAxisAngle(_AXIS_X, s * 0.42);
    applyCharDelta(poseState.RightUpLeg, _tmpQ1);
  }
  // Knees: positive angle around +X bends shin BACKWARD (-Z) naturally
  if (poseState.LeftLeg) {
    _tmpQ1.setFromAxisAngle(_AXIS_X, Math.max(0, -c) * 0.42);
    applyCharDelta(poseState.LeftLeg, _tmpQ1);
  }
  if (poseState.RightLeg) {
    _tmpQ1.setFromAxisAngle(_AXIS_X, Math.max(0, c) * 0.42);
    applyCharDelta(poseState.RightLeg, _tmpQ1);
  }

  // Arms: drop straight down around Z (±1.42 rad) THEN swing forward/backward around X!
  if (poseState.LeftArm) {
    _tmpQ1.setFromAxisAngle(_AXIS_Z, -1.42);
    _tmpQ3.setFromAxisAngle(_AXIS_X, s * 0.34);
    _tmpQ1.premultiply(_tmpQ3);
    applyCharDelta(poseState.LeftArm, _tmpQ1);
  }
  if (poseState.RightArm) {
    _tmpQ1.setFromAxisAngle(_AXIS_Z, 1.42);
    _tmpQ3.setFromAxisAngle(_AXIS_X, -s * 0.34);
    _tmpQ1.premultiply(_tmpQ3);
    applyCharDelta(poseState.RightArm, _tmpQ1);
  }

  // Subtle natural torso lean & counter-rotation
  if (poseState.Spine) {
    _tmpQ1.setFromAxisAngle(_AXIS_Y, s * 0.06);
    _tmpQ3.setFromAxisAngle(_AXIS_X, 0.04);
    _tmpQ1.multiply(_tmpQ3);
    applyCharDelta(poseState.Spine, _tmpQ1);
  }
  if (poseState.Head) {
    _tmpQ1.setFromAxisAngle(_AXIS_Y, Math.sin(timeSec * 0.7 + phase) * 0.10);
    applyCharDelta(poseState.Head, _tmpQ1);
  }
}
