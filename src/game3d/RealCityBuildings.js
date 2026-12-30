import * as THREE from 'three';

/**
 * Generates ultra-crisp 512x512 procedural PBR architectural facade textures
 * (albedo + roughness + emissive) so buildings look like real Miami glass towers,
 * Art Deco hotels, and luxury oceanfront condos instead of flat boxy checkerboards.
 */
function makeFacadeTextures(kind, baseHex, trimHex, cols, rows) {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const em = document.createElement('canvas');
  em.width = w;
  em.height = h;
  const ectx = em.getContext('2d');
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  const rgh = document.createElement('canvas');
  rgh.width = w;
  rgh.height = h;
  const rctx = rgh.getContext('2d');
  // Base wall roughness: stucco matte (#e2e2e2) vs curtain-wall glass (#787878)
  rctx.fillStyle = kind === 'glass' ? '#787878' : '#e2e2e2';
  rctx.fillRect(0, 0, w, h);

  // Subtle vertical sky/ambient weathering gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.08)');
  grad.addColorStop(0.6, baseHex);
  grad.addColorStop(1.0, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const cw = w / cols;
  const ch = h / rows;

  // Pick realistic clustered floor activity so towers look genuinely inhabited!
  const floorActivity = [];
  for (let r = 0; r < rows; r++) {
    const isMech = kind === 'glass' && (r === Math.floor(rows * 0.45) || r === rows - 2);
    floorActivity.push({
      isMech,
      density: isMech ? 0 : 0.18 + Math.random() * 0.56,
      warmBias: Math.random()
    });
  }

  for (let r = 0; r < rows; r++) {
    const ry = r * ch;
    const fl = floorActivity[r];

    // Architectural horizontal slab / cornice band / louver belt
    if (fl.isMech) {
      ctx.fillStyle = '#181d28';
      ctx.fillRect(0, ry, w, ch);
      ctx.fillStyle = 'rgba(130,150,180,0.25)';
      for (let ly = 4; ly < ch - 2; ly += 5) {
        ctx.fillRect(0, ry + ly, w, 2);
      }
      rctx.fillStyle = '#b0b0b0';
      rctx.fillRect(0, ry, w, ch);
      continue;
    }

    if (kind === 'condo') {
      // Crisp cantilevered white balcony slab shadow + top rail
      ctx.fillStyle = '#e8eef5';
      ctx.fillRect(0, ry + ch - 8, w, 8);
      ctx.fillStyle = 'rgba(10,18,32,0.45)';
      ctx.fillRect(0, ry + ch - 11, w, 3);
      rctx.fillStyle = '#a8a8a8';
      rctx.fillRect(0, ry + ch - 8, w, 8);
    } else if (kind === 'deco') {
      // Pastel Art Deco eyebrow molding + pinstripe trim
      ctx.fillStyle = trimHex;
      ctx.fillRect(0, ry, w, 5);
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(0, ry + 5, w, 3);
    } else {
      // Silver aluminum curtain-wall spandrel band
      ctx.fillStyle = '#1e283b';
      ctx.fillRect(0, ry, w, Math.max(5, ch * 0.24));
      ctx.fillStyle = 'rgba(195,215,240,0.22)';
      ctx.fillRect(0, ry + Math.max(5, ch * 0.24) - 2, w, 2);
    }

    for (let col = 0; col < cols; col++) {
      const rx = col * cw;
      const padX = kind === 'glass' ? 3 : kind === 'condo' ? 4 : 7;
      const padTop = kind === 'glass' ? Math.max(5, ch * 0.24) : 7;
      const padBot = kind === 'condo' ? 11 : 6;
      const wx = rx + padX;
      const wy = ry + padTop;
      const ww = cw - padX * 2;
      const wh = ch - padTop - padBot;
      if (ww <= 2 || wh <= 2) continue;

      const lit = Math.random() < fl.density;

      // Smooth tinted architectural window glass (no mirror glare!)
      rctx.fillStyle = '#404040';
      rctx.fillRect(wx, wy, ww, wh);

      if (lit) {
        const isWarm = Math.random() < (kind === 'glass' ? 0.55 : 0.85);
        const litColor = isWarm
          ? (Math.random() > 0.4 ? '#ffdfa0' : '#ffbf70')
          : (Math.random() > 0.45 ? '#b8ecff' : '#d8f4ff');
        const dimColor = isWarm ? '#7d5f3a' : '#3d6378';

        // Realistic lit room interior gradient (brighter ceiling, darker floor/furniture silhouette!)
        const wg = ctx.createLinearGradient(0, wy, 0, wy + wh);
        wg.addColorStop(0.0, litColor);
        wg.addColorStop(0.68, litColor);
        wg.addColorStop(1.0, dimColor);
        ctx.fillStyle = wg;
        ctx.fillRect(wx, wy, ww, wh);

        // Emissive glow with occasional Venetian blind or silhouette bar
        const eg = ectx.createLinearGradient(0, wy, 0, wy + wh);
        eg.addColorStop(0.0, litColor);
        eg.addColorStop(0.75, dimColor);
        eg.addColorStop(1.0, '#181410');
        ectx.fillStyle = eg;
        ectx.fillRect(wx, wy, ww, wh);

        if (Math.random() < 0.4) {
          // Drawn partial blinds at top 30%
          ctx.fillStyle = 'rgba(20,24,36,0.45)';
          ctx.fillRect(wx, wy, ww, wh * 0.3);
          ectx.fillStyle = 'rgba(0,0,0,0.55)';
          ectx.fillRect(wx, wy, ww, wh * 0.3);
        }
      } else {
        // Unlit tinted reflective architectural glass with diagonal sky sheen!
        const dg = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        if (kind === 'glass') {
          dg.addColorStop(0.0, '#2a4365');
          dg.addColorStop(0.45, '#132033');
          dg.addColorStop(0.55, '#3b648f');
          dg.addColorStop(1.0, '#0d1522');
        } else {
          dg.addColorStop(0.0, '#263448');
          dg.addColorStop(0.5, '#141c2b');
          dg.addColorStop(1.0, '#0c121d');
        }
        ctx.fillStyle = dg;
        ctx.fillRect(wx, wy, ww, wh);
      }

      // Crisp interior vertical mullion bar + frame stroke
      ctx.fillStyle = kind === 'glass' ? 'rgba(180,205,235,0.28)' : 'rgba(255,255,255,0.22)';
      ctx.fillRect(wx + ww * 0.5 - 0.8, wy, 1.6, wh);
      ctx.strokeStyle = 'rgba(10,14,22,0.55)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(wx, wy, ww, wh);
    }

    // Condo translucent glass balcony railing overlay
    if (kind === 'condo') {
      ctx.fillStyle = 'rgba(140,210,245,0.18)';
      ctx.fillRect(0, ry + ch - 18, w, 10);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(0, ry + ch - 18, w, 1.5);
    }
  }

  // Subtle vertical pilaster columns for Deco & Condo depth
  if (kind === 'deco') {
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, 0, 14, h);
    ctx.fillRect(w - 14, 0, 14, h);
    ctx.fillRect(w * 0.5 - 8, 0, 16, h);
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(rgh);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  const emissiveMap = new THREE.CanvasTexture(em);
  emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  return { map, roughnessMap, emissiveMap };
}

/**
 * Generates warm street-level storefront/cafe awning window texture.
 */
function makeStorefrontTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#181c28';
  ctx.fillRect(0, 0, 512, 128);

  const em = document.createElement('canvas');
  em.width = 512;
  em.height = 128;
  const ectx = em.getContext('2d');
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 512, 128);

  const bays = 6;
  const bw = 512 / bays;
  for (let i = 0; i < bays; i++) {
    const x = i * bw + 8;
    const warm = Math.random() > 0.22;
    if (warm) {
      const g = ctx.createLinearGradient(0, 26, 0, 118);
      g.addColorStop(0, '#ffd894');
      g.addColorStop(0.65, '#f0a854');
      g.addColorStop(1, '#5a3a22');
      ctx.fillStyle = g;
      ctx.fillRect(x, 26, bw - 16, 92);
      ectx.fillStyle = '#ffc970';
      ectx.fillRect(x, 28, bw - 16, 86);
    } else {
      ctx.fillStyle = '#1f364d';
      ctx.fillRect(x, 26, bw - 16, 92);
      ectx.fillStyle = '#2ad9ff';
      ectx.fillRect(x, 34, bw - 16, 20);
    }
    // Thin doorway & window mullions
    ctx.fillStyle = '#12151f';
    ctx.fillRect(x + (bw - 16) * 0.5, 26, 3, 92);
    // Striped boutique awning bar
    ctx.fillStyle = i % 2 === 0 ? '#ff3a8c' : '#00cbe6';
    ctx.fillRect(x - 4, 14, bw - 8, 13);
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(em);
  emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  return { map, emissiveMap };
}

