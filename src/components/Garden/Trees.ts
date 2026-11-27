import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { applyAnimeCelShading } from './AnimeMaterials';
import { groundHeightAt } from './gardenMath';
import { GardenTextureSet } from './textures';

export interface TreesHandle {
  group: THREE.Group;
  update: (elapsed: number) => void;
  dispose: () => void;
}

interface BranchAnimNode {
  pivot: THREE.Group;
  restRotX: number;
  restRotY: number;
  restRotZ: number;
  phase: number;
  speed: number;
  swayAmp: number;
}

interface TreeAnimNode {
  group: THREE.Group;
  baseRotY: number;
  phase: number;
  worldX: number;
  worldZ: number;
  branches: BranchAnimNode[];
}

interface FallingLeafState {
  originX: number;
  originY: number;
  originZ: number;
  x: number;
  y: number;
  z: number;
  fallSpeed: number;
  swirlRadius: number;
  phase: number;
  spinSpeed: number;
  scale: number;
}

// Pre-allocated scratch helpers for zero-GC per-frame updates
const _leafDummy = new THREE.Object3D();
const _tmpVec = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _cardDir = new THREE.Vector3();
const _tintColor = new THREE.Color();

// Deterministic seeded PRNG so tree silhouettes stay art-directed across reloads
function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Creates a tapered, organically curved wooden branch or trunk geometry along a 3D spline,
 * optionally flaring out at the base like a real root collar.
 */
function createTaperedBranchGeo(
  points: THREE.Vector3[],
  tubularSegments: number,
  radialSegments: number,
  radiusStart: number,
  radiusEnd: number,
  rootFlare = 0,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, 1.0, radialSegments, false);
  const pos = geo.attributes.position;
  const ringStride = radialSegments + 1;

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, _tmpVec);

    // Linear taper + smooth exponential root-collar flare near base
    const flare = rootFlare > 0 ? rootFlare * Math.pow(Math.max(0, 1 - t * 3.8), 2.1) : 0;
    const baseRadius = THREE.MathUtils.lerp(radiusStart, radiusEnd, Math.pow(t, 0.88)) + flare;

    for (let j = 0; j <= radialSegments; j++) {
      const idx = i * ringStride + j;
      const vx = pos.getX(idx) - _tmpVec.x;
      const vy = pos.getY(idx) - _tmpVec.y;
      const vz = pos.getZ(idx) - _tmpVec.z;

      // Subtle fluted buttress lobes near the ground collar
      const angle = (j / radialSegments) * Math.PI * 2;
      const buttress = rootFlare > 0 ? 1 + 0.18 * Math.sin(angle * 4 + t * 2.0) * Math.max(0, 1 - t * 4.5) : 1;
      const r = baseRadius * buttress;

      pos.setXYZ(idx, _tmpVec.x + vx * r, _tmpVec.y + vy * r, _tmpVec.z + vz * r);
    }
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a single gently cupped botanical leaf-cluster card geometry with `color`
 * and `aFlutter` attributes (0 at twig stem attachment, 1 at outer leaf tips).
 */
function createLeafSprayCard(
  width: number,
  height: number,
  center: THREE.Vector3,
  euler: THREE.Euler,
  innerHex: string,
  outerHex: string,
): THREE.BufferGeometry {
  const card = new THREE.PlaneGeometry(width, height, 2, 2);
  const pos = card.attributes.position;
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  const flutter = new Float32Array(count);

  const innerColor = new THREE.Color(innerHex);
  const outerColor = new THREE.Color(outerHex);

  for (let i = 0; i < count; i++) {
    const lx = pos.getX(i);
    const ly = pos.getY(i);
    // Slight 3D cup curvature so flat cards catch light organically from any angle
    const distNorm = Math.min(1, Math.hypot(lx / (width * 0.5), ly / (height * 0.5)));
    const cupZ = -distNorm * distNorm * width * 0.14;
    pos.setZ(i, cupZ);

    // Anchor lower/center vertices slightly stiffer than outer canopy tips
    const heightBias = THREE.MathUtils.clamp((ly / height) + 0.5, 0.15, 1.0);
    flutter[i] = Math.min(1, 0.25 + distNorm * 0.55 + heightBias * 0.35);

    _tintColor.copy(innerColor).lerp(outerColor, heightBias * 0.72 + distNorm * 0.28);
    colors[i * 3] = _tintColor.r;
    colors[i * 3 + 1] = _tintColor.g;
    colors[i * 3 + 2] = _tintColor.b;
  }

  card.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  card.setAttribute('aFlutter', new THREE.BufferAttribute(flutter, 1));

  _tmpQuat.setFromEuler(euler);
  _tmpScale.set(1, 1, 1);
  const mat = new THREE.Matrix4().compose(center, _tmpQuat, _tmpScale);
  card.applyMatrix4(mat);
  return card;
}

