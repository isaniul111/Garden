import * as THREE from 'three';
import { PhotoRecord } from '../../types/garden';
import { applyAnimeCelShading } from './AnimeMaterials';
import { GardenTextureSet } from './textures';

export interface AlbumGallery3DHandle {
  group: THREE.Group;
  openAlbum: (originWorldPos: THREE.Vector3, photos: PhotoRecord[]) => void;
  closeAlbum: () => void;
  setActiveIndex: (index: number) => void;
  getInteractiveHitboxes: () => THREE.Mesh[];
  isVisible: () => boolean;
  update: (elapsed: number, delta: number, cameraPos: THREE.Vector3) => void;
  dispose: () => void;
}

interface FloatingPhotoCard {
  root: THREE.Group;
  frameMat: THREE.MeshStandardMaterial;
  photoMat: THREE.MeshBasicMaterial;
  labelMat: THREE.MeshBasicMaterial;
  hitbox: THREE.Mesh;
  photoTex: THREE.Texture | null;
  labelTex: THREE.CanvasTexture;
  index: number;
  currentPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  currentScale: number;
  targetScale: number;
  currentOpacity: number;
}

function createPolaroidLabelTexture(caption: string, memoryDate: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fbf5e8';
  ctx.fillRect(0, 0, 512, 128);

  ctx.fillStyle = '#332419';
  ctx.font = '600 28px Georgia, serif';
  ctx.textAlign = 'center';
  const trimmedCap = caption.length > 34 ? `${caption.slice(0, 32)}…` : caption;
  ctx.fillText(trimmedCap || 'Precious Memory', 256, 54);

  ctx.fillStyle = '#8b6a4e';
  ctx.font = '500 20px Georgia, serif';
  ctx.fillText(memoryDate || 'Eternal Bloom', 256, 94);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAlbumGallery3D(textures: GardenTextureSet): AlbumGallery3DHandle {
  const group = new THREE.Group();
  group.visible = false;

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- 1. 3D Hinged Keepsake Book emerging from inside the flower ---
  const bookAnchor = new THREE.Group();
  group.add(bookAnchor);

  const leatherMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({
        color: '#6b2232',
        roughness: 0.52,
        metalness: 0.12,
        transparent: true,
        opacity: 1,
      }),
      { shadowTint: '#42162e', rimColor: '#ffdfc2', rimStrength: 0.36, celSteps: 3.0 },
    ),
  );
  const goldTrimMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({
        color: '#f7cf72',
        roughness: 0.26,
        metalness: 0.72,
        emissive: '#593b08',
        emissiveIntensity: 0.38,
        transparent: true,
        opacity: 1,
      }),
      { shadowTint: '#8a5926', rimColor: '#fff9cf', rimStrength: 0.5, celSteps: 3.0 },
    ),
  );
  const pagesMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({
        color: '#fcf5e6',
        roughness: 0.78,
        emissive: '#ffdf9e',
        emissiveIntensity: 0.28,
        transparent: true,
        opacity: 1,
      }),
      { shadowTint: '#a6929e', rimColor: '#fffbe6', rimStrength: 0.3, celSteps: 3.0 },
    ),
  );

  // Back cover
  const backCover = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.54, 0.022)), leatherMat);
  backCover.position.set(0.21, 0, -0.028);
  bookAnchor.add(backCover);

  // Spine
  const spine = new THREE.Mesh(track(new THREE.CylinderGeometry(0.038, 0.038, 0.55, 12)), leatherMat);
  spine.position.set(0, 0, 0);
  bookAnchor.add(spine);

  for (let r = -2; r <= 2; r++) {
    const rib = new THREE.Mesh(track(new THREE.TorusGeometry(0.039, 0.004, 6, 12)), goldTrimMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = r * 0.095;
    bookAnchor.add(rib);
  }

  // Cream page block
  const pageBlock = new THREE.Mesh(track(new THREE.BoxGeometry(0.39, 0.5, 0.044)), pagesMat);
  pageBlock.position.set(0.205, 0, 0);
  bookAnchor.add(pageBlock);

  // Hinged Front Cover
  const frontCoverPivot = new THREE.Group();
  frontCoverPivot.position.set(0, 0, 0.028);
  bookAnchor.add(frontCoverPivot);

  const frontCover = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.54, 0.022)), leatherMat);
  frontCover.position.set(0.21, 0, 0);
  frontCoverPivot.add(frontCover);

  const goldBorder = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.44, 0.006)), goldTrimMat);
  goldBorder.position.set(0.21, 0, 0.012);
  frontCoverPivot.add(goldBorder);

  const innerMedallion = new THREE.Mesh(track(new THREE.CircleGeometry(0.068, 20)), leatherMat);
  innerMedallion.position.set(0.21, 0.03, 0.016);
  frontCoverPivot.add(innerMedallion);

  const heartEmblem = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.035, 0)), goldTrimMat);
  heartEmblem.scale.set(1.1, 1.25, 0.45);
  heartEmblem.position.set(0.21, 0.03, 0.02);
  frontCoverPivot.add(heartEmblem);

  // Warm radiant beam emerging from open book/flower
  const beamGeo = track(new THREE.ConeGeometry(0.68, 1.35, 24, 1, true));
  beamGeo.translate(0, 0.675, 0);
  beamGeo.rotateX(Math.PI); // narrow apex inside flower, fanning upward!
  const beamMat = track(
    new THREE.MeshBasicMaterial({
      color: '#ffe8a1',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const beamCone = new THREE.Mesh(beamGeo, beamMat);
  beamCone.position.set(0, 1.28, 0);
  group.add(beamCone);

  const haloGeo = track(new THREE.RingGeometry(0.24, 0.46, 36));
  haloGeo.rotateX(-Math.PI / 2);
  const haloMat = track(
    new THREE.MeshBasicMaterial({
      color: '#ffdf88',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const haloRing = new THREE.Mesh(haloGeo, haloMat);
  group.add(haloRing);

  // --- 2. Golden Sparkle Fountain & Floating Petals ---
  const sparkCount = 96;
  const sparkPositions = new Float32Array(sparkCount * 3);
  const sparkVelocities = new Float32Array(sparkCount * 3);
  const sparkGeo = track(new THREE.BufferGeometry());
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  const sparkMat = track(
    new THREE.PointsMaterial({
      map: textures.glowSpriteMap,
      color: '#fff1a6',
      size: 0.22,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  group.add(sparkPoints);

  const petalCount = 44;
  const petalPositions = new Float32Array(petalCount * 3);
  const petalVelocities = new Float32Array(petalCount * 3);
  const petalGeo = track(new THREE.BufferGeometry());
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPositions, 3));
  const petalMat = track(
    new THREE.PointsMaterial({
      map: textures.petalSpriteMap,
      color: '#ffd0de',
      size: 0.2,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  const petalPoints = new THREE.Points(petalGeo, petalMat);
  group.add(petalPoints);

  // --- 3. Floating 3D Photo Gallery Arc ---
  const sharedCardBoxGeo = track(new THREE.BoxGeometry(0.62, 0.76, 0.02));
  const sharedPhotoPlaneGeo = track(new THREE.PlaneGeometry(0.54, 0.48));
  const sharedLabelPlaneGeo = track(new THREE.PlaneGeometry(0.54, 0.14));
  const sharedCornerGeo = track(new THREE.BoxGeometry(0.045, 0.045, 0.024));
  const sharedHitboxGeo = track(new THREE.PlaneGeometry(0.64, 0.78));

  const texLoader = new THREE.TextureLoader();
  let cards: FloatingPhotoCard[] = [];
  let activeIndex = 0;
  let state: 'closed' | 'opening' | 'open' | 'closing' = 'closed';
  let stateTime = 0;
  const originPos = new THREE.Vector3();

  const disposeCards = () => {
    cards.forEach((c) => {
      group.remove(c.root);
      if (c.photoTex) c.photoTex.dispose();
      c.labelTex.dispose();
      c.frameMat.dispose();
      c.photoMat.dispose();
      c.labelMat.dispose();
      (c.hitbox.material as THREE.Material).dispose();
    });
    cards = [];
  };

  const resetParticles = () => {
    for (let i = 0; i < sparkCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.16;
      sparkPositions[i * 3] = Math.cos(a) * r;
      sparkPositions[i * 3 + 1] = Math.random() * 0.12;
      sparkPositions[i * 3 + 2] = Math.sin(a) * r;
      sparkVelocities[i * 3] = Math.cos(a) * (0.28 + Math.random() * 0.48);
      sparkVelocities[i * 3 + 1] = 0.55 + Math.random() * 0.85;
      sparkVelocities[i * 3 + 2] = Math.sin(a) * (0.28 + Math.random() * 0.48);
    }
    sparkGeo.attributes.position.needsUpdate = true;

    for (let i = 0; i < petalCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.05 + Math.random() * 0.25;
      petalPositions[i * 3] = Math.cos(a) * r;
      petalPositions[i * 3 + 1] = 0.08 + Math.random() * 0.2;
      petalPositions[i * 3 + 2] = Math.sin(a) * r;
      petalVelocities[i * 3] = Math.cos(a) * (0.35 + Math.random() * 0.45);
      petalVelocities[i * 3 + 1] = 0.42 + Math.random() * 0.52;
      petalVelocities[i * 3 + 2] = Math.sin(a) * (0.35 + Math.random() * 0.45);
    }
    petalGeo.attributes.position.needsUpdate = true;
  };

  const openAlbum = (originWorldPos: THREE.Vector3, photos: PhotoRecord[]) => {
    disposeCards();
    originPos.copy(originWorldPos);
    group.position.copy(originWorldPos);
    group.visible = true;
    state = 'opening';
    stateTime = 0;
    activeIndex = 0;
    resetParticles();

    bookAnchor.position.set(-0.18, 0.06, 0);
    bookAnchor.scale.setScalar(0.05);
    frontCoverPivot.rotation.y = 0;

    const sorted = [...photos].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
    const displayPhotos = sorted.slice(0, 10);

    displayPhotos.forEach((photo, idx) => {
      const cardRoot = new THREE.Group();
      const frameMat = applyAnimeCelShading(
        new THREE.MeshStandardMaterial({
          color: '#fdf6e9',
          roughness: 0.7,
          metalness: 0.02,
          emissive: '#3a2a16',
          emissiveIntensity: 0.2,
          transparent: true,
          opacity: 0,
        }),
        { shadowTint: '#9a8ba3', rimColor: '#fff4cf', rimStrength: 0.35, celSteps: 3.0 },
      );
      const frameMesh = new THREE.Mesh(sharedCardBoxGeo, frameMat);
      frameMesh.castShadow = true;
      cardRoot.add(frameMesh);

      // Gold photo corners
      [
        [-0.27, 0.34],
        [0.27, 0.34],
        [-0.27, -0.34],
        [0.27, -0.34],
      ].forEach(([cx, cy]) => {
        const corner = new THREE.Mesh(sharedCornerGeo, goldTrimMat);
        corner.position.set(cx, cy, 0);
        cardRoot.add(corner);
      });

      const photoMat = new THREE.MeshBasicMaterial({
        color: '#fff4de',
        transparent: true,
        opacity: 0,
      });
      const photoMesh = new THREE.Mesh(sharedPhotoPlaneGeo, photoMat);
      photoMesh.position.set(0, 0.09, 0.012);
      cardRoot.add(photoMesh);

      const labelTex = createPolaroidLabelTexture(photo.caption, photo.memoryDate);
      const labelMat = new THREE.MeshBasicMaterial({
        map: labelTex,
        transparent: true,
        opacity: 0,
      });
      const labelMesh = new THREE.Mesh(sharedLabelPlaneGeo, labelMat);
      labelMesh.position.set(0, -0.255, 0.012);
      cardRoot.add(labelMesh);

      const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitbox = new THREE.Mesh(sharedHitboxGeo, hitboxMat);
      hitbox.position.set(0, 0, 0.025);
      hitbox.layers.set(1);
      hitbox.userData.galleryPhotoIndex = idx;
      cardRoot.add(hitbox);

      cardRoot.position.set(0, 0.14, 0);
      cardRoot.scale.setScalar(0.02);
      group.add(cardRoot);

      const card: FloatingPhotoCard = {
        root: cardRoot,
        frameMat,
        photoMat,
        labelMat,
        hitbox,
        photoTex: null,
        labelTex,
        index: idx,
        currentPos: new THREE.Vector3(0, 0.14, 0),
        targetPos: new THREE.Vector3(0, 0.9, 0),
        currentScale: 0.02,
        targetScale: 1,
        currentOpacity: 0,
      };
      cards.push(card);

      texLoader.load(
        photo.imageUrl,
        (loaded) => {
          loaded.colorSpace = THREE.SRGBColorSpace;
          card.photoTex = loaded;
          card.photoMat.map = loaded;
          card.photoMat.color.set('#ffffff');
          card.photoMat.needsUpdate = true;
        },
        undefined,
        () => {},
      );
    });
  };

  const closeAlbum = () => {
    if (state === 'closed' || state === 'closing') return;
    state = 'closing';
    stateTime = 0;
  };

  const _toCam = new THREE.Vector3();
  const _rightAxis = new THREE.Vector3();
  const _forwardAxis = new THREE.Vector3();
  const _upAxis = new THREE.Vector3(0, 1, 0);
  const _cardLookTarget = new THREE.Vector3();

  return {
    group,
    openAlbum,
    closeAlbum,
    setActiveIndex: (index: number) => {
      if (cards.length === 0) return;
      activeIndex = ((index % cards.length) + cards.length) % cards.length;
    },
    getInteractiveHitboxes: () => (state === 'open' || state === 'opening' ? cards.map((c) => c.hitbox) : []),
    isVisible: () => group.visible,
    update: (elapsed: number, delta: number, cameraPos: THREE.Vector3) => {
      if (!group.visible || state === 'closed') return;
      stateTime += delta;

      // Compute horizontal camera-facing basis so the 3D gallery fans out cleanly toward the viewer
      _toCam.copy(cameraPos).sub(originPos);
      _toCam.y = 0;
      if (_toCam.lengthSq() < 0.01) _toCam.set(0, 0, 1);
      _forwardAxis.copy(_toCam).normalize();
      _rightAxis.crossVectors(_upAxis, _forwardAxis).normalize();

      const camYaw = Math.atan2(_forwardAxis.x, _forwardAxis.z);

      if (state === 'opening') {
        // 1. Book rises & opens cover gracefully
        const riseT = Math.min(1, stateTime / 0.65);
        const riseEase = 1 - Math.pow(1 - riseT, 3);
        const coverT = THREE.MathUtils.clamp((stateTime - 0.22) / 0.65, 0, 1);
        const coverEase = 1 - Math.pow(1 - coverT, 3);

        bookAnchor.position.set(
          _rightAxis.x * -0.16 * riseEase,
          0.1 + riseEase * 0.48 + Math.sin(elapsed * 2.0) * 0.025,
          _rightAxis.z * -0.16 * riseEase,
        );
        bookAnchor.rotation.y = camYaw - 0.12;
        bookAnchor.rotation.x = -0.28 * riseEase;
        bookAnchor.scale.setScalar(0.08 + riseEase * 0.92);
        frontCoverPivot.rotation.y = -coverEase * 2.15;

        // Luminous beam & ground/flower halo
        beamMat.opacity = Math.min(0.32, riseEase * 0.34) * (0.85 + Math.sin(elapsed * 3.1) * 0.15);
        haloMat.opacity = Math.min(0.55, riseEase * 0.55) * (0.82 + Math.sin(elapsed * 3.4) * 0.18);
        haloRing.scale.setScalar(0.65 + riseEase * 0.95);

        // Golden sparks & drifting petals fountain
        const sArr = sparkGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < sparkCount; i++) {
          let x = sArr.getX(i) + sparkVelocities[i * 3] * delta * 0.45;
          let y = sArr.getY(i) + sparkVelocities[i * 3 + 1] * delta * 0.68;
          let z = sArr.getZ(i) + sparkVelocities[i * 3 + 2] * delta * 0.45;
          if (y > 2.2) {
            const a = Math.random() * Math.PI * 2;
            x = Math.cos(a) * 0.14;
            y = 0.05;
            z = Math.sin(a) * 0.14;
          }
          sArr.setXYZ(i, x, y, z);
        }
        sArr.needsUpdate = true;
        sparkMat.opacity = Math.min(0.92, stateTime * 2.2);

        const pArr = petalGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < petalCount; i++) {
          let x = pArr.getX(i) + petalVelocities[i * 3] * delta * 0.42 + Math.sin(elapsed * 2 + i) * delta * 0.12;
          let y = pArr.getY(i) + petalVelocities[i * 3 + 1] * delta * 0.45;
          let z = pArr.getZ(i) + petalVelocities[i * 3 + 2] * delta * 0.42;
          if (y > 2.1) {
            const a = Math.random() * Math.PI * 2;
            x = Math.cos(a) * 0.18;
            y = 0.06;
            z = Math.sin(a) * 0.18;
          }
          pArr.setXYZ(i, x, y, z);
        }
        pArr.needsUpdate = true;
        petalMat.opacity = Math.min(0.88, stateTime * 2.0);

        if (stateTime > 0.72) {
          state = 'open';
        }
      } else if (state === 'open') {
        bookAnchor.position.y = 0.58 + Math.sin(elapsed * 2.0) * 0.025;
        bookAnchor.rotation.y = camYaw - 0.12;
        bookAnchor.rotation.x = -0.28;
        frontCoverPivot.rotation.y = -2.15;
        beamMat.opacity = 0.24 + Math.sin(elapsed * 2.6) * 0.06;
        haloMat.opacity = 0.45 + Math.sin(elapsed * 3.0) * 0.12;

        // Ambient gentle swirl of sparkles & petals while gallery is open
        const sArr = sparkGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < sparkCount; i++) {
          let x = sArr.getX(i) + Math.sin(elapsed * 1.4 + i) * delta * 0.08;
          let y = sArr.getY(i) + sparkVelocities[i * 3 + 1] * delta * 0.42;
          let z = sArr.getZ(i) + Math.cos(elapsed * 1.2 + i) * delta * 0.08;
          if (y > 2.3) {
            const a = Math.random() * Math.PI * 2;
            x = Math.cos(a) * 0.28;
            y = 0.08;
            z = Math.sin(a) * 0.28;
          }
          sArr.setXYZ(i, x, y, z);
        }
        sArr.needsUpdate = true;

        const pArr = petalGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < petalCount; i++) {
          let x = pArr.getX(i) + Math.sin(elapsed * 1.7 + i) * delta * 0.18;
          let y = pArr.getY(i) + petalVelocities[i * 3 + 1] * delta * 0.34;
          let z = pArr.getZ(i) + Math.cos(elapsed * 1.5 + i) * delta * 0.18;
          if (y > 2.2) {
            const a = Math.random() * Math.PI * 2;
            x = Math.cos(a) * 0.3;
            y = 0.1;
            z = Math.sin(a) * 0.3;
          }
          pArr.setXYZ(i, x, y, z);
        }
        pArr.needsUpdate = true;
      } else if (state === 'closing') {
        const closeT = Math.min(1, stateTime / 0.65);
        const rev = 1 - closeT;
        const ease = rev * rev;

        bookAnchor.position.y = 0.08 + ease * 0.5;
        bookAnchor.scale.setScalar(0.05 + ease * 0.95);
        frontCoverPivot.rotation.y = -ease * 2.15;
        beamMat.opacity = ease * 0.25;
        haloMat.opacity = ease * 0.45;
        sparkMat.opacity = ease * 0.7;
        petalMat.opacity = ease * 0.7;

        for (let i = 0; i < cards.length; i++) {
          const c = cards[i];
          c.currentPos.lerp(new THREE.Vector3(0, 0.14, 0), Math.min(1, delta * 9.5));
          c.currentScale = THREE.MathUtils.damp(c.currentScale, 0.02, 10, delta);
          c.currentOpacity = THREE.MathUtils.damp(c.currentOpacity, 0, 12, delta);
          c.root.position.copy(c.currentPos);
          c.root.scale.setScalar(c.currentScale);
          c.frameMat.opacity = c.currentOpacity;
          c.photoMat.opacity = c.currentOpacity;
          c.labelMat.opacity = c.currentOpacity;
        }

        if (closeT >= 1) {
          state = 'closed';
          group.visible = false;
          disposeCards();
        }
        return;
      }

      // Arrange & stagger floating 3D gallery photo cards in an arc around the active photo
      const total = cards.length;
      const totalTimeOpen = state === 'open' ? stateTime + 0.72 : stateTime;
      for (let i = 0; i < total; i++) {
        const c = cards[i];
        const appearDelay = 0.44 + i * 0.15;
        const cardT = THREE.MathUtils.clamp((totalTimeOpen - appearDelay) / 0.58, 0, 1);
        const cardEase = 1 - Math.pow(1 - cardT, 3);

        // Circular carousel offset relative to activeIndex
        let rel = i - activeIndex;
        if (total > 2) {
          if (rel > total / 2) rel -= total;
          if (rel < -total / 2) rel += total;
        }

        const isCenter = i === activeIndex;
        const arcAngle = rel * 0.42;
        const lateral = Math.sin(arcAngle) * 1.48;
        const depthPull = isCenter ? 0.54 : 0.22 - (1 - Math.cos(arcAngle)) * 0.45;
        const elevation = isCenter
          ? 1.18 + Math.sin(elapsed * 1.8) * 0.03
          : 1.08 - Math.abs(rel) * 0.04 + Math.sin(elapsed * 1.6 + i * 1.1) * 0.035;

        c.targetPos
          .set(0, elevation, 0)
          .addScaledVector(_rightAxis, lateral)
          .addScaledVector(_forwardAxis, depthPull);

        c.targetScale = isCenter ? 1.16 : Math.max(0.62, 0.84 - Math.abs(rel) * 0.08);

        if (cardT <= 0.001) {
          c.root.visible = false;
          continue;
        }
        c.root.visible = true;

        c.currentPos.lerp(c.targetPos, Math.min(1, delta * (6.2 + cardEase * 3.0)));
        c.currentScale = THREE.MathUtils.damp(c.currentScale, c.targetScale * cardEase, 8.2, delta);
        c.currentOpacity = THREE.MathUtils.damp(c.currentOpacity, isCenter ? 1 : 0.92 * cardEase, 8.5, delta);

        c.root.position.copy(c.currentPos);
        c.root.scale.setScalar(Math.max(0.02, c.currentScale));

        // Orient photo card cleanly toward camera with gentle curved fan angle
        _cardLookTarget.copy(cameraPos);
        _cardLookTarget.y = THREE.MathUtils.lerp(originPos.y + elevation, cameraPos.y, 0.45);
        c.root.lookAt(_cardLookTarget);
        c.root.rotateY(-rel * 0.16);

        c.frameMat.opacity = c.currentOpacity;
        c.photoMat.opacity = c.currentOpacity;
        c.labelMat.opacity = c.currentOpacity;
        c.frameMat.emissiveIntensity = isCenter ? 0.26 : 0.1;
      }
    },
    dispose: () => {
      disposeCards();
      disposables.forEach((d) => d.dispose());
    },
  };
}