/**
 * Shared material library created once per city build (ultra-fast startup + 60 FPS!).
 */
export function createCityMaterialLibrary(preset, windowMaterials) {
  const styles = [
    { kind: 'deco', base: '#f2c3bd', trim: '#fff4ec', cols: 6, rows: 10, accent: 0xff4fa3 },
    { kind: 'deco', base: '#a8e4dc', trim: '#eefcfa', cols: 6, rows: 10, accent: 0x00f0ff },
    { kind: 'deco', base: '#f4dfa6', trim: '#fff9e6', cols: 6, rows: 9, accent: 0xff9d2e },
    { kind: 'condo', base: '#dbe6f2', trim: '#ffffff', cols: 8, rows: 16, accent: 0x38d9ff },
    { kind: 'glass', base: '#1a2a42', trim: '#9ab4d4', cols: 10, rows: 20, accent: 0x00f0ff },
    { kind: 'glass', base: '#212b3d', trim: '#b8c8e0', cols: 9, rows: 18, accent: 0xff4fa3 }
  ];

  const facades = styles.map((s) => {
    const tex = makeFacadeTextures(s.kind, s.base, s.trim, s.cols, s.rows);
    const mat = new THREE.MeshStandardMaterial({
      map: tex.map,
      roughnessMap: tex.roughnessMap,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: tex.emissiveMap,
      emissiveIntensity: preset.windowGlow * (s.kind === 'glass' ? 0.42 : 0.36),
      roughness: s.kind === 'glass' ? 0.48 : 0.9,
      metalness: s.kind === 'glass' ? 0.32 : s.kind === 'condo' ? 0.06 : 0.02,
      envMapIntensity: s.kind === 'glass' ? 0.36 : 0.18
    });
    const neonMat = new THREE.MeshBasicMaterial({ color: s.accent });
    windowMaterials.push(mat);
    return { ...s, mat, neonMat };
  });

  const shopTex = makeStorefrontTexture();
  const storefrontMat = new THREE.MeshStandardMaterial({
    map: shopTex.map,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: shopTex.emissiveMap,
    emissiveIntensity: preset.windowGlow * 0.42,
    roughness: 0.52,
    metalness: 0.18
  });
  windowMaterials.push(storefrontMat);

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xcbd2db, roughness: 0.92, metalness: 0.02, envMapIntensity: 0.2 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1d2332, roughness: 0.62, metalness: 0.42, envMapIntensity: 0.35 });
  const whiteSlabMat = new THREE.MeshStandardMaterial({ color: 0xe6eaf0, roughness: 0.86, metalness: 0.02, envMapIntensity: 0.2 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff1e3c });

  return { facades, storefrontMat, concreteMat, darkMetalMat, whiteSlabMat, beaconMat };
}

