import * as THREE from 'three';
import { CharacterGender } from '../../types/garden';
import {
  applyAnimeCelShading,
  createAnimeOutlineMaterial,
  createOutlinedSkinnedMesh,
} from './AnimeMaterials';
import { createCharacterTextures } from './CharacterTextures';

export type CharacterPoseState = 'idle' | 'walk' | 'run' | 'reach';

export interface CharacterRigHandle {
  gender: CharacterGender;
  root: THREE.Group;
  skeleton: THREE.Skeleton;
  mixer: THREE.AnimationMixer;
  actions: Record<CharacterPoseState, THREE.AnimationAction>;
  activePose: CharacterPoseState;
  bones: {
    hips: THREE.Bone;
    spine: THREE.Bone;
    chest: THREE.Bone;
    neck: THREE.Bone;
    head: THREE.Bone;
    leftShoulder: THREE.Bone;
    leftArm: THREE.Bone;
    leftForeArm: THREE.Bone;
    leftHand: THREE.Bone;
    rightShoulder: THREE.Bone;
    rightArm: THREE.Bone;
    rightForeArm: THREE.Bone;
    rightHand: THREE.Bone;
    rightFingers: THREE.Bone;
    leftUpLeg: THREE.Bone;
    leftLeg: THREE.Bone;
    leftFoot: THREE.Bone;
    rightUpLeg: THREE.Bone;
    rightLeg: THREE.Bone;
    rightFoot: THREE.Bone;
    hairBack1: THREE.Bone;
    hairBack2: THREE.Bone;
    skirtFront: THREE.Bone | null;
    skirtBack: THREE.Bone | null;
    shawlTail: THREE.Bone | null;
  };
  eyeBlinkGroup: {
    leftLid: THREE.Mesh;
    rightLid: THREE.Mesh;
    leftLash: THREE.Mesh;
    rightLash: THREE.Mesh;
    leftEye: THREE.Mesh;
    rightEye: THREE.Mesh;
  };
  handTipMarker: THREE.Object3D;
  selectionRing: THREE.Mesh;
  hitbox: THREE.Mesh;
  reachBlend: number;
  dispose: () => void;
}

interface CrossSectionRing {
  center: [number, number, number];
  rx: number;
  rz: number;
  boneA: number;
  boneB: number;
  weightA: number;
  pleatAmp?: number;
  pleatCount?: number;
}

/**
 * Generates a continuous, smooth, vertex-weighted SkinnedMesh from a stack of anatomical cross-section rings.
 * Eliminates primitive cylinders/boxes and produces organic limb & garment silhouettes with smooth joint bending.
 */