interface BranchBlueprint {
  attachPoint: THREE.Vector3;
  restRot: THREE.Euler;
  woodGeo: THREE.BufferGeometry;
  foliageGeo: THREE.BufferGeometry;
}

interface TreeArchetype {
  trunkGeo: THREE.BufferGeometry;
  branches: BranchBlueprint[];
  isBlossom: boolean;
}

function buildTreeArchetype(
  seed: number,
  heightScale: number,
  crownSpread: number,
  isBlossom: boolean,
  track: <T extends { dispose: () => void }>(item: T) => T,
): TreeArchetype {
  const rng = mulberry32(seed);

  // 1. S-curved tapered main trunk + 4 buttress roots seated below y=0
  const trunkTopY = 3.55 * heightScale;
  const leanX = (rng() - 0.5) * 0.38;
  const leanZ = (rng() - 0.5) * 0.38;
  const trunkPts = [
    new THREE.Vector3(0, -0.25, 0),
    new THREE.Vector3(leanX * 0.25, trunkTopY * 0.32, leanZ * 0.25),
    new THREE.Vector3(-leanX * 0.18, trunkTopY * 0.68, leanZ * 0.35),
    new THREE.Vector3(leanX * 0.2, trunkTopY, -leanZ * 0.15),
  ];

  const woodParts: THREE.BufferGeometry[] = [
    createTaperedBranchGeo(trunkPts, 14, 9, 0.33, 0.11, 0.22),
  ];

  // Buttress root spurs spreading smoothly into meadow terrain
  for (let r = 0; r < 4; r++) {
    const rAng = (r / 4) * Math.PI * 2 + (rng() - 0.5) * 0.45;
    const reach = 0.62 + rng() * 0.22;
    const rootPts = [
      new THREE.Vector3(Math.cos(rAng) * 0.12, 0.42, Math.sin(rAng) * 0.12),
      new THREE.Vector3(Math.cos(rAng) * reach * 0.55, 0.08, Math.sin(rAng) * reach * 0.55),
      new THREE.Vector3(Math.cos(rAng) * reach, -0.24, Math.sin(rAng) * reach),
    ];
    woodParts.push(createTaperedBranchGeo(rootPts, 6, 6, 0.15, 0.04, 0));
  }

  // Central leader crown fork at top of trunk
  const leaderPts = [
    new THREE.Vector3(leanX * 0.2, trunkTopY - 0.15, -leanZ * 0.15),
    new THREE.Vector3(leanX * 0.35, trunkTopY + 0.55, leanZ * 0.1),
    new THREE.Vector3(leanX * 0.25, trunkTopY + 1.1, -leanZ * 0.2),
  ];
  woodParts.push(createTaperedBranchGeo(leaderPts, 6, 6, 0.1, 0.035, 0));

  const trunkGeo = track(mergeGeometries(woodParts, false)!);
  woodParts.forEach((p) => p.dispose());

  // 2. Primary Branches + Forked Sub-Twigs + Clustered 3D Botanical Foliage Rosettes
  const trunkCurve = new THREE.CatmullRomCurve3(trunkPts);
  const branchCount = 5;
  const branches: BranchBlueprint[] = [];

  const innerGreen = isBlossom ? '#3d612a' : '#2d4b1f';
  const outerGreen = isBlossom ? '#fff0f4' : '#96bd49';
  const midGreen = isBlossom ? '#f7d6df' : '#6f9c37';

  for (let b = 0; b < branchCount; b++) {
    const isTopCrown = b === branchCount - 1;
    const tAttach = isTopCrown ? 0.94 : 0.58 + (b / (branchCount - 1)) * 0.34;
    const attachPoint = trunkCurve.getPointAt(tAttach);

    const azimuth = isTopCrown
      ? rng() * Math.PI * 2
      : (b / (branchCount - 1)) * Math.PI * 2 + (rng() - 0.5) * 0.4;
    const elev = isTopCrown ? 1.15 : 0.45 + rng() * 0.38;
    const limbLen = (isTopCrown ? 1.55 : 1.75 + rng() * 0.55) * crownSpread;

    const dirX = Math.cos(azimuth) * Math.cos(elev);
    const dirY = Math.sin(elev);
    const dirZ = Math.sin(azimuth) * Math.cos(elev);

    const pMid = new THREE.Vector3(
      dirX * limbLen * 0.52,
      dirY * limbLen * 0.56 + 0.16,
      dirZ * limbLen * 0.52,
    );
    const pTip = new THREE.Vector3(
      dirX * limbLen,
      dirY * limbLen + (isTopCrown ? 0.35 : 0.08),
      dirZ * limbLen,
    );

    const limbParts: THREE.BufferGeometry[] = [
      createTaperedBranchGeo(
        [new THREE.Vector3(0, 0, 0), pMid, pTip],
        8,
        6,
        isTopCrown ? 0.09 : 0.12,
        0.028,
        0,
      ),
    ];

    // Two organic secondary twigs forking off the primary limb
    const twigTips: THREE.Vector3[] = [pTip.clone()];
    for (let tw = 0; tw < 2; tw++) {
      const sideSign = tw === 0 ? 1 : -1;
      const sideAng = azimuth + sideSign * (0.65 + rng() * 0.35);
      const twigStart = pMid.clone().lerp(pTip, tw === 0 ? 0.15 : 0.48);
      const twigLen = limbLen * (0.52 + rng() * 0.16);
      const twigEnd = new THREE.Vector3(
        twigStart.x + Math.cos(sideAng) * twigLen * 0.82,
        twigStart.y + twigLen * (0.38 + rng() * 0.22),
        twigStart.z + Math.sin(sideAng) * twigLen * 0.82,
      );
      const twigMid = twigStart.clone().lerp(twigEnd, 0.5);
      twigMid.y += 0.1;

      limbParts.push(
        createTaperedBranchGeo([twigStart, twigMid, twigEnd], 5, 5, 0.055, 0.016, 0),
      );
      twigTips.push(twigEnd);
    }

    const woodGeo = track(mergeGeometries(limbParts, false)!);
    limbParts.forEach((p) => p.dispose());

    // Build 3D multi-angled botanical leaf-spray cards clustered around every twig tip
    const cards: THREE.BufferGeometry[] = [];
    twigTips.forEach((tip, tipIdx) => {
      const clusterSize = (tipIdx === 0 ? 1.55 : 1.28) * crownSpread;
      const sprayCount = 4;
      for (let c = 0; c < sprayCount; c++) {
        const yaw = (c / sprayCount) * Math.PI + rng() * 0.55;
        const pitch = (rng() - 0.35) * 0.85;
        const roll = (rng() - 0.5) * 0.65;

        _cardDir.set(
          (rng() - 0.5) * 0.45,
          (rng() - 0.25) * 0.4,
          (rng() - 0.5) * 0.45,
        );
        const center = tip.clone().add(_cardDir);
        const w = clusterSize * (0.88 + rng() * 0.32);
        const h = clusterSize * (0.85 + rng() * 0.28);

        cards.push(
          createLeafSprayCard(
            w,
            h,
            center,
            new THREE.Euler(pitch, yaw, roll),
            innerGreen,
            c % 2 === 0 ? outerGreen : midGreen,
          ),
        );
      }
    });

    // Extra upper sun-catcher spray bridging between twigs for fullness
    cards.push(
      createLeafSprayCard(
        1.55 * crownSpread,
        1.45 * crownSpread,
        pMid.clone().lerp(pTip, 0.65).add(new THREE.Vector3(0, 0.32, 0)),
        new THREE.Euler(-0.35, rng() * Math.PI, 0.15),
        innerGreen,
        outerGreen,
      ),
    );

    const foliageGeo = track(mergeGeometries(cards, false)!);
    cards.forEach((c) => c.dispose());

    branches.push({
      attachPoint,
      restRot: new THREE.Euler(0, 0, 0),
      woodGeo,
      foliageGeo,
    });
  }

  return { trunkGeo, branches, isBlossom };
}