/**
 * Adds a real multi-tier architectural building (podium + tower + setbacks/balconies +
 * rooftop AC penthouse + neon accents + aviation beacon masts on tall towers!).
 */
export function addRealBuilding(scene, lib, cfg) {
  const { cx, cz, bW, bD, bH, styleIdx, beaconList } = cfg;
  const f = lib.facades[styleIdx % lib.facades.length];
  const neonMat = f.neonMat;
  const podiumH = Math.min(5.0, bH * 0.22);

  // 1. Ground-floor storefront podium slightly wider than upper tower (real eye-level scale!)
  const podium = new THREE.Mesh(
    new THREE.BoxGeometry(bW + 1.4, podiumH, bD + 1.4),
    lib.storefrontMat
  );
  podium.position.set(cx, podiumH * 0.5 + 0.28, cz);
  podium.receiveShadow = true;
  scene.add(podium);

  // Projecting podium cornice / glowing cafe fascia band
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(bW + 2.4, 0.55, bD + 2.4),
    f.kind === 'glass' ? lib.darkMetalMat : lib.whiteSlabMat
  );
  awning.position.set(cx, podiumH + 0.45, cz);
  scene.add(awning);

  const awningNeon = new THREE.Mesh(
    new THREE.BoxGeometry(bW + 2.55, 0.2, bD + 2.55),
    neonMat
  );
  awningNeon.position.set(cx, podiumH + 0.68, cz);
  scene.add(awningNeon);

  // 2. Main sculpted tower shaft — real curved cylinders, chamfered octagons & tapered silhouettes!
  const shaftH = bH - podiumH;
  const variant = Math.abs(Math.round(cx + cz)) % 4;
  let shaft;
  if (f.kind === 'glass' && variant === 0) {
    // Sleek elliptical glass skyscraper (modern Miami Brickell curve!)
    shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(bW, bD) * 0.44, Math.min(bW, bD) * 0.5, shaftH, 16),
      f.mat
    );
    shaft.scale.set(bW / Math.min(bW, bD), 1, bD / Math.min(bW, bD));
  } else if (f.kind === 'glass' && variant === 1) {
    // Chamfered 8-sided architectural tower
    shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(bW, bD) * 0.54, Math.min(bW, bD) * 0.58, shaftH, 8),
      f.mat
    );
    shaft.rotation.y = Math.PI / 8;
    shaft.scale.set(bW / Math.min(bW, bD), 1, bD / Math.min(bW, bD));
  } else {
    shaft = new THREE.Mesh(new THREE.BoxGeometry(bW, shaftH, bD), f.mat);
  }
  shaft.position.set(cx, podiumH + shaftH * 0.5 + 0.3, cz);
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  scene.add(shaft);

  // 3. Archetype-specific architectural silhouette & 3D depth!
  if (f.kind === 'deco') {
    // Classic Miami Beach stepped wedding-cake ziggurat crown + vaulted arch cap + neon fin!
    const tier1 = new THREE.Mesh(new THREE.BoxGeometry(bW * 0.78, 3.8, bD * 0.78), lib.whiteSlabMat);
    tier1.position.set(cx, bH + 2.1, cz);
    scene.add(tier1);
    const archCap = new THREE.Mesh(
      new THREE.CylinderGeometry(bW * 0.28, bW * 0.28, bD * 0.62, 12, 1, false, 0, Math.PI),
      lib.whiteSlabMat
    );
    archCap.rotation.set(0, 0, Math.PI / 2);
    archCap.rotation.y = Math.PI / 2;
    archCap.position.set(cx, bH + 4.1, cz);
    scene.add(archCap);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.9, bH * 0.85, 1.3), neonMat);
    fin.position.set(cx + bW * 0.5 + 0.2, podiumH + bH * 0.46, cz + bD * 0.24);
    scene.add(fin);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.8, 0.55, bD + 0.8), neonMat);
    rim.position.set(cx, bH + 0.35, cz);
    scene.add(rim);
  } else if (f.kind === 'condo') {
    // Real projecting 3D cantilevered white rounded/curved balcony rings wrapping the tower!
    const ringCount = Math.min(7, Math.max(3, Math.floor(shaftH / 8.5)));
    for (let i = 1; i <= ringCount; i++) {
      const ry = podiumH + (i / (ringCount + 1)) * shaftH + 0.3;
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(bW + 1.9, 0.48, bD + 1.9),
        lib.whiteSlabMat
      );
      slab.position.set(cx, ry, cz);
      scene.add(slab);
    }
    // Rounded glass penthouse crown + rooftop pergola ring
    const pent = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(bW, bD) * 0.34, Math.min(bW, bD) * 0.38, 5.4, 14),
      f.mat
    );
    pent.position.set(cx, bH + 2.8, cz);
    scene.add(pent);
    const roofCap = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(bW, bD) * 0.4, Math.min(bW, bD) * 0.4, 0.65, 14),
      lib.whiteSlabMat
    );
    roofCap.position.set(cx, bH + 5.7, cz);
    scene.add(roofCap);
    const crownGlow = new THREE.Mesh(
      new THREE.TorusGeometry(Math.min(bW, bD) * 0.4, 0.24, 6, 18),
      neonMat
    );
    crownGlow.rotation.x = Math.PI / 2;
    crownGlow.position.set(cx, bH + 5.95, cz);
    scene.add(crownGlow);
  } else {
    // Modern downtown glass supertall: curved tapered crown + steel belt + spire + red aviation beacon!
    const setH = Math.min(20, bH * 0.28);
    const upper = new THREE.Mesh(
      variant % 2 === 0
        ? new THREE.CylinderGeometry(Math.min(bW, bD) * 0.28, Math.min(bW, bD) * 0.4, setH, 12)
        : new THREE.BoxGeometry(bW * 0.72, setH, bD * 0.72),
      f.mat
    );
    upper.position.set(cx, bH + setH * 0.5, cz);
    upper.castShadow = true;
    scene.add(upper);

    // Mid-tower steel mechanical band + glowing accent crown
    const band = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.6, 1.35, bD + 0.6), lib.darkMetalMat);
    band.position.set(cx, podiumH + shaftH * 0.6, cz);
    scene.add(band);

    const topFrame = new THREE.Mesh(
      variant % 2 === 0
        ? new THREE.TorusGeometry(Math.min(bW, bD) * 0.3, 0.32, 6, 16)
        : new THREE.BoxGeometry(bW * 0.74, 0.75, bD * 0.74),
      neonMat
    );
    if (variant % 2 === 0) topFrame.rotation.x = Math.PI / 2;
    topFrame.position.set(cx, bH + setH + 0.35, cz);
    scene.add(topFrame);

    // Rooftop antenna spire & blinking red aircraft warning light
    const spireH = 11 + (bH > 72 ? 12 : 4);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.55, spireH, 6), lib.darkMetalMat);
    spire.position.set(cx, bH + setH + spireH * 0.5, cz);
    scene.add(spire);

    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.72, 8, 8), lib.beaconMat);
    beacon.position.set(cx, bH + setH + spireH + 0.35, cz);
    scene.add(beacon);
    beaconList.push(beacon);
  }

  // Rooftop mechanical AC box for grounded realism on every shorter building
  if (f.kind !== 'glass') {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(bW * 0.24, 2.2, bD * 0.22), lib.darkMetalMat);
    ac.position.set(cx - bW * 0.16, bH + 1.4, cz - bD * 0.14);
    scene.add(ac);
  }

  return f;
}