function buildLoftedSkinnedGeo(
  rings: CrossSectionRing[],
  radialSegments = 24,
  closeCaps = true,
): THREE.BufferGeometry {
  const numRings = rings.length;
  const stride = radialSegments + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < numRings; r++) {
    const ring = rings[r];
    const v = r / Math.max(1, numRings - 1);
    const pAmp = ring.pleatAmp ?? 0;
    const pCnt = ring.pleatCount ?? 8;

    for (let s = 0; s <= radialSegments; s++) {
      const u = s / radialSegments;
      const theta = u * Math.PI * 2;
      const pleat = pAmp > 0 ? 1 + Math.sin(theta * pCnt) * pAmp : 1;
      const x = ring.center[0] + Math.sin(theta) * ring.rx * pleat;
      const y = ring.center[1];
      const z = ring.center[2] + Math.cos(theta) * ring.rz * pleat;

      positions.push(x, y, z);
      uvs.push(u, 1 - v);
      skinIndices.push(ring.boneA, ring.boneB, 0, 0);
      const wa = THREE.MathUtils.clamp(ring.weightA, 0, 1);
      skinWeights.push(wa, 1 - wa, 0, 0);
    }
  }

  for (let r = 0; r < numRings - 1; r++) {
    for (let s = 0; s < radialSegments; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  if (closeCaps && numRings >= 2) {
    const bottomCenterIdx = positions.length / 3;
    const bRing = rings[0];
    positions.push(bRing.center[0], bRing.center[1], bRing.center[2]);
    uvs.push(0.5, 1);
    skinIndices.push(bRing.boneA, bRing.boneB, 0, 0);
    skinWeights.push(bRing.weightA, 1 - bRing.weightA, 0, 0);
    for (let s = 0; s < radialSegments; s++) {
      indices.push(bottomCenterIdx, s + 1, s);
    }

    const topCenterIdx = positions.length / 3;
    const tRing = rings[numRings - 1];
    const baseTop = (numRings - 1) * stride;
    positions.push(tRing.center[0], tRing.center[1], tRing.center[2]);
    uvs.push(0.5, 0);
    skinIndices.push(tRing.boneA, tRing.boneB, 0, 0);
    skinWeights.push(tRing.weightA, 1 - tRing.weightA, 0, 0);
    for (let s = 0; s < radialSegments; s++) {
      indices.push(topCenterIdx, baseTop + s, baseTop + s + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts a youthful 20-25 year old 3D anatomical head mesh with recessed eye sockets,
 * delicate brow ridge, cheekbones, tapered jawline/chin, nose bridge & tip, and sculpted lips.
 */
function createSculptedHeadGeometry(isMale: boolean): THREE.BufferGeometry {
  const rx = isMale ? 0.104 : 0.098;
  const ry = isMale ? 0.125 : 0.12;
  const rz = isMale ? 0.111 : 0.105;

  const geo = new THREE.SphereGeometry(1.0, 44, 34);
  geo.rotateY(-Math.PI / 2); // Aligns U=0.5 squarely to +Z (front of face)
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i);
    const ny = pos.getY(i);
    const nz = pos.getZ(i);

    let x = nx * rx;
    let y = ny * ry;
    let z = nz * rz;

    // 1. Classic sleek anime jawline & dainty tapered chin
    if (ny < 0.06) {
      const jawT = Math.min(1, (-ny + 0.06) / 0.96);
      const widthTaper = isMale ? 0.31 * Math.pow(jawT, 1.25) : 0.41 * Math.pow(jawT, 1.18);
      x *= 1 - widthTaper;
      if (nz < 0) {
        z *= 1 - 0.34 * Math.pow(jawT, 1.35);
      } else {
        const chinSpot = Math.exp(-Math.pow((ny + 0.8) / 0.16, 2) - Math.pow(nx / 0.24, 2));
        z += chinSpot * (isMale ? 0.0085 : 0.006);
      }
    }

    // 2. Gentle temple plane
    const temple =
      Math.exp(-Math.pow((ny - 0.16) / 0.26, 2)) * Math.max(0, Math.abs(nx) - 0.68);
    x -= Math.sign(nx) * temple * 0.012;

    // 3. Soft anime facial sculpting on front hemisphere
    if (nz > 0.15) {
      // Soft youthful cheek contour
      const cheek =
        Math.exp(-Math.pow((Math.abs(nx) - 0.44) / 0.22, 2)) *
        Math.exp(-Math.pow((ny + 0.15) / 0.18, 2));
      z += cheek * (isMale ? 0.005 : 0.0075);

      // Wider recessed eye sockets sized for expressive anime eyes
      const socket =
        Math.exp(-Math.pow((Math.abs(nx) - 0.32) / 0.18, 2)) *
        Math.exp(-Math.pow((ny - 0.01) / 0.14, 2));
      z -= socket * 0.015;

      // Delicate brow plane
      const brow =
        Math.exp(-Math.pow((Math.abs(nx) - 0.31) / 0.22, 2)) *
        Math.exp(-Math.pow((ny - 0.18) / 0.08, 2));
      z += brow * (isMale ? 0.0055 : 0.003);

      // Cute petite anime nose bridge & delicate nose tip
      const bridge =
        Math.exp(-Math.pow(nx / 0.085, 2)) *
        Math.exp(-Math.pow((ny + 0.07) / 0.16, 2));
      const noseTip =
        Math.exp(-Math.pow(nx / 0.075, 2)) *
        Math.exp(-Math.pow((ny + 0.19) / 0.07, 2));
      z += bridge * 0.01 + noseTip * 0.016;

      // Soft smiling anime lips contour
      const upperLip =
        Math.exp(-Math.pow(nx / 0.15, 2)) *
        Math.exp(-Math.pow((ny + 0.39) / 0.036, 2));
      const lipCrease =
        Math.exp(-Math.pow(nx / 0.16, 2)) *
        Math.exp(-Math.pow((ny + 0.425) / 0.018, 2));
      const lowerLip =
        Math.exp(-Math.pow(nx / 0.13, 2)) *
        Math.exp(-Math.pow((ny + 0.46) / 0.038, 2));
      z += upperLip * 0.005 - lipCrease * 0.004 + lowerLip * 0.006;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an articulated 5-fingered anatomical hand (palm + thumb + 4 individually tapered fingers)
 * weighted to hand & finger bones.
 */
function buildArticulatedHandGeo(
  wristCenter: [number, number, number],
  side: -1 | 1,
  handBoneIdx: number,
  fingerBoneIdx: number,
  isMale: boolean,
): THREE.BufferGeometry {
  const s = isMale ? 1.0 : 0.88;
  const parts: THREE.BufferGeometry[] = [];

  // Palm loft
  const [wx, wy, wz] = wristCenter;
  parts.push(
    buildLoftedSkinnedGeo(
      [
        { center: [wx, wy - 0.072 * s, wz + 0.004], rx: 0.032 * s, rz: 0.011 * s, boneA: handBoneIdx, boneB: fingerBoneIdx, weightA: 0.55 },
        { center: [wx, wy - 0.038 * s, wz + 0.002], rx: 0.035 * s, rz: 0.014 * s, boneA: handBoneIdx, boneB: fingerBoneIdx, weightA: 0.85 },
        { center: [wx, wy - 0.004 * s, wz], rx: 0.026 * s, rz: 0.016 * s, boneA: handBoneIdx, boneB: fingerBoneIdx, weightA: 1.0 },
      ],
      14,
      true,
    ),
  );

  // 4 individually sculpted fingers (Index, Middle, Ring, Pinky)
  const fingerSpecs = [
    { dx: -side * 0.024 * s, len: 0.068 * s, r: 0.0072 * s, dz: 0.006 },
    { dx: -side * 0.008 * s, len: 0.076 * s, r: 0.0075 * s, dz: 0.007 },
    { dx: side * 0.009 * s, len: 0.07 * s, r: 0.007 * s, dz: 0.005 },
    { dx: side * 0.024 * s, len: 0.056 * s, r: 0.006 * s, dz: 0.002 },
  ];

  fingerSpecs.forEach((f) => {
    const fx = wx + f.dx;
    const fy = wy - 0.072 * s;
    const fz = wz + f.dz;
    parts.push(
      buildLoftedSkinnedGeo(
        [
          { center: [fx, fy - f.len, fz + 0.016 * s], rx: f.r * 0.62, rz: f.r * 0.62, boneA: fingerBoneIdx, boneB: handBoneIdx, weightA: 1.0 },
          { center: [fx, fy - f.len * 0.52, fz + 0.009 * s], rx: f.r * 0.88, rz: f.r * 0.88, boneA: fingerBoneIdx, boneB: handBoneIdx, weightA: 0.85 },
          { center: [fx, fy, fz], rx: f.r, rz: f.r, boneA: handBoneIdx, boneB: fingerBoneIdx, weightA: 0.65 },
        ],
        10,
        true,
      ),
    );
  });

  // Articulated thumb
  const tx = wx - side * 0.032 * s;
  const ty = wy - 0.028 * s;
  parts.push(
    buildLoftedSkinnedGeo(
      [
        { center: [tx - side * 0.018 * s, ty - 0.044 * s, wz + 0.022 * s], rx: 0.0062 * s, rz: 0.0062 * s, boneA: fingerBoneIdx, boneB: handBoneIdx, weightA: 0.85 },
        { center: [tx - side * 0.01 * s, ty - 0.022 * s, wz + 0.014 * s], rx: 0.008 * s, rz: 0.008 * s, boneA: handBoneIdx, boneB: fingerBoneIdx, weightA: 0.7 },
        { center: [tx, ty, wz + 0.005 * s], rx: 0.0095 * s, rz: 0.0095 * s, boneA: handBoneIdx, boneB: fingerBoneIdx, weightA: 1.0 },
      ],
      10,
      true,
    ),
  );

  return mergeSkinnedGeometries(parts);
}

function mergeSkinnedGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;
  geos.forEach((g) => {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : 0;
  });

  const posArr = new Float32Array(totalVerts * 3);
  const normArr = new Float32Array(totalVerts * 3);
  const uvArr = new Float32Array(totalVerts * 2);
  const siArr = new Uint16Array(totalVerts * 4);
  const swArr = new Float32Array(totalVerts * 4);
  const idxArr = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;
  for (const g of geos) {
    const count = g.attributes.position.count;
    posArr.set(g.attributes.position.array as Float32Array, vOffset * 3);
    normArr.set(g.attributes.normal.array as Float32Array, vOffset * 3);
    uvArr.set(g.attributes.uv.array as Float32Array, vOffset * 2);
    siArr.set(g.attributes.skinIndex.array as Uint16Array, vOffset * 4);
    swArr.set(g.attributes.skinWeight.array as Float32Array, vOffset * 4);

    if (g.index) {
      const idx = g.index.array;
      for (let i = 0; i < idx.length; i++) {
        idxArr[iOffset + i] = idx[i] + vOffset;
      }
      iOffset += idx.length;
    }
    vOffset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  merged.setAttribute('skinIndex', new THREE.BufferAttribute(siArr, 4));
  merged.setAttribute('skinWeight', new THREE.BufferAttribute(swArr, 4));
  merged.setIndex(new THREE.BufferAttribute(idxArr, 1));
  return merged;
}

/**
 * Helper to create smooth Euler quaternion keyframes for skeletal AnimationClips.
 */
function makeQuatTrack(
  boneName: string,
  times: number[],
  eulers: [number, number, number][],
): THREE.QuaternionKeyframeTrack {
  const values: number[] = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (let i = 0; i < eulers.length; i++) {
    e.set(eulers[i][0], eulers[i][1], eulers[i][2], 'XYZ');
    q.setFromEuler(e);
    values.push(q.x, q.y, q.z, q.w);
  }
  const track = new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, values);
  track.setInterpolation(THREE.InterpolateSmooth);
  return track;
}

function makePosTrack(
  boneName: string,
  times: number[],
  positions: [number, number, number][],
): THREE.VectorKeyframeTrack {
  const values: number[] = [];
  for (let i = 0; i < positions.length; i++) {
    values.push(positions[i][0], positions[i][1], positions[i][2]);
  }
  const track = new THREE.VectorKeyframeTrack(`${boneName}.position`, times, values);
  track.setInterpolation(THREE.InterpolateSmooth);
  return track;
}

export function buildCharacterRig(gender: CharacterGender): CharacterRigHandle {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const isMale = gender === 'male';
  const texBundle = track(createCharacterTextures(gender));
  const root = new THREE.Group();

  // Selection ring & contact shadow
  const selRingGeo = track(new THREE.RingGeometry(0.32, 0.4, 32));
  selRingGeo.rotateX(-Math.PI / 2);
  const selRingMat = track(
    new THREE.MeshBasicMaterial({
      color: '#ffd982',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const selectionRing = new THREE.Mesh(selRingGeo, selRingMat);
  selectionRing.position.y = 0.025;
  root.add(selectionRing);

  const contactShadowGeo = track(new THREE.CircleGeometry(0.28, 24));
  contactShadowGeo.rotateX(-Math.PI / 2);
  const contactShadowMat = track(
    new THREE.MeshBasicMaterial({
      color: '#1b140d',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
  const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
  contactShadow.position.y = 0.014;
  root.add(contactShadow);

  // --- BONE HIERARCHY (glTF / Humanoid Standard Naming) ---
  const hipY = isMale ? 0.94 : 0.89;
  const spineH = isMale ? 0.16 : 0.15;
  const chestH = isMale ? 0.21 : 0.19;
  const neckH = isMale ? 0.17 : 0.16;
  const headH = isMale ? 0.11 : 0.105;

  const shoulderX = isMale ? 0.188 : 0.15;
  const shoulderY = isMale ? 0.145 : 0.135;
  const upperArmLen = isMale ? 0.275 : 0.25;
  const foreArmLen = isMale ? 0.255 : 0.23;

  const hipX = isMale ? 0.095 : 0.082;
  const thighLen = isMale ? 0.44 : 0.42;
  const shinLen = isMale ? 0.43 : 0.41;

  const allBones: THREE.Bone[] = [];
  const makeBone = (name: string, parent: THREE.Object3D, x: number, y: number, z: number) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    parent.add(b);
    const idx = allBones.length;
    allBones.push(b);
    return { bone: b, idx };
  };

  const { bone: hips, idx: B_HIPS } = makeBone('Hips', root, 0, hipY, 0);
  const { bone: spine, idx: B_SPINE } = makeBone('Spine', hips, 0, spineH, 0);
  const { bone: chest, idx: B_CHEST } = makeBone('Chest', spine, 0, chestH, 0);
  const { bone: neck, idx: B_NECK } = makeBone('Neck', chest, 0, neckH, 0);
  const { bone: head, idx: B_HEAD } = makeBone('Head', neck, 0, headH, 0);

  const { bone: leftShoulder, idx: B_L_SHLD } = makeBone('LeftShoulder', chest, -shoulderX * 0.5, shoulderY, 0);
  const { bone: leftArm, idx: B_L_ARM } = makeBone('LeftArm', leftShoulder, -shoulderX * 0.5, 0, 0);
  const { bone: leftForeArm, idx: B_L_FORE } = makeBone('LeftForeArm', leftArm, 0, -upperArmLen, 0);
  const { bone: leftHand, idx: B_L_HAND } = makeBone('LeftHand', leftForeArm, 0, -foreArmLen, 0);
  const { bone: leftFingers, idx: B_L_FING } = makeBone('LeftFingers', leftHand, 0, -0.072, 0);

  const { bone: rightShoulder, idx: B_R_SHLD } = makeBone('RightShoulder', chest, shoulderX * 0.5, shoulderY, 0);
  const { bone: rightArm, idx: B_R_ARM } = makeBone('RightArm', rightShoulder, shoulderX * 0.5, 0, 0);
  const { bone: rightForeArm, idx: B_R_FORE } = makeBone('RightForeArm', rightArm, 0, -upperArmLen, 0);
  const { bone: rightHand, idx: B_R_HAND } = makeBone('RightHand', rightForeArm, 0, -foreArmLen, 0);
  const { bone: rightFingers, idx: B_R_FING } = makeBone('RightFingers', rightHand, 0, -0.072, 0);

  const { bone: leftUpLeg, idx: B_L_THIGH } = makeBone('LeftUpLeg', hips, -hipX, -0.02, 0);
  const { bone: leftLeg, idx: B_L_SHIN } = makeBone('LeftLeg', leftUpLeg, 0, -thighLen, 0);
  const { bone: leftFoot, idx: B_L_FOOT } = makeBone('LeftFoot', leftLeg, 0, -shinLen, 0);

  const { bone: rightUpLeg, idx: B_R_THIGH } = makeBone('RightUpLeg', hips, hipX, -0.02, 0);
  const { bone: rightLeg, idx: B_R_SHIN } = makeBone('RightLeg', rightUpLeg, 0, -thighLen, 0);
  const { bone: rightFoot, idx: B_R_FOOT } = makeBone('RightFoot', rightLeg, 0, -shinLen, 0);

  const { bone: hairBack1, idx: B_HAIR1 } = makeBone('HairBack1', head, 0, 0.01, -0.085);
  const { bone: hairBack2, idx: B_HAIR2 } = makeBone('HairBack2', hairBack1, 0, -0.18, -0.02);

  let skirtFront: THREE.Bone | null = null;
  let skirtBack: THREE.Bone | null = null;
  let shawlTail: THREE.Bone | null = null;
  let B_SKIRT_F = B_HIPS;
  let B_SKIRT_B = B_HIPS;
  let B_SHAWL = B_SPINE;

  if (!isMale) {
    const sf = makeBone('SkirtFront', hips, 0, 0.03, 0.06);
    skirtFront = sf.bone;
    B_SKIRT_F = sf.idx;
    const sb = makeBone('SkirtBack', hips, 0, 0.03, -0.06);
    skirtBack = sb.bone;
    B_SKIRT_B = sb.idx;
    const st = makeBone('ShawlTail', spine, 0.08, 0.12, -0.11);
    shawlTail = st.bone;
    B_SHAWL = st.idx;
  }

  // Silence unused lint if any
  void leftFingers;
  void B_L_SHLD;
  void B_R_SHLD;

  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(allBones);

  // --- ANIME CEL-SHADED MATERIALS & INK OUTLINES ---
  const skinMat = track(
    applyAnimeCelShading(
      new THREE.MeshPhysicalMaterial({
        map: texBundle.skinAlbedo,
        roughnessMap: texBundle.skinRoughness,
        roughness: 0.78,
        metalness: 0.0,
        sheen: 0.25,
        sheenColor: new THREE.Color('#ffd4c8'),
        sheenRoughness: 0.75,
        specularIntensity: 0.25,
      }),
      { shadowTint: '#cfa3a8', rimColor: '#fff2cc', rimStrength: 0.42, celSteps: 2.8, bandSoftness: 0.11 },
    ),
  );

  // Separate UV-unwrapped anime body skin material
  const bodySkinMat = track(
    applyAnimeCelShading(
      new THREE.MeshPhysicalMaterial({
        color: isMale ? '#f5cdb4' : '#ffe0ce',
        roughness: 0.68,
        metalness: 0.0,
        sheen: 0.24,
        sheenColor: new THREE.Color('#ffd4c8'),
        sheenRoughness: 0.75,
        specularIntensity: 0.25,
      }),
      { shadowTint: '#cfa3a8', rimColor: '#fff2cc', rimStrength: 0.38, celSteps: 2.8, bandSoftness: 0.11 },
    ),
  );

  const eyeMat = track(
    new THREE.MeshPhysicalMaterial({
      map: texBundle.eyeAlbedo,
      roughness: 0.06,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      ior: 1.4,
      emissive: new THREE.Color('#201824'),
      emissiveIntensity: 0.18,
    }),
  );

  const hairSolidMat = track(
    applyAnimeCelShading(
      new THREE.MeshPhysicalMaterial({
        color: isMale ? '#4a3022' : '#241a24',
        roughness: 0.46,
        metalness: 0.02,
        sheen: 0.55,
        sheenColor: new THREE.Color(isMale ? '#b37a58' : '#8e6b88'),
        sheenRoughness: 0.48,
      }),
      {
        shadowTint: isMale ? '#2a1b24' : '#1b1428',
        rimColor: isMale ? '#ffdca8' : '#f2cfff',
        rimStrength: 0.48,
        celSteps: 3.0,
        hairSpecular: true,
      },
    ),
  );

  const hairStrandMat = track(
    applyAnimeCelShading(
      new THREE.MeshPhysicalMaterial({
        map: texBundle.hairCardAlbedo,
        alphaMap: texBundle.hairCardAlpha,
        alphaTest: 0.32,
        side: THREE.DoubleSide,
        roughness: 0.42,
        sheen: 0.55,
        sheenColor: new THREE.Color(isMale ? '#b37a58' : '#8e6b88'),
      }),
      {
        shadowTint: isMale ? '#2a1b24' : '#1b1428',
        rimColor: isMale ? '#ffdca8' : '#f2cfff',
        rimStrength: 0.42,
        celSteps: 3.0,
        hairSpecular: true,
      },
    ),
  );

  const outfitMat = track(
    applyAnimeCelShading(
      new THREE.MeshPhysicalMaterial({
        map: texBundle.outfitAlbedo,
        bumpMap: texBundle.outfitBump,
        bumpScale: 0.005,
        roughness: 0.76,
        sheen: isMale ? 0.22 : 0.48,
        sheenColor: new THREE.Color(isMale ? '#c4a68e' : '#fff8ee'),
        side: THREE.DoubleSide,
      }),
      {
        shadowTint: isMale ? '#5f4b5e' : '#cbb8cb',
        rimColor: '#fff2c4',
        rimStrength: 0.4,
        celSteps: 3.2,
      },
    ),
  );

  const accentClothMat = track(
    applyAnimeCelShading(
      new THREE.MeshPhysicalMaterial({
        map: texBundle.pantsOrSashAlbedo,
        bumpMap: texBundle.outfitBump,
        bumpScale: 0.004,
        roughness: isMale ? 0.8 : 0.62,
        sheen: isMale ? 0.16 : 0.62,
        sheenColor: new THREE.Color(isMale ? '#738ca6' : '#ffd8e4'),
        side: THREE.DoubleSide,
      }),
      {
        shadowTint: isMale ? '#26304c' : '#c9789a',
        rimColor: isMale ? '#c2dcff' : '#ffe8f0',
        rimStrength: 0.38,
        celSteps: 3.2,
      },
    ),
  );

  const innerShirtMat = track(
    applyAnimeCelShading(
      new THREE.MeshPhysicalMaterial({
        color: '#faf6ee',
        bumpMap: texBundle.outfitBump,
        bumpScale: 0.003,
        roughness: 0.78,
        sheen: 0.28,
      }),
      { shadowTint: '#b8b4cc', rimColor: '#fff8de', rimStrength: 0.35, celSteps: 3.0 },
    ),
  );

  const shoeMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({
        color: isMale ? '#f2ede4' : '#bf906a',
        roughness: 0.6,
      }),
      { shadowTint: '#8d7a88', rimColor: '#fff0c8', rimStrength: 0.32, celSteps: 3.0 },
    ),
  );
  const shoeSoleMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({
        color: isMale ? '#e0dad0' : '#7b5941',
        roughness: 0.82,
      }),
      { shadowTint: '#594b56', rimStrength: 0.2, celSteps: 2.8 },
    ),
  );

  // Subtle warm mahogany ink outlines that deform cleanly with SkinnedMesh bones
  const charOutlineMat = track(createAnimeOutlineMaterial('#3d231d', 0.0024));
  const thinOutlineMat = track(createAnimeOutlineMaterial('#3d231d', 0.0016));

  // Helper to instantiate & bind SkinnedMesh directly under root (with optional ink outline)
  const addSkinnedPart = (geo: THREE.BufferGeometry, mat: THREE.Material, withOutline = true) => {
    track(geo);
    if (withOutline) {
      const { main, outline } = createOutlinedSkinnedMesh(geo, mat, charOutlineMat, skeleton);
      root.add(main, outline);
      return main;
    }
    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.bind(skeleton);
    root.add(mesh);
    return mesh;
  };

  // --- WORLD-REST COORDINATES FOR CONTINUOUS SKINNED ANATOMY ---
  const neckBaseY = hipY + spineH + chestH;
  const neckTopY = neckBaseY + neckH;
  const shoulderWorldY = neckBaseY + shoulderY;
  const elbowWorldY = shoulderWorldY - upperArmLen;
  const wristWorldY = elbowWorldY - foreArmLen;
  const hipWorldY = hipY - 0.02;
  const kneeWorldY = hipWorldY - thighLen;
  const ankleWorldY = kneeWorldY - shinLen;

  // 1. CONTINUOUS SCULPTED NECK (skin) + TORSO GARMENT
  addSkinnedPart(
    buildLoftedSkinnedGeo(
      [
        { center: [0, neckBaseY - 0.04, 0.01], rx: isMale ? 0.068 : 0.056, rz: isMale ? 0.064 : 0.054, boneA: B_CHEST, boneB: B_NECK, weightA: 0.7 },
        { center: [0, neckBaseY + 0.04, 0.005], rx: isMale ? 0.053 : 0.043, rz: isMale ? 0.052 : 0.042, boneA: B_NECK, boneB: B_CHEST, weightA: 0.75 },
        { center: [0, neckTopY - 0.01, 0.005], rx: isMale ? 0.05 : 0.04, rz: isMale ? 0.051 : 0.041, boneA: B_NECK, boneB: B_HEAD, weightA: 0.65 },
        { center: [0, neckTopY + 0.05, 0.008], rx: isMale ? 0.048 : 0.039, rz: isMale ? 0.049 : 0.04, boneA: B_HEAD, boneB: B_NECK, weightA: 0.85 },
      ],
      18,
      true,
    ),
    bodySkinMat,
  );

  if (isMale) {
    // Inner Ivory Linen Shirt (neck collar -> chest -> waist)
    addSkinnedPart(
      buildLoftedSkinnedGeo(
        [
          { center: [0, hipY + 0.04, 0], rx: 0.148, rz: 0.105, boneA: B_HIPS, boneB: B_SPINE, weightA: 0.65 },
          { center: [0, hipY + spineH, 0.005], rx: 0.145, rz: 0.104, boneA: B_SPINE, boneB: B_HIPS, weightA: 0.8 },
          { center: [0, hipY + spineH + chestH * 0.6, 0.01], rx: 0.174, rz: 0.118, boneA: B_CHEST, boneB: B_SPINE, weightA: 0.8 },
          { center: [0, neckBaseY + 0.09, 0.005], rx: 0.158, rz: 0.102, boneA: B_CHEST, boneB: B_NECK, weightA: 0.85 },
          { center: [0, neckBaseY + 0.155, 0.005], rx: 0.072, rz: 0.068, boneA: B_NECK, boneB: B_CHEST, weightA: 0.55 },
        ],
        24,
        true,
      ),
      innerShirtMat,
    );

    // Tailored Modern Camel/Taupe Jacket (open front sculpted panels via partial C-rings or sculpted vest + sleeves)
    addSkinnedPart(
      buildLoftedSkinnedGeo(
        [
          { center: [0, hipY + 0.02, -0.01], rx: 0.162, rz: 0.116, boneA: B_HIPS, boneB: B_SPINE, weightA: 0.6 },
          { center: [0, hipY + spineH, -0.008], rx: 0.158, rz: 0.114, boneA: B_SPINE, boneB: B_HIPS, weightA: 0.78 },
          { center: [0, hipY + spineH + chestH * 0.65, -0.006], rx: 0.188, rz: 0.128, boneA: B_CHEST, boneB: B_SPINE, weightA: 0.82 },
          { center: [0, neckBaseY + 0.135, -0.008], rx: 0.174, rz: 0.112, boneA: B_CHEST, boneB: B_NECK, weightA: 0.9 },
        ],
        24,
        true,
      ),
      outfitMat,
    );

    // Subtle open white V-front collar insert over chest
    const vInsertGeo = track(
      buildLoftedSkinnedGeo(
        [
          { center: [0, hipY + spineH + 0.04, 0.115], rx: 0.036, rz: 0.015, boneA: B_SPINE, boneB: B_CHEST, weightA: 0.5 },
          { center: [0, neckBaseY + 0.04, 0.118], rx: 0.056, rz: 0.018, boneA: B_CHEST, boneB: B_SPINE, weightA: 0.9 },
          { center: [0, neckBaseY + 0.145, 0.068], rx: 0.058, rz: 0.024, boneA: B_CHEST, boneB: B_NECK, weightA: 0.8 },
        ],
        12,
        true,
      ),
    );
    addSkinnedPart(vInsertGeo, innerShirtMat);
  } else {
    // FEMALE: Continuous Floral Cream Midi Dress (Bodice -> Cinch Waist -> Flowing Pleated Midi Skirt)
    addSkinnedPart(
      buildLoftedSkinnedGeo(
        [
          { center: [0, hipY + 0.01, 0], rx: 0.125, rz: 0.095, boneA: B_HIPS, boneB: B_SPINE, weightA: 0.6 },
          { center: [0, hipY + spineH * 0.72, 0.004], rx: 0.106, rz: 0.082, boneA: B_SPINE, boneB: B_HIPS, weightA: 0.85 },
          { center: [0, hipY + spineH + chestH * 0.45, 0.015], rx: 0.138, rz: 0.106, boneA: B_CHEST, boneB: B_SPINE, weightA: 0.78 },
          { center: [0, neckBaseY + 0.09, 0.008], rx: 0.142, rz: 0.092, boneA: B_CHEST, boneB: B_SPINE, weightA: 0.95 },
          { center: [0, neckBaseY + 0.128, 0.004], rx: 0.082, rz: 0.068, boneA: B_CHEST, boneB: B_NECK, weightA: 0.8 },
        ],
        28,
        true,
      ),
      outfitMat,
    );

    // Rose-Pink Waist Sash Belt
    addSkinnedPart(
      buildLoftedSkinnedGeo(
        [
          { center: [0, hipY + spineH * 0.56, 0.004], rx: 0.114, rz: 0.089, boneA: B_SPINE, boneB: B_HIPS, weightA: 0.75 },
          { center: [0, hipY + spineH * 0.84, 0.004], rx: 0.112, rz: 0.088, boneA: B_SPINE, boneB: B_HIPS, weightA: 0.9 },
        ],
        24,
        true,
      ),
      accentClothMat,
    );

    // Flowing Draped Rose-Pink Chiffon Shawl over right shoulder & trailing gracefully behind
    addSkinnedPart(
      buildLoftedSkinnedGeo(
        [
          { center: [0.09, hipY - 0.16, -0.145], rx: 0.048, rz: 0.014, boneA: B_SHAWL, boneB: B_HIPS, weightA: 0.85 },
          { center: [0.11, hipY + 0.08, -0.135], rx: 0.056, rz: 0.018, boneA: B_SHAWL, boneB: B_SPINE, weightA: 0.75 },
          { center: [0.13, hipY + spineH + chestH * 0.5, -0.105], rx: 0.05, rz: 0.024, boneA: B_CHEST, boneB: B_SHAWL, weightA: 0.7 },
          { center: [0.115, shoulderWorldY + 0.025, 0.0], rx: 0.046, rz: 0.036, boneA: B_CHEST, boneB: B_R_SHLD, weightA: 0.85 },
        ],
        14,
        true,
      ),
      accentClothMat,
      false,
    );

    // Flowing Pleated Floral A-Line Midi Skirt (open hem -> no backface ink shell inside skirt)
    addSkinnedPart(
      buildLoftedSkinnedGeo(
        [
          { center: [0, hipY - 0.56, 0.005], rx: 0.305, rz: 0.255, boneA: B_SKIRT_F, boneB: B_SKIRT_B, weightA: 0.5, pleatAmp: 0.065, pleatCount: 10 },
          { center: [0, hipY - 0.38, 0.004], rx: 0.255, rz: 0.21, boneA: B_SKIRT_F, boneB: B_SKIRT_B, weightA: 0.5, pleatAmp: 0.05, pleatCount: 10 },
          { center: [0, hipY - 0.18, 0.003], rx: 0.19, rz: 0.155, boneA: B_HIPS, boneB: B_SKIRT_F, weightA: 0.65, pleatAmp: 0.03, pleatCount: 10 },
          { center: [0, hipY + 0.02, 0.002], rx: 0.13, rz: 0.1, boneA: B_HIPS, boneB: B_SPINE, weightA: 0.85 },
        ],
        36,
        false,
      ),
      outfitMat,
      false,
    );
  }

  // 2. CONTINUOUS SKINNED ARMS + 5-FINGERED ARTICULATED HANDS
  ([-1, 1] as const).forEach((side) => {
    const sx = side * shoulderX;
    const shldIdx = side < 0 ? B_L_SHLD : B_R_SHLD;
    const armIdx = side < 0 ? B_L_ARM : B_R_ARM;
    const foreIdx = side < 0 ? B_L_FORE : B_R_FORE;
    const handIdx = side < 0 ? B_L_HAND : B_R_HAND;
    const fingIdx = side < 0 ? B_L_FING : B_R_FING;

    // Upper sleeve (tailored jacket sleeve for male, soft 3/4 floral sleeve for female)
    const sleeveEnd = isMale ? elbowWorldY + 0.01 : elbowWorldY - 0.02;
    addSkinnedPart(
      buildLoftedSkinnedGeo(
        [
          { center: [sx, sleeveEnd, 0], rx: isMale ? 0.052 : 0.044, rz: isMale ? 0.052 : 0.044, boneA: foreIdx, boneB: armIdx, weightA: 0.45 },
          { center: [sx, (shoulderWorldY + sleeveEnd) * 0.5, 0], rx: isMale ? 0.056 : 0.045, rz: isMale ? 0.056 : 0.045, boneA: armIdx, boneB: foreIdx, weightA: 0.92 },
          { center: [sx, shoulderWorldY - 0.01, 0], rx: isMale ? 0.06 : 0.048, rz: isMale ? 0.06 : 0.048, boneA: armIdx, boneB: shldIdx, weightA: 0.72 },
          { center: [sx * 0.86, shoulderWorldY + 0.012, 0], rx: isMale ? 0.056 : 0.044, rz: isMale ? 0.056 : 0.044, boneA: shldIdx, boneB: B_CHEST, weightA: 0.65 },
        ],
        16,
        true,
      ),
      outfitMat,
    );

    // Continuous bare forearm + wrist (bends cleanly at elbow & wrist)
    const armStart = isMale ? shoulderWorldY - 0.14 : elbowWorldY + 0.04;
    addSkinnedPart(
      buildLoftedSkinnedGeo(
        [
          { center: [sx, wristWorldY - 0.005, 0], rx: isMale ? 0.029 : 0.023, rz: isMale ? 0.024 : 0.02, boneA: handIdx, boneB: foreIdx, weightA: 0.4 },
          { center: [sx, THREE.MathUtils.lerp(elbowWorldY, wristWorldY, 0.6), 0], rx: isMale ? 0.036 : 0.028, rz: isMale ? 0.033 : 0.026, boneA: foreIdx, boneB: handIdx, weightA: 0.95 },
          { center: [sx, elbowWorldY, 0], rx: isMale ? 0.041 : 0.032, rz: isMale ? 0.039 : 0.03, boneA: foreIdx, boneB: armIdx, weightA: 0.52 },
          { center: [sx, armStart, 0], rx: isMale ? 0.044 : 0.035, rz: isMale ? 0.042 : 0.033, boneA: armIdx, boneB: foreIdx, weightA: 0.9 },
        ],
        16,
        true,
      ),
      bodySkinMat,
    );

    // 5-Fingered Articulated Hand
    addSkinnedPart(
      buildArticulatedHandGeo([sx, wristWorldY, 0], side, handIdx, fingIdx, isMale),
      bodySkinMat,
    );
  });

  // Hand tip marker right at the right index/middle fingertip for 3D flower contact alignment
  const handTipMarker = new THREE.Object3D();
  handTipMarker.position.set(0, -0.068, 0.015);
  rightFingers.add(handTipMarker);

  // 3. CONTINUOUS SKINNED LEGS & MODERN FOOTWEAR
  ([-1, 1] as const).forEach((side) => {
    const lx = side * hipX;
    const thighIdx = side < 0 ? B_L_THIGH : B_R_THIGH;
    const shinIdx = side < 0 ? B_L_SHIN : B_R_SHIN;
    const footIdx = side < 0 ? B_L_FOOT : B_R_FOOT;

    const legGeo = buildLoftedSkinnedGeo(
      [
        { center: [lx, ankleWorldY, 0], rx: isMale ? 0.044 : 0.029, rz: isMale ? 0.045 : 0.03, boneA: footIdx, boneB: shinIdx, weightA: 0.35 },
        { center: [lx, THREE.MathUtils.lerp(kneeWorldY, ankleWorldY, 0.45), -0.004], rx: isMale ? 0.056 : 0.043, rz: isMale ? 0.058 : 0.045, boneA: shinIdx, boneB: footIdx, weightA: 0.94 },
        { center: [lx, kneeWorldY, 0.004], rx: isMale ? 0.058 : 0.043, rz: isMale ? 0.06 : 0.044, boneA: shinIdx, boneB: thighIdx, weightA: 0.5 },
        { center: [lx, THREE.MathUtils.lerp(hipWorldY, kneeWorldY, 0.45), 0], rx: isMale ? 0.072 : 0.058, rz: isMale ? 0.074 : 0.06, boneA: thighIdx, boneB: shinIdx, weightA: 0.95 },
        { center: [lx, hipWorldY + 0.03, 0], rx: isMale ? 0.084 : 0.068, rz: isMale ? 0.086 : 0.072, boneA: thighIdx, boneB: B_HIPS, weightA: 0.65 },
      ],
      18,
      true,
    );
    addSkinnedPart(legGeo, isMale ? accentClothMat : bodySkinMat);

    // Sculpted Modern Footwear attached to Foot Bone
    const footPivot = new THREE.Group();
    footPivot.position.set(0, 0, 0);
    (side < 0 ? leftFoot : rightFoot).add(footPivot);

    if (isMale) {
      // Sleek minimalist white & tan leather modern sneakers
      const sole = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.044, 0.135, 6, 12)),
        shoeSoleMat,
      );
      sole.rotation.x = Math.PI / 2;
      sole.scale.set(1.02, 1.0, 0.42);
      sole.position.set(0, -0.04, 0.045);
      sole.castShadow = true;
      footPivot.add(sole);

      const upper = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.041, 0.125, 8, 12)),
        shoeMat,
      );
      upper.rotation.x = Math.PI / 2;
      upper.scale.set(0.98, 0.95, 0.68);
      upper.position.set(0, -0.02, 0.042);
      upper.castShadow = true;
      footPivot.add(upper);

      const heelTab = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.036, 0.038, 0.035, 12)),
        outfitMat,
      );
      heelTab.position.set(0, -0.005, -0.015);
      footPivot.add(heelTab);
    } else {
      // Delicate romantic strappy garden sandals (showing sculpted foot + ankle strap)
      const footSkin = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.032, 0.11, 8, 12)),
        bodySkinMat,
      );
      footSkin.rotation.x = Math.PI / 2;
      footSkin.scale.set(1.0, 0.95, 0.56);
      footSkin.position.set(0, -0.022, 0.042);
      footSkin.castShadow = true;
      footPivot.add(footSkin);

      const sandalSole = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.036, 0.122, 6, 12)),
        shoeSoleMat,
      );
      sandalSole.rotation.x = Math.PI / 2;
      sandalSole.scale.set(1.04, 1.0, 0.25);
      sandalSole.position.set(0, -0.042, 0.045);
      sandalSole.castShadow = true;
      footPivot.add(sandalSole);

      const toeStrap = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.034, 0.006, 6, 14)),
        shoeMat,
      );
      toeStrap.scale.set(1.05, 0.65, 1);
      toeStrap.position.set(0, -0.022, 0.072);
      footPivot.add(toeStrap);

      const ankleStrap = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.033, 0.0055, 6, 14)),
        shoeMat,
      );
      ankleStrap.rotation.x = Math.PI / 2;
      ankleStrap.position.set(0, 0.008, 0.002);
      footPivot.add(ankleStrap);
    }
  });

  // --- SCULPTED 3D ANIME HEAD, EXPRESSIVE JEWEL EYES, DOUBLE EYELID CREASE & BLINKING ---
  const sculptedHeadGeo = track(createSculptedHeadGeometry(isMale));
  const headMesh = new THREE.Mesh(sculptedHeadGeo, skinMat);
  headMesh.position.set(0, 0.068, 0.006);
  headMesh.castShadow = true;
  head.add(headMesh);

  const headOutline = new THREE.Mesh(sculptedHeadGeo, thinOutlineMat);
  headOutline.position.copy(headMesh.position);
  head.add(headOutline);

  // Sculpted Ears
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(track(new THREE.SphereGeometry(0.021, 10, 10)), bodySkinMat);
    ear.scale.set(0.38, 0.95, 0.65);
    ear.rotation.z = side * -0.14;
    ear.rotation.y = side * 0.22;
    ear.position.set(side * (isMale ? 0.098 : 0.091), 0.06, -0.006);
    head.add(ear);
  });

  // 3D Expressive Jewel Anime Eyeballs + Sweeping Winged Lashes + Upper Crease + Blink Lids
  const eyeX = isMale ? 0.032 : 0.031;
  const eyeY = 0.07;
  const eyeZ = isMale ? 0.087 : 0.082;
  const eyeRadius = isMale ? 0.0172 : 0.0185;
  const eyeGeo = track(new THREE.SphereGeometry(eyeRadius, 20, 18));
  eyeGeo.rotateY(-Math.PI / 2);

  const lashMat = track(
    new THREE.MeshStandardMaterial({
      color: isMale ? '#221614' : '#1b1116',
      roughness: 0.45,
    }),
  );
  const creaseMat = track(
    new THREE.MeshBasicMaterial({
      color: '#a86b5c',
    }),
  );
  const browMat = track(
    new THREE.MeshStandardMaterial({
      color: isMale ? '#3f2618' : '#2a1c22',
      roughness: 0.72,
    }),
  );

  const eyeLids: THREE.Mesh[] = [];
  const eyeLashes: THREE.Mesh[] = [];
  const eyeBalls: THREE.Mesh[] = [];

  [-1, 1].forEach((side) => {
    const eyeball = new THREE.Mesh(eyeGeo, eyeMat);
    eyeball.position.set(side * eyeX, eyeY, eyeZ);
    // Gentle anime oval eye ratio (slightly taller)
    eyeball.scale.set(1.04, isMale ? 1.08 : 1.16, 0.86);
    head.add(eyeball);
    eyeBalls.push(eyeball);

    // Animated upper eyelid (closes smoothly during anime blink)
    const upperLid = new THREE.Mesh(
      track(
        new THREE.SphereGeometry(
          eyeRadius * 1.08,
          16,
          10,
          0,
          Math.PI * 2,
          0,
          Math.PI * 0.46,
        ),
      ),
      bodySkinMat,
    );
    upperLid.scale.set(1.06, isMale ? 1.1 : 1.18, 0.9);
    upperLid.rotation.x = -0.32;
    upperLid.position.set(side * eyeX, eyeY + 0.001, eyeZ);
    head.add(upperLid);
    eyeLids.push(upperLid);

    // Expressive sweeping winged anime upper lash line
    const lashArc = new THREE.Mesh(
      track(
        new THREE.TorusGeometry(
          eyeRadius * 1.04,
          isMale ? 0.0019 : 0.0026,
          6,
          16,
          Math.PI * 0.88,
        ),
      ),
      lashMat,
    );
    lashArc.scale.set(1.04, isMale ? 1.08 : 1.15, 0.9);
    lashArc.rotation.set(0.32, side * 0.16, 0.22);
    lashArc.position.set(side * eyeX, eyeY + 0.002, eyeZ + 0.002);
    head.add(lashArc);
    eyeLashes.push(lashArc);

    // Classic delicate anime upper double-eyelid crease arc
    const creaseArc = new THREE.Mesh(
      track(
        new THREE.TorusGeometry(eyeRadius * 1.14, 0.00075, 4, 14, Math.PI * 0.65),
      ),
      creaseMat,
    );
    creaseArc.rotation.set(0.28, side * 0.15, 0.54);
    creaseArc.position.set(side * eyeX, eyeY + 0.007, eyeZ + 0.003);
    head.add(creaseArc);

    // Crisp expressive anime arched eyebrow
    const browPts = isMale
      ? [
          new THREE.Vector3(-side * 0.017, 0, 0),
          new THREE.Vector3(0, 0.004, 0.004),
          new THREE.Vector3(side * 0.018, -0.001, -0.003),
        ]
      : [
          new THREE.Vector3(-side * 0.016, -0.001, 0),
          new THREE.Vector3(0, 0.0055, 0.004),
          new THREE.Vector3(side * 0.017, -0.0025, -0.004),
        ];
    const browCurve = new THREE.CatmullRomCurve3(browPts);
    const browMesh = new THREE.Mesh(
      track(new THREE.TubeGeometry(browCurve, 8, isMale ? 0.0028 : 0.002, 6, false)),
      browMat,
    );
    browMesh.position.set(side * eyeX, eyeY + 0.025, eyeZ + 0.008);
    head.add(browMesh);
  });

  // --- LAYERED ANIME HAIR WITH FEATHERED ALPHA STRANDS, ANGEL HALO & SWAY BONES ---
  if (isMale) {
    const crownGeo = track(new THREE.SphereGeometry(0.112, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.57));
    const crownCap = new THREE.Mesh(crownGeo, hairSolidMat);
    crownCap.scale.set(0.99, 1.13, 1.05);
    crownCap.position.set(0, 0.078, -0.008);
    crownCap.rotation.x = -0.18;
    crownCap.castShadow = true;
    head.add(crownCap);

    const crownOutline = new THREE.Mesh(crownGeo, thinOutlineMat);
    crownOutline.scale.copy(crownCap.scale);
    crownOutline.position.copy(crownCap.position);
    crownOutline.rotation.copy(crownCap.rotation);
    head.add(crownOutline);

    // Back taper
    const backHair = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.105, 18, 14, Math.PI * 0.45, Math.PI * 1.1, 0, Math.PI * 0.65)),
      hairSolidMat,
    );
    backHair.scale.set(0.96, 1.05, 0.98);
    backHair.position.set(0, 0.055, -0.015);
    head.add(backHair);

    // Feathered anime layered fringe & side locks
    const fringeSpecs: { pos: [number, number, number]; rot: [number, number, number]; w: number; h: number }[] = [
      { pos: [-0.028, 0.144, 0.088], rot: [0.46, 0.22, -0.25], w: 0.098, h: 0.092 },
      { pos: [0.026, 0.146, 0.09], rot: [0.48, -0.24, 0.2], w: 0.098, h: 0.088 },
      { pos: [0.0, 0.164, 0.068], rot: [0.68, 0.05, -0.15], w: 0.118, h: 0.095 },
      { pos: [-0.084, 0.108, 0.036], rot: [0.22, 1.1, -0.15], w: 0.088, h: 0.1 },
      { pos: [0.084, 0.108, 0.036], rot: [0.22, -1.1, 0.15], w: 0.088, h: 0.1 },
    ];
    fringeSpecs.forEach((fs) => {
      const cardGeo = track(new THREE.PlaneGeometry(fs.w, fs.h, 2, 2));
      const cPos = cardGeo.attributes.position;
      for (let i = 0; i < cPos.count; i++) {
        const px = cPos.getX(i);
        cPos.setZ(i, -(px * px) * 2.2);
      }
      cardGeo.computeVertexNormals();
      const card = new THREE.Mesh(cardGeo, hairStrandMat);
      card.position.set(...fs.pos);
      card.rotation.set(...fs.rot);
      head.add(card);
    });
  } else {
    // FEMALE: Long flowing wavy anime hair + soft hime face-framing locks + sakura hairpiece
    const crownGeo = track(new THREE.SphereGeometry(0.108, 26, 20, 0, Math.PI * 2, 0, Math.PI * 0.6));
    const crownCap = new THREE.Mesh(crownGeo, hairSolidMat);
    crownCap.scale.set(1.0, 1.15, 1.06);
    crownCap.position.set(0, 0.076, -0.008);
    crownCap.rotation.x = -0.14;
    crownCap.castShadow = true;
    head.add(crownCap);

    const crownOutline = new THREE.Mesh(crownGeo, thinOutlineMat);
    crownOutline.scale.copy(crownCap.scale);
    crownOutline.position.copy(crownCap.position);
    crownOutline.rotation.copy(crownCap.rotation);
    head.add(crownOutline);

    // Parted sweeping anime bangs & temple locks
    [-1, 1].forEach((side) => {
      const bangGeo = track(new THREE.PlaneGeometry(0.088, 0.12, 2, 3));
      const bPos = bangGeo.attributes.position;
      for (let i = 0; i < bPos.count; i++) {
        const px = bPos.getX(i);
        const py = bPos.getY(i);
        bPos.setZ(i, -(px * px) * 2.5 + Math.sin(py * 18) * 0.005);
      }
      bangGeo.computeVertexNormals();
      const bang = new THREE.Mesh(bangGeo, hairStrandMat);
      bang.position.set(side * 0.058, 0.114, 0.068);
      bang.rotation.set(0.18, side * 0.58, side * 0.24);
      head.add(bang);

      const sideLockGeo = track(new THREE.PlaneGeometry(0.095, 0.29, 2, 5));
      const slPos = sideLockGeo.attributes.position;
      for (let i = 0; i < slPos.count; i++) {
        const py = slPos.getY(i);
        slPos.setZ(i, Math.sin(py * 24) * 0.012);
      }
      sideLockGeo.computeVertexNormals();
      const sideLock = new THREE.Mesh(sideLockGeo, hairStrandMat);
      sideLock.position.set(side * 0.098, -0.032, 0.012);
      sideLock.rotation.set(0.06, side * 1.15, side * -0.08);
      head.add(sideLock);
    });

    // Long flowing wavy anime back hair cascade skinned to Head -> HairBack1 -> HairBack2
    const headRestY = neckTopY + headH;
    const buildHairCascade = (offsetX: number, offsetZ: number, width: number, curveZ: number) => {
      const rings: CrossSectionRing[] = [];
      const steps = 8;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const y = headRestY + 0.1 - (1 - t) * 0.48;
        const z = offsetZ - Math.sin((1 - t) * Math.PI * 0.75) * curveZ;
        const w = width * (0.65 + 0.35 * Math.sin(t * Math.PI * 0.8 + 0.3));
        const boneA = t > 0.65 ? B_HEAD : t > 0.3 ? B_HAIR1 : B_HAIR2;
        const boneB = t > 0.65 ? B_HAIR1 : t > 0.3 ? B_HAIR2 : B_HAIR1;
        const wA = t > 0.65 ? (t - 0.65) / 0.35 : t > 0.3 ? (t - 0.3) / 0.35 : 0.85;
        rings.push({
          center: [offsetX, y, z],
          rx: w,
          rz: 0.042 * (0.5 + t * 0.5),
          boneA,
          boneB,
          weightA: wA,
          pleatAmp: 0.09,
          pleatCount: 6,
        });
      }
      return buildLoftedSkinnedGeo(rings, 18, false);
    };
    addSkinnedPart(buildHairCascade(0, -0.072, 0.118, 0.045), hairSolidMat, false);

    // Layered alpha-strand trailing hair curtain for wispy realism at the tips
    const trailCardGeo = track(new THREE.PlaneGeometry(0.24, 0.38, 3, 6));
    const tcPos = trailCardGeo.attributes.position;
    for (let i = 0; i < tcPos.count; i++) {
      const py = tcPos.getY(i);
      const px = tcPos.getX(i);
      tcPos.setZ(i, -(px * px) * 1.8 + Math.sin(py * 22) * 0.01);
    }
    trailCardGeo.computeVertexNormals();
    const trailCard = new THREE.Mesh(trailCardGeo, hairStrandMat);
    trailCard.position.set(0, -0.14, -0.045);
    trailCard.rotation.x = 0.08;
    hairBack1.add(trailCard);

    // Romantic Floral Hairpiece (pink & golden meadow blossoms tucked behind right ear)
    const hairClip = new THREE.Group();
    hairClip.position.set(0.088, 0.092, -0.032);
    hairClip.rotation.set(0.15, 0.9, -0.15);
    const clipColors = ['#f598b0', '#ffd466', '#fce0e8'];
    const blossomGeo = track(new THREE.SphereGeometry(0.013, 8, 8));
    [
      [0, 0, 0, 1.15, 0],
      [-0.018, 0.014, -0.003, 0.95, 1],
      [0.014, -0.015, 0.004, 0.85, 2],
    ].forEach(([bx, by, bz, bs, ci]) => {
      const fm = new THREE.MeshStandardMaterial({
        color: clipColors[ci],
        roughness: 0.45,
      });
      track(fm);
      const fl = new THREE.Mesh(blossomGeo, fm);
      fl.position.set(bx, by, bz);
      fl.scale.set(bs, bs, bs * 0.55);
      hairClip.add(fl);
    });
    head.add(hairClip);
  }

  // --- KEYFRAMED SKELETAL ANIMATION CLIPS (AnimationMixer) ---
  const idleClip = new THREE.AnimationClip('idle', 3.6, [
    makePosTrack('Hips', [0, 1.8, 3.6], [
      [0, hipY, 0],
      [0, hipY + 0.008, 0],
      [0, hipY, 0],
    ]),
    makeQuatTrack('Chest', [0, 1.8, 3.6], [
      [0, 0, 0],
      [-0.025, 0.015, 0],
      [0, 0, 0],
    ]),
    makeQuatTrack('Head', [0, 1.8, 3.6], [
      [0.01, -0.03, 0],
      [-0.02, 0.04, 0.015],
      [0.01, -0.03, 0],
    ]),
    makeQuatTrack('LeftArm', [0, 1.8, 3.6], [
      [0.03, 0, -0.07],
      [-0.02, 0, -0.09],
      [0.03, 0, -0.07],
    ]),
    makeQuatTrack('RightArm', [0, 1.8, 3.6], [
      [-0.02, 0, 0.07],
      [0.03, 0, 0.09],
      [-0.02, 0, 0.07],
    ]),
    makeQuatTrack('LeftForeArm', [0, 1.8, 3.6], [
      [-0.14, 0, 0],
      [-0.18, 0, 0],
      [-0.14, 0, 0],
    ]),
    makeQuatTrack('RightForeArm', [0, 1.8, 3.6], [
      [-0.14, 0, 0],
      [-0.18, 0, 0],
      [-0.14, 0, 0],
    ]),
    makeQuatTrack('HairBack1', [0, 1.8, 3.6], [
      [0.04, 0, 0],
      [0.08, 0, 0.02],
      [0.04, 0, 0],
    ]),
  ]);

  const walkT = [0, 0.25, 0.5, 0.75, 1.0];
  const walkClip = new THREE.AnimationClip('walk', 1.0, [
    makePosTrack('Hips', walkT, [
      [0, hipY - 0.012, 0],
      [0, hipY + 0.018, 0],
      [0, hipY - 0.012, 0],
      [0, hipY + 0.018, 0],
      [0, hipY - 0.012, 0],
    ]),
    makeQuatTrack('Hips', walkT, [
      [0.02, 0.05, 0.025],
      [0.02, 0.0, 0],
      [0.02, -0.05, -0.025],
      [0.02, 0.0, 0],
      [0.02, 0.05, 0.025],
    ]),
    makeQuatTrack('Spine', walkT, [
      [0.04, -0.04, 0],
      [0.04, 0, 0],
      [0.04, 0.04, 0],
      [0.04, 0, 0],
      [0.04, -0.04, 0],
    ]),
    makeQuatTrack('Chest', walkT, [
      [0.02, -0.05, 0],
      [0.02, 0, 0],
      [0.02, 0.05, 0],
      [0.02, 0, 0],
      [0.02, -0.05, 0],
    ]),
    makeQuatTrack('LeftUpLeg', walkT, [
      [-0.46, 0, 0],
      [0.02, 0, 0],
      [0.44, 0, 0],
      [0.12, 0, 0],
      [-0.46, 0, 0],
    ]),
    makeQuatTrack('LeftLeg', walkT, [
      [0.12, 0, 0],
      [0.08, 0, 0],
      [0.52, 0, 0],
      [0.64, 0, 0],
      [0.12, 0, 0],
    ]),
    makeQuatTrack('RightUpLeg', walkT, [
      [0.44, 0, 0],
      [0.12, 0, 0],
      [-0.46, 0, 0],
      [0.02, 0, 0],
      [0.44, 0, 0],
    ]),
    makeQuatTrack('RightLeg', walkT, [
      [0.52, 0, 0],
      [0.64, 0, 0],
      [0.12, 0, 0],
      [0.08, 0, 0],
      [0.52, 0, 0],
    ]),
    makeQuatTrack('LeftArm', walkT, [
      [0.34, 0, -0.08],
      [0.04, 0, -0.09],
      [-0.36, 0, -0.08],
      [-0.04, 0, -0.09],
      [0.34, 0, -0.08],
    ]),
    makeQuatTrack('LeftForeArm', walkT, [
      [-0.22, 0, 0],
      [-0.32, 0, 0],
      [-0.44, 0, 0],
      [-0.28, 0, 0],
      [-0.22, 0, 0],
    ]),
    makeQuatTrack('RightArm', walkT, [
      [-0.36, 0, 0.08],
      [-0.04, 0, 0.09],
      [0.34, 0, 0.08],
      [0.04, 0, 0.09],
      [-0.36, 0, 0.08],
    ]),
    makeQuatTrack('RightForeArm', walkT, [
      [-0.44, 0, 0],
      [-0.28, 0, 0],
      [-0.22, 0, 0],
      [-0.32, 0, 0],
      [-0.44, 0, 0],
    ]),
    makeQuatTrack('HairBack1', walkT, [
      [0.14, 0, 0.03],
      [0.2, 0, 0],
      [0.14, 0, -0.03],
      [0.2, 0, 0],
      [0.14, 0, 0.03],
    ]),
    ...(skirtFront && skirtBack
      ? [
          makeQuatTrack('SkirtFront', walkT, [
            [-0.24, 0, 0],
            [-0.1, 0, 0],
            [-0.22, 0, 0],
            [-0.1, 0, 0],
            [-0.24, 0, 0],
          ]),
          makeQuatTrack('SkirtBack', walkT, [
            [0.22, 0, 0],
            [0.12, 0, 0],
            [0.24, 0, 0],
            [0.12, 0, 0],
            [0.22, 0, 0],
          ]),
        ]
      : []),
  ]);

  const runT = [0, 0.17, 0.34, 0.51, 0.68];
  const runClip = new THREE.AnimationClip('run', 0.68, [
    makePosTrack('Hips', runT, [
      [0, hipY - 0.035, 0],
      [0, hipY + 0.045, 0],
      [0, hipY - 0.035, 0],
      [0, hipY + 0.045, 0],
      [0, hipY - 0.035, 0],
    ]),
    makeQuatTrack('Spine', runT, [
      [0.18, -0.07, 0],
      [0.18, 0, 0],
      [0.18, 0.07, 0],
      [0.18, 0, 0],
      [0.18, -0.07, 0],
    ]),
    makeQuatTrack('LeftUpLeg', runT, [
      [-0.78, 0, 0],
      [0.05, 0, 0],
      [0.72, 0, 0],
      [-0.25, 0, 0],
      [-0.78, 0, 0],
    ]),
    makeQuatTrack('LeftLeg', runT, [
      [0.28, 0, 0],
      [0.18, 0, 0],
      [1.05, 0, 0],
      [0.95, 0, 0],
      [0.28, 0, 0],
    ]),
    makeQuatTrack('RightUpLeg', runT, [
      [0.72, 0, 0],
      [-0.25, 0, 0],
      [-0.78, 0, 0],
      [0.05, 0, 0],
      [0.72, 0, 0],
    ]),
    makeQuatTrack('RightLeg', runT, [
      [1.05, 0, 0],
      [0.95, 0, 0],
      [0.28, 0, 0],
      [0.18, 0, 0],
      [1.05, 0, 0],
    ]),
    makeQuatTrack('LeftArm', runT, [
      [0.62, 0, -0.12],
      [0, 0, -0.14],
      [-0.68, 0, -0.12],
      [0, 0, -0.14],
      [0.62, 0, -0.12],
    ]),
    makeQuatTrack('LeftForeArm', runT, [
      [-1.08, 0, 0],
      [-1.12, 0, 0],
      [-1.16, 0, 0],
      [-1.12, 0, 0],
      [-1.08, 0, 0],
    ]),
    makeQuatTrack('RightArm', runT, [
      [-0.68, 0, 0.12],
      [0, 0, 0.14],
      [0.62, 0, 0.12],
      [0, 0, 0.14],
      [-0.68, 0, 0.12],
    ]),
    makeQuatTrack('RightForeArm', runT, [
      [-1.16, 0, 0],
      [-1.12, 0, 0],
      [-1.08, 0, 0],
      [-1.12, 0, 0],
      [-1.16, 0, 0],
    ]),
    makeQuatTrack('HairBack1', runT, [
      [0.34, 0, 0.04],
      [0.42, 0, 0],
      [0.34, 0, -0.04],
      [0.42, 0, 0],
      [0.34, 0, 0.04],
    ]),
  ]);

  // Graceful gentle crouch/lean & fingertip flower touch pose (matching reference panel 2)
  const reachT = [0, 0.6, 1.4];
  const reachClip = new THREE.AnimationClip('reach', 1.4, [
    makePosTrack('Hips', reachT, [
      [0, hipY - 0.12, -0.04],
      [0, hipY - 0.14, -0.05],
      [0, hipY - 0.12, -0.04],
    ]),
    makeQuatTrack('Spine', reachT, [
      [0.24, 0.06, 0],
      [0.27, 0.07, 0],
      [0.24, 0.06, 0],
    ]),
    makeQuatTrack('Chest', reachT, [
      [0.14, 0.06, 0],
      [0.16, 0.08, 0],
      [0.14, 0.06, 0],
    ]),
    makeQuatTrack('Neck', reachT, [
      [-0.14, -0.04, 0],
      [-0.16, -0.04, 0],
      [-0.14, -0.04, 0],
    ]),
    makeQuatTrack('LeftUpLeg', reachT, [
      [-0.58, 0, -0.05],
      [-0.62, 0, -0.05],
      [-0.58, 0, -0.05],
    ]),
    makeQuatTrack('LeftLeg', reachT, [
      [0.82, 0, 0],
      [0.86, 0, 0],
      [0.82, 0, 0],
    ]),
    makeQuatTrack('RightUpLeg', reachT, [
      [-0.36, 0, 0.05],
      [-0.38, 0, 0.05],
      [-0.36, 0, 0.05],
    ]),
    makeQuatTrack('RightLeg', reachT, [
      [0.54, 0, 0],
      [0.58, 0, 0],
      [0.54, 0, 0],
    ]),
    makeQuatTrack('LeftArm', reachT, [
      [0.18, 0, -0.14],
      [0.2, 0, -0.15],
      [0.18, 0, -0.14],
    ]),
    makeQuatTrack('LeftForeArm', reachT, [
      [-0.32, 0, 0],
      [-0.36, 0, 0],
      [-0.32, 0, 0],
    ]),
    makeQuatTrack('RightFingers', reachT, [
      [-0.18, 0, 0],
      [-0.28, 0, 0],
      [-0.18, 0, 0],
    ]),
  ]);

  const mixer = new THREE.AnimationMixer(root);
  const actions: Record<CharacterPoseState, THREE.AnimationAction> = {
    idle: mixer.clipAction(idleClip),
    walk: mixer.clipAction(walkClip),
    run: mixer.clipAction(runClip),
    reach: mixer.clipAction(reachClip),
  };

  actions.idle.play();

  // Layer 1 cylindrical hitbox for pointer hover & drag
  const hitboxGeo = track(new THREE.CylinderGeometry(0.36, 0.36, 1.78, 12));
  const hitboxMat = track(new THREE.MeshBasicMaterial({ visible: false }));
  const hitbox = new THREE.Mesh(hitboxGeo, hitboxMat);
  hitbox.position.y = 0.89;
  hitbox.layers.set(1);
  hitbox.userData.isCharacter = true;
  root.add(hitbox);

  return {
    gender,
    root,
    skeleton,
    mixer,
    actions,
    activePose: 'idle',
    bones: {
      hips,
      spine,
      chest,
      neck,
      head,
      leftShoulder,
      leftArm,
      leftForeArm,
      leftHand,
      rightShoulder,
      rightArm,
      rightForeArm,
      rightHand,
      rightFingers,
      leftUpLeg,
      leftLeg,
      leftFoot,
      rightUpLeg,
      rightLeg,
      rightFoot,
      hairBack1,
      hairBack2,
      skirtFront,
      skirtBack,
      shawlTail,
    },
    eyeBlinkGroup: {
      leftLid: eyeLids[0],
      rightLid: eyeLids[1],
      leftLash: eyeLashes[0],
      rightLash: eyeLashes[1],
      leftEye: eyeBalls[0],
      rightEye: eyeBalls[1],
    },
    handTipMarker,
    selectionRing,
    hitbox,
    reachBlend: 0,
    dispose: () => {
      mixer.stopAllAction();
      disposables.forEach((d) => d.dispose());
    },
  };
}

