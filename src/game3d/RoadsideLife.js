import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { getBridgeStations } from './CityBridge.js';
import {
  loadRealisticWalkerTemplate,
  instantiateRealisticWalker,
  animateRealisticWalker
} from './RealisticPedestrians.js';
import { buildSidewalkInfrastructure } from './SidewalkInfrastructure.js';

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Checks that a world coordinate (x, z) lies strictly on the dry City Mainland plateau
 * and does NOT encroach on any non-adjacent road segment (intersections/curves/ramps).
 */
function isDrySidewalkSpot(x, z, srcIdx, stations, minClear = 14.3) {
  if (x > -46 || x < -900 || z < -492 || z > 476) return false;
  const minD2 = minClear * minClear;
  const n = stations.length;
  for (let i = 0; i < n; i += 2) {
    let di = Math.abs(i - srcIdx);
    if (di > n * 0.5) di = n - di;
    if (di < 18) continue;
    const s = stations[i];
    const dx = x - s.x;
    const dz = z - s.z;
    if (dx * dx + dz * dz < minD2) return false;
  }
  return true;
}

function classifyDistrict(x, z) {
  if (x < -480 && z > -265 && z < 265) return 'industrial';
  if (z < -265) return 'city';
  return 'coastal';
}

function prepPropPart(root, nameRegex, targetHeight) {
  let found = null;
  root.traverse((ch) => {
    if (!found && ch.isMesh && nameRegex.test(ch.name)) found = ch;
  });
  if (!found) return null;
  const g = new THREE.Group();
  const clone = found.clone(true);
  clone.position.set(0, 0, 0);
  // Normalize rotation/scale into world Y-up & seat bottom flush at y = 0
  if (clone.material) {
    const mats = Array.isArray(clone.material) ? clone.material : [clone.material];
    for (const m of mats) {
      if (m.map) m.map.anisotropy = 8;
      if (m.isMeshStandardMaterial) m.envMapIntensity = 0.45;
    }
  }
  g.add(clone);
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g);
  const sz = new THREE.Vector3();
  box.getSize(sz);
  // FBX exports in street_props.glb can be Z-up if parent transform isn't baked; upright longest axis if flat!
  if (sz.z > sz.y * 1.4 && sz.y < 1.6) {
    clone.rotation.x = -Math.PI / 2;
    g.updateMatrixWorld(true);
  }
  const b1 = new THREE.Box3().setFromObject(g);
  const s1 = new THREE.Vector3();
  b1.getSize(s1);
  const scale = targetHeight / Math.max(0.05, s1.y);
  clone.scale.multiplyScalar(scale);
  g.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(g);
  const c2 = new THREE.Vector3();
  b2.getCenter(c2);
  clone.position.x -= c2.x;
  clone.position.z -= c2.z;
  clone.position.y -= b2.min.y;
  return g;
}

/**
 * 100% REAL-ASSET roadside streetscape (ZERO primitive boxes, containers, crates, drums,
 * fake kiosks, fake bus-shelter cubes, planter boxes, or icosahedron flower blobs!):
 *   - Smooth paved concrete sidewalks framing Coastal Hwy, City Entry, Industrial & Main City
 *   - Real leaf-textured Coconut Palms (mumbai_palm.glb) & Banyan/Rain Trees (mumbai_canopy_tree.glb)
 *   - Real Wood Sorrel tropical shrubs (coastal_shrub.glb)
 *   - Real Poly Haven basalt landscape rocks (boulder_01.glb)
 *   - Real textured street props (street_props.glb: street lamps, traffic signs, dumpsters, bins)
 *   - Real parked Mumbai taxis, auto-rickshaws & BEST buses in curbside bays
 *   - Real Mixamo-rigged 3D human pedestrians (char_adam.glb & char_sophie.glb)
 */