/**
 * Adds sleek street-level sidewalk bollards, planter boxes & avenue streetlamps
 * using InstancedMesh so hundreds of city props cost almost zero draw calls!
 */
export function buildStreetLevelProps(scene, roadXs, roadZs, OCEAN_X, lampBulbMaterials, preset, colliders = null) {
  const bollardGeo = new THREE.CylinderGeometry(0.16, 0.2, 1.05, 6);
  const bollardMat = new THREE.MeshStandardMaterial({ color: 0x262d3d, metalness: 0.75, roughness: 0.35 });
  const spots = [];
  for (const rx of roadXs) {
    for (let z = -380; z <= 380; z += 44) {
      if (Math.abs(z % 104) < 20) continue; // keep intersections completely open
      spots.push([rx - 15.2, z]);
      if (rx < OCEAN_X - 40) spots.push([rx + 15.2, z]);
    }
  }
  const bollards = new THREE.InstancedMesh(bollardGeo, bollardMat, spots.length);
  const d = new THREE.Object3D();
  spots.forEach(([x, z], i) => {
    d.position.set(x, 0.62, z);
    d.updateMatrix();
    bollards.setMatrixAt(i, d.matrix);
    if (colliders) {
      colliders.push({ minX: x - 0.35, maxX: x + 0.35, minZ: z - 0.35, maxZ: z + 0.35 });
    }
  });
  bollards.instanceMatrix.needsUpdate = true;
  scene.add(bollards);

  // Avenue lamp poles & glowing amber fixtures lining Downtown avenues (1 draw call each!)
  const poleSpots = [];
  for (const rx of roadXs) {
    if (rx === 208) continue; // Ocean Drive already has hero streetlamps
    for (let z = -364; z <= 364; z += 104) {
      poleSpots.push([rx - 15.6, z + 38, 1]);
      poleSpots.push([rx + 15.6, z - 38, -1]);
    }
  }
  const poleGeo = new THREE.CylinderGeometry(0.16, 0.24, 9.6, 6);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x252a36, metalness: 0.7, roughness: 0.4 });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, poleSpots.length);
  const bulbGeo = new THREE.BoxGeometry(1.5, 0.26, 0.75);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe6b0,
    emissive: 0xffc66d,
    emissiveIntensity: preset.lampGlow
  });
  lampBulbMaterials.push(bulbMat);
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, poleSpots.length);

  poleSpots.forEach(([x, z, side], i) => {
    d.position.set(x, 4.8, z);
    d.updateMatrix();
    poles.setMatrixAt(i, d.matrix);

    d.position.set(x + side * 1.4, 9.45, z);
    d.updateMatrix();
    bulbs.setMatrixAt(i, d.matrix);
    if (colliders) {
      colliders.push({ minX: x - 0.55, maxX: x + 0.55, minZ: z - 0.55, maxZ: z + 0.55 });
    }
  });
  poles.instanceMatrix.needsUpdate = true;
  bulbs.instanceMatrix.needsUpdate = true;
  scene.add(poles, bulbs);
}
