import * as THREE from 'three';
import { applyAnimeCelShading } from './AnimeMaterials';
import { GardenTextureSet } from './textures';

export interface WildlifeSystemHandle {
  group: THREE.Group;
  triggerBloomBurst: (worldPos: THREE.Vector3, coverImageUrl?: string) => void;
  clearBloomEffect: () => void;
  update: (elapsed: number, delta: number, cameraPos: THREE.Vector3, nightFactor: number) => void;
  dispose: () => void;
}

interface ButterflyAgent {
  root: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  wingMat: THREE.MeshPhysicalMaterial;
  center: THREE.Vector3;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
  flapSpeed: number;
  prevX: number;
  prevY: number;
  prevZ: number;
}

interface BeeAgent {
  root: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  center: THREE.Vector3;
  radius: number;
  speed: number;
  phase: number;
}

interface BirdAgent {
  root: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  baseZ: number;
  baseY: number;
  speed: number;
  phase: number;
}

interface CloudCluster {
  group: THREE.Group;
  speed: number;
  startX: number;
}

export function createWildlifeAndParticles(textures: GardenTextureSet): WildlifeSystemHandle {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // 1. Animated Jewel-Toned Swallowtail & Monarch Butterflies (10 detailed butterflies)
  const butterflies: ButterflyAgent[] = [];

  // Gently cambered 3D wing card anchored along x=0 (thorax hinge)
  const wingGeo = track(new THREE.PlaneGeometry(0.24, 0.25, 4, 3));
  wingGeo.translate(0.12, 0, 0);
  const wPos = wingGeo.attributes.position;
  for (let i = 0; i < wPos.count; i++) {
    const wx = wPos.getX(i);
    const wy = wPos.getY(i);
    // Natural slight wing camber arch
    wPos.setZ(i, Math.sin((wx / 0.24) * Math.PI) * 0.018 - Math.abs(wy) * 0.04);
  }
  wingGeo.rotateX(-Math.PI / 2);
  wingGeo.computeVertexNormals();

  const thoraxGeo = track(new THREE.SphereGeometry(0.016, 8, 8));
  thoraxGeo.scale(0.85, 0.85, 1.35);
  const abdomenGeo = track(new THREE.CapsuleGeometry(0.011, 0.068, 4, 8));
  abdomenGeo.rotateX(Math.PI / 2);
  const headGeo = track(new THREE.SphereGeometry(0.014, 8, 8));
  const antennaGeo = track(new THREE.CylinderGeometry(0.0018, 0.0025, 0.055, 4));
  antennaGeo.translate(0, 0.027, 0);
  const antennaTipGeo = track(new THREE.SphereGeometry(0.004, 6, 6));

  const darkBodyMat = track(new THREE.MeshStandardMaterial({ color: '#1d1410', roughness: 0.65 }));

  const wingMaterials = textures.butterflyWingMaps.map((wingTex, idx) => {
    const sheenTints = ['#ffe0a3', '#a6e9ff', '#ffd6e8', '#d4ffea'];
    return track(
      applyAnimeCelShading(
        new THREE.MeshPhysicalMaterial({
          map: wingTex,
          alphaTest: 0.35,
          side: THREE.DoubleSide,
          roughness: 0.3,
          metalness: 0.1,
          iridescence: 0.72,
          iridescenceIOR: 1.35,
          sheen: 0.65,
          sheenColor: new THREE.Color(sheenTints[idx % sheenTints.length]),
          emissive: new THREE.Color(sheenTints[idx % sheenTints.length]),
          emissiveIntensity: 0.2,
        }),
        { shadowTint: '#6e5285', rimColor: '#fff5d4', rimStrength: 0.5, celSteps: 3.0 },
      ),
    );
  });

  const butterflyCenters: [number, number, number][] = [
    [-4.5, 2.25, 4.8],
    [4.6, 2.35, 5.2],
    [-2.8, 1.55, 1.2],
    [3.2, 1.65, -1.5],
    [-5.0, 1.85, -4.5],
    [4.4, 2.15, -7.2],
    [0.5, 1.95, 6.2],
    [-3.5, 2.25, -10.5],
    [2.6, 1.75, 2.8],
    [-1.9, 1.65, -5.2],
  ];

  butterflyCenters.forEach(([bx, by, bz], i) => {
    const bRoot = new THREE.Group();
    const wingMat = wingMaterials[i % wingMaterials.length];

    const thorax = new THREE.Mesh(thoraxGeo, darkBodyMat);
    const abdomen = new THREE.Mesh(abdomenGeo, darkBodyMat);
    abdomen.position.set(0, -0.004, -0.048);
    const head = new THREE.Mesh(headGeo, darkBodyMat);
    head.position.set(0, 0.005, 0.024);

    // Delicate curved antennae with tiny tips
    [-1, 1].forEach((side) => {
      const ant = new THREE.Mesh(antennaGeo, darkBodyMat);
      ant.position.set(side * 0.005, 0.012, 0.03);
      ant.rotation.set(0.68, 0, -side * 0.34);
      const tip = new THREE.Mesh(antennaTipGeo, darkBodyMat);
      tip.position.set(0, 0.055, 0);
      ant.add(tip);
      bRoot.add(ant);
    });

    bRoot.add(thorax, abdomen, head);

    const rightWing = new THREE.Group();
    rightWing.position.set(0.008, 0.006, 0);
    const rwMesh = new THREE.Mesh(wingGeo, wingMat);
    rightWing.add(rwMesh);
    bRoot.add(rightWing);

    const leftWing = new THREE.Group();
    leftWing.position.set(-0.008, 0.006, 0);
    const lwMesh = new THREE.Mesh(wingGeo, wingMat);
    lwMesh.scale.x = -1;
    leftWing.add(lwMesh);
    bRoot.add(leftWing);

    bRoot.scale.setScalar(1.18 + (i % 3) * 0.16);
    bRoot.position.set(bx, by, bz);
    group.add(bRoot);

    butterflies.push({
      root: bRoot,
      leftWing,
      rightWing,
      wingMat,
      center: new THREE.Vector3(bx, by, bz),
      radiusX: 1.25 + (i % 3) * 0.45,
      radiusZ: 1.15 + ((i + 1) % 3) * 0.4,
      speed: 0.52 + (i % 4) * 0.11,
      phase: i * 1.17,
      flapSpeed: 9.8 + (i % 3) * 2.1,
      prevX: bx,
      prevY: by,
      prevZ: bz,
    });
  });

  // 2. Animated Bumblebees (6 fuzzy striped bees buzzing between sunflowers & lavender)
  const bees: BeeAgent[] = [];
  const beeBodyGeo = track(new THREE.SphereGeometry(0.036, 10, 8));
  beeBodyGeo.scale(1, 0.9, 1.35);
  const beeWingGeo = track(new THREE.PlaneGeometry(0.055, 0.03));
  const beeBodyMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({ color: '#ffca2c', roughness: 0.55 }),
      { shadowTint: '#9c5924', rimColor: '#fff7ba', rimStrength: 0.4, celSteps: 3.0 },
    ),
  );
  const beeStripeMat = track(new THREE.MeshStandardMaterial({ color: '#241a14', roughness: 0.7 }));
  const beeWingMat = track(
    new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    }),
  );

  const beeCenters: [number, number, number][] = [
    [-5.2, 2.3, 5.4],
    [5.1, 2.4, 5.5],
    [-5.6, 1.4, -2.5],
    [4.6, 1.5, -1.7],
    [3.8, 2.2, -10.5],
    [-3.7, 2.2, -10.7],
  ];
  beeCenters.forEach(([x, y, z], i) => {
    const root = new THREE.Group();
    const torso = new THREE.Mesh(beeBodyGeo, beeBodyMat);
    const stripe = new THREE.Mesh(track(new THREE.CylinderGeometry(0.037, 0.037, 0.03, 8)), beeStripeMat);
    stripe.rotation.x = Math.PI / 2;
    const lw = new THREE.Mesh(beeWingGeo, beeWingMat);
    lw.position.set(-0.035, 0.03, 0);
    const rw = new THREE.Mesh(beeWingGeo, beeWingMat);
    rw.position.set(0.035, 0.03, 0);
    root.add(torso, stripe, lw, rw);
    group.add(root);

    bees.push({
      root,
      leftWing: lw,
      rightWing: rw,
      center: new THREE.Vector3(x, y, z),
      radius: 0.48 + (i % 2) * 0.22,
      speed: 1.65 + (i % 3) * 0.35,
      phase: i * 1.4,
    });
  });

  // 3. Distant Birds Gliding Across the Sunset Sky
  const birds: BirdAgent[] = [];
  const birdWingGeo = track(new THREE.PlaneGeometry(0.42, 0.12));
  birdWingGeo.translate(0.21, 0, 0);
  const birdMat = track(new THREE.MeshBasicMaterial({ color: '#473634', side: THREE.DoubleSide, transparent: true, opacity: 1 }));
  for (let i = 0; i < 6; i++) {
    const root = new THREE.Group();
    const lw = new THREE.Mesh(birdWingGeo, birdMat);
    lw.scale.x = -1;
    const rw = new THREE.Mesh(birdWingGeo, birdMat);
    root.add(lw, rw);
    const baseY = 12 + (i % 3) * 2.4;
    const baseZ = -34 - (i % 3) * 6;
    root.position.set(-28 + i * 8, baseY, baseZ);
    group.add(root);
    birds.push({
      root,
      leftWing: lw,
      rightWing: rw,
      baseY,
      baseZ,
      speed: 1.35 + (i % 2) * 0.35,
      phase: i * 1.3,
    });
  }

  // 4. Stylized Luminous Makoto Shinkai Cumulus Cloud Banks
  const clouds: CloudCluster[] = [];
  const cloudGeo = track(new THREE.SphereGeometry(2.3, 16, 12));
  const cloudMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({
        color: '#fff4ea',
        emissive: '#ffd5b8',
        emissiveIntensity: 0.28,
        roughness: 0.88,
        metalness: 0.0,
        transparent: true,
        opacity: 0.9,
        depthWrite: true,
      }),
      { shadowTint: '#a995c9', rimColor: '#fff8db', rimStrength: 0.55, celSteps: 2.5, bandSoftness: 0.12 },
    ),
  );
  for (let i = 0; i < 8; i++) {
    const cGroup = new THREE.Group();
    const puffs = 5 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(cloudGeo, cloudMat);
      const archY = Math.sin((p / Math.max(1, puffs - 1)) * Math.PI) * 1.15;
      puff.position.set((p - puffs * 0.5) * 2.1, archY, (p % 2) * 0.85);
      puff.scale.set(1.25, 0.72 + (p === Math.floor(puffs / 2) ? 0.35 : 0.1), 0.9);
      cGroup.add(puff);
    }
    const startX = -52 + i * 15;
    cGroup.position.set(startX, 17.5 + (i % 3) * 3.4, -44 - (i % 3) * 9);
    group.add(cGroup);
    clouds.push({ group: cGroup, speed: 0.36 + (i % 3) * 0.1, startX });
  }

  // 5. Floating Golden Pollen / Anime Firefly Motes
  const moteCount = 340;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSeeds = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = (Math.random() - 0.5) * 28;
    motePositions[i * 3 + 1] = 0.5 + Math.random() * 5.2;
    motePositions[i * 3 + 2] = (Math.random() - 0.5) * 30 - 2;
    moteSeeds[i] = Math.random() * Math.PI * 2;
  }
  const moteGeo = track(new THREE.BufferGeometry());
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = track(
    new THREE.PointsMaterial({
      map: textures.glowSpriteMap,
      color: '#ffe38f',
      size: 0.27,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  // 6. Floating Cherry Blossom Petals Drifting in the Air
  const petalCount = 120;
  const petalPositions = new Float32Array(petalCount * 3);
  const petalSeeds = new Float32Array(petalCount);
  for (let i = 0; i < petalCount; i++) {
    petalPositions[i * 3] = (Math.random() - 0.5) * 24;
    petalPositions[i * 3 + 1] = 0.8 + Math.random() * 6.5;
    petalPositions[i * 3 + 2] = (Math.random() - 0.5) * 26 - 1;
    petalSeeds[i] = Math.random() * Math.PI * 2;
  }
  const petalGeo = track(new THREE.BufferGeometry());
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPositions, 3));
  const petalMat = track(
    new THREE.PointsMaterial({
      map: textures.petalSpriteMap,
      color: '#ffd8e5',
      size: 0.25,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    }),
  );
  const driftingPetals = new THREE.Points(petalGeo, petalMat);
  group.add(driftingPetals);

  // 7. Active Bloom Magic Burst & Floating 3D Polaroid Card Preview
  const burstGroup = new THREE.Group();
  burstGroup.visible = false;
  group.add(burstGroup);

  const burstCount = 72;
  const burstPos = new Float32Array(burstCount * 3);
  const burstVel = new Float32Array(burstCount * 3);
  const burstGeo = track(new THREE.BufferGeometry());
  burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
  const burstMat = track(
    new THREE.PointsMaterial({
      map: textures.glowSpriteMap,
      color: '#fff1a8',
      size: 0.28,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const burstPoints = new THREE.Points(burstGeo, burstMat);
  burstGroup.add(burstPoints);

  // 3D Floating Polaroid Frame rising gently from the center of the selected flower
  const floatingCard = new THREE.Group();
  const cardPaperMat = track(
    new THREE.MeshStandardMaterial({
      color: '#fbf6ec',
      roughness: 0.72,
      metalness: 0.02,
      emissive: '#3a2b16',
      emissiveIntensity: 0.15,
    }),
  );
  const cardPaper = new THREE.Mesh(track(new THREE.BoxGeometry(0.54, 0.64, 0.02)), cardPaperMat);
  floatingCard.add(cardPaper);

  const cardPhotoMat = track(
    new THREE.MeshBasicMaterial({
      color: '#fff3da',
    }),
  );
  const cardPhoto = new THREE.Mesh(track(new THREE.PlaneGeometry(0.46, 0.42)), cardPhotoMat);
  cardPhoto.position.set(0, 0.06, 0.012);
  floatingCard.add(cardPhoto);

  const haloMat = track(
    new THREE.MeshBasicMaterial({
      color: '#ffdf88',
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const haloRing = new THREE.Mesh(track(new THREE.RingGeometry(0.28, 0.44, 32)), haloMat);
  haloRing.rotation.x = -Math.PI / 2;
  burstGroup.add(haloRing);
  burstGroup.add(floatingCard);

  const texLoader = new THREE.TextureLoader();
  let activeCoverTex: THREE.Texture | null = null;
  let burstAge = 0;
  let burstActive = false;

  const triggerBloomBurst = (worldPos: THREE.Vector3, coverImageUrl?: string) => {
    burstGroup.position.copy(worldPos);
    burstGroup.visible = true;
    burstAge = 0;
    burstActive = true;

    for (let i = 0; i < burstCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.18;
      burstPos[i * 3] = Math.cos(a) * r;
      burstPos[i * 3 + 1] = Math.random() * 0.15;
      burstPos[i * 3 + 2] = Math.sin(a) * r;

      burstVel[i * 3] = Math.cos(a) * (0.25 + Math.random() * 0.45);
      burstVel[i * 3 + 1] = 0.55 + Math.random() * 0.75;
      burstVel[i * 3 + 2] = Math.sin(a) * (0.25 + Math.random() * 0.45);
    }
    burstGeo.attributes.position.needsUpdate = true;

    floatingCard.position.set(0, 0.12, 0);
    floatingCard.scale.setScalar(0.05);

    if (coverImageUrl) {
      texLoader.load(
        coverImageUrl,
        (loaded) => {
          loaded.colorSpace = THREE.SRGBColorSpace;
          if (activeCoverTex) activeCoverTex.dispose();
          activeCoverTex = loaded;
          cardPhotoMat.map = loaded;
          cardPhotoMat.color.set('#ffffff');
          cardPhotoMat.needsUpdate = true;
        },
        undefined,
        () => {},
      );
    }
  };

  const clearBloomEffect = () => {
    burstActive = false;
    burstGroup.visible = false;
  };

  const _tempVec = new THREE.Vector3();
  const _dayCloudColor = new THREE.Color('#fff4ea');
  const _nightCloudColor = new THREE.Color('#3b4e7d');
  const _dayCloudEmissive = new THREE.Color('#ffd5b8');
  const _nightCloudEmissive = new THREE.Color('#273666');
  const _dayMoteColor = new THREE.Color('#ffe38f');
  const _nightMoteColor = new THREE.Color('#c8ff82');

  return {
    group,
    triggerBloomBurst,
    clearBloomEffect,
    update: (elapsed: number, delta: number, cameraPos: THREE.Vector3, nightFactor: number) => {
      // Smooth Day/Night Wildlife Mood Adaptation
      cloudMat.color.copy(_dayCloudColor).lerp(_nightCloudColor, nightFactor);
      cloudMat.emissive.copy(_dayCloudEmissive).lerp(_nightCloudEmissive, nightFactor);
      cloudMat.opacity = THREE.MathUtils.lerp(0.9, 0.42, nightFactor);
      birdMat.opacity = Math.max(0, 1 - nightFactor * 1.35);

      moteMat.color.copy(_dayMoteColor).lerp(_nightMoteColor, nightFactor);
      moteMat.size = THREE.MathUtils.lerp(0.27, 0.36 + Math.sin(elapsed * 2.5) * 0.04, nightFactor);
      moteMat.opacity = THREE.MathUtils.lerp(0.86, 0.98, nightFactor);

      // Butterflies figure-8 flight, aerodynamic banking & rhythmic flap+glide cadence
      for (let i = 0; i < butterflies.length; i++) {
        const b = butterflies[i];
        const t = elapsed * b.speed + b.phase;
        const nx = b.center.x + Math.sin(t) * b.radiusX;
        const nz = b.center.z + Math.sin(t * 2) * (b.radiusZ * 0.58);
        const ny = b.center.y + Math.sin(t * 2.3) * 0.28 + Math.cos(t * 1.1) * 0.1;

        _tempVec.set(nx, ny, nz);
        b.root.lookAt(_tempVec);
        // Gentle aerodynamic roll banking into turns
        const bank = Math.cos(t) * 0.22;
        b.root.rotateZ(bank);
        b.root.position.copy(_tempVec);
        b.prevX = nx;
        b.prevY = ny;
        b.prevZ = nz;

        // Realistic burst-flap + short glide cadence
        const glideEnvelope = 0.55 + 0.45 * Math.sin(elapsed * 1.4 + b.phase);
        const flap = Math.sin(elapsed * b.flapSpeed + b.phase) * (0.45 + 0.55 * glideEnvelope);
        b.leftWing.rotation.z = -flap;
        b.rightWing.rotation.z = flap;
        b.wingMat.emissiveIntensity = 0.14 + nightFactor * 0.26;
      }

      // Bees buzzing around flower heads
      for (let i = 0; i < bees.length; i++) {
        const bee = bees[i];
        const t = elapsed * bee.speed + bee.phase;
        const nx = bee.center.x + Math.cos(t) * bee.radius;
        const nz = bee.center.z + Math.sin(t * 1.3) * bee.radius;
        const ny = bee.center.y + Math.sin(t * 2.8) * 0.14;
        _tempVec.set(nx, ny, nz);
        bee.root.lookAt(_tempVec);
        bee.root.position.copy(_tempVec);
        const wFlap = Math.sin(elapsed * 36 + i) * 0.65;
        bee.leftWing.rotation.z = wFlap;
        bee.rightWing.rotation.z = -wFlap;
      }

      // Distant birds gliding across horizon
      for (let i = 0; i < birds.length; i++) {
        const bird = birds[i];
        bird.root.visible = nightFactor < 0.85;
        if (!bird.root.visible) continue;
        const span = 76;
        const x = ((elapsed * bird.speed + i * 11) % span) - span * 0.5;
        bird.root.position.set(x, bird.baseY + Math.sin(elapsed * 0.7 + bird.phase) * 0.6, bird.baseZ);
        const flap = Math.sin(elapsed * 4.2 + bird.phase) * 0.45;
        bird.leftWing.rotation.z = -flap;
        bird.rightWing.rotation.z = flap;
      }

      // Clouds slowly drifting
      for (let i = 0; i < clouds.length; i++) {
        const c = clouds[i];
        c.group.position.x += c.speed * delta;
        if (c.group.position.x > 55) {
          c.group.position.x = -55;
        }
      }

      // Floating pollen motes / night fireflies
      const mArr = moteGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        const s = moteSeeds[i];
        let y = mArr.getY(i) + delta * (0.14 + nightFactor * 0.08);
        if (y > 5.8) y = 0.5;
        mArr.setY(i, y);
        mArr.setX(i, mArr.getX(i) + Math.sin(elapsed * (0.8 + nightFactor * 0.7) + s) * delta * 0.1);
      }
      mArr.needsUpdate = true;

      // Drifting sakura petals
      const pArr = petalGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < petalCount; i++) {
        const s = petalSeeds[i];
        let y = pArr.getY(i) - delta * 0.28;
        let x = pArr.getX(i) + Math.sin(elapsed * 1.1 + s) * delta * 0.18 + delta * 0.06;
        if (y < 0.25) {
          y = 6.8;
          x = (Math.random() - 0.5) * 24;
        }
        pArr.setY(i, y);
        pArr.setX(i, x);
      }
      pArr.needsUpdate = true;

      // Active flower magic bloom burst & rising 3D Polaroid preview
      if (burstActive) {
        burstAge += delta;
        const bArr = burstGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < burstCount; i++) {
          bArr.setX(i, bArr.getX(i) + burstVel[i * 3] * delta * 0.65);
          bArr.setY(i, bArr.getY(i) + burstVel[i * 3 + 1] * delta * 0.72);
          bArr.setZ(i, bArr.getZ(i) + burstVel[i * 3 + 2] * delta * 0.65);
        }
        bArr.needsUpdate = true;
        burstMat.opacity = Math.max(0, 1 - burstAge * 0.45);

        const riseT = Math.min(1, burstAge / 0.95);
        const eased = 1 - Math.pow(1 - riseT, 3);
        floatingCard.position.y = 0.15 + eased * 0.68 + Math.sin(elapsed * 2.2) * 0.03;
        floatingCard.scale.setScalar(0.05 + eased * 0.95);
        floatingCard.lookAt(cameraPos);

        const ringScale = 0.6 + Math.min(1.8, burstAge * 1.4);
        haloRing.scale.setScalar(ringScale);
        haloMat.opacity = 0.42 + Math.sin(elapsed * 3.0) * 0.15;
      }
    },
    dispose: () => {
      if (activeCoverTex) activeCoverTex.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
