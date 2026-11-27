import * as THREE from 'three';
import { FlowerRecord, FlowerType } from '../../types/garden';
import { applyAnimeCelShading } from './AnimeMaterials';
import { GardenTextureSet } from './textures';

export interface PetalPivotHandle {
  pivot: THREE.Group;
  closedRotX: number;
  openRotX: number;
  baseRotZ?: number;
  openRotZ?: number;
}

export interface InteractiveFlowerHandle {
  record: FlowerRecord;
  root: THREE.Group;
  stemGroup: THREE.Group;
  headGroup: THREE.Group;
  petalPivots: PetalPivotHandle[];
  glowOrb: THREE.Mesh;
  glowMaterial: THREE.MeshBasicMaterial;
  hoverRing: THREE.Mesh;
  hitbox: THREE.Mesh;
  swayPhase: number;
  swaySpeed: number;
  swayAmp: number;
  openProgress: number;
  targetOpen: number;
  hoverProgress: number;
  targetHover: number;
  touchOffsetX: number;
  touchOffsetZ: number;
  touchVelX: number;
  touchVelZ: number;
  headWorldPos: THREE.Vector3;
  dayYaw: number;
  partnerYaw: number;
  defaultPitch: number;
  studioSelected: boolean;
}

// Shared procedural geometries cache so repeated flowers reuse BufferGeometries cleanly
interface SharedBotanicalGeos {
  lancePetal: THREE.ExtrudeGeometry;
  broadPetal: THREE.ExtrudeGeometry;
  cuppedRosePetal: THREE.BufferGeometry;
  tulipPetal: THREE.BufferGeometry;
  heartLeaf: THREE.ExtrudeGeometry;
  slenderLeaf: THREE.ExtrudeGeometry;
  sepalBract: THREE.ExtrudeGeometry;
  sunflowerDisc: THREE.SphereGeometry;
  pollenRing: THREE.TorusGeometry;
  domeCenter: THREE.SphereGeometry;
  hitboxSphere: THREE.SphereGeometry;
  hoverRing: THREE.RingGeometry;
  glowOrb: THREE.SphereGeometry;
  dispose: () => void;
}

function createLancePetalGeo(length: number, width: number, curveBack = 0.08): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(width * 0.65, length * 0.28, width * 0.55, length * 0.78, 0, length);
  shape.bezierCurveTo(-width * 0.55, length * 0.78, -width * 0.65, length * 0.28, 0, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.011,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 12,
  });

  // Normalize UVs onto [0..1] for crisp petal-vein bump mapping & gently arch along length
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = Math.max(0, y / length);
    pos.setZ(i, pos.getZ(i) - t * t * curveBack);
    if (uv) {
      uv.setXY(i, THREE.MathUtils.clamp((x / width) + 0.5, 0, 1), THREE.MathUtils.clamp(t, 0, 1));
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function createCuppedPetalGeo(height: number, width: number, cupDepth: number): THREE.BufferGeometry {
  const segU = 10;
  const segV = 10;
  const geo = new THREE.PlaneGeometry(width, height, segU, segV);
  geo.translate(0, height * 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const v = y / height; // 0 bottom -> 1 top
    const u = x / (width * 0.5); // -1 -> 1

    // Taper base and round the top margin gently
    const widthProfile = Math.sin(v * Math.PI * 0.88 + 0.15) * (1 - 0.15 * v * v);
    pos.setX(i, x * widthProfile);

    // Cup inward along U and curl outward delicately at tip
    const cup = (1 - u * u) * cupDepth * Math.sin(v * Math.PI);
    const tipCurl = Math.pow(v, 2.2) * (cupDepth * 0.78);
    pos.setZ(i, cup - tipCurl);
  }
  geo.computeVertexNormals();
  return geo;
}

function createHeartLeafGeo(size: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(size * 0.75, size * 0.1, size * 0.85, size * 0.65, 0, size);
  s.bezierCurveTo(-size * 0.85, size * 0.65, -size * 0.75, size * 0.1, 0, 0);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.01,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 10,
  });
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = y / size;
    pos.setZ(i, pos.getZ(i) - t * t * size * 0.25);
    if (uv) {
      uv.setXY(i, THREE.MathUtils.clamp((x / (size * 1.1)) + 0.5, 0, 1), THREE.MathUtils.clamp(t, 0, 1));
    }
  }
  geo.computeVertexNormals();
  return geo;
}

