import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Generates a sculpted natural rocky coastal cliff island using smooth ridged height displacement.
 */
function buildSculptedIsland(rx, rz, height, colorHex = 0x3b424c, grassHex = 0x3c5842) {
  const geo = new THREE.PlaneGeometry(rx * 2, rz * 2, 26, 26);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const cols = [];
  const rockCol = new THREE.Color(colorHex);
  const greenCol = new THREE.Color(grassHex);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const nx = x / rx;
    const nz = z / rz;
    const d = Math.hypot(nx, nz);
    const ridge = Math.max(0, 1 - d * d);
    const n1 = Math.sin(x * 0.032 + 0.7) * Math.cos(z * 0.028 - 0.4);
    const n2 = Math.sin((x + z) * 0.065) * 0.5;
    const n3 = Math.cos((x - z) * 0.095) * 0.28;
    const h = ridge > 0.01 ? ridge * ridge * height * (0.72 + 0.28 * (n1 * 0.5 + n2 * 0.3 + n3 * 0.2)) - 2.2 : -6.0;
    pos.setY(i, h);

    const grassMix = Math.max(0, Math.min(1, (h - height * 0.28) / (height * 0.35)));
    tmp.copy(rockCol).lerp(greenCol, grassMix * 0.7);
    cols.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.computeVertexNormals();

  return new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.14
    })
  );
}

/**
 * Builds a graceful white coastal sailboat with twin sails & mast.
 */
function buildSailboat() {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.1, 8.2),
    new THREE.MeshStandardMaterial({ color: 0xecf0f5, roughness: 0.65 })
  );
  hull.position.y = 0.55;
  g.add(hull);
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.45, 5.2),
    new THREE.MeshStandardMaterial({ color: 0x2a4562, roughness: 0.6 })
  );
  deck.position.set(0, 1.2, -0.4);
  g.add(deck);
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.1, 9.6, 5),
    new THREE.MeshStandardMaterial({ color: 0xd0d6de, roughness: 0.5 })
  );
  mast.position.set(0, 5.6, 0.4);
  g.add(mast);

  const sailGeo = new THREE.ConeGeometry(2.8, 7.6, 3);
  sailGeo.scale(0.12, 1, 1);
  const sail = new THREE.Mesh(
    sailGeo,
    new THREE.MeshStandardMaterial({ color: 0xf7f5ef, roughness: 0.85, side: THREE.DoubleSide })
  );
  sail.position.set(0, 5.7, -1.2);
  g.add(sail);
  return g;
}

/**
 * Builds a distant illuminated harbor ferry / bay liner for authentic real-world scale.
 */
function buildHarborFerry() {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(9.5, 4.5, 36),
    new THREE.MeshStandardMaterial({ color: 0x1d293b, roughness: 0.72 })
  );
  hull.position.y = 1.6;
  g.add(hull);
  const upper = new THREE.Mesh(
    new THREE.BoxGeometry(7.8, 4.2, 24),
    new THREE.MeshStandardMaterial({ color: 0xe6ecf2, roughness: 0.7 })
  );
  upper.position.set(0, 5.6, -2);
  g.add(upper);
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(8.0, 0.6, 22),
    new THREE.MeshBasicMaterial({ color: 0xffe0a6 })
  );
  strip.position.set(0, 5.6, -2);
  g.add(strip);
  const wake = new THREE.Mesh(
    new THREE.PlaneGeometry(8.2, 34),
    new THREE.MeshBasicMaterial({ color: 0xd8ecff, transparent: true, opacity: 0.16, depthWrite: false })
  );
  wake.rotation.x = -Math.PI / 2;
  wake.position.set(0, 0.08, -32);
  g.add(wake);
  return g;
}

/**
 * Dedicated, ultra-clean Open-Ocean Coastal Bridge World (Golden Gate × Tokyo Aqua-Line):
 *  - 360° shimmering animated ocean stretching seamlessly to the horizon
 *  - Distant sculpted cliff islands & West Bay metropolitan skyline silhouette
 *  - East rocky island topped with the rotating Harbor Lighthouse
 *  - Calm gliding sailboats, harbor ferries & bobbing Atlantic channel buoys!
 */