const _shoulderWorld = new THREE.Vector3();
const _toTargetLocal = new THREE.Vector3();

/**
 * Updates skeletal AnimationMixer crossfades (idle/walk/run/reach) plus additive
 * secondary wind motion on hair & shawl and precise world-space fingertip aim when touching a flower.
 */
export function updateCharacterAnimation(
  rig: CharacterRigHandle,
  pose: CharacterPoseState,
  elapsed: number,
  delta: number,
  moveSpeedNorm: number,
  reachTargetWorld: THREE.Vector3 | null,
) {
  // 1. Crossfade AnimationMixer states smoothly
  if (pose !== rig.activePose) {
    const prevAction = rig.actions[rig.activePose];
    const nextAction = rig.actions[pose];
    nextAction.reset();
    nextAction.setEffectiveTimeScale(1);
    nextAction.setEffectiveWeight(1);
    nextAction.play();
    prevAction.crossFadeTo(nextAction, 0.26, true);
    rig.activePose = pose;
  }

  if (pose === 'walk') {
    rig.actions.walk.timeScale = 0.8 + moveSpeedNorm * 0.45;
  } else if (pose === 'run') {
    rig.actions.run.timeScale = 0.92 + moveSpeedNorm * 0.35;
  }

  rig.mixer.update(delta);

  // 2. Smooth reach blend & world-space right-arm / head flower touch aiming
  const targetReach = pose === 'reach' ? 1 : 0;
  rig.reachBlend = THREE.MathUtils.damp(rig.reachBlend, targetReach, 6.5, delta);

  // Gentle anime breeze hair & shawl float + natural eye blinking!
  const breeze = Math.sin(elapsed * 1.65) * 0.045;
  rig.bones.hairBack1.rotation.x += breeze * 0.5;
  rig.bones.hairBack2.rotation.x += Math.sin(elapsed * 2.1 + 0.6) * 0.06;
  if (rig.bones.shawlTail) {
    rig.bones.shawlTail.rotation.x = 0.14 + Math.sin(elapsed * 1.45) * 0.08 + moveSpeedNorm * 0.28;
    rig.bones.shawlTail.rotation.z = Math.cos(elapsed * 1.2) * 0.05;
  }

  // Expressive periodic anime eye blink (~every 3.6 seconds, crisp 0.16s blink)
  const blinkPhase = (elapsed + (rig.gender === 'female' ? 1.1 : 0)) % 3.6;
  const blinkAmt =
    blinkPhase < 0.16 ? Math.sin((blinkPhase / 0.16) * Math.PI) : 0;
  const lidCloseX = THREE.MathUtils.lerp(-0.32, 0.95, blinkAmt);
  const eyeScaleY = (rig.gender === 'male' ? 1.08 : 1.16) * (1 - blinkAmt * 0.85);
  rig.eyeBlinkGroup.leftLid.rotation.x = lidCloseX;
  rig.eyeBlinkGroup.rightLid.rotation.x = lidCloseX;
  rig.eyeBlinkGroup.leftLash.rotation.x = 0.32 + blinkAmt * 0.65;
  rig.eyeBlinkGroup.rightLash.rotation.x = 0.32 + blinkAmt * 0.65;
  rig.eyeBlinkGroup.leftEye.scale.y = eyeScaleY;
  rig.eyeBlinkGroup.rightEye.scale.y = eyeScaleY;

  if (rig.reachBlend > 0.01 && reachTargetWorld) {
    rig.bones.rightArm.getWorldPosition(_shoulderWorld);
    _toTargetLocal.copy(reachTargetWorld).sub(_shoulderWorld);

    const invYaw = -rig.root.rotation.y;
    const cosY = Math.cos(invYaw);
    const sinY = Math.sin(invYaw);
    const lx = _toTargetLocal.x * cosY + _toTargetLocal.z * sinY;
    const lz = -_toTargetLocal.x * sinY + _toTargetLocal.z * cosY;
    const ly = _toTargetLocal.y;

    const horiz = Math.max(0.14, Math.hypot(lx, lz));
    const aimElev = Math.atan2(horiz, -ly);
    const desiredArmX = -THREE.MathUtils.clamp(aimElev, 0.55, 2.15) + Math.sin(elapsed * 2.8) * 0.032;
    const desiredArmZ = THREE.MathUtils.clamp(-lx * 0.85, -0.35, 0.42);
    const dist = Math.hypot(horiz, ly);
    const desiredForeX = dist < 0.5 ? -0.52 : -0.22;

    rig.bones.rightArm.rotation.x = THREE.MathUtils.lerp(
      rig.bones.rightArm.rotation.x,
      desiredArmX,
      rig.reachBlend,
    );
    rig.bones.rightArm.rotation.z = THREE.MathUtils.lerp(
      rig.bones.rightArm.rotation.z,
      desiredArmZ,
      rig.reachBlend,
    );
    rig.bones.rightForeArm.rotation.x = THREE.MathUtils.lerp(
      rig.bones.rightForeArm.rotation.x,
      desiredForeX,
      rig.reachBlend,
    );
    rig.bones.rightHand.rotation.x = THREE.MathUtils.lerp(
      rig.bones.rightHand.rotation.x,
      -0.28,
      rig.reachBlend,
    );
    // Warm downward/forward gaze toward the flower head
    rig.bones.head.rotation.x = THREE.MathUtils.lerp(
      rig.bones.head.rotation.x,
      THREE.MathUtils.clamp(-ly * 0.35 + 0.14, -0.25, 0.35),
      rig.reachBlend * 0.85,
    );
  }
}