export function createSharedBotanicalGeos(): SharedBotanicalGeos {
  const lancePetal = createLancePetalGeo(0.43, 0.145, 0.065);
  const broadPetal = createLancePetalGeo(0.37, 0.245, 0.075);
  const cuppedRosePetal = createCuppedPetalGeo(0.29, 0.27, 0.088);
  const tulipPetal = createCuppedPetalGeo(0.43, 0.25, 0.115);
  const heartLeaf = createHeartLeafGeo(0.43);
  const slenderLeaf = createLancePetalGeo(0.56, 0.115, 0.15);
  const sepalBract = createLancePetalGeo(0.18, 0.065, 0.045);

  const sunflowerDisc = new THREE.SphereGeometry(0.195, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.56);
  sunflowerDisc.scale(1, 0.34, 1);
  // Map planar radial UVs so the Fibonacci seed disc texture renders razor-sharp without polar pinch
  const discPos = sunflowerDisc.attributes.position;
  const discUv = sunflowerDisc.attributes.uv;
  if (discUv) {
    for (let i = 0; i < discPos.count; i++) {
      const px = discPos.getX(i);
      const pz = discPos.getZ(i);
      discUv.setXY(i, (px / 0.40) + 0.5, (pz / 0.40) + 0.5);
    }
  }

  const pollenRing = new THREE.TorusGeometry(0.152, 0.015, 8, 32);
  const domeCenter = new THREE.SphereGeometry(0.14, 20, 14);
  domeCenter.scale(1, 0.56, 1);
  const hitboxSphere = new THREE.SphereGeometry(0.7, 10, 10);
  const hoverRing = new THREE.RingGeometry(0.36, 0.45, 36);
  hoverRing.rotateX(-Math.PI / 2);
  const glowOrb = new THREE.SphereGeometry(0.22, 16, 12);

  return {
    lancePetal,
    broadPetal,
    cuppedRosePetal,
    tulipPetal,
    heartLeaf,
    slenderLeaf,
    sepalBract,
    sunflowerDisc,
    pollenRing,
    domeCenter,
    hitboxSphere,
    hoverRing,
    glowOrb,
    dispose: () => {
      lancePetal.dispose();
      broadPetal.dispose();
      cuppedRosePetal.dispose();
      tulipPetal.dispose();
      heartLeaf.dispose();
      slenderLeaf.dispose();
      sepalBract.dispose();
      sunflowerDisc.dispose();
      pollenRing.dispose();
      domeCenter.dispose();
      hitboxSphere.dispose();
      hoverRing.dispose();
      glowOrb.dispose();
    },
  };
}