export function buildRoadsideLife(parent) {
  const group = new THREE.Group();
  group.name = 'PalmCity_RoadsideLife';
  parent.add(group);

  const stations = getBridgeStations();
  const dummy = new THREE.Object3D();
  const tmpCol = new THREE.Color();
  const loader = new GLTFLoader();

  // Continuous curve-following modern coastal footpaths, beveled curbs, storm drains, tactile paving & ramps!
  buildSidewalkInfrastructure(group);

  const palmSlots = [];
  const treeSlots = [];
  const shrubSlots = [];
  const rockSlots = [];
  const lampSlots = [];
  const binSlots = [];
  const dumpsterSlots = [];
  const parkVehicleSlots = [];
  const pedTracks = [];

  for (let i = 0; i < stations.length; i += 1) {
    const s = stations[i];
    if (s.y > 3.6) continue;
    const dist = classifyDistrict(s.x, s.z);

    for (const side of [-1, 1]) {
      // 1. Real Coconut Palms & Banyan/Rain Trees seated cleanly on top of the raised curved footpath!
      if (i % 3 === (side === 1 ? 0 : 1)) {
        const px = s.x + s.nx * side * 18.0;
        const pz = s.z + s.nz * side * 18.0;
        if (isDrySidewalkSpot(px, pz, i, stations, 15.8)) {
          const r = hash(i * 13.7 + side * 5.3);
          const fy = s.y + 0.16;
          if (dist === 'coastal') {
            if (r < 0.68) palmSlots.push({ x: px, y: fy, z: pz, sc: 1.1 + r * 0.75, rot: r * Math.PI * 2 });
            else treeSlots.push({ x: px, y: fy - 0.04, z: pz, sc: 1.0 + (r - 0.4) * 0.72, rot: r * Math.PI * 2 });
          } else {
            if (r < 0.48) palmSlots.push({ x: px, y: fy, z: pz, sc: 1.08 + r * 0.70, rot: r * Math.PI * 2 });
            else treeSlots.push({ x: px, y: fy - 0.04, z: pz, sc: 0.98 + (r - 0.4) * 0.76, rot: r * Math.PI * 2 });
          }
          // Pair 1 lush Wood Sorrel tropical shrub at the trunk base so every tree sits grounded!
          shrubSlots.push({
            x: px + s.tx * 1.9,
            y: fy + 0.02,
            z: pz + s.tz * 1.9,
            sc: 38 + hash(i * 7.1 + side) * 28,
            rot: hash(i * 3.3 + side) * Math.PI * 2
          });
        }
      }

      // 3. Extra lush tropical shrub border tucked between trees (lat = ±16.8m)
      if (i % 5 === 1) {
        const hx = s.x + s.nx * side * 16.8;
        const hz = s.z + s.nz * side * 16.8;
        if (isDrySidewalkSpot(hx, hz, i, stations, 15.2)) {
          shrubSlots.push({
            x: hx,
            y: s.y + 0.18,
            z: hz,
            sc: 34 + hash(i * 11.3 + side * 2) * 26,
            rot: hash(i * 15.7) * Math.PI * 2
          });
        }
      }

      // 4. Natural basalt accent rocks tucked beside outer trees & coastal verges (lat = ±21.2m)
      if (i % 9 === (side === 1 ? 3 : 7)) {
        const rx = s.x + s.nx * side * 21.2;
        const rz = s.z + s.nz * side * 21.2;
        if (isDrySidewalkSpot(rx, rz, i, stations, 18.0)) {
          rockSlots.push({
            x: rx, y: s.y - 0.10, z: rz,
            sc: 0.78 + hash(i * 6.3 + side) * 0.88,
            rot: hash(i * 4.1) * Math.PI * 2
          });
        }
      }

      // 5. Real textured street props (street_props.glb) — street poles, bins & industrial dumpsters!
      if (i % 8 === (side === 1 ? 1 : 5)) {
        const lx = s.x + s.nx * side * 14.9;
        const lz = s.z + s.nz * side * 14.9;
        if (isDrySidewalkSpot(lx, lz, i, stations, 14.2)) {
          lampSlots.push({ x: lx, y: s.y + 0.18, z: lz, yaw: s.yaw + (side === 1 ? -Math.PI * 0.5 : Math.PI * 0.5) });
        }
      }
      if (i % 10 === (side === 1 ? 4 : 8)) {
        const bx = s.x + s.nx * side * 15.2;
        const bz = s.z + s.nz * side * 15.2;
        if (isDrySidewalkSpot(bx, bz, i, stations, 14.5)) {
          binSlots.push({ x: bx, y: s.y + 0.18, z: bz, yaw: s.yaw });
        }
      }
      if ((dist === 'industrial' || dist === 'city') && i % 12 === (side === 1 ? 5 : 10)) {
        const dx = s.x + s.nx * side * 20.6;
        const dz = s.z + s.nz * side * 20.6;
        if (isDrySidewalkSpot(dx, dz, i, stations, 17.8)) {
          dumpsterSlots.push({ x: dx, y: s.y + 0.18, z: dz, yaw: s.yaw + (side === 1 ? Math.PI : 0) });
        }
      }

      // 6. Real parked Mumbai Taxis, Autos & BEST Buses tucked cleanly in curbside bays (lat = ±20.1m)
      if (i % 13 === (side === 1 ? 5 : 10)) {
        const vx = s.x + s.nx * side * 20.1;
        const vz = s.z + s.nz * side * 20.1;
        if (isDrySidewalkSpot(vx, vz, i, stations, 17.2)) {
          parkVehicleSlots.push({
            x: vx, y: s.y + 0.18, z: vz,
            yaw: s.yaw + (side === 1 ? 0 : Math.PI) + (hash(i * 6.1) - 0.5) * 0.06,
            kind: i % 5 === 0 ? 'bus' : (i % 2 === 0 ? 'taxi' : 'auto')
          });
        }
      }

      // 7. Sidewalk pedestrian walking corridors (right outside concrete barriers!)
      if (i % 8 === 0) {
        const wx = s.x + s.nx * side * 15.65;
        const wz = s.z + s.nz * side * 15.65;
        if (isDrySidewalkSpot(wx, wz, i, stations, 14.8)) {
          pedTracks.push({ idx: i, side, dir: side === 1 ? 1 : -1 });
        }
      }
    }
  }

  // Instanced Real Leaf-Textured Coconut Palms, Banyan Trees & Shrubs
  const mountInstancedGLB = (url, slots, specs, tints) => {
    if (!slots.length) return;
    loader.load(url, (gltf) => {
      const meshes = [];
      gltf.scene.traverse((ch) => { if (ch.isMesh) meshes.push(ch); });
      for (const spec of specs) {
        const m = meshes.find((x) => spec.match.test(x.name));
        if (!m) continue;
        const geo = m.geometry.clone();
        const mat = m.material.clone();
        if (spec.isLeaf) {
          mat.alphaTest = 0.35;
          mat.transparent = false;
          mat.side = THREE.DoubleSide;
        }
        if (mat.isMeshStandardMaterial) {
          mat.roughness = Math.max(0.75, mat.roughness || 0.85);
          mat.metalness = 0.0;
          mat.envMapIntensity = 0.22;
        }
        const inst = new THREE.InstancedMesh(geo, mat, slots.length);
        slots.forEach((sl, idx) => {
          dummy.position.set(sl.x, sl.y, sl.z);
          dummy.rotation.set(0, sl.rot, 0);
          dummy.scale.setScalar(sl.sc);
          dummy.updateMatrix();
          inst.setMatrixAt(idx, dummy.matrix);
          if (spec.isLeaf && tints?.length) {
            tmpCol.setHex(tints[idx % tints.length]);
            inst.setColorAt(idx, tmpCol);
          }
        });
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        group.add(inst);
      }
    }, undefined, () => {});
  };

  mountInstancedGLB(
    './models/mumbai_palm.glb',
    palmSlots,
    [{ match: /Trunk/i, isLeaf: false }, { match: /Fronds/i, isLeaf: true }],
    [0xb4e386, 0x92cf66, 0xc4eb9b, 0x7cbd52]
  );
  mountInstancedGLB(
    './models/mumbai_canopy_tree.glb',
    treeSlots,
    [{ match: /Trunk/i, isLeaf: false }, { match: /Leaves/i, isLeaf: true }],
    [0xa8dc7e, 0x82c45e, 0xbbe694, 0x6aaa48, 0x94cf6c]
  );
  mountInstancedGLB(
    './models/coastal_shrub.glb',
    shrubSlots,
    [{ match: /./, isLeaf: true }],
    [0x9bd670, 0x74bd52, 0xb2e08d, 0x5ea342, 0x88c963]
  );

  // Real Poly Haven Basalt Rocks tucked along outer verges
  if (rockSlots.length) {
    loader.load('./models/boulder_01.glb', (gltf) => {
      let best = null;
      let maxV = 0;
      gltf.scene.traverse((ch) => {
        if (ch.isMesh && ch.geometry?.attributes?.position?.count > maxV) {
          maxV = ch.geometry.attributes.position.count;
          best = ch;
        }
      });
      if (!best) return;
      const mat = best.material.clone();
      if (mat.isMeshStandardMaterial) {
        mat.roughness = Math.max(0.78, mat.roughness || 0.85);
        mat.envMapIntensity = 0.25;
      }
      const inst = new THREE.InstancedMesh(best.geometry.clone(), mat, rockSlots.length);
      rockSlots.forEach((r, idx) => {
        dummy.position.set(r.x, r.y, r.z);
        dummy.rotation.set(0, r.rot, 0);
        dummy.scale.set(r.sc * 1.2, r.sc * 0.72, r.sc);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      group.add(inst);
    }, undefined, () => {});
  }

  // Real User-Provided Textured Street & City Props — INSTANCED (3 draw calls vs 150+!)
  loader.load('./models/street_props.glb', (gltf) => {
    const mountPropInstanced = (regex, targetHeight, list) => {
      if (!list.length) return;
      const proto = prepPropPart(gltf.scene, regex, targetHeight);
      if (!proto || !proto.children[0]?.isMesh) return;
      const srcMesh = proto.children[0];
      srcMesh.updateMatrix();
      const geo = srcMesh.geometry.clone();
      geo.applyMatrix4(srcMesh.matrix);
      const inst = new THREE.InstancedMesh(geo, srcMesh.material, list.length);
      list.forEach((sl, idx) => {
        dummy.position.set(sl.x, sl.y, sl.z);
        dummy.rotation.set(0, sl.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      group.add(inst);
    };
    mountPropInstanced(/low poly\.008_metal street props_0$/i, 4.2, lampSlots);
    mountPropInstanced(/low poly\.001_metal street props_0$/i, 1.05, binSlots);
    mountPropInstanced(/low poly\.006_metal street props_0$/i, 1.45, dumpsterSlots);
  }, undefined, () => {});

  // Real Parked Mumbai Taxis, Autos & BEST Buses in Curbside Bays
  const parkByKind = {
    taxi: parkVehicleSlots.filter((v) => v.kind === 'taxi'),
    auto: parkVehicleSlots.filter((v) => v.kind === 'auto'),
    bus: parkVehicleSlots.filter((v) => v.kind === 'bus')
  };
  const mountParked = (url, list) => {
    if (!list.length) return;
    loader.load(url, (gltf) => {
      list.forEach((v) => {
        const clone = gltf.scene.clone(true);
        clone.position.set(v.x, v.y, v.z);
        clone.rotation.y = v.yaw;
        group.add(clone);
      });
    }, undefined, () => {});
  };
  mountParked('./models/mumbai_taxi.glb', parkByKind.taxi);
  mountParked('./models/mumbai_auto.glb', parkByKind.auto);
  mountParked('./models/mumbai_bus.glb', parkByKind.bus);

  // Real Mixamo-Rigged 3D Sidewalk Pedestrians (distance-culled for 60 FPS!)
  const pedestrians = [];
  const chosenTracks = pedTracks.slice(0, 24);
  loadRealisticWalkerTemplate().then((templates) => {
    if (!templates.length) return;
    chosenTracks.forEach((tr, idx) => {
      const src = templates[idx % templates.length];
      const heightM = 1.66 + hash(idx * 17.3) * 0.18;
      const walker = instantiateRealisticWalker(src, idx, heightM);
      const st = stations[tr.idx];
      const lat = 15.65 * tr.side;
      walker.group.position.set(st.x + st.nx * lat, st.y + 0.19, st.z + st.nz * lat);
      walker.group.rotation.y = st.yaw + (tr.dir < 0 ? Math.PI : 0);
      group.add(walker.group);
      pedestrians.push({
        group: walker.group,
        bones: walker.bones,
        stFloat: tr.idx,
        side: tr.side,
        latAbs: 15.65,
        dir: tr.dir,
        speed: 0.14 + hash(idx * 9.3) * 0.10,
        phase: hash(idx * 4.7) * Math.PI * 2,
        minIdx: Math.max(0, tr.idx - 9),
        maxIdx: Math.min(stations.length - 1, tr.idx + 9)
      });
    });
  });

  return { group, glowMats: [], pedestrians, stations };
}

export function updateRoadsideLife(rl, timeSec, dt, carPos = null) {
  if (!rl || !rl.pedestrians?.length) return;
  const sts = rl.stations;
  const cullD2 = 135 * 135;
  for (const p of rl.pedestrians) {
    p.stFloat += p.dir * p.speed * dt;
    if (p.stFloat > p.maxIdx) { p.stFloat = p.maxIdx; p.dir = -1; }
    if (p.stFloat < p.minIdx) { p.stFloat = p.minIdx; p.dir = 1; }
    const i0 = Math.floor(p.stFloat);
    const i1 = Math.min(sts.length - 1, i0 + 1);
    const t = p.stFloat - i0;
    const s0 = sts[i0];
    const s1 = sts[i1];
    const x = (s0.x + (s1.x - s0.x) * t) + s0.nx * (p.side * p.latAbs);
    const z = (s0.z + (s1.z - s0.z) * t) + s0.nz * (p.side * p.latAbs);
    if (carPos) {
      const dx = x - carPos.x;
      const dz = z - carPos.z;
      const vis = (dx * dx + dz * dz) < cullD2;
      p.group.visible = vis;
      if (!vis) continue;
    }
    const bob = Math.abs(Math.cos(timeSec * 4.9 + p.phase)) * 0.032;
    const yBase = (s0.y + (s1.y - s0.y) * t) + 0.19;
    p.group.position.set(x, yBase + bob, z);
    p.group.rotation.y = s0.yaw + (p.dir < 0 ? Math.PI : 0);
    animateRealisticWalker(p.bones, timeSec, p.phase, 1.0);
  }
}

export function setRoadsideLifeLighting(rl, presetId) {
  void rl;
  void presetId;
}