export function buildCountrysideTrees(textures: GardenTextureSet): TreesHandle {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const uTime = { value: 0 };

  // Furrowed Bark Material with bump map + anime cel-shading
  const barkMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({
        map: textures.barkMap,
        bumpMap: textures.barkBump,
        bumpScale: 0.08,
        color: '#a38976',
        roughness: 0.92,
        metalness: 0.0,
      }),
      { shadowTint: '#594256', rimColor: '#ffdfb0', rimStrength: 0.28, celSteps: 3.0 },
    ),
  );

  const makeLeafMaterial = (map: THREE.CanvasTexture, isBlossomMat: boolean) => {
    const mat = track(
      new THREE.MeshStandardMaterial({
        map,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        vertexColors: true,
        roughness: 0.65,
        metalness: 0.0,
      }),
    );
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uTime;
      shader.vertexShader =
        `attribute float aFlutter;\nuniform float uTime;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          vec4 leafWorld = modelMatrix * vec4(transformed, 1.0);
          float gust = sin(uTime * 0.42 + leafWorld.x * 0.16 + leafWorld.z * 0.14) * 0.5 + 0.5;
          float flutterA = sin(uTime * (1.15 + gust * 0.45) + leafWorld.x * 1.4 + leafWorld.y * 1.1 + leafWorld.z * 1.3);
          float flutterB = cos(uTime * 1.55 + leafWorld.z * 1.8 - leafWorld.x * 1.2);
          float amp = (0.018 + gust * 0.024) * aFlutter;
          transformed.x += flutterA * amp;
          transformed.y += flutterB * amp * 0.65;
          transformed.z += (flutterA - flutterB) * amp * 0.55;
          `,
        );
    };
    applyAnimeCelShading(mat, {
      shadowTint: isBlossomMat ? '#8c5d82' : '#3d6352',
      rimColor: isBlossomMat ? '#fff2f7' : '#e8ffb0',
      rimStrength: 0.45,
      celSteps: 3.0,
      cacheTag: isBlossomMat ? 'wind-blossom' : 'wind-leaf',
    });
    return mat;
  };

  const foliageMat = makeLeafMaterial(textures.leafClusterMap, false);
  const blossomMat = makeLeafMaterial(textures.blossomClusterMap, true);

  // Alpha-cutout depth materials so sunlight casts real dappled leaf shadows!
  const foliageDepthMat = track(
    new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: textures.leafClusterMap,
      alphaTest: 0.42,
    }),
  );
  const blossomDepthMat = track(
    new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: textures.blossomClusterMap,
      alphaTest: 0.42,
    }),
  );

  // 3 Distinct Archetypes (2 oak/countryside broadleaf silhouettes + 1 flowering blossom silhouette)
  const oakBroad = buildTreeArchetype(101, 1.0, 1.08, false, track);
  const oakTall = buildTreeArchetype(207, 1.16, 0.96, false, track);
  const blossomTree = buildTreeArchetype(313, 0.92, 1.05, true, track);
  const archetypes = [oakBroad, oakTall, blossomTree];

  // Perimeter grove placement (keeps clear of cottage footprint, cobblestone path, and gate)
  const treePlacements: { x: number; z: number; scale: number; variant: number; rotY: number }[] = [
    { x: -15.5, z: -15.0, scale: 1.18, variant: 2, rotY: 0.4 }, // Blossom tree framing cottage back-left
    { x: -18.5, z: -9.5, scale: 1.28, variant: 0, rotY: 1.9 },
    { x: -19.2, z: -2.5, scale: 1.22, variant: 1, rotY: 3.1 },
    { x: -11.0, z: -22.2, scale: 1.36, variant: 1, rotY: 0.9 },
    { x: -3.8, z: -25.0, scale: 1.28, variant: 0, rotY: 2.3 },
    { x: 5.2, z: -24.0, scale: 1.35, variant: 1, rotY: 4.1 },
    { x: 12.0, z: -21.0, scale: 1.25, variant: 2, rotY: 1.2 }, // Blossom tree behind gate right
    { x: 16.5, z: -14.2, scale: 1.22, variant: 0, rotY: 5.0 },
    { x: 15.8, z: -4.2, scale: 1.28, variant: 1, rotY: 2.7 },
    { x: 14.5, z: 7.0, scale: 1.12, variant: 2, rotY: 0.6 }, // Blossom tree framing right meadow
    { x: -16.0, z: 6.2, scale: 1.20, variant: 0, rotY: 3.8 },
    { x: -15.2, z: 14.2, scale: 1.10, variant: 1, rotY: 1.5 },
    { x: 15.2, z: 14.8, scale: 1.18, variant: 0, rotY: 4.7 },
    { x: 0.5, z: -28.0, scale: 1.42, variant: 0, rotY: 2.8 },
  ];

  const animatedTrees: TreeAnimNode[] = [];
  const fallingOrigins: { x: number; y: number; z: number }[] = [];

  treePlacements.forEach((cfg, treeIdx) => {
    const arch = archetypes[cfg.variant % archetypes.length];
    const ty = groundHeightAt(cfg.x, cfg.z);

    const treeGroup = new THREE.Group();
    treeGroup.position.set(cfg.x, ty, cfg.z);
    treeGroup.rotation.y = cfg.rotY;
    treeGroup.scale.set(cfg.scale, cfg.scale * (0.94 + (treeIdx % 3) * 0.05), cfg.scale);

    const trunkMesh = new THREE.Mesh(arch.trunkGeo, barkMat);
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;
    treeGroup.add(trunkMesh);

    const leafMat = arch.isBlossom ? blossomMat : foliageMat;
    const leafDepthMat = arch.isBlossom ? blossomDepthMat : foliageDepthMat;
    const branchAnims: BranchAnimNode[] = [];

    arch.branches.forEach((bp, bIdx) => {
      const pivot = new THREE.Group();
      pivot.position.copy(bp.attachPoint);
      pivot.rotation.copy(bp.restRot);

      const woodMesh = new THREE.Mesh(bp.woodGeo, barkMat);
      woodMesh.castShadow = true;
      woodMesh.receiveShadow = true;

      const foliageMesh = new THREE.Mesh(bp.foliageGeo, leafMat);
      foliageMesh.castShadow = true;
      foliageMesh.receiveShadow = true;
      foliageMesh.customDepthMaterial = leafDepthMat;

      pivot.add(woodMesh, foliageMesh);
      treeGroup.add(pivot);

      branchAnims.push({
        pivot,
        restRotX: bp.restRot.x,
        restRotY: bp.restRot.y,
        restRotZ: bp.restRot.z,
        phase: treeIdx * 1.37 + bIdx * 1.91,
        speed: 0.55 + ((treeIdx + bIdx) % 4) * 0.08,
        swayAmp: 0.015 + (bIdx % 3) * 0.005,
      });
    });

    group.add(treeGroup);
    animatedTrees.push({
      group: treeGroup,
      baseRotY: cfg.rotY,
      phase: treeIdx * 0.89,
      worldX: cfg.x,
      worldZ: cfg.z,
      branches: branchAnims,
    });

    fallingOrigins.push({
      x: cfg.x,
      y: ty + 3.6 * cfg.scale,
      z: cfg.z,
    });
  });

  // Animated Drifting Sunlit Tree Leaves spiraling down from the tree crowns
  const fallingLeafCount = 130;
  const leafGeo = track(new THREE.PlaneGeometry(0.16, 0.16, 2, 2));
  const lPos = leafGeo.attributes.position;
  for (let i = 0; i < lPos.count; i++) {
    const x = lPos.getX(i);
    const y = lPos.getY(i);
    lPos.setZ(i, (x * x + y * y) * 1.4);
  }
  leafGeo.computeVertexNormals();

  const fallingLeafMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({
        map: textures.singleLeafMap,
        alphaTest: 0.35,
        side: THREE.DoubleSide,
        roughness: 0.58,
        metalness: 0.0,
      }),
      { shadowTint: '#7a5c7e', rimColor: '#fff2cc', rimStrength: 0.4, celSteps: 3.0 },
    ),
  );

  const fallingLeavesMesh = new THREE.InstancedMesh(leafGeo, fallingLeafMat, fallingLeafCount);
  fallingLeavesMesh.frustumCulled = false;

  const leafPalette = ['#b8d856', '#f2b955', '#9ac94b', '#ffb7cf', '#ffd8e6'];
  const leafStates: FallingLeafState[] = [];
  const leafRng = mulberry32(909);

  for (let i = 0; i < fallingLeafCount; i++) {
    const origin = fallingOrigins[i % fallingOrigins.length];
    const startAngle = leafRng() * Math.PI * 2;
    const startDist = 0.6 + leafRng() * 2.1;
    const ox = origin.x + Math.cos(startAngle) * startDist;
    const oz = origin.z + Math.sin(startAngle) * startDist;
    const oy = origin.y + (leafRng() - 0.3) * 1.4;
    const groundY = groundHeightAt(ox, oz) + 0.08;
    const initialProgress = leafRng();

    leafStates.push({
      originX: ox,
      originY: oy,
      originZ: oz,
      x: ox,
      y: THREE.MathUtils.lerp(oy, groundY, initialProgress),
      z: oz,
      fallSpeed: 0.16 + leafRng() * 0.14,
      swirlRadius: 0.38 + leafRng() * 0.65,
      phase: leafRng() * Math.PI * 2,
      spinSpeed: 0.65 + leafRng() * 0.75,
      scale: 0.75 + leafRng() * 0.65,
    });

    _tintColor.set(leafPalette[i % leafPalette.length]);
    fallingLeavesMesh.setColorAt(i, _tintColor);
  }
  if (fallingLeavesMesh.instanceColor) fallingLeavesMesh.instanceColor.needsUpdate = true;
  fallingLeavesMesh.computeBoundingSphere();
  group.add(fallingLeavesMesh);

  let prevElapsed = 0;

  return {
    group,
    update: (elapsed: number) => {
      const dt = Math.min(0.08, Math.max(0, elapsed - prevElapsed));
      prevElapsed = elapsed;
      uTime.value = elapsed;

      // 1. Calm Hierarchical Trunk + Independent Branch Wind Sway
      for (let i = 0; i < animatedTrees.length; i++) {
        const tree = animatedTrees[i];
        // Slow drifting breeze wave across the meadow
        const breezeWave =
          Math.sin(elapsed * 0.3 + tree.worldX * 0.14 + tree.worldZ * 0.11) +
          Math.sin(elapsed * 0.58 + tree.phase) * 0.28;

        tree.group.rotation.z = breezeWave * 0.009;
        tree.group.rotation.x = Math.cos(elapsed * 0.26 + tree.phase * 1.3) * 0.006;
        tree.group.rotation.y = tree.baseRotY + Math.sin(elapsed * 0.18 + tree.phase) * 0.007;

        const branches = tree.branches;
        for (let b = 0; b < branches.length; b++) {
          const br = branches[b];
          const flex =
            Math.sin(elapsed * br.speed + br.phase) * br.swayAmp +
            Math.sin(elapsed * (br.speed * 1.45) + br.phase * 1.6) * (br.swayAmp * 0.34);
          const twist = Math.cos(elapsed * (br.speed * 0.75) + br.phase) * (br.swayAmp * 0.55);

          br.pivot.rotation.set(
            br.restRotX + flex * 0.72,
            br.restRotY + twist,
            br.restRotZ + flex,
          );
        }
      }

      // 2. Spiraling Falling Tree Leaves (zero-GC update)
      const windPushX = Math.sin(elapsed * 0.22) * 0.1 + 0.09;
      const windPushZ = Math.cos(elapsed * 0.18) * 0.07 + 0.05;

      for (let i = 0; i < leafStates.length; i++) {
        const leaf = leafStates[i];
        leaf.y -= leaf.fallSpeed * dt;
        leaf.x += windPushX * dt;
        leaf.z += windPushZ * dt;

        const groundY = groundHeightAt(leaf.x, leaf.z) + 0.06;
        if (leaf.y <= groundY) {
          leaf.x = leaf.originX;
          leaf.y = leaf.originY;
          leaf.z = leaf.originZ;
        }

        const swirlAngle = elapsed * 0.55 + leaf.phase;
        const drawX = leaf.x + Math.cos(swirlAngle) * leaf.swirlRadius;
        const drawZ = leaf.z + Math.sin(swirlAngle * 0.85) * leaf.swirlRadius;

        _leafDummy.position.set(drawX, leaf.y, drawZ);
        _leafDummy.rotation.set(
          Math.sin(elapsed * leaf.spinSpeed + leaf.phase) * 0.85,
          elapsed * (leaf.spinSpeed * 0.55) + leaf.phase,
          Math.cos(elapsed * (leaf.spinSpeed * 0.72) + leaf.phase) * 0.75,
        );
        _leafDummy.scale.setScalar(leaf.scale);
        _leafDummy.updateMatrix();
        fallingLeavesMesh.setMatrixAt(i, _leafDummy.matrix);
      }
      fallingLeavesMesh.instanceMatrix.needsUpdate = true;
    },
    dispose: () => {
      // Remove reference to unused vector warning if any
      _upAxis.set(0, 1, 0);
      disposables.forEach((d) => d.dispose());
    },
  };
}