export function buildBridgeWorld(scene, preset, _windowMaterials) {
  const group = new THREE.Group();
  scene.add(group);

  // 1. Seamless 360° Open-Ocean Water Shader (zero artificial straight beach seam!)
  const bayWaterUniforms = {
    time: { value: 0 },
    waterColor: { value: new THREE.Color(preset.waterColor) },
    deepColor: { value: new THREE.Color(preset.waterDeep) },
    sunColor: { value: new THREE.Color(preset.sunColor) },
    sunDir: { value: preset.sunDir.clone() }
  };
  const bayWaterMat = new THREE.ShaderMaterial({
    uniforms: bayWaterUniforms,
    vertexShader: `
      uniform float time;
      varying vec3 vPos;
      void main() {
        vec3 p = position;
        float w = sin(p.x * 0.016 + time * 1.15) * 0.55 + cos(p.y * 0.014 + time * 0.9) * 0.42;
        p.z += w;
        vPos = (modelMatrix * vec4(p, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform vec3 waterColor;
      uniform vec3 deepColor;
      uniform vec3 sunColor;
      uniform vec3 sunDir;
      varying vec3 vPos;
      void main() {
        float dist = length(vPos.xz) / 1450.0;
        vec3 col = mix(waterColor, deepColor, clamp(dist * 1.15, 0.0, 1.0));
        vec3 viewDir = normalize(cameraPosition - vPos);
        vec3 n = normalize(vec3(
          sin(vPos.z * 0.08 + time * 1.6) * 0.065 + sin(vPos.x * 0.14 + time * 1.1) * 0.035,
          1.0,
          cos(vPos.x * 0.07 + time * 1.4) * 0.065 + cos(vPos.z * 0.12 - time * 0.9) * 0.035
        ));
        // Subtle Fresnel sky tint + restrained sun/moon shimmer (zero blinding flash!)
        float fres = pow(1.0 - max(dot(viewDir, n), 0.0), 3.0);
        col = mix(col, sunColor * 0.36 + waterColor * 0.65, fres * 0.45);
        vec3 refl = reflect(-normalize(sunDir), n);
        float spec = pow(max(dot(viewDir, refl), 0.0), 56.0);
        col += sunColor * spec * 0.42;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600, 72, 72), bayWaterMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -0.35;
  group.add(ocean);

  // 2. Sculpted Distant Rocky Bay Headlands & Coastal Islands
  const westShore = buildSculptedIsland(290, 560, 48, 0x2c3442, 0x2f4438);
  westShore.position.set(-760, -0.5, -20);
  group.add(westShore);

  const northCape = buildSculptedIsland(560, 220, 64, 0x2c3444, 0x31463a);
  northCape.position.set(-10, -0.5, -830);
  group.add(northCape);

  const eastIsland = buildSculptedIsland(62, 72, 22, 0x3c434c, 0x3a523e);
  eastIsland.position.set(520, -0.5, 125);
  group.add(eastIsland);

  const southPoint = buildSculptedIsland(240, 150, 38, 0x2e3642, 0x344a3c);
  southPoint.position.set(40, -0.5, 760);
  group.add(southPoint);

  // 3. Sleek Worli Sea Face Mumbai Skyline Silhouette (Blender-sculpted curved glass towers!)
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2b40 });
  const gltfLoader = new GLTFLoader();
  gltfLoader.load('./models/mumbai_tower.glb', (gltf) => {
    const base = gltf.scene;
    for (let i = 0; i < 16; i++) {
      const z = -340 + i * 44 + (Math.random() - 0.5) * 14;
      const x = -640 - Math.random() * 140;
      const inst = base.clone(true);
      const sx = 0.85 + Math.random() * 0.6;
      const sy = 0.72 + Math.random() * (i > 4 && i < 12 ? 1.45 : 0.75);
      inst.scale.set(sx, sy, sx);
      inst.position.set(x, 6, z);
      inst.rotation.y = Math.random() * Math.PI * 2;
      group.add(inst);
      if (sy > 1.35) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(1.1, 6, 6), beaconMat);
        b.position.set(x, 6 + sy * 106, z);
        group.add(b);
      }
    }
    // North Bandra Reclamation distant shoreline towers
    for (let i = 0; i < 6; i++) {
      const inst = base.clone(true);
      const sy = 0.65 + Math.random() * 0.85;
      inst.scale.set(0.95, sy, 0.95);
      inst.position.set(-160 + i * 68, 8, -780 - Math.random() * 40);
      inst.rotation.y = Math.random() * Math.PI;
      group.add(inst);
    }
  }, undefined, () => {
    // Silent fallback if GLB fails to load
  });

  // 4. Coastal Harbor Lighthouse mounted atop East Lighthouse Island!
  const lhGroup = new THREE.Group();
  lhGroup.position.set(518, 16, 125);
  const lhConcrete = new THREE.MeshStandardMaterial({ color: 0xd4dae2, roughness: 0.88 });
  const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.0, 12, 12), lhConcrete);
  lhBase.position.y = 6;
  lhGroup.add(lhBase);
  const lhStripe = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 3.2, 8, 12),
    new THREE.MeshStandardMaterial({ color: 0xc93545, roughness: 0.72 })
  );
  lhStripe.position.y = 16;
  lhGroup.add(lhStripe);
  const lhTop = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.6, 7, 12), lhConcrete);
  lhTop.position.y = 23.5;
  lhGroup.add(lhTop);
  const lhCap = new THREE.Mesh(
    new THREE.ConeGeometry(2.8, 3.6, 12),
    new THREE.MeshStandardMaterial({ color: 0x1e2532, roughness: 0.45, metalness: 0.5 })
  );
  lhCap.position.y = 30.8;
  lhGroup.add(lhCap);
  const lhLantern = new THREE.Mesh(
    new THREE.CylinderGeometry(1.6, 1.6, 2.2, 10),
    new THREE.MeshBasicMaterial({ color: 0xffe4a0 })
  );
  lhLantern.position.y = 28.0;
  lhGroup.add(lhLantern);

  const lighthouseBeam = new THREE.Group();
  lighthouseBeam.position.y = 28.0;
  const beamGeo = new THREE.ConeGeometry(9.0, 96, 12, 1, true);
  beamGeo.translate(0, -48, 0);
  beamGeo.rotateZ(Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe6a3,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  lighthouseBeam.add(new THREE.Mesh(beamGeo, beamMat));
  const opp = new THREE.Mesh(beamGeo, beamMat);
  opp.rotation.y = Math.PI;
  lighthouseBeam.add(opp);
  lhGroup.add(lighthouseBeam);
  group.add(lhGroup);

  // 5. Graceful Gliding Sailboats & Harbor Ferries on the Bay!
  const boats = [];
  const boatConfigs = [
    { cx: 50, cz: -40, rx: 110, rz: 150, speed: 0.08, phase: 0.4 },
    { cx: -60, cz: 100, rx: 95, rz: 130, speed: 0.06, phase: 2.1 },
    { cx: 520, cz: -140, rx: 90, rz: 120, speed: 0.07, phase: 4.0 },
    { cx: -400, cz: 200, rx: 110, rz: 180, speed: 0.055, phase: 1.5 },
    { cx: 340, cz: 460, rx: 120, rz: 95, speed: 0.065, phase: 3.3 }
  ];
  for (const cfg of boatConfigs) {
    const b = buildSailboat();
    group.add(b);
    boats.push({ mesh: b, ...cfg });
  }

  const ferries = [
    { mesh: buildHarborFerry(), x: -420, z: -560, dir: 1, speed: 10.5 },
    { mesh: buildHarborFerry(), x: 640, z: -320, dir: -1, speed: 9.0 }
  ];
  ferries[0].mesh.rotation.y = Math.PI / 2;
  ferries[1].mesh.rotation.y = Math.PI;
  ferries.forEach((f) => group.add(f.mesh));

  // 6. Bobbing Atlantic Channel Marker Buoys flanking the bridge!
  const buoys = [];
  const buoySpots = [
    [454, 15, 0xe03248], [456, 85, 0x22c46c], [456, 175, 0xe03248],
    [450, 240, 0x22c46c], [355, -24, 0x22c46c], [355, 290, 0xe03248],
    [-238, -100, 0xe03248], [-238, 100, 0x22c46c], [0, -342, 0x22c46c], [0, 342, 0xe03248]
  ];
  for (let i = 0; i < buoySpots.length; i++) {
    const [bx, bz, col] = buoySpots[i];
    const bg = new THREE.Group();
    bg.position.set(bx, 0.1, bz);
    const hull = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.5, 2.6, 8),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.65 })
    );
    hull.position.y = 0.7;
    bg.add(hull);
    const light = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 6, 6),
      new THREE.MeshBasicMaterial({ color: col })
    );
    light.position.y = 2.35;
    bg.add(light);
    bg.userData.phase = i * 1.15;
    group.add(bg);
    buoys.push(bg);
  }

  // 7. Real Blender-sculpted Mumbai concrete Tetrapod clusters & realistic coastal palm trees!
  const tetraLoader = new GLTFLoader();
  tetraLoader.load('./models/sealink_tetrapod.glb', (gltf) => {
    const base = gltf.scene;
    const clusters = [
      { cx: 468, cz: 92, count: 14, spread: 24 },
      { cx: 468, cz: 158, count: 14, spread: 24 },
      { cx: -480, cz: -180, count: 10, spread: 42 },
      { cx: -480, cz: 120, count: 10, spread: 42 },
      { cx: 30, cz: -618, count: 12, spread: 50 }
    ];
    for (const cl of clusters) {
      for (let i = 0; i < cl.count; i++) {
        const inst = base.clone(true);
        const s = 1.6 + Math.random() * 0.9;
        inst.scale.setScalar(s);
        inst.position.set(
          cl.cx + (Math.random() - 0.5) * cl.spread,
          0.35 + Math.random() * 1.4,
          cl.cz + (Math.random() - 0.5) * cl.spread
        );
        inst.rotation.set(Math.random() * 2, Math.random() * 6, Math.random() * 2);
        group.add(inst);
      }
    }
  }, undefined, () => {});

  gltfLoader.load('./models/mumbai_palm.glb', (gltf) => {
    const palmBase = gltf.scene;
    const palmSpots = [
      [498, 95, 10], [542, 108, 12], [534, 148, 11], [502, 154, 9],
      [-512, -260, 14], [-508, -140, 16], [-515, -20, 14], [-505, 100, 15], [-514, 220, 14],
      [-90, -640, 16], [-15, -634, 15], [55, -645, 17], [130, -638, 14]
    ];
    for (const [px, pz, py] of palmSpots) {
      const pInst = palmBase.clone(true);
      const s = 1.35 + Math.random() * 0.55;
      pInst.scale.setScalar(s);
      pInst.position.set(px, py, pz);
      pInst.rotation.y = Math.random() * Math.PI * 2;
      group.add(pInst);
    }
  }, undefined, () => {});

  return { group, bayWaterUniforms, lighthouseBeam, boats, ferries, buoys };
}

export function updateBridgeWorld(bw, timeSec, dt) {
  if (!bw) return;
  if (bw.bayWaterUniforms) bw.bayWaterUniforms.time.value = timeSec;
  if (bw.lighthouseBeam) bw.lighthouseBeam.rotation.y = timeSec * 0.75;

  for (const b of bw.boats) {
    const a = timeSec * b.speed + b.phase;
    const x = b.cx + Math.cos(a) * b.rx;
    const z = b.cz + Math.sin(a) * b.rz;
    const tx = -Math.sin(a) * b.rx;
    const tz = Math.cos(a) * b.rz;
    b.mesh.position.set(x, -0.1 + Math.sin(timeSec * 1.6 + b.phase) * 0.25, z);
    b.mesh.rotation.y = Math.atan2(tx, tz);
    b.mesh.rotation.z = Math.sin(timeSec * 1.3 + b.phase) * 0.05;
  }

  for (let i = 0; i < bw.ferries.length; i++) {
    const f = bw.ferries[i];
    if (i === 0) {
      f.x += f.dir * f.speed * dt;
      if (f.x > 620) f.x = -620;
    } else {
      f.z += f.dir * f.speed * dt;
      if (f.z < -620) f.z = 620;
    }
    f.mesh.position.set(f.x, -0.15, f.z);
  }

  for (const b of bw.buoys) {
    b.position.y = 0.05 + Math.sin(timeSec * 1.9 + b.userData.phase) * 0.25;
    b.rotation.z = Math.sin(timeSec * 1.4 + b.userData.phase) * 0.09;
  }
}
