import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { AlbumRecord, CharacterGender, FlowerRecord, PhotoRecord } from '../../types/garden';
import { AlbumGallery3DHandle, createAlbumGallery3D } from './AlbumGallery3D';
import {
  buildCharacterRig,
  CharacterPoseState,
  CharacterRigHandle,
  updateCharacterAnimation,
} from './CharacterModels';
import { buildCottage } from './Cottage';
import {
  buildFlowerInstance,
  createFlowerMaterials,
  createSharedBotanicalGeos,
  InteractiveFlowerHandle,
} from './FlowerModels';
import { buildGardenEnvironment } from './GardenEnvironment';
import { setupGardenLighting, SUN_DIR } from './GardenLighting';
import { groundHeightAt } from './gardenMath';
import { createGardenTextures } from './textures';
import { createWildlifeAndParticles } from './WildlifeAndParticles';

export type CameraPreset = 'overview' | 'cottage' | 'sunflowers' | 'gate';
export type TimeOfDay = 'day' | 'night';
export type GardenInteractionMode = 'explore' | 'plant' | 'edit';

interface GardenCanvasProps {
  flowers: FlowerRecord[];
  albums: AlbumRecord[];
  photos: PhotoRecord[];
  characterGender: CharacterGender;
  entered: boolean;
  selectedFlowerId: string | null;
  activePhotoIndex: number;
  timeOfDay: TimeOfDay;
  interactionMode: GardenInteractionMode;
  studioSelectedFlowerId: string | null;
  joystickVectorRef: React.MutableRefObject<{ x: number; y: number }>;
  cameraPresetRequest: { preset: CameraPreset; seq: number } | null;
  onWalkToFlowerRequest: (flower: FlowerRecord) => void;
  onFlowerTouchedAndOpened: (flower: FlowerRecord) => void;
  onSelectGalleryPhotoIndex: (index: number) => void;
  onHoverFlower: (flower: FlowerRecord | null, screenPos: { x: number; y: number } | null) => void;
  onPlantFlowerAt: (x: number, z: number) => void;
  onStudioSelectFlower: (flowerId: string | null) => void;
  onStudioDragFlower: (flowerId: string, x: number, z: number) => void;
  onSceneReady: () => void;
  onWebGLError?: () => void;
}

const DEFAULT_CAM_POS = new THREE.Vector3(0.8, 4.35, 13.8);
const DEFAULT_CAM_TARGET = new THREE.Vector3(-0.4, 1.35, -3.5);

const PRESET_VIEWS: Record<CameraPreset, { pos: THREE.Vector3; target: THREE.Vector3 }> = {
  overview: {
    pos: DEFAULT_CAM_POS.clone(),
    target: DEFAULT_CAM_TARGET.clone(),
  },
  cottage: {
    pos: new THREE.Vector3(-4.2, 3.6, 3.8),
    target: new THREE.Vector3(-11.2, 2.2, -4.4),
  },
  sunflowers: {
    pos: new THREE.Vector3(0.2, 3.05, 10.4),
    target: new THREE.Vector3(0.0, 1.85, 3.6),
  },
  gate: {
    pos: new THREE.Vector3(0.3, 2.7, -8.8),
    target: new THREE.Vector3(0.0, 1.6, -18.5),
  },
};

// Pre-allocated scratch vectors for zero-GC animation loop
const _pointerNdc = new THREE.Vector2();
const _projVec = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _camOffset = new THREE.Vector3();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _groundHit = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _moveVec = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function clampCharacterPosition(x: number, z: number): { x: number; z: number } {
  let nx = Math.max(-13.5, Math.min(13.5, x));
  let nz = Math.max(-16.2, Math.min(12.2, z));
  // Keep character out of the cottage solid wall footprint
  if (nx < -7.2 && nz > -9.4 && nz < -0.5) {
    nx = -7.2;
  }
  return { x: nx, z: nz };
}

function clampFlowerPosition(x: number, z: number): { x: number; z: number } {
  const nx = Math.max(-13.5, Math.min(13.5, x));
  const nz = Math.max(-16.2, Math.min(12.2, z));
  return { x: nx, z: nz };
}

