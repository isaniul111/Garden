import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_ALBUMS,
  DEFAULT_COMMENTS,
  DEFAULT_FLOWERS,
  DEFAULT_PHOTOS,
  SPECIES_MAP,
} from '../data/defaultGardenData';
import {
  AlbumRecord,
  FlowerRecord,
  PhotoCommentRecord,
  PhotoRecord,
  UserProfile,
} from '../types/garden';
import { db, handleFirestoreError, OperationType } from './firebase';

export function sanitizeId(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return cleaned || `item-${Date.now()}`;
}

export function generateRecordId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now()}-${rand}`;
}

function clampRotationY(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.max(-6.28, Math.min(6.28, Number(n.toFixed(4))));
}

export function subscribeGardenData(
  onUpdate: (data: {
    flowers: FlowerRecord[];
    albums: AlbumRecord[];
    photos: PhotoRecord[];
    comments: PhotoCommentRecord[];
    isLiveFromDb: boolean;
  }) => void,
  onError?: (err: Error) => void,
): () => void {
  let latestFlowers: FlowerRecord[] = [];
  let latestAlbums: AlbumRecord[] = [];
  let latestPhotos: PhotoRecord[] = [];
  let latestComments: PhotoCommentRecord[] = [];
  let loadedCount = 0;

  const emit = () => {
    if (loadedCount < 4) return;
    const hasAnyDbData =
      latestFlowers.length > 0 || latestAlbums.length > 0 || latestPhotos.length > 0;
    if (!hasAnyDbData) {
      onUpdate({
        flowers: DEFAULT_FLOWERS,
        albums: DEFAULT_ALBUMS,
        photos: DEFAULT_PHOTOS,
        comments: DEFAULT_COMMENTS,
        isLiveFromDb: false,
      });
    } else {
      // Non-destructively surface newly introduced starter blooms & photos if DB only contains v1 seed
      const dbFlowerIds = new Set(latestFlowers.map((f) => f.id));
      const hasAnyV2Flower = DEFAULT_FLOWERS.slice(42).some((f) => dbFlowerIds.has(f.id));
      const mergedFlowers =
        !hasAnyV2Flower && latestFlowers.length <= 42
          ? [...latestFlowers, ...DEFAULT_FLOWERS.slice(42)]
          : latestFlowers;

      const dbPhotoIds = new Set(latestPhotos.map((p) => p.id));
      const hasAnyV2Photo = DEFAULT_PHOTOS.slice(21).some((p) => dbPhotoIds.has(p.id));
      const mergedPhotos =
        !hasAnyV2Photo && latestPhotos.length <= 21
          ? [...latestPhotos, ...DEFAULT_PHOTOS.slice(21)]
          : latestPhotos;

      const dbCommentIds = new Set(latestComments.map((c) => c.id));
      const mergedComments = [
        ...DEFAULT_COMMENTS.filter((c) => !dbCommentIds.has(c.id)),
        ...latestComments,
      ];

      onUpdate({
        flowers: mergedFlowers,
        albums: latestAlbums.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)),
        photos: mergedPhotos.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)),
        comments: mergedComments,
        isLiveFromDb: true,
      });
    }
  };

  let flowersReady = false;
  let albumsReady = false;
  let photosReady = false;
  let commentsReady = false;

  const unsubFlowers = onSnapshot(
    collection(db, 'flowers'),
    (snap) => {
      latestFlowers = snap.docs.map((d) => d.data() as FlowerRecord);
      if (!flowersReady) {
        flowersReady = true;
        loadedCount += 1;
      }
      emit();
    },
    (err) => {
      if (onError) onError(err);
      handleFirestoreError(err, OperationType.LIST, 'flowers');
    },
  );

  const unsubAlbums = onSnapshot(
    query(collection(db, 'albums'), orderBy('displayOrder', 'asc')),
    (snap) => {
      latestAlbums = snap.docs.map((d) => d.data() as AlbumRecord);
      if (!albumsReady) {
        albumsReady = true;
        loadedCount += 1;
      }
      emit();
    },
    (err) => {
      if (onError) onError(err);
      handleFirestoreError(err, OperationType.LIST, 'albums');
    },
  );

  const unsubPhotos = onSnapshot(
    query(collection(db, 'photos'), orderBy('displayOrder', 'asc')),
    (snap) => {
      latestPhotos = snap.docs.map((d) => d.data() as PhotoRecord);
      if (!photosReady) {
        photosReady = true;
        loadedCount += 1;
      }
      emit();
    },
    (err) => {
      if (onError) onError(err);
      handleFirestoreError(err, OperationType.LIST, 'photos');
    },
  );

  const unsubComments = onSnapshot(
    collection(db, 'comments'),
    (snap) => {
      latestComments = snap.docs.map((d) => d.data() as PhotoCommentRecord);
      if (!commentsReady) {
        commentsReady = true;
        loadedCount += 1;
      }
      emit();
    },
    (err) => {
      if (onError) onError(err);
      handleFirestoreError(err, OperationType.LIST, 'comments');
    },
  );

  return () => {
    unsubFlowers();
    unsubAlbums();
    unsubPhotos();
    unsubComments();
  };
}

export async function seedDefaultGardenToFirestore(force = false): Promise<boolean> {
  try {
    if (!force) {
      const existingSnap = await getDocs(collection(db, 'albums'));
      if (!existingSnap.empty) return false;
    }

    const batch = writeBatch(db);
    for (const album of DEFAULT_ALBUMS) {
      batch.set(doc(db, 'albums', album.id), {
        id: album.id,
        title: album.title.slice(0, 100),
        description: album.description.slice(0, 500),
        flowerId: album.flowerId.slice(0, 128),
        coverImage: album.coverImage.slice(0, 800000),
        displayOrder: Number(album.displayOrder) || 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const flower of DEFAULT_FLOWERS) {
      batch.set(doc(db, 'flowers', flower.id), {
        id: flower.id,
        name: flower.name.slice(0, 80),
        flowerType: flower.flowerType,
        positionX: Number(flower.positionX),
        positionY: Number(flower.positionY),
        positionZ: Number(flower.positionZ),
        rotationY: clampRotationY(flower.rotationY ?? 0),
        scale: Number(flower.scale),
        albumId: flower.albumId,
        description: flower.description.slice(0, 400),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const photo of DEFAULT_PHOTOS) {
      batch.set(doc(db, 'photos', photo.id), {
        id: photo.id,
        albumId: photo.albumId,
        imageUrl: photo.imageUrl.slice(0, 800000),
        caption: photo.caption.slice(0, 160),
        story: photo.story.slice(0, 600),
        memoryDate: photo.memoryDate.slice(0, 40),
        displayOrder: Number(photo.displayOrder) || 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed_default_garden');
  }
}

export async function upsertFlower(
  input: Omit<FlowerRecord, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const id = sanitizeId(input.id);
  const path = `flowers/${id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'flowers', id), {
        id,
        name: input.name.trim().slice(0, 80) || 'Unnamed Bloom',
        flowerType: input.flowerType,
        positionX: Math.max(-55, Math.min(55, Number(input.positionX) || 0)),
        positionY: Math.max(-4, Math.min(14, Number(input.positionY) || 0)),
        positionZ: Math.max(-55, Math.min(55, Number(input.positionZ) || 0)),
        rotationY: clampRotationY(input.rotationY ?? 0),
        scale: Math.max(0.4, Math.min(3.0, Number(input.scale) || 1.1)),
        albumId: sanitizeId(input.albumId),
        description: (input.description || '').trim().slice(0, 400),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'flowers', id), {
        name: input.name.trim().slice(0, 80) || 'Unnamed Bloom',
        flowerType: input.flowerType,
        positionX: Math.max(-55, Math.min(55, Number(input.positionX) || 0)),
        positionY: Math.max(-4, Math.min(14, Number(input.positionY) || 0)),
        positionZ: Math.max(-55, Math.min(55, Number(input.positionZ) || 0)),
        rotationY: clampRotationY(input.rotationY ?? 0),
        scale: Math.max(0.4, Math.min(3.0, Number(input.scale) || 1.1)),
        albumId: sanitizeId(input.albumId),
        description: (input.description || '').trim().slice(0, 400),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeFlower(flowerId: string): Promise<void> {
  const path = `flowers/${flowerId}`;
  try {
    await deleteDoc(doc(db, 'flowers', flowerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertAlbum(
  input: Omit<AlbumRecord, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const id = sanitizeId(input.id);
  const path = `albums/${id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'albums', id), {
        id,
        title: input.title.trim().slice(0, 100) || 'Untitled Album',
        description: (input.description || '').trim().slice(0, 500),
        flowerId: (input.flowerId || '').trim().slice(0, 128),
        coverImage: (input.coverImage || '').trim().slice(0, 800000),
        displayOrder: Math.max(0, Math.min(10000, Number(input.displayOrder) || 0)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'albums', id), {
        title: input.title.trim().slice(0, 100) || 'Untitled Album',
        description: (input.description || '').trim().slice(0, 500),
        flowerId: (input.flowerId || '').trim().slice(0, 128),
        coverImage: (input.coverImage || '').trim().slice(0, 800000),
        displayOrder: Math.max(0, Math.min(10000, Number(input.displayOrder) || 0)),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeAlbum(albumId: string): Promise<void> {
  const path = `albums/${albumId}`;
  try {
    await deleteDoc(doc(db, 'albums', albumId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertPhoto(
  input: Omit<PhotoRecord, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const id = sanitizeId(input.id);
  const path = `photos/${id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'photos', id), {
        id,
        albumId: sanitizeId(input.albumId),
        imageUrl: input.imageUrl.trim().slice(0, 800000),
        caption: input.caption.trim().slice(0, 160) || 'Precious Memory',
        story: (input.story || '').trim().slice(0, 600),
        memoryDate: (input.memoryDate || '').trim().slice(0, 40),
        displayOrder: Math.max(0, Math.min(10000, Number(input.displayOrder) || 0)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'photos', id), {
        albumId: sanitizeId(input.albumId),
        imageUrl: input.imageUrl.trim().slice(0, 800000),
        caption: input.caption.trim().slice(0, 160) || 'Precious Memory',
        story: (input.story || '').trim().slice(0, 600),
        memoryDate: (input.memoryDate || '').trim().slice(0, 40),
        displayOrder: Math.max(0, Math.min(10000, Number(input.displayOrder) || 0)),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removePhoto(photoId: string): Promise<void> {
  const path = `photos/${photoId}`;
  try {
    await deleteDoc(doc(db, 'photos', photoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addPhotoComment(
  input: Omit<PhotoCommentRecord, 'createdAt'>,
  isLiveFromDb: boolean,
): Promise<void> {
  const id = sanitizeId(input.id);
  const path = `comments/${id}`;
  try {
    if (!isLiveFromDb) {
      await seedDefaultGardenToFirestore(false);
    }
    await setDoc(doc(db, 'comments', id), {
      id,
      photoId: sanitizeId(input.photoId),
      albumId: sanitizeId(input.albumId),
      authorUid: sanitizeId(input.authorUid),
      authorName: input.authorName.trim().slice(0, 60) || 'Garden Visitor',
      text: input.text.trim().slice(0, 400),
      createdAtText: input.createdAtText.trim().slice(0, 40) || 'Today',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removePhotoComment(commentId: string): Promise<void> {
  const path = `comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'comments', sanitizeId(commentId)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Ensures any customized or newly planted flower has its own independent album & photos
 * rather than sharing a starter template album with sibling flowers.
 */
export function prepareIndependentAlbumForFlower(
  flower: FlowerRecord,
  allFlowers: FlowerRecord[],
  allAlbums: AlbumRecord[],
  allPhotos: PhotoRecord[],
): {
  needsIsolation: boolean;
  album: AlbumRecord;
  flower: FlowerRecord;
  clonedPhotos: PhotoRecord[];
} {
  const currentAlbum = allAlbums.find((a) => a.id === flower.albumId);
  const siblingCount = allFlowers.filter((f) => f.albumId === flower.albumId).length;
  const dedicatedId = sanitizeId(`album-${flower.id}`);

  if (currentAlbum && siblingCount <= 1 && currentAlbum.flowerId === flower.id) {
    return {
      needsIsolation: false,
      album: currentAlbum,
      flower,
      clonedPhotos: [],
    };
  }

  const sp = SPECIES_MAP[flower.flowerType];
  const fallbackCover =
    currentAlbum?.coverImage || '/src/assets/images/memory_sunflower_field_1795798793360.jpg';

  const existingDedicated = allAlbums.find((a) => a.id === dedicatedId);
  const album: AlbumRecord = existingDedicated
    ? { ...existingDedicated, flowerId: flower.id }
    : {
        id: dedicatedId,
        title: `${flower.name} · Memories`,
        description:
          flower.description ||
          currentAlbum?.description ||
          `Personal keepsake album blooming inside ${flower.name} (${sp?.label || 'Flower'}).`,
        flowerId: flower.id,
        coverImage: fallbackCover,
        displayOrder: allAlbums.length + 1,
      };

  const sourcePhotos = currentAlbum
    ? allPhotos
        .filter((p) => p.albumId === currentAlbum.id)
        .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
    : [];

  const clonedPhotos: PhotoRecord[] = sourcePhotos.map((p, idx) => ({
    id: sanitizeId(`photo-${flower.id}-${idx + 1}-${Date.now().toString(36).slice(-4)}`),
    albumId: dedicatedId,
    imageUrl: p.imageUrl,
    caption: p.caption,
    story: p.story,
    memoryDate: p.memoryDate,
    displayOrder: idx + 1,
  }));

  return {
    needsIsolation: true,
    album,
    flower: { ...flower, albumId: dedicatedId },
    clonedPhotos,
  };
}

/**
 * Saves an entire batch of customized flowers, independent albums, and removals to Firestore.
 */
export async function saveGardenCustomizationBatch(params: {
  nextFlowers: FlowerRecord[];
  previousFlowers: FlowerRecord[];
  newAlbums: AlbumRecord[];
  newPhotos: PhotoRecord[];
  isLiveFromDb: boolean;
}): Promise<void> {
  try {
    if (!params.isLiveFromDb) {
      await seedDefaultGardenToFirestore(false);
    }

    const batch = writeBatch(db);
    const prevMap = new Map(params.previousFlowers.map((f) => [f.id, f]));
    const nextIds = new Set(params.nextFlowers.map((f) => f.id));

    for (const album of params.newAlbums) {
      const id = sanitizeId(album.id);
      batch.set(doc(db, 'albums', id), {
        id,
        title: album.title.trim().slice(0, 100) || 'Memory Album',
        description: (album.description || '').trim().slice(0, 500),
        flowerId: (album.flowerId || '').trim().slice(0, 128),
        coverImage: (album.coverImage || '/src/assets/images/memory_sunflower_field_1795798793360.jpg')
          .trim()
          .slice(0, 800000),
        displayOrder: Math.max(0, Math.min(10000, Number(album.displayOrder) || 0)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const photo of params.newPhotos) {
      const id = sanitizeId(photo.id);
      batch.set(doc(db, 'photos', id), {
        id,
        albumId: sanitizeId(photo.albumId),
        imageUrl: photo.imageUrl.trim().slice(0, 800000),
        caption: photo.caption.trim().slice(0, 160) || 'Precious Memory',
        story: (photo.story || '').trim().slice(0, 600),
        memoryDate: (photo.memoryDate || '').trim().slice(0, 40),
        displayOrder: Math.max(0, Math.min(10000, Number(photo.displayOrder) || 0)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const f of params.nextFlowers) {
      const id = sanitizeId(f.id);
      const isNew = !prevMap.has(f.id);
      const payload = {
        name: f.name.trim().slice(0, 80) || 'Garden Bloom',
        flowerType: f.flowerType,
        positionX: Math.max(-55, Math.min(55, Number(f.positionX) || 0)),
        positionY: Math.max(-4, Math.min(14, Number(f.positionY) || 0)),
        positionZ: Math.max(-55, Math.min(55, Number(f.positionZ) || 0)),
        rotationY: clampRotationY(f.rotationY ?? 0),
        scale: Math.max(0.4, Math.min(3.0, Number(f.scale) || 1.0)),
        albumId: sanitizeId(f.albumId),
        description: (f.description || '').trim().slice(0, 400),
        updatedAt: serverTimestamp(),
      };
      if (isNew) {
        batch.set(doc(db, 'flowers', id), {
          id,
          ...payload,
          createdAt: serverTimestamp(),
        });
      } else {
        batch.update(doc(db, 'flowers', id), payload);
      }
    }

    for (const prev of params.previousFlowers) {
      if (!nextIds.has(prev.id)) {
        batch.delete(doc(db, 'flowers', sanitizeId(prev.id)));
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'save_garden_customization_batch');
  }
}

/**
 * Saves an individual flower's independent album & photographs atomically.
 */
export async function saveFlowerAlbumChangesBatch(params: {
  flower: FlowerRecord;
  album: AlbumRecord;
  isNewAlbum: boolean;
  needsFlowerAlbumLinkUpdate: boolean;
  flowerExistsInDb?: boolean;
  nextPhotos: PhotoRecord[];
  existingPhotoIds: Set<string>;
  deletedPhotoIds: string[];
  isLiveFromDb: boolean;
}): Promise<void> {
  try {
    if (!params.isLiveFromDb) {
      await seedDefaultGardenToFirestore(false);
    }

    const batch = writeBatch(db);
    const albumId = sanitizeId(params.album.id);
    const firstCover =
      params.nextPhotos[0]?.imageUrl ||
      params.album.coverImage ||
      '/src/assets/images/memory_sunflower_field_1795798793360.jpg';

    if (params.isNewAlbum) {
      batch.set(doc(db, 'albums', albumId), {
        id: albumId,
        title: params.album.title.trim().slice(0, 100) || `${params.flower.name} Memories`,
        description: (params.album.description || '').trim().slice(0, 500),
        flowerId: sanitizeId(params.flower.id),
        coverImage: firstCover.slice(0, 800000),
        displayOrder: Math.max(0, Math.min(10000, Number(params.album.displayOrder) || 1)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(doc(db, 'albums', albumId), {
        title: params.album.title.trim().slice(0, 100) || `${params.flower.name} Memories`,
        description: (params.album.description || '').trim().slice(0, 500),
        flowerId: sanitizeId(params.flower.id),
        coverImage: firstCover.slice(0, 800000),
        displayOrder: Math.max(0, Math.min(10000, Number(params.album.displayOrder) || 1)),
        updatedAt: serverTimestamp(),
      });
    }

    if (params.needsFlowerAlbumLinkUpdate) {
      const fid = sanitizeId(params.flower.id);
      if (params.flowerExistsInDb === false && params.isLiveFromDb) {
        batch.set(doc(db, 'flowers', fid), {
          id: fid,
          name: params.flower.name.trim().slice(0, 80) || 'Garden Bloom',
          flowerType: params.flower.flowerType,
          positionX: Math.max(-55, Math.min(55, Number(params.flower.positionX) || 0)),
          positionY: Math.max(-4, Math.min(14, Number(params.flower.positionY) || 0)),
          positionZ: Math.max(-55, Math.min(55, Number(params.flower.positionZ) || 0)),
          rotationY: clampRotationY(params.flower.rotationY ?? 0),
          scale: Math.max(0.4, Math.min(3.0, Number(params.flower.scale) || 1.0)),
          albumId,
          description: (params.flower.description || '').trim().slice(0, 400),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.update(doc(db, 'flowers', fid), {
          albumId,
          updatedAt: serverTimestamp(),
        });
      }
    }

    params.nextPhotos.forEach((p, idx) => {
      const pid = sanitizeId(p.id);
      const isNew = !params.existingPhotoIds.has(p.id);
      const payload = {
        albumId,
        imageUrl: p.imageUrl.trim().slice(0, 800000),
        caption: p.caption.trim().slice(0, 160) || 'Precious Memory',
        story: (p.story || '').trim().slice(0, 600),
        memoryDate: (p.memoryDate || '').trim().slice(0, 40),
        displayOrder: idx + 1,
        updatedAt: serverTimestamp(),
      };
      if (isNew) {
        batch.set(doc(db, 'photos', pid), {
          id: pid,
          ...payload,
          createdAt: serverTimestamp(),
        });
      } else {
        batch.update(doc(db, 'photos', pid), payload);
      }
    });

    for (const delId of params.deletedPhotoIds) {
      batch.delete(doc(db, 'photos', sanitizeId(delId)));
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `albums/${params.album.id}`);
  }
}

export async function ensureUserProfile(
  uid: string,
  email: string,
  isBootstrappedAdmin: boolean,
): Promise<UserProfile> {
  const profileRef = doc(db, 'profiles', uid);
  try {
    const snap = await getDoc(profileRef);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const profile: UserProfile = {
      uid,
      email,
      role: isBootstrappedAdmin ? 'admin' : 'visitor',
      createdAt: serverTimestamp(),
    };
    await setDoc(profileRef, profile);
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `profiles/${uid}`);
  }
}

export async function checkIsAdminInDb(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export function compressImageToDataUrl(file: File, maxWidth = 960, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not process image canvas'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}