export function createFlowerMaterials(textures: GardenTextureSet) {
  const stemMat = applyAnimeCelShading(
    new THREE.MeshStandardMaterial({
      color: '#487a2f',
      roughness: 0.7,
      metalness: 0.02,
    }),
    { shadowTint: '#2f5446', rimColor: '#e7ffaa', rimStrength: 0.32, celSteps: 3.0 },
  );

  const leafMat = applyAnimeCelShading(
    new THREE.MeshStandardMaterial({
      map: textures.leafVeinMap,
      color: '#a8cf7f',
      roughness: 0.52,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
    { shadowTint: '#3b6154', rimColor: '#eeffb5', rimStrength: 0.38, celSteps: 3.0 },
  );

  const sepalMat = applyAnimeCelShading(
    new THREE.MeshStandardMaterial({
      color: '#41712a',
      roughness: 0.62,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
    { shadowTint: '#325247', rimColor: '#e2ffa8', rimStrength: 0.3, celSteps: 3.0 },
  );

  const silverLeafMat = applyAnimeCelShading(
    new THREE.MeshStandardMaterial({
      map: textures.leafVeinMap,
      color: '#a6c0a4',
      roughness: 0.65,
      side: THREE.DoubleSide,
    }),
    { shadowTint: '#556c78', rimColor: '#f0fff4', rimStrength: 0.35, celSteps: 3.0 },
  );

  const darkBarkMat = applyAnimeCelShading(
    new THREE.MeshStandardMaterial({
      map: textures.barkMap,
      color: '#7d573f',
      roughness: 0.84,
      metalness: 0.02,
    }),
    { shadowTint: '#4f384d', rimColor: '#ffe0b5', rimStrength: 0.25, celSteps: 3.0 },
  );

  const sunflowerDiscMat = applyAnimeCelShading(
    new THREE.MeshStandardMaterial({
      map: textures.sunflowerDiscMap,
      bumpMap: textures.sunflowerDiscMap,
      bumpScale: 0.025,
      roughness: 0.86,
      metalness: 0.0,
    }),
    { shadowTint: '#59333a', rimColor: '#ffe694', rimStrength: 0.3, celSteps: 3.0 },
  );

  const pollenGoldMat = applyAnimeCelShading(
    new THREE.MeshStandardMaterial({
      color: '#ffd94a',
      emissive: '#593600',
      emissiveIntensity: 0.24,
      roughness: 0.56,
    }),
    { shadowTint: '#9c5a2c', rimColor: '#fff8c4', rimStrength: 0.48, celSteps: 3.0 },
  );

  const rustAntherMat = applyAnimeCelShading(
    new THREE.MeshStandardMaterial({
      color: '#c25b21',
      roughness: 0.68,
    }),
    { shadowTint: '#6e323d', rimColor: '#ffd4a3', rimStrength: 0.35, celSteps: 3.0 },
  );

  const deepThroatMat = new THREE.MeshStandardMaterial({
    color: '#4e0a15',
    roughness: 0.65,
  });

  const sunflowerPetalMat = applyAnimeCelShading(
    new THREE.MeshPhysicalMaterial({
      color: '#ffcf2c',
      bumpMap: textures.petalVeinMap,
      bumpScale: 0.014,
      emissive: '#452600',
      emissiveIntensity: 0.18,
      roughness: 0.42,
      metalness: 0.02,
      sheen: 0.45,
      sheenColor: new THREE.Color('#fff7b2'),
      side: THREE.DoubleSide,
    }),
    { shadowTint: '#b85b28', rimColor: '#fff9bf', rimStrength: 0.5, celSteps: 3.0 },
  );

  const sunflowerInnerPetalMat = applyAnimeCelShading(
    new THREE.MeshPhysicalMaterial({
      color: '#f5a51a',
      bumpMap: textures.petalVeinMap,
      bumpScale: 0.012,
      emissive: '#3b1c00',
      emissiveIntensity: 0.16,
      roughness: 0.45,
      sheen: 0.38,
      side: THREE.DoubleSide,
    }),
    { shadowTint: '#9e4728', rimColor: '#ffefad', rimStrength: 0.45, celSteps: 3.0 },
  );

  const redRoseMat = applyAnimeCelShading(
    new THREE.MeshPhysicalMaterial({
      color: '#d41c38',
      bumpMap: textures.petalVeinMap,
      bumpScale: 0.014,
      emissive: '#38040c',
      emissiveIntensity: 0.22,
      roughness: 0.38,
      sheen: 0.72,
      sheenRoughness: 0.4,
      sheenColor: new THREE.Color('#ff96aa'),
      side: THREE.DoubleSide,
    }),
    { shadowTint: '#69153c', rimColor: '#ffd1dc', rimStrength: 0.5, celSteps: 3.0 },
  );

  const pinkRoseMat = applyAnimeCelShading(
    new THREE.MeshPhysicalMaterial({
      color: '#ffa3bc',
      bumpMap: textures.petalVeinMap,
      bumpScale: 0.014,
      emissive: '#3a0e1d',
      emissiveIntensity: 0.18,
      roughness: 0.36,
      sheen: 0.68,
      sheenColor: new THREE.Color('#ffedf3'),
      side: THREE.DoubleSide,
    }),
    { shadowTint: '#9e4d7b', rimColor: '#fff2f7', rimStrength: 0.48, celSteps: 3.0 },
  );

  const tulipMat = applyAnimeCelShading(
    new THREE.MeshPhysicalMaterial({
      color: '#f86670',
      bumpMap: textures.petalVeinMap,
      bumpScale: 0.01,
      emissive: '#330b0f',
      emissiveIntensity: 0.18,
      roughness: 0.26,
      clearcoat: 0.35,
      clearcoatRoughness: 0.3,
      side: THREE.DoubleSide,
    }),
    { shadowTint: '#96375a', rimColor: '#ffe8ec', rimStrength: 0.46, celSteps: 3.0 },
  );

  const daisyPetalMat = applyAnimeCelShading(
    new THREE.MeshPhysicalMaterial({
      color: '#fffef9',
      bumpMap: textures.petalVeinMap,
      bumpScale: 0.01,
      emissive: '#221f18',
      emissiveIntensity: 0.14,
      roughness: 0.38,
      sheen: 0.35,
      sheenColor: new THREE.Color('#ffffff'),
      side: THREE.DoubleSide,
    }),
    { shadowTint: '#8e96bd', rimColor: '#ffffff', rimStrength: 0.45, celSteps: 3.0 },
  );

  const yellowCenterMat = applyAnimeCelShading(
    new THREE.MeshStandardMaterial({
      color: '#f9be2e',
      bumpMap: textures.sunflowerDiscMap,
      bumpScale: 0.018,
      roughness: 0.68,
    }),
    { shadowTint: '#a65e24', rimColor: '#fff4ad', rimStrength: 0.4, celSteps: 3.0 },
  );

  const lavenderMat = applyAnimeCelShading(
    new THREE.MeshStandardMaterial({
      color: '#9975e2',
      emissive: '#2a1854',
      emissiveIntensity: 0.22,
      roughness: 0.58,
    }),
    { shadowTint: '#4f3880', rimColor: '#ebd9ff', rimStrength: 0.46, celSteps: 3.0 },
  );

  const cherryMat = applyAnimeCelShading(
    new THREE.MeshPhysicalMaterial({
      color: '#ffdbe8',
      bumpMap: textures.petalVeinMap,
      bumpScale: 0.01,
      emissive: '#421725',
      emissiveIntensity: 0.2,
      roughness: 0.32,
      sheen: 0.55,
      sheenColor: new THREE.Color('#ffffff'),
      side: THREE.DoubleSide,
    }),
    { shadowTint: '#ab6a92', rimColor: '#fff5fa', rimStrength: 0.5, celSteps: 3.0 },
  );

  const hibiscusMat = applyAnimeCelShading(
    new THREE.MeshPhysicalMaterial({
      color: '#f24636',
      bumpMap: textures.petalVeinMap,
      bumpScale: 0.016,
      emissive: '#400c06',
      emissiveIntensity: 0.2,
      roughness: 0.35,
      sheen: 0.6,
      sheenColor: new THREE.Color('#ffb89e'),
      side: THREE.DoubleSide,
    }),
    { shadowTint: '#8f253a', rimColor: '#ffd9cc', rimStrength: 0.48, celSteps: 3.0 },
  );

  const marigoldMat = applyAnimeCelShading(
    new THREE.MeshStandardMaterial({
      color: '#fc8f1c',
      bumpMap: textures.petalVeinMap,
      bumpScale: 0.015,
      emissive: '#421b00',
      emissiveIntensity: 0.2,
      roughness: 0.48,
      side: THREE.DoubleSide,
    }),
    { shadowTint: '#a64324', rimColor: '#ffe3a3', rimStrength: 0.48, celSteps: 3.0 },
  );

  const whiteLilyMat = applyAnimeCelShading(
    new THREE.MeshPhysicalMaterial({
      color: '#fffef9',
      bumpMap: textures.petalVeinMap,
      bumpScale: 0.013,
      emissive: '#2e2718',
      emissiveIntensity: 0.16,
      roughness: 0.3,
      sheen: 0.5,
      sheenColor: new THREE.Color('#fff5d8'),
      side: THREE.DoubleSide,
    }),
    { shadowTint: '#8990ba', rimColor: '#fffbe6', rimStrength: 0.46, celSteps: 3.0 },
  );

  const hoverRingMat = new THREE.MeshBasicMaterial({
    color: '#ffdf85',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const allMaterials = [
    stemMat,
    leafMat,
    sepalMat,
    silverLeafMat,
    darkBarkMat,
    sunflowerDiscMat,
    pollenGoldMat,
    rustAntherMat,
    deepThroatMat,
    sunflowerPetalMat,
    sunflowerInnerPetalMat,
    redRoseMat,
    pinkRoseMat,
    tulipMat,
    daisyPetalMat,
    yellowCenterMat,
    lavenderMat,
    cherryMat,
    hibiscusMat,
    marigoldMat,
    whiteLilyMat,
    hoverRingMat,
  ];

  return {
    stemMat,
    leafMat,
    sepalMat,
    silverLeafMat,
    darkBarkMat,
    sunflowerDiscMat,
    pollenGoldMat,
    rustAntherMat,
    deepThroatMat,
    sunflowerPetalMat,
    sunflowerInnerPetalMat,
    redRoseMat,
    pinkRoseMat,
    tulipMat,
    daisyPetalMat,
    yellowCenterMat,
    lavenderMat,
    cherryMat,
    hibiscusMat,
    marigoldMat,
    whiteLilyMat,
    hoverRingMat,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
    },
  };
}

export type FlowerMaterialSet = ReturnType<typeof createFlowerMaterials>;

function buildStemAndLeaves(
  height: number,
  thickness: number,
  leafCount: number,
  geos: SharedBotanicalGeos,
  mats: FlowerMaterialSet,
  useDarkBark = false,
): { stemGroup: THREE.Group; topPos: THREE.Vector3 } {
  const stemGroup = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.035, height * 0.35, -0.025),
    new THREE.Vector3(-0.025, height * 0.72, 0.025),
    new THREE.Vector3(0, height, 0),
  ]);
  const stemGeo = new THREE.TubeGeometry(curve, 12, thickness, 8, false);
  const stemMesh = new THREE.Mesh(stemGeo, useDarkBark ? mats.darkBarkMat : mats.stemMat);
  stemMesh.castShadow = true;
  stemMesh.receiveShadow = true;
  stemGroup.add(stemMesh);

  for (let i = 0; i < leafCount; i++) {
    const t = 0.22 + (i / Math.max(1, leafCount)) * 0.52;
    const p = curve.getPoint(t);
    const leaf = new THREE.Mesh(geos.heartLeaf, mats.leafMat);
    leaf.position.copy(p);
    leaf.rotation.y = i * 2.28 + 0.4;
    leaf.rotation.x = 0.9;
    const lScale = 0.78 + (1 - t) * 0.55;
    leaf.scale.setScalar(lScale * (height / 1.38));
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    stemGroup.add(leaf);
  }

  return { stemGroup, topPos: new THREE.Vector3(0, height, 0) };
}

function addCalyxSepals(
  parent: THREE.Group,
  count: number,
  radius: number,
  tiltX: number,
  scale: number,
  yOffset: number,
  geos: SharedBotanicalGeos,
  mats: FlowerMaterialSet,
) {
  for (let i = 0; i < count; i++) {
    const yaw = new THREE.Group();
    yaw.rotation.y = (i / count) * Math.PI * 2 + 0.25;
    const sepal = new THREE.Mesh(geos.sepalBract, mats.sepalMat);
    sepal.position.set(0, yOffset, radius);
    sepal.rotation.x = tiltX;
    sepal.scale.setScalar(scale);
    yaw.add(sepal);
    parent.add(yaw);
  }
}

export function buildFlowerInstance(
  record: FlowerRecord,
  geos: SharedBotanicalGeos,
  mats: FlowerMaterialSet,
  groundY: number,
): InteractiveFlowerHandle {
  const root = new THREE.Group();
  root.position.set(record.positionX, groundY + record.positionY, record.positionZ);
  root.rotation.y = record.rotationY ?? 0;
  const type: FlowerType = record.flowerType;
  const baseScale = record.scale || 1.0;
  root.scale.setScalar(type === 'sunflower' ? baseScale * 0.8 : baseScale);

  const petalPivots: PetalPivotHandle[] = [];

  // Determine botanical height by species
  const heightBySpecies: Record<FlowerType, number> = {
    sunflower: 1.36,
    red_rose: 1.02,
    pink_rose: 0.98,
    tulip: 0.9,
    daisy: 0.78,
    lavender: 0.96,
    cherry_blossom: 1.42,
    hibiscus: 1.1,
    marigold: 0.84,
    white_lily: 1.2,
  };
  const stemHeight = heightBySpecies[type] ?? 1.05;
  const stemThickness = type === 'sunflower' ? 0.031 : type === 'cherry_blossom' ? 0.044 : 0.025;
  const leafCount = type === 'sunflower' ? 4 : type === 'lavender' ? 5 : 3;

  const { stemGroup, topPos } = buildStemAndLeaves(
    stemHeight,
    stemThickness,
    leafCount,
    geos,
    mats,
    type === 'cherry_blossom',
  );
  root.add(stemGroup);

  const headGroup = new THREE.Group();
  headGroup.rotation.order = 'YXZ';
  headGroup.position.copy(topPos);
  stemGroup.add(headGroup);

  let defaultPitch = 0.14;
  let dayYaw = ((record.positionX + record.positionZ) * 1.7) % (Math.PI * 2);

  if (type === 'sunflower') {
    defaultPitch = -0.38;
    dayYaw = Math.atan2(0.42, -0.86); // Default solar facing azimuth
  }
  headGroup.rotation.x = defaultPitch;
  headGroup.rotation.y = dayYaw;

  // Build species-specific high-detail blossom head
  if (type === 'sunflower') {
    // Involucre green calyx receptacle & 10 overlapping pointed green bracts behind the head
    const calyx = new THREE.Mesh(geos.domeCenter, mats.sepalMat);
    calyx.scale.set(1.22, -0.58, 1.22);
    calyx.position.set(0, 0, -0.015);
    calyx.rotation.x = Math.PI * 0.5;
    headGroup.add(calyx);

    for (let s = 0; s < 10; s++) {
      const bRing = new THREE.Group();
      bRing.rotation.z = (s / 10) * Math.PI * 2;
      const bract = new THREE.Mesh(geos.sepalBract, mats.sepalMat);
      bract.position.set(0, 0.145, -0.028);
      bract.rotation.x = -0.75;
      bract.scale.set(0.88, 0.78, 1);
      bRing.add(bract);
      headGroup.add(bRing);
    }

    // Crisp planar-UV Fibonacci seed disc + golden pollen-stamen halo ring
    const disc = new THREE.Mesh(geos.sunflowerDisc, mats.sunflowerDiscMat);
    disc.rotation.x = Math.PI * 0.5;
    disc.castShadow = true;
    headGroup.add(disc);

    const pollenHalo = new THREE.Mesh(geos.pollenRing, mats.pollenGoldMat);
    pollenHalo.position.z = 0.022;
    headGroup.add(pollenHalo);

    // Three lush staggered rings of veined golden-amber ray petals (44 petals total)
    const outerCount = 18;
    for (let i = 0; i < outerCount; i++) {
      const ring = new THREE.Group();
      ring.rotation.z = (i / outerCount) * Math.PI * 2;
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.162, 0.006);
      const petal = new THREE.Mesh(geos.lancePetal, mats.sunflowerPetalMat);
      petal.scale.set(0.72, 0.76, 1);
      petal.castShadow = true;
      pivot.add(petal);
      ring.add(pivot);
      headGroup.add(ring);
      pivot.rotation.x = -0.24;
      petalPivots.push({ pivot, closedRotX: -0.24, openRotX: -0.82 });
    }

    const midCount = 14;
    for (let i = 0; i < midCount; i++) {
      const ring = new THREE.Group();
      ring.rotation.z = ((i + 0.5) / midCount) * Math.PI * 2;
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.152, 0.022);
      const petal = new THREE.Mesh(geos.lancePetal, mats.sunflowerInnerPetalMat);
      petal.scale.set(0.61, 0.63, 1);
      pivot.add(petal);
      ring.add(pivot);
      headGroup.add(ring);
      pivot.rotation.x = -0.08;
      petalPivots.push({ pivot, closedRotX: -0.08, openRotX: -0.62 });
    }

    const innerCount = 12;
    for (let i = 0; i < innerCount; i++) {
      const ring = new THREE.Group();
      ring.rotation.z = ((i + 0.25) / innerCount) * Math.PI * 2;
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.142, 0.032);
      const petal = new THREE.Mesh(geos.lancePetal, mats.sunflowerPetalMat);
      petal.scale.set(0.46, 0.44, 1);
      pivot.add(petal);
      ring.add(pivot);
      headGroup.add(ring);
      pivot.rotation.x = 0.08;
      petalPivots.push({ pivot, closedRotX: 0.08, openRotX: -0.38 });
    }
  } else if (type === 'red_rose' || type === 'pink_rose') {
    const roseMat = type === 'red_rose' ? mats.redRoseMat : mats.pinkRoseMat;
    addCalyxSepals(headGroup, 5, 0.06, 1.35, 1.05, -0.015, geos, mats);

    const budCore = new THREE.Mesh(geos.domeCenter, roseMat);
    budCore.scale.set(0.62, 1.25, 0.62);
    budCore.position.y = 0.09;
    headGroup.add(budCore);

    // 4 concentric spiral whorls of veined velvet cupped petals (22 petals)
    const rings = [
      { count: 4, radius: 0.035, y: 0.055, scale: 0.62, closedX: 0.1, openX: 0.56 },
      { count: 5, radius: 0.062, y: 0.038, scale: 0.78, closedX: 0.24, openX: 0.82 },
      { count: 6, radius: 0.094, y: 0.02, scale: 0.94, closedX: 0.42, openX: 1.08 },
      { count: 7, radius: 0.125, y: 0.0, scale: 1.08, closedX: 0.58, openX: 1.32 },
    ];
    rings.forEach((r, rIdx) => {
      for (let i = 0; i < r.count; i++) {
        const yaw = new THREE.Group();
        yaw.rotation.y = (i / r.count) * Math.PI * 2 + rIdx * 0.52;
        const pivot = new THREE.Group();
        pivot.position.set(0, r.y, r.radius);
        const petal = new THREE.Mesh(geos.cuppedRosePetal, roseMat);
        petal.scale.setScalar(r.scale);
        petal.castShadow = true;
        pivot.add(petal);
        yaw.add(pivot);
        headGroup.add(yaw);
        pivot.rotation.x = r.closedX;
        petalPivots.push({ pivot, closedRotX: r.closedX, openRotX: r.openX });
      }
    });
  } else if (type === 'tulip') {
    for (let i = 0; i < 2; i++) {
      const leaf = new THREE.Mesh(geos.slenderLeaf, mats.leafMat);
      leaf.position.set(0, 0.05, 0);
      leaf.rotation.y = i * Math.PI + 0.5;
      leaf.rotation.x = 0.25;
      leaf.scale.set(1.25, 1.38, 1);
      stemGroup.add(leaf);
    }

    // Dark nectar throat + 3 golden stamens inside cup
    const throat = new THREE.Mesh(geos.domeCenter, mats.deepThroatMat);
    throat.scale.set(0.48, 0.4, 0.48);
    throat.position.y = 0.03;
    headGroup.add(throat);

    for (let s = 0; s < 3; s++) {
      const a = (s / 3) * Math.PI * 2;
      const fil = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.16, 5), mats.stemMat);
      fil.position.set(Math.cos(a) * 0.025, 0.1, Math.sin(a) * 0.025);
      const anther = new THREE.Mesh(geos.domeCenter, mats.pollenGoldMat);
      anther.scale.set(0.16, 0.24, 0.12);
      anther.position.set(Math.cos(a) * 0.028, 0.19, Math.sin(a) * 0.028);
      headGroup.add(fil, anther);
    }

    for (let i = 0; i < 6; i++) {
      const yaw = new THREE.Group();
      yaw.rotation.y = (i / 6) * Math.PI * 2;
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.0, i % 2 === 0 ? 0.068 : 0.048);
      const petal = new THREE.Mesh(geos.tulipPetal, mats.tulipMat);
      petal.scale.set(0.98, 0.98, 1);
      petal.castShadow = true;
      pivot.add(petal);
      yaw.add(pivot);
      headGroup.add(yaw);
      const closedX = i % 2 === 0 ? 0.18 : 0.09;
      pivot.rotation.x = closedX;
      petalPivots.push({ pivot, closedRotX: closedX, openRotX: 0.98 });
    }
  } else if (type === 'daisy') {
    addCalyxSepals(headGroup, 8, 0.09, 1.45, 0.85, -0.02, geos, mats);
    const disc = new THREE.Mesh(geos.domeCenter, mats.yellowCenterMat);
    disc.scale.set(1.12, 0.95, 1.12);
    headGroup.add(disc);

    const count = 22;
    for (let i = 0; i < count; i++) {
      const yaw = new THREE.Group();
      yaw.rotation.y = (i / count) * Math.PI * 2;
      const pivot = new THREE.Group();
      pivot.position.set(0, i % 2 === 0 ? 0.022 : 0.012, 0.115);
      const petal = new THREE.Mesh(geos.lancePetal, mats.daisyPetalMat);
      petal.scale.set(0.54, 0.82, 1);
      petal.castShadow = true;
      pivot.add(petal);
      yaw.add(pivot);
      headGroup.add(yaw);
      const cx = i % 2 === 0 ? 1.24 : 1.32;
      pivot.rotation.x = cx;
      petalPivots.push({ pivot, closedRotX: cx, openRotX: 1.66 });
    }
  } else if (type === 'lavender') {
    // Silvery-sage basal narrow leaves
    for (let b = 0; b < 6; b++) {
      const bl = new THREE.Mesh(geos.slenderLeaf, mats.silverLeafMat);
      bl.position.set(0, -stemHeight + 0.08, 0);
      bl.rotation.y = (b / 6) * Math.PI * 2;
      bl.rotation.x = 0.55;
      bl.scale.set(0.7, 0.6, 1);
      stemGroup.add(bl);
    }

    // 7 lush purple flower spikes clustered organically
    for (let s = 0; s < 7; s++) {
      const spikeGroup = new THREE.Group();
      const angle = (s / 6) * Math.PI * 2;
      const radius = s === 0 ? 0 : 0.095;
      spikeGroup.position.set(Math.cos(angle) * radius, -0.26 + (s % 2) * 0.07, Math.sin(angle) * radius);
      spikeGroup.rotation.z = Math.cos(angle) * 0.15;
      spikeGroup.rotation.x = Math.sin(angle) * 0.15;

      const subStem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.01, 0.014, 0.48, 5),
        mats.stemMat,
      );
      subStem.position.y = 0.24;
      spikeGroup.add(subStem);

      for (let tier = 0; tier < 7; tier++) {
        const budPivot = new THREE.Group();
        budPivot.position.y = 0.15 + tier * 0.052;
        const whorlCount = 5;
        for (let w = 0; w < whorlCount; w++) {
          const floret = new THREE.Mesh(geos.domeCenter, mats.lavenderMat);
          const a = (w / whorlCount) * Math.PI * 2 + tier * 0.6;
          floret.position.set(Math.cos(a) * 0.032, 0, Math.sin(a) * 0.032);
          floret.scale.set(0.24, 0.42, 0.24);
          budPivot.add(floret);
        }
        spikeGroup.add(budPivot);
        petalPivots.push({ pivot: budPivot, closedRotX: 0, openRotX: 0.24 });
      }
      headGroup.add(spikeGroup);
    }
  } else if (type === 'cherry_blossom') {
    const offsets = [
      new THREE.Vector3(0, 0.08, 0),
      new THREE.Vector3(-0.2, -0.06, 0.13),
      new THREE.Vector3(0.22, -0.12, -0.08),
      new THREE.Vector3(0.05, -0.23, 0.18),
      new THREE.Vector3(-0.14, -0.22, -0.14),
    ];
    offsets.forEach((off, bIdx) => {
      const blossom = new THREE.Group();
      blossom.position.copy(off);
      blossom.rotation.set(0.22 * bIdx, bIdx * 1.15, 0.14);
      const center = new THREE.Mesh(geos.domeCenter, mats.deepThroatMat);
      center.scale.set(0.38, 0.42, 0.38);
      blossom.add(center);

      // 8 slender golden stamens per sakura flower
      for (let st = 0; st < 8; st++) {
        const sa = (st / 8) * Math.PI * 2;
        const fil = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, 0.09, 4), mats.cherryMat);
        fil.position.set(Math.cos(sa) * 0.032, 0.045, Math.sin(sa) * 0.032);
        fil.rotation.z = -Math.cos(sa) * 0.42;
        fil.rotation.x = Math.sin(sa) * 0.42;
        const tip = new THREE.Mesh(geos.domeCenter, mats.pollenGoldMat);
        tip.scale.set(0.09, 0.09, 0.09);
        tip.position.set(Math.cos(sa) * 0.05, 0.088, Math.sin(sa) * 0.05);
        blossom.add(fil, tip);
      }

      for (let p = 0; p < 5; p++) {
        const yaw = new THREE.Group();
        yaw.rotation.y = (p / 5) * Math.PI * 2;
        const pivot = new THREE.Group();
        pivot.position.set(0, 0, 0.045);
        const petal = new THREE.Mesh(geos.broadPetal, mats.cherryMat);
        petal.scale.set(0.64, 0.64, 1);
        petal.castShadow = true;
        pivot.add(petal);
        yaw.add(pivot);
        blossom.add(yaw);
        pivot.rotation.x = 0.85;
        petalPivots.push({ pivot, closedRotX: 0.85, openRotX: 1.5 });
      }
      headGroup.add(blossom);
    });
  } else if (type === 'hibiscus') {
    addCalyxSepals(headGroup, 5, 0.07, 1.32, 1.0, -0.02, geos, mats);
    const throat = new THREE.Mesh(geos.domeCenter, mats.deepThroatMat);
    throat.scale.set(0.7, 0.4, 0.7);
    throat.position.y = 0.025;
    headGroup.add(throat);

    // Prominent arching stamen column studded with 10 golden anthers
    const stamen = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.022, 0.36, 7),
      mats.hibiscusMat,
    );
    stamen.position.y = 0.18;
    headGroup.add(stamen);
    for (let a = 0; a < 10; a++) {
      const ang = a * 1.9;
      const yPos = 0.2 + a * 0.014;
      const anther = new THREE.Mesh(geos.domeCenter, mats.pollenGoldMat);
      anther.scale.set(0.14, 0.14, 0.14);
      anther.position.set(Math.cos(ang) * 0.026, yPos, Math.sin(ang) * 0.026);
      headGroup.add(anther);
    }
    const tip = new THREE.Mesh(geos.domeCenter, mats.deepThroatMat);
    tip.scale.set(0.26, 0.32, 0.26);
    tip.position.y = 0.36;
    headGroup.add(tip);

    for (let i = 0; i < 5; i++) {
      const yaw = new THREE.Group();
      yaw.rotation.y = (i / 5) * Math.PI * 2;
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.01, 0.05);
      const petal = new THREE.Mesh(geos.broadPetal, mats.hibiscusMat);
      petal.scale.set(1.22, 1.08, 1);
      petal.castShadow = true;
      pivot.add(petal);
      yaw.add(pivot);
      headGroup.add(yaw);
      pivot.rotation.x = 0.92;
      petalPivots.push({ pivot, closedRotX: 0.92, openRotX: 1.54 });
    }
  } else if (type === 'marigold') {
    addCalyxSepals(headGroup, 6, 0.08, 1.25, 0.95, -0.02, geos, mats);
    const core = new THREE.Mesh(geos.domeCenter, mats.marigoldMat);
    core.scale.set(0.88, 1.15, 0.88);
    core.position.y = 0.08;
    headGroup.add(core);

    const tiers = [
      { count: 8, r: 0.04, y: 0.09, s: 0.54, cx: 0.32, ox: 0.84 },
      { count: 12, r: 0.075, y: 0.05, s: 0.7, cx: 0.62, ox: 1.16 },
      { count: 14, r: 0.105, y: 0.01, s: 0.8, cx: 0.94, ox: 1.5 },
    ];
    tiers.forEach((tier, tIdx) => {
      for (let i = 0; i < tier.count; i++) {
        const yaw = new THREE.Group();
        yaw.rotation.y = (i / tier.count) * Math.PI * 2 + tIdx * 0.4;
        const pivot = new THREE.Group();
        pivot.position.set(0, tier.y, tier.r);
        const petal = new THREE.Mesh(geos.broadPetal, mats.marigoldMat);
        petal.scale.set(tier.s, tier.s * 0.95, 1);
        petal.castShadow = true;
        pivot.add(petal);
        yaw.add(pivot);
        headGroup.add(yaw);
        pivot.rotation.x = tier.cx;
        petalPivots.push({ pivot, closedRotX: tier.cx, openRotX: tier.ox });
      }
    });
  } else {
    // White Lily — 6 broad recurved ivory petals + 6 curved stamens with rust-gold anthers + central pistil
    addCalyxSepals(headGroup, 3, 0.05, 1.2, 0.9, -0.02, geos, mats);
    const pistil = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.01, 0.28, 6), mats.stemMat);
    pistil.position.y = 0.14;
    headGroup.add(pistil);
    const stigma = new THREE.Mesh(geos.domeCenter, mats.sepalMat);
    stigma.scale.set(0.2, 0.18, 0.2);
    stigma.position.y = 0.29;
    headGroup.add(stigma);

    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2;
      const filament = new THREE.Mesh(
        new THREE.CylinderGeometry(0.005, 0.006, 0.25, 5),
        mats.leafMat,
      );
      filament.position.set(Math.cos(a) * 0.055, 0.125, Math.sin(a) * 0.055);
      filament.rotation.z = -Math.cos(a) * 0.28;
      filament.rotation.x = Math.sin(a) * 0.28;
      headGroup.add(filament);

      const anther = new THREE.Mesh(geos.domeCenter, mats.rustAntherMat);
      anther.scale.set(0.22, 0.11, 0.09);
      anther.position.set(Math.cos(a) * 0.09, 0.25, Math.sin(a) * 0.09);
      anther.rotation.y = -a;
      headGroup.add(anther);
    }

    for (let i = 0; i < 6; i++) {
      const yaw = new THREE.Group();
      yaw.rotation.y = (i / 6) * Math.PI * 2;
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.01, 0.04);
      const petal = new THREE.Mesh(geos.lancePetal, mats.whiteLilyMat);
      petal.scale.set(1.26, 1.15, 1);
      petal.castShadow = true;
      pivot.add(petal);
      yaw.add(pivot);
      headGroup.add(yaw);
      const closedX = i % 2 === 0 ? 0.68 : 0.56;
      pivot.rotation.x = closedX;
      petalPivots.push({ pivot, closedRotX: closedX, openRotX: 1.4 });
    }
  }

  // Magical inner glow orb (appears softly on hover and brightens on bloom open)
  const glowMat = new THREE.MeshBasicMaterial({
    color: '#ffe594',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glowOrb = new THREE.Mesh(geos.glowOrb, glowMat);
  glowOrb.position.set(0, 0.08, 0);
  headGroup.add(glowOrb);

  // Subtle ground hover ring (never pulsing, fades smoothly on pointer hover)
  const hoverRingMat = mats.hoverRingMat.clone();
  const hoverRing = new THREE.Mesh(geos.hoverRing, hoverRingMat);
  hoverRing.position.set(0, 0.03, 0);
  root.add(hoverRing);

  // Simplified collision proxy hitbox on Layer 1 for zero-lag raycasting
  const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitbox = new THREE.Mesh(geos.hitboxSphere, hitboxMat);
  hitbox.position.set(0, stemHeight * 0.78, 0);
  hitbox.layers.set(1);
  hitbox.userData.flowerId = record.id;
  root.add(hitbox);

  return {
    record,
    root,
    stemGroup,
    headGroup,
    petalPivots,
    glowOrb,
    glowMaterial: glowMat,
    hoverRing,
    hitbox,
    swayPhase: Math.abs(record.positionX * 0.73 + record.positionZ * 0.51) % (Math.PI * 2),
    swaySpeed: 1.15 + (Math.abs(record.positionX) % 0.55),
    swayAmp: type === 'sunflower' ? 0.038 : 0.055,
    openProgress: 0,
    targetOpen: 0,
    hoverProgress: 0,
    targetHover: 0,
    touchOffsetX: 0,
    touchOffsetZ: 0,
    touchVelX: 0,
    touchVelZ: 0,
    headWorldPos: new THREE.Vector3(record.positionX, groundY + stemHeight, record.positionZ),
    dayYaw,
    partnerYaw: dayYaw,
    defaultPitch,
    studioSelected: false,
  };
}