export const GardenCanvas: React.FC<GardenCanvasProps> = ({
  flowers,
  albums,
  photos,
  characterGender,
  entered,
  selectedFlowerId,
  activePhotoIndex,
  timeOfDay,
  interactionMode,
  studioSelectedFlowerId,
  joystickVectorRef,
  cameraPresetRequest,
  onWalkToFlowerRequest,
  onFlowerTouchedAndOpened,
  onSelectGalleryPhotoIndex,
  onHoverFlower,
  onPlantFlowerAt,
  onStudioSelectFlower,
  onStudioDragFlower,
  onSceneReady,
  onWebGLError,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const flowersPropRef = useRef<FlowerRecord[]>(flowers);
  const albumsPropRef = useRef<AlbumRecord[]>(albums);
  const photosPropRef = useRef<PhotoRecord[]>(photos);
  const genderPropRef = useRef<CharacterGender>(characterGender);
  const enteredPropRef = useRef<boolean>(entered);
  const selectedIdRef = useRef<string | null>(selectedFlowerId);
  const activePhotoIdxRef = useRef<number>(activePhotoIndex);
  const timeOfDayRef = useRef<TimeOfDay>(timeOfDay);
  const interactionModeRef = useRef<GardenInteractionMode>(interactionMode);
  const studioSelectedIdRef = useRef<string | null>(studioSelectedFlowerId);

  const onWalkRequestRef = useRef(onWalkToFlowerRequest);
  const onFlowerTouchedRef = useRef(onFlowerTouchedAndOpened);
  const onSelectGalleryPhotoRef = useRef(onSelectGalleryPhotoIndex);
  const onHoverRef = useRef(onHoverFlower);
  const onPlantAtRef = useRef(onPlantFlowerAt);
  const onStudioSelectRef = useRef(onStudioSelectFlower);
  const onStudioDragRef = useRef(onStudioDragFlower);
  const onReadyRef = useRef(onSceneReady);
  const onErrorRef = useRef(onWebGLError);

  flowersPropRef.current = flowers;
  albumsPropRef.current = albums;
  photosPropRef.current = photos;
  genderPropRef.current = characterGender;
  enteredPropRef.current = entered;
  selectedIdRef.current = selectedFlowerId;
  activePhotoIdxRef.current = activePhotoIndex;
  timeOfDayRef.current = timeOfDay;
  interactionModeRef.current = interactionMode;
  studioSelectedIdRef.current = studioSelectedFlowerId;

  onWalkRequestRef.current = onWalkToFlowerRequest;
  onFlowerTouchedRef.current = onFlowerTouchedAndOpened;
  onSelectGalleryPhotoRef.current = onSelectGalleryPhotoIndex;
  onHoverRef.current = onHoverFlower;
  onPlantAtRef.current = onPlantFlowerAt;
  onStudioSelectRef.current = onStudioSelectFlower;
  onStudioDragRef.current = onStudioDragFlower;
  onReadyRef.current = onSceneReady;
  onErrorRef.current = onWebGLError;

  const sceneBridgeRef = useRef<{
    rebuildFlowers: (list: FlowerRecord[]) => void;
    setCharacterGender: (gender: CharacterGender) => void;
    closeOpenedAlbum: () => void;
    refreshOpenAlbumPhotos: () => void;
    setActivePhotoIndex: (idx: number) => void;
    applyPreset: (preset: CameraPreset) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      onErrorRef.current?.();
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );

    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#e4be9c');

    const camera = new THREE.PerspectiveCamera(
      48,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      220,
    );
    camera.position.copy(DEFAULT_CAM_POS);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = true;
    controls.minDistance = 1.15;
    controls.maxDistance = 30;
    controls.minPolarAngle = 0.22;
    controls.maxPolarAngle = Math.PI * 0.465;
    controls.target.copy(DEFAULT_CAM_TARGET);
    controls.update();

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const textures = createGardenTextures(maxAnisotropy);
    const lighting = setupGardenLighting(scene, renderer, isSoftwareGl);
    const gardenEnv = buildGardenEnvironment(textures, isSoftwareGl);
    scene.add(gardenEnv.group);

    const cottage = buildCottage(textures, isSoftwareGl);
    scene.add(cottage.group);

    const wildlife = createWildlifeAndParticles(textures);
    scene.add(wildlife.group);

    const albumGallery3D: AlbumGallery3DHandle = createAlbumGallery3D(textures);
    scene.add(albumGallery3D.group);

    // Subtle ground markers (planting reticle & click-to-walk ripple)
    const reticleGeo = new THREE.RingGeometry(0.24, 0.34, 32);
    reticleGeo.rotateX(-Math.PI / 2);
    const reticleMat = new THREE.MeshBasicMaterial({
      color: '#ffe082',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const groundReticle = new THREE.Mesh(reticleGeo, reticleMat);
    groundReticle.position.y = 0.04;
    scene.add(groundReticle);

    // Character Rig Management
    let characterRig: CharacterRigHandle = buildCharacterRig(genderPropRef.current);
    characterRig.root.position.set(0.35, groundHeightAt(0.35, 8.8), 8.8);
    characterRig.root.rotation.y = Math.PI;
    scene.add(characterRig.root);

    const rebuildCharacter = (gender: CharacterGender) => {
      if (characterRig.gender === gender) return;
      const prevPos = characterRig.root.position.clone();
      const prevYaw = characterRig.root.rotation.y;
      scene.remove(characterRig.root);
      characterRig.dispose();

      characterRig = buildCharacterRig(gender);
      characterRig.root.position.copy(prevPos);
      characterRig.root.rotation.y = prevYaw;
      scene.add(characterRig.root);
    };

    const flowerGeos = createSharedBotanicalGeos();
    const flowerMats = createFlowerMaterials(textures);
    const flowersRoot = new THREE.Group();
    scene.add(flowersRoot);

    let flowerHandles: InteractiveFlowerHandle[] = [];
    let hitboxMeshes: THREE.Mesh[] = [];
    const sunDayYaw = Math.atan2(SUN_DIR.x, SUN_DIR.z);

    const rebuildFlowers = (list: FlowerRecord[]) => {
      // Preserve open state if an album is open
      const openStateById = new Map<string, { openProgress: number; targetOpen: number }>();
      flowerHandles.forEach((h) => {
        openStateById.set(h.record.id, {
          openProgress: h.openProgress,
          targetOpen: h.targetOpen,
        });
        flowersRoot.remove(h.root);
        h.glowMaterial.dispose();
        (h.hoverRing.material as THREE.Material).dispose();
        (h.hitbox.material as THREE.Material).dispose();
      });
      flowerHandles = [];
      hitboxMeshes = [];

      list.forEach((rec) => {
        const gy = groundHeightAt(rec.positionX, rec.positionZ);
        const handle = buildFlowerInstance(rec, flowerGeos, flowerMats, gy);
        const prev = openStateById.get(rec.id);
        if (prev) {
          handle.openProgress = prev.openProgress;
          handle.targetOpen = prev.targetOpen;
        }
        if (rec.id === selectedIdRef.current) {
          handle.targetOpen = 1;
        }
        flowersRoot.add(handle.root);
        flowerHandles.push(handle);
        hitboxMeshes.push(handle.hitbox);
      });

      const sunflowers = flowerHandles.filter((h) => h.record.flowerType === 'sunflower');
      const paired = new Set<string>();
      const pairList: [InteractiveFlowerHandle, InteractiveFlowerHandle][] = [];
      const candidates: { a: InteractiveFlowerHandle; b: InteractiveFlowerHandle; d2: number }[] = [];
      for (let i = 0; i < sunflowers.length; i++) {
        for (let j = i + 1; j < sunflowers.length; j++) {
          const a = sunflowers[i];
          const b = sunflowers[j];
          const dx = b.record.positionX - a.record.positionX;
          const dz = b.record.positionZ - a.record.positionZ;
          candidates.push({ a, b, d2: dx * dx + dz * dz });
        }
      }
      candidates.sort((p, q) => p.d2 - q.d2);

      for (const c of candidates) {
        if (!paired.has(c.a.record.id) && !paired.has(c.b.record.id)) {
          paired.add(c.a.record.id);
          paired.add(c.b.record.id);
          pairList.push([c.a, c.b]);
        }
      }

      for (const [a, b] of pairList) {
        const rotA = a.record.rotationY ?? 0;
        const rotB = b.record.rotationY ?? 0;
        a.dayYaw = sunDayYaw - rotA;
        b.dayYaw = sunDayYaw - rotB;
        a.partnerYaw =
          Math.atan2(
            b.record.positionX - a.record.positionX,
            b.record.positionZ - a.record.positionZ,
          ) - rotA;
        b.partnerYaw =
          Math.atan2(
            a.record.positionX - b.record.positionX,
            a.record.positionZ - b.record.positionZ,
          ) - rotB;
      }

      for (const sf of sunflowers) {
        const rotSf = sf.record.rotationY ?? 0;
        sf.dayYaw = sunDayYaw - rotSf;
        if (!paired.has(sf.record.id) && sunflowers.length > 1) {
          let best: InteractiveFlowerHandle | null = null;
          let bestD2 = Infinity;
          for (const other of sunflowers) {
            if (other.record.id === sf.record.id) continue;
            const dx = other.record.positionX - sf.record.positionX;
            const dz = other.record.positionZ - sf.record.positionZ;
            const d2 = dx * dx + dz * dz;
            if (d2 < bestD2) {
              bestD2 = d2;
              best = other;
            }
          }
          if (best) {
            sf.partnerYaw =
              Math.atan2(
                best.record.positionX - sf.record.positionX,
                best.record.positionZ - sf.record.positionZ,
              ) - rotSf;
          }
        }
      }
    };

    rebuildFlowers(flowersPropRef.current);

    // Camera transition state & Day/Night interpolation state
    let transitionActive = false;
    let nightFactor = timeOfDayRef.current === 'night' ? 1 : 0;
    _camGoalPos.copy(DEFAULT_CAM_POS);
    _camGoalTarget.copy(DEFAULT_CAM_TARGET);

    const startCameraTransition = (pos: THREE.Vector3, target: THREE.Vector3) => {
      _camGoalPos.copy(pos);
      _camGoalTarget.copy(target);
      transitionActive = true;
    };

    controls.addEventListener('start', () => {
      transitionActive = false;
    });

    // Character Navigation & Interaction State Machine
    type CharacterTask =
      | { type: 'idle' }
      | { type: 'walkToPoint'; x: number; z: number }
      | { type: 'approachFlower'; flowerId: string; standX: number; standZ: number }
      | { type: 'reachingFlower'; flowerId: string; timer: number; touchFired: boolean };

    let charTask: CharacterTask = { type: 'idle' };
    let activeReachTarget: THREE.Vector3 | null = null;

    const triggerOpenFlowerAlbum3D = (targetHandle: InteractiveFlowerHandle) => {
      flowerHandles.forEach((h) => {
        h.targetOpen = h.record.id === targetHandle.record.id ? 1 : 0;
      });
      targetHandle.headGroup.updateWorldMatrix(true, false);
      targetHandle.headGroup.getWorldPosition(targetHandle.headWorldPos);

      // Physical gentle flower bow/recoil from hand touch!
      const dx = targetHandle.headWorldPos.x - characterRig.root.position.x;
      const dz = targetHandle.headWorldPos.z - characterRig.root.position.z;
      const len = Math.hypot(dx, dz) || 1;
      targetHandle.touchVelX += (dz / len) * 1.45;
      targetHandle.touchVelZ -= (dx / len) * 1.45;

      const flowerPhotos = photosPropRef.current
        .filter((p) => p.albumId === targetHandle.record.albumId)
        .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));

      const matchedAlbum = albumsPropRef.current.find(
        (a) => a.id === targetHandle.record.albumId,
      );
      const displayPhotos: PhotoRecord[] =
        flowerPhotos.length > 0
          ? flowerPhotos
          : matchedAlbum?.coverImage
            ? [
                {
                  id: 'cover-fallback',
                  albumId: matchedAlbum.id,
                  imageUrl: matchedAlbum.coverImage,
                  caption: matchedAlbum.title,
                  story: matchedAlbum.description,
                  memoryDate: 'Memory Blossom',
                  displayOrder: 1,
                },
              ]
            : [];

      albumGallery3D.openAlbum(targetHandle.headWorldPos, displayPhotos);
      onFlowerTouchedRef.current(targetHandle.record);

      // Frame both the character touching the flower and the emerging 3D floating gallery cleanly
      const charToFlowerX = targetHandle.headWorldPos.x - characterRig.root.position.x;
      const charToFlowerZ = targetHandle.headWorldPos.z - characterRig.root.position.z;
      // Camera side angle (~38 deg off-axis from character->flower line)
      const baseAngle = Math.atan2(charToFlowerZ, charToFlowerX);
      const camSideAngle = baseAngle + 1.08;
      const camDist = 3.25;

      const camX = targetHandle.headWorldPos.x + Math.cos(camSideAngle) * camDist;
      const camZ = targetHandle.headWorldPos.z + Math.sin(camSideAngle) * camDist;
      const camY = Math.max(
        groundHeightAt(camX, camZ) + 1.45,
        targetHandle.headWorldPos.y + 1.15,
      );

      _camOffset.set(camX, camY, camZ);
      const lookTarget = new THREE.Vector3(
        THREE.MathUtils.lerp(targetHandle.headWorldPos.x, characterRig.root.position.x, 0.2),
        targetHandle.headWorldPos.y + 0.78,
        THREE.MathUtils.lerp(targetHandle.headWorldPos.z, characterRig.root.position.z, 0.2),
      );
      startCameraTransition(_camOffset, lookTarget);
    };

    const closeOpenedAlbum = () => {
      flowerHandles.forEach((h) => {
        h.targetOpen = 0;
      });
      albumGallery3D.closeAlbum();
      wildlife.clearBloomEffect();
      if (charTask.type === 'reachingFlower' || charTask.type === 'approachFlower') {
        charTask = { type: 'idle' };
        activeReachTarget = null;
      }
      // Pull camera back comfortably so user sees character & garden
      const yaw = characterRig.root.rotation.y;
      const backX = characterRig.root.position.x - Math.sin(yaw) * 4.2;
      const backZ = characterRig.root.position.z - Math.cos(yaw) * 4.2;
      const backY = groundHeightAt(backX, backZ) + 2.65;
      startCameraTransition(
        new THREE.Vector3(backX, backY, backZ),
        new THREE.Vector3(
          characterRig.root.position.x,
          characterRig.root.position.y + 1.15,
          characterRig.root.position.z,
        ),
      );
    };

    const refreshOpenAlbumPhotos = () => {
      const openId = selectedIdRef.current;
      if (!openId) return;
      const targetHandle = flowerHandles.find((h) => h.record.id === openId);
      if (!targetHandle) return;
      const flowerPhotos = photosPropRef.current
        .filter((p) => p.albumId === targetHandle.record.albumId)
        .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
      targetHandle.headGroup.updateWorldMatrix(true, false);
      targetHandle.headGroup.getWorldPosition(targetHandle.headWorldPos);
      albumGallery3D.openAlbum(targetHandle.headWorldPos, flowerPhotos);
      albumGallery3D.setActiveIndex(activePhotoIdxRef.current);
    };

    const applyPreset = (preset: CameraPreset) => {
      const view = PRESET_VIEWS[preset];
      if (!view) return;
      startCameraTransition(view.pos, view.target);
    };

    sceneBridgeRef.current = {
      rebuildFlowers,
      setCharacterGender: rebuildCharacter,
      closeOpenedAlbum,
      refreshOpenAlbumPhotos,
      setActivePhotoIndex: (idx: number) => albumGallery3D.setActiveIndex(idx),
      applyPreset,
    };

    // Keyboard input tracking for smooth WASD / Arrow movement
    const keysDown = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      keysDown.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysDown.delete(e.code);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Raycasting & Pointer Drag State (Character drag + Studio flower drag + Plant click + Gallery click)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    let hoveredId: string | null = null;
    let hoveredChar = false;
    let lastMoveTime = 0;
    let downPos = { x: 0, y: 0 };
    let draggingMode: 'none' | 'character' | 'flower' = 'none';
    let draggingFlowerId: string | null = null;
    let dragPlaneY = 0;

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const intersectGroundPlane = (clientX: number, clientY: number, yLevel = 0): THREE.Vector3 | null => {
      updateNdc(clientX, clientY);
      raycaster.setFromCamera(_pointerNdc, camera);
      _groundPlane.constant = -yLevel;
      const hit = raycaster.ray.intersectPlane(_groundPlane, _groundHit);
      return hit ? _groundHit : null;
    };

    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
      if (!enteredPropRef.current) return;

      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(_pointerNdc, camera);

      // Check character drag first when no album modal blocks
      if (!selectedIdRef.current && interactionModeRef.current === 'explore') {
        const charHits = raycaster.intersectObject(characterRig.hitbox, false);
        if (charHits.length > 0) {
          draggingMode = 'character';
          dragPlaneY = characterRig.root.position.y;
          controls.enabled = false;
          transitionActive = false;
          charTask = { type: 'idle' };
          activeReachTarget = null;
          renderer.domElement.style.cursor = 'grabbing';
          return;
        }
      }

      // Check studio flower drag in Edit mode
      if (interactionModeRef.current === 'edit') {
        const fHits = raycaster.intersectObjects(hitboxMeshes, false);
        if (fHits.length > 0) {
          const fid = fHits[0].object.userData.flowerId as string;
          const handle = flowerHandles.find((h) => h.record.id === fid);
          if (handle) {
            draggingMode = 'flower';
            draggingFlowerId = fid;
            dragPlaneY = groundHeightAt(handle.record.positionX, handle.record.positionZ);
            controls.enabled = false;
            transitionActive = false;
            onStudioSelectRef.current(fid);
            renderer.domElement.style.cursor = 'grabbing';
          }
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      // Handle active drag immediately at full frame rate
      if (draggingMode === 'character') {
        const hit = intersectGroundPlane(e.clientX, e.clientY, dragPlaneY);
        if (hit) {
          const clamped = clampCharacterPosition(hit.x, hit.z);
          characterRig.root.position.set(
            clamped.x,
            groundHeightAt(clamped.x, clamped.z),
            clamped.z,
          );
          (characterRig.selectionRing.material as THREE.MeshBasicMaterial).opacity = 0.85;
        }
        return;
      }

      if (draggingMode === 'flower' && draggingFlowerId) {
        const hit = intersectGroundPlane(e.clientX, e.clientY, dragPlaneY);
        if (hit) {
          const clamped = clampFlowerPosition(hit.x, hit.z);
          const handle = flowerHandles.find((h) => h.record.id === draggingFlowerId);
          if (handle) {
            handle.record.positionX = Number(clamped.x.toFixed(2));
            handle.record.positionZ = Number(clamped.z.toFixed(2));
            const gy = groundHeightAt(clamped.x, clamped.z);
            handle.root.position.set(clamped.x, gy + handle.record.positionY, clamped.z);
          }
        }
        return;
      }

      const now = performance.now();
      if (now - lastMoveTime < 35) return;
      lastMoveTime = now;

      if (!enteredPropRef.current) return;

      // Planting reticle preview
      if (interactionModeRef.current === 'plant') {
        const hit = intersectGroundPlane(e.clientX, e.clientY, 0);
        if (hit && Math.abs(hit.x) <= 13.5 && hit.z >= -16.2 && hit.z <= 12.2) {
          const gy = groundHeightAt(hit.x, hit.z);
          groundReticle.position.set(hit.x, gy + 0.04, hit.z);
          reticleMat.opacity = 0.85;
          renderer.domElement.style.cursor = 'crosshair';
        } else {
          reticleMat.opacity = 0;
          renderer.domElement.style.cursor = 'grab';
        }
        return;
      } else {
        reticleMat.opacity = 0;
      }

      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(_pointerNdc, camera);

      // If album is open, check 3D floating card hover
      if (selectedIdRef.current) {
        const gHits = raycaster.intersectObjects(albumGallery3D.getInteractiveHitboxes(), false);
        renderer.domElement.style.cursor = gHits.length > 0 ? 'pointer' : 'grab';
        if (hoveredId !== null) {
          hoveredId = null;
          onHoverRef.current(null, null);
        }
        return;
      }

      // Check character hover
      if (interactionModeRef.current === 'explore') {
        const charHits = raycaster.intersectObject(characterRig.hitbox, false);
        hoveredChar = charHits.length > 0;
        (characterRig.selectionRing.material as THREE.MeshBasicMaterial).opacity = hoveredChar ? 0.55 : 0;
      } else {
        hoveredChar = false;
        (characterRig.selectionRing.material as THREE.MeshBasicMaterial).opacity = 0;
      }

      // Check flower hover
      const hits = raycaster.intersectObjects(hitboxMeshes, false);
      if (hits.length > 0) {
        const fid = hits[0].object.userData.flowerId as string;
        const found = flowerHandles.find((h) => h.record.id === fid);
        if (found) {
          hoveredId = fid;
          renderer.domElement.style.cursor =
            interactionModeRef.current === 'edit' ? 'move' : 'pointer';
          flowerHandles.forEach((h) => {
            h.targetHover = h.record.id === fid ? 1 : 0;
          });
          _projVec.copy(found.headWorldPos);
          _projVec.project(camera);
          const rect = renderer.domElement.getBoundingClientRect();
          onHoverRef.current(found.record, {
            x: rect.left + ((_projVec.x + 1) / 2) * rect.width,
            y: rect.top + (-(_projVec.y - 1) / 2) * rect.height,
          });
          return;
        }
      }

      if (hoveredId !== null) {
        hoveredId = null;
        flowerHandles.forEach((h) => {
          h.targetHover = 0;
        });
        onHoverRef.current(null, null);
      }
      renderer.domElement.style.cursor = hoveredChar ? 'grab' : 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      if (draggingMode === 'character') {
        draggingMode = 'none';
        controls.enabled = true;
        (characterRig.selectionRing.material as THREE.MeshBasicMaterial).opacity = 0;
        renderer.domElement.style.cursor = 'grab';
        return;
      }

      if (draggingMode === 'flower') {
        const fid = draggingFlowerId;
        draggingMode = 'none';
        draggingFlowerId = null;
        controls.enabled = true;
        renderer.domElement.style.cursor = 'grab';
        if (fid) {
          const handle = flowerHandles.find((h) => h.record.id === fid);
          if (handle) {
            onStudioDragRef.current(fid, handle.record.positionX, handle.record.positionZ);
          }
        }
        return;
      }

      if (!enteredPropRef.current) return;

      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      if (dist > 7) return; // Was an orbit drag, not a click

      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(_pointerNdc, camera);

      // 1. Planting mode click on terrain
      if (interactionModeRef.current === 'plant') {
        const hit = intersectGroundPlane(e.clientX, e.clientY, 0);
        if (hit) {
          const clamped = clampFlowerPosition(hit.x, hit.z);
          onPlantAtRef.current(Number(clamped.x.toFixed(2)), Number(clamped.z.toFixed(2)));
        }
        return;
      }

      // 2. Edit mode click on flower selects it
      if (interactionModeRef.current === 'edit') {
        const hits = raycaster.intersectObjects(hitboxMeshes, false);
        if (hits.length > 0) {
          const fid = hits[0].object.userData.flowerId as string;
          onStudioSelectRef.current(fid);
        } else {
          onStudioSelectRef.current(null);
        }
        return;
      }

      // 3. Album open: clicking floating 3D photo cards switches active photo
      if (selectedIdRef.current) {
        const gHits = raycaster.intersectObjects(albumGallery3D.getInteractiveHitboxes(), false);
        if (gHits.length > 0) {
          const idx = Number(gHits[0].object.userData.galleryPhotoIndex);
          if (Number.isFinite(idx)) {
            onSelectGalleryPhotoRef.current(idx);
          }
        }
        return;
      }

      // 4. Explore mode click on flower -> character walks to flower, turns, reaches hand & touches!
      const hits = raycaster.intersectObjects(hitboxMeshes, false);
      if (hits.length > 0) {
        const fid = hits[0].object.userData.flowerId as string;
        const found = flowerHandles.find((h) => h.record.id === fid);
        if (found) {
          onHoverRef.current(null, null);
          onWalkRequestRef.current(found.record);

          // Stand naturally ~0.88m from the flower on the approach side
          const dx = characterRig.root.position.x - found.record.positionX;
          const dz = characterRig.root.position.z - found.record.positionZ;
          const d = Math.hypot(dx, dz) || 1;
          const standDist = 0.86;
          const clamped = clampCharacterPosition(
            found.record.positionX + (dx / d) * standDist,
            found.record.positionZ + (dz / d) * standDist,
          );
          charTask = {
            type: 'approachFlower',
            flowerId: found.record.id,
            standX: clamped.x,
            standZ: clamped.z,
          };
          activeReachTarget = null;
          transitionActive = false;
          return;
        }
      }

      // 5. Explore mode click on open ground -> walk character gently to clicked spot
      const groundHit = intersectGroundPlane(e.clientX, e.clientY, 0);
      if (groundHit && Math.abs(groundHit.x) <= 13.5 && groundHit.z >= -16.2 && groundHit.z <= 12.2) {
        const clamped = clampCharacterPosition(groundHit.x, groundHit.z);
        charTask = { type: 'walkToPoint', x: clamped.x, z: clamped.z };
        activeReachTarget = null;
        groundReticle.position.set(
          clamped.x,
          groundHeightAt(clamped.x, clamped.z) + 0.04,
          clamped.z,
        );
        reticleMat.opacity = 0.65;
      }
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    if (!isSoftwareGl) {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.24, 0.52, 0.86);
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    }

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) {
        composer.setSize(w, h);
      }
      if (bloomPass) {
        bloomPass.resolution.set(w, h);
      }
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    let firstFrameSignaled = false;
    function tick() {
      if (disposed) return;
      const rawDelta = clock.getDelta();
      const delta = Math.min(rawDelta, 0.08);
      const elapsed = clock.getElapsedTime();

      // Fade out click-to-walk reticle smoothly in explore mode
      if (interactionModeRef.current === 'explore' && reticleMat.opacity > 0) {
        reticleMat.opacity = Math.max(0, reticleMat.opacity - delta * 1.1);
      }

      // Character Locomotion & Autonomous Flower-Touching Choreography
      let charPose: CharacterPoseState = 'idle';
      let charSpeedNorm = 0;

      // Manual Keyboard or Virtual Joystick overrides autonomous walk if user moves
      let inputX = joystickVectorRef.current.x;
      let inputY = joystickVectorRef.current.y; // +y = forward
      if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) inputY += 1;
      if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) inputY -= 1;
      if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) inputX += 1;
      if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) inputX -= 1;

      const hasManualMove =
        enteredPropRef.current &&
        !selectedIdRef.current &&
        draggingMode === 'none' &&
        (Math.abs(inputX) > 0.08 || Math.abs(inputY) > 0.08);

      if (hasManualMove) {
        charTask = { type: 'idle' };
        activeReachTarget = null;
        transitionActive = false;

        camera.getWorldDirection(_camForward);
        _camForward.y = 0;
        if (_camForward.lengthSq() < 0.001) _camForward.set(0, 0, -1);
        _camForward.normalize();
        _camRight.crossVectors(_camForward, _upAxis).normalize();

        _moveVec
          .set(0, 0, 0)
          .addScaledVector(_camForward, inputY)
          .addScaledVector(_camRight, inputX);
        const len = Math.min(1, _moveVec.length());
        if (len > 0.01) {
          _moveVec.normalize();
          const isRunning = keysDown.has('ShiftLeft') || keysDown.has('ShiftRight');
          const walkSpeed = isRunning ? 4.4 : 2.95;
          const stepDist = walkSpeed * len * delta;
          const nextPos = clampCharacterPosition(
            characterRig.root.position.x + _moveVec.x * stepDist,
            characterRig.root.position.z + _moveVec.z * stepDist,
          );
          const nextY = groundHeightAt(nextPos.x, nextPos.z);

          // Gently nudge OrbitControls alongside manual walking so character never walks offscreen
          const movedX = nextPos.x - characterRig.root.position.x;
          const movedZ = nextPos.z - characterRig.root.position.z;
          const movedY = nextY - characterRig.root.position.y;
          characterRig.root.position.set(nextPos.x, nextY, nextPos.z);
          camera.position.x += movedX;
          camera.position.z += movedZ;
          camera.position.y += movedY;
          controls.target.x += movedX;
          controls.target.z += movedZ;
          controls.target.y += movedY;

          const desiredYaw = Math.atan2(_moveVec.x, _moveVec.z);
          const yawDiff = Math.atan2(
            Math.sin(desiredYaw - characterRig.root.rotation.y),
            Math.cos(desiredYaw - characterRig.root.rotation.y),
          );
          characterRig.root.rotation.y += yawDiff * Math.min(1, delta * 11);
          charPose = isRunning ? 'run' : 'walk';
          charSpeedNorm = len;
        }
      } else if (charTask.type === 'walkToPoint') {
        const dx = charTask.x - characterRig.root.position.x;
        const dz = charTask.z - characterRig.root.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.14) {
          charTask = { type: 'idle' };
        } else {
          const step = Math.min(dist, 3.1 * delta);
          const nx = characterRig.root.position.x + (dx / dist) * step;
          const nz = characterRig.root.position.z + (dz / dist) * step;
          characterRig.root.position.set(nx, groundHeightAt(nx, nz), nz);
          const desiredYaw = Math.atan2(dx, dz);
          const yawDiff = Math.atan2(
            Math.sin(desiredYaw - characterRig.root.rotation.y),
            Math.cos(desiredYaw - characterRig.root.rotation.y),
          );
          characterRig.root.rotation.y += yawDiff * Math.min(1, delta * 10);
          charPose = 'walk';
          charSpeedNorm = 0.85;
        }
      } else if (charTask.type === 'approachFlower') {
        const targetFlowerId = charTask.flowerId;
        const targetFlower = flowerHandles.find((h) => h.record.id === targetFlowerId);
        if (!targetFlower) {
          charTask = { type: 'idle' };
        } else {
          const dx = charTask.standX - characterRig.root.position.x;
          const dz = charTask.standZ - characterRig.root.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.14) {
            charTask = {
              type: 'reachingFlower',
              flowerId: targetFlower.record.id,
              timer: 0,
              touchFired: false,
            };
          } else {
            const step = Math.min(dist, 3.35 * delta);
            const nx = characterRig.root.position.x + (dx / dist) * step;
            const nz = characterRig.root.position.z + (dz / dist) * step;
            characterRig.root.position.set(nx, groundHeightAt(nx, nz), nz);

            const desiredYaw = Math.atan2(dx, dz);
            const yawDiff = Math.atan2(
              Math.sin(desiredYaw - characterRig.root.rotation.y),
              Math.cos(desiredYaw - characterRig.root.rotation.y),
            );
            characterRig.root.rotation.y += yawDiff * Math.min(1, delta * 10);
            charPose = 'walk';
            charSpeedNorm = 0.95;

            // Smoothly pan camera focus slightly toward walking character
            controls.target.x = THREE.MathUtils.damp(controls.target.x, nx, 2.5, delta);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, nz, 2.5, delta);
          }
        }
      } else if (charTask.type === 'reachingFlower') {
        const targetFlowerId = charTask.flowerId;
        const targetFlower = flowerHandles.find((h) => h.record.id === targetFlowerId);
        if (!targetFlower) {
          charTask = { type: 'idle' };
          activeReachTarget = null;
        } else {
          targetFlower.headGroup.updateWorldMatrix(true, false);
          targetFlower.headGroup.getWorldPosition(targetFlower.headWorldPos);
          activeReachTarget = targetFlower.headWorldPos;

          // Smoothly rotate character to face the flower directly
          const faceDx = targetFlower.headWorldPos.x - characterRig.root.position.x;
          const faceDz = targetFlower.headWorldPos.z - characterRig.root.position.z;
          const desiredYaw = Math.atan2(faceDx, faceDz);
          const yawDiff = Math.atan2(
            Math.sin(desiredYaw - characterRig.root.rotation.y),
            Math.cos(desiredYaw - characterRig.root.rotation.y),
          );
          characterRig.root.rotation.y += yawDiff * Math.min(1, delta * 11);

          charPose = 'reach';
          charTask.timer += delta;
          if (!charTask.touchFired && charTask.timer >= 0.38) {
            charTask.touchFired = true;
            triggerOpenFlowerAlbum3D(targetFlower);
          }
        }
      }

      updateCharacterAnimation(
        characterRig,
        charPose,
        elapsed,
        delta,
        charSpeedNorm,
        activeReachTarget,
      );

      // Smooth camera transition with exponential damping
      if (transitionActive) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, 4.2, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, 4.2, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, 4.2, delta);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _camGoalTarget.x, 4.8, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _camGoalTarget.y, 4.8, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _camGoalTarget.z, 4.8, delta);

        if (
          camera.position.distanceToSquared(_camGoalPos) < 0.0015 &&
          controls.target.distanceToSquared(_camGoalTarget) < 0.0015
        ) {
          transitionActive = false;
        }
      }

      controls.update();

      // Smooth Day <-> Night transition factor
      const targetNight = timeOfDayRef.current === 'night' ? 1 : 0;
      nightFactor = THREE.MathUtils.damp(nightFactor, targetNight, 2.6, delta);

      // Animate all flowers: wind sway, spring-damped touch recoil, sunflower facing, petal opening & glow
      for (let i = 0; i < flowerHandles.length; i++) {
        const f = flowerHandles[i];
        const swayX = Math.sin(elapsed * f.swaySpeed + f.swayPhase) * f.swayAmp;
        const swayZ = Math.cos(elapsed * f.swaySpeed * 0.8 + f.swayPhase) * f.swayAmp * 0.7;

        // Damped spring physics for gentle flower movement when touched by character hand
        const springK = 34;
        const damping = 6.2;
        f.touchVelX += (-springK * f.touchOffsetX - damping * f.touchVelX) * delta;
        f.touchVelZ += (-springK * f.touchOffsetZ - damping * f.touchVelZ) * delta;
        f.touchOffsetX += f.touchVelX * delta;
        f.touchOffsetZ += f.touchVelZ * delta;

        f.openProgress = THREE.MathUtils.damp(f.openProgress, f.targetOpen, 4.6, delta);
        f.hoverProgress = THREE.MathUtils.damp(f.hoverProgress, f.targetHover, 8.5, delta);

        const calmFactor = 1 - f.openProgress * 0.65;
        f.stemGroup.rotation.z = swayX * calmFactor + f.touchOffsetZ;
        f.stemGroup.rotation.x = swayZ * calmFactor + f.touchOffsetX;

        if (f.record.flowerType === 'sunflower') {
          const diffYaw = Math.atan2(
            Math.sin(f.partnerYaw - f.dayYaw),
            Math.cos(f.partnerYaw - f.dayYaw),
          );
          let desiredYaw = f.dayYaw + diffYaw * nightFactor;
          let desiredPitch = THREE.MathUtils.lerp(-0.44, -0.1, nightFactor);

          if (f.openProgress > 0.01) {
            const rotRoot = f.record.rotationY ?? 0;
            const camYaw =
              Math.atan2(
                camera.position.x - f.headWorldPos.x,
                camera.position.z - f.headWorldPos.z,
              ) - rotRoot;
            const openDiff = Math.atan2(
              Math.sin(camYaw - desiredYaw),
              Math.cos(camYaw - desiredYaw),
            );
            desiredYaw += openDiff * f.openProgress;
            desiredPitch = THREE.MathUtils.lerp(desiredPitch, -0.22, f.openProgress);
          }

          f.headGroup.rotation.y = desiredYaw + Math.sin(elapsed * 0.45 + f.swayPhase) * 0.04;
          f.headGroup.rotation.x = desiredPitch;
          f.headGroup.rotation.z = Math.sin(elapsed * 0.65 + f.swayPhase) * 0.05;
        }

        for (let p = 0; p < f.petalPivots.length; p++) {
          const pp = f.petalPivots[p];
          const petalBreath =
            Math.sin(elapsed * 1.9 + f.swayPhase + p * 0.55) * 0.024 * (1 - f.openProgress * 0.5);
          pp.pivot.rotation.x =
            THREE.MathUtils.lerp(pp.closedRotX, pp.openRotX, f.openProgress) + petalBreath;
        }

        const nightGlowBonus = nightFactor * 0.14;
        const glowStrength = Math.max(
          nightGlowBonus,
          f.hoverProgress * 0.42,
          f.openProgress * 0.94,
        );
        f.glowMaterial.opacity = glowStrength;
        f.glowOrb.scale.setScalar(0.85 + f.openProgress * 0.72 + Math.sin(elapsed * 3) * 0.05);

        const isStudioSel =
          interactionModeRef.current === 'edit' && studioSelectedIdRef.current === f.record.id;
        const ringMat = f.hoverRing.material as THREE.MeshBasicMaterial;
        ringMat.opacity = Math.max(
          isStudioSel ? 0.92 : 0,
          f.hoverProgress * 0.72,
          f.openProgress * 0.85,
        );
        f.hoverRing.scale.setScalar(1 + (isStudioSel ? 0.28 : 0) + f.openProgress * 0.3);
      }

      lighting.update(nightFactor);
      gardenEnv.update(elapsed, nightFactor);
      cottage.update(elapsed, nightFactor);
      wildlife.update(elapsed, delta, camera.position, nightFactor);
      albumGallery3D.update(elapsed, delta, camera.position);

      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      if (!firstFrameSignaled) {
        firstFrameSignaled = true;
        onReadyRef.current();
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      characterRig.dispose();
      flowerHandles.forEach((h) => {
        h.glowMaterial.dispose();
        (h.hoverRing.material as THREE.Material).dispose();
        (h.hitbox.material as THREE.Material).dispose();
      });
      flowerGeos.dispose();
      flowerMats.dispose();
      reticleGeo.dispose();
      reticleMat.dispose();
      albumGallery3D.dispose();
      wildlife.dispose();
      cottage.dispose();
      gardenEnv.dispose();
      lighting.dispose();
      textures.dispose();
      composer?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
      sceneBridgeRef.current = null;
    };
  }, []);

  // Sync live flower updates
  useEffect(() => {
    sceneBridgeRef.current?.rebuildFlowers(flowers);
  }, [flowers]);

  // Refresh open 3D album when photos are edited/uploaded/reordered
  useEffect(() => {
    if (selectedFlowerId) {
      sceneBridgeRef.current?.refreshOpenAlbumPhotos();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photos]);

  // Sync selected character gender
  useEffect(() => {
    sceneBridgeRef.current?.setCharacterGender(characterGender);
  }, [characterGender]);

  // Close 3D emerging album smoothly when selectedFlowerId resets to null
  useEffect(() => {
    if (!selectedFlowerId) {
      sceneBridgeRef.current?.closeOpenedAlbum();
    }
  }, [selectedFlowerId]);

  // Sync active photo index inside 3D gallery arc
  useEffect(() => {
    sceneBridgeRef.current?.setActivePhotoIndex(activePhotoIndex);
  }, [activePhotoIndex]);

  // Apply camera presets from HUD dock
  useEffect(() => {
    if (cameraPresetRequest) {
      sceneBridgeRef.current?.applyPreset(cameraPresetRequest.preset);
    }
  }, [cameraPresetRequest]);

  return <div ref={mountRef} className="w-full h-full select-none touch-none" />;
};
