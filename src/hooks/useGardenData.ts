import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_ALBUMS,
  DEFAULT_COMMENTS,
  DEFAULT_FLOWERS,
  DEFAULT_PHOTOS,
} from '../data/defaultGardenData';
import {
  addPhotoComment,
  generateRecordId,
  prepareIndependentAlbumForFlower,
  removePhotoComment,
  saveFlowerAlbumChangesBatch,
  saveGardenCustomizationBatch,
  subscribeGardenData,
} from '../services/gardenRepository';
import {
  AlbumRecord,
  FlowerRecord,
  PhotoCommentRecord,
  PhotoRecord,
} from '../types/garden';

const LOCAL_DRAFT_KEY = 'eternal-bloom-garden-draft-v2';

interface LocalGardenDraft {
  flowers: FlowerRecord[];
  albums: AlbumRecord[];
  photos: PhotoRecord[];
  comments?: PhotoCommentRecord[];
}

function readLocalDraft(): LocalGardenDraft | null {
  try {
    const raw = localStorage.getItem(LOCAL_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalGardenDraft;
    if (
      Array.isArray(parsed.flowers) &&
      Array.isArray(parsed.albums) &&
      Array.isArray(parsed.photos)
    ) {
      return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function writeLocalDraft(draft: LocalGardenDraft | null) {
  try {
    if (!draft) {
      localStorage.removeItem(LOCAL_DRAFT_KEY);
    } else {
      localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify(draft));
    }
  } catch {
    // Ignore quota/storage errors
  }
}

export function useGardenData() {
  const [dbFlowers, setDbFlowers] = useState<FlowerRecord[]>(DEFAULT_FLOWERS);
  const [dbAlbums, setDbAlbums] = useState<AlbumRecord[]>(DEFAULT_ALBUMS);
  const [dbPhotos, setDbPhotos] = useState<PhotoRecord[]>(DEFAULT_PHOTOS);
  const [dbComments, setDbComments] = useState<PhotoCommentRecord[]>(DEFAULT_COMMENTS);
  const [localDraft, setLocalDraft] = useState<LocalGardenDraft | null>(() => readLocalDraft());
  const [isLiveFromDb, setIsLiveFromDb] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeGardenData(
      (data) => {
        setDbFlowers(data.flowers);
        setDbAlbums(data.albums);
        setDbPhotos(data.photos);
        setDbComments(data.comments);
        setIsLiveFromDb(data.isLiveFromDb);
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );
    return () => unsub();
  }, []);

  const flowers = useMemo(() => (localDraft ? localDraft.flowers : dbFlowers), [localDraft, dbFlowers]);
  const albums = useMemo(() => (localDraft ? localDraft.albums : dbAlbums), [localDraft, dbAlbums]);
  const photos = useMemo(() => (localDraft ? localDraft.photos : dbPhotos), [localDraft, dbPhotos]);
  const comments = useMemo(() => {
    if (!localDraft?.comments) return dbComments;
    const map = new Map<string, PhotoCommentRecord>();
    dbComments.forEach((c) => map.set(c.id, c));
    localDraft.comments.forEach((c) => map.set(c.id, c));
    return Array.from(map.values());
  }, [localDraft, dbComments]);

  const hasUnsyncedDraft = Boolean(localDraft);

  const stageLocalGarden = useCallback(
    (
      nextFlowers: FlowerRecord[],
      nextAlbums: AlbumRecord[],
      nextPhotos: PhotoRecord[],
      nextComments?: PhotoCommentRecord[],
    ) => {
      const draft: LocalGardenDraft = {
        flowers: nextFlowers,
        albums: nextAlbums,
        photos: nextPhotos,
        comments: nextComments ?? localDraft?.comments ?? [],
      };
      setLocalDraft(draft);
      writeLocalDraft(draft);
    },
    [localDraft],
  );

  const persistGardenCustomizations = useCallback(
    async (params: {
      nextFlowers: FlowerRecord[];
      newAlbums: AlbumRecord[];
      newPhotos: PhotoRecord[];
      canWriteToCloud: boolean;
    }): Promise<'cloud' | 'local'> => {
      if (params.canWriteToCloud) {
        await saveGardenCustomizationBatch({
          nextFlowers: params.nextFlowers,
          previousFlowers: dbFlowers,
          newAlbums: params.newAlbums,
          newPhotos: params.newPhotos,
          isLiveFromDb,
        });
        setLocalDraft(null);
        writeLocalDraft(null);
        return 'cloud';
      }

      const mergedAlbums = [...albums];
      for (const na of params.newAlbums) {
        if (!mergedAlbums.some((a) => a.id === na.id)) mergedAlbums.push(na);
      }
      const mergedPhotos = [...photos];
      for (const np of params.newPhotos) {
        if (!mergedPhotos.some((p) => p.id === np.id)) mergedPhotos.push(np);
      }
      stageLocalGarden(params.nextFlowers, mergedAlbums, mergedPhotos);
      return 'local';
    },
    [albums, dbFlowers, isLiveFromDb, photos, stageLocalGarden],
  );

  const persistFlowerAlbum = useCallback(
    async (params: {
      flower: FlowerRecord;
      albumTitle: string;
      albumDescription: string;
      nextPhotos: PhotoRecord[];
      canWriteToCloud: boolean;
    }): Promise<{ mode: 'cloud' | 'local'; isolatedAlbumId: string }> => {
      const prep = prepareIndependentAlbumForFlower(params.flower, flowers, albums, photos);
      const targetAlbum: AlbumRecord = {
        ...prep.album,
        title: params.albumTitle.trim() || prep.album.title,
        description: params.albumDescription.trim(),
        coverImage: params.nextPhotos[0]?.imageUrl || prep.album.coverImage,
      };
      const normalizedPhotos = params.nextPhotos.map((p, idx) => ({
        ...p,
        albumId: targetAlbum.id,
        displayOrder: idx + 1,
      }));

      if (params.canWriteToCloud) {
        const dbExistingPhotos = dbPhotos.filter((p) => p.albumId === targetAlbum.id);
        const dbExistingIds = new Set(dbExistingPhotos.map((p) => p.id));
        const nextIds = new Set(normalizedPhotos.map((p) => p.id));
        const deletedPhotoIds = dbExistingPhotos
          .filter((p) => !nextIds.has(p.id))
          .map((p) => p.id);

        const albumExistsInDb = isLiveFromDb && dbAlbums.some((a) => a.id === targetAlbum.id);
        const dbFlower = dbFlowers.find((f) => f.id === params.flower.id);
        const flowerExistsInDb = Boolean(dbFlower);
        const needsFlowerAlbumLinkUpdate = dbFlower ? dbFlower.albumId !== targetAlbum.id : true;

        await saveFlowerAlbumChangesBatch({
          flower: prep.flower,
          album: targetAlbum,
          isNewAlbum: !albumExistsInDb,
          needsFlowerAlbumLinkUpdate,
          flowerExistsInDb,
          nextPhotos: normalizedPhotos,
          existingPhotoIds: dbExistingIds,
          deletedPhotoIds,
          isLiveFromDb,
        });

        setLocalDraft(null);
        writeLocalDraft(null);
        return { mode: 'cloud', isolatedAlbumId: targetAlbum.id };
      }

      const nextFlowers = flowers.map((f) => (f.id === params.flower.id ? prep.flower : f));
      const nextAlbums = albums.some((a) => a.id === targetAlbum.id)
        ? albums.map((a) => (a.id === targetAlbum.id ? targetAlbum : a))
        : [...albums, targetAlbum];
      const otherPhotos = photos.filter((p) => p.albumId !== targetAlbum.id);
      const nextAllPhotos = [...otherPhotos, ...normalizedPhotos];
      stageLocalGarden(nextFlowers, nextAlbums, nextAllPhotos);
      return { mode: 'local', isolatedAlbumId: targetAlbum.id };
    },
    [albums, dbAlbums, dbFlowers, dbPhotos, flowers, isLiveFromDb, photos, stageLocalGarden],
  );

  const addCommentToPhoto = useCallback(
    async (params: {
      photo: PhotoRecord;
      authorName: string;
      text: string;
      authorUid?: string;
      canWriteToCloud: boolean;
    }): Promise<'cloud' | 'local'> => {
      const commentRecord: PhotoCommentRecord = {
        id: generateRecordId('comment'),
        photoId: params.photo.id,
        albumId: params.photo.albumId,
        authorUid: params.authorUid || 'local-visitor',
        authorName: params.authorName.trim() || 'Garden Visitor',
        text: params.text.trim(),
        createdAtText: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
      };

      if (params.canWriteToCloud && params.authorUid) {
        await addPhotoComment(commentRecord, isLiveFromDb);
        return 'cloud';
      }

      const prevComments = localDraft?.comments ?? [];
      stageLocalGarden(flowers, albums, photos, [...prevComments, commentRecord]);
      return 'local';
    },
    [albums, flowers, isLiveFromDb, localDraft, photos, stageLocalGarden],
  );

  const deleteCommentFromPhoto = useCallback(
    async (commentId: string, canWriteToCloud: boolean) => {
      if (canWriteToCloud) {
        await removePhotoComment(commentId);
      }
      if (localDraft?.comments) {
        stageLocalGarden(
          flowers,
          albums,
          photos,
          localDraft.comments.filter((c) => c.id !== commentId),
        );
      }
    },
    [albums, flowers, localDraft, photos, stageLocalGarden],
  );

  const syncLocalDraftToCloud = useCallback(
    async (currentUid?: string) => {
      if (!localDraft) return;
      const dbAlbumIds = new Set(isLiveFromDb ? dbAlbums.map((a) => a.id) : []);
      const dbPhotoIds = new Set(isLiveFromDb ? dbPhotos.map((p) => p.id) : []);

      await saveGardenCustomizationBatch({
        nextFlowers: localDraft.flowers,
        previousFlowers: dbFlowers,
        newAlbums: localDraft.albums.filter((a) => !dbAlbumIds.has(a.id)),
        newPhotos: localDraft.photos.filter((p) => !dbPhotoIds.has(p.id)),
        isLiveFromDb,
      });

      for (const album of localDraft.albums) {
        const albumPhotos = localDraft.photos.filter((p) => p.albumId === album.id);
        const prevAlbumPhotos = dbPhotos.filter((p) => p.albumId === album.id);
        const prevIds = new Set(prevAlbumPhotos.map((p) => p.id));
        const nextIds = new Set(albumPhotos.map((p) => p.id));
        const deleted = prevAlbumPhotos.filter((p) => !nextIds.has(p.id)).map((p) => p.id);
        if (
          dbAlbumIds.has(album.id) ||
          albumPhotos.some((p) => !dbPhotoIds.has(p.id)) ||
          deleted.length > 0
        ) {
          const flowerForAlbum =
            localDraft.flowers.find((f) => f.albumId === album.id) || localDraft.flowers[0];
          if (flowerForAlbum) {
            await saveFlowerAlbumChangesBatch({
              flower: flowerForAlbum,
              album,
              isNewAlbum: !dbAlbumIds.has(album.id),
              needsFlowerAlbumLinkUpdate: false,
              flowerExistsInDb: true,
              nextPhotos: albumPhotos,
              existingPhotoIds: prevIds,
              deletedPhotoIds: deleted,
              isLiveFromDb: true,
            });
          }
        }
      }

      if (currentUid && localDraft.comments && localDraft.comments.length > 0) {
        for (const c of localDraft.comments) {
          await addPhotoComment({ ...c, authorUid: currentUid }, true);
        }
      }

      setLocalDraft(null);
      writeLocalDraft(null);
    },
    [dbAlbums, dbFlowers, dbPhotos, isLiveFromDb, localDraft],
  );

  return {
    flowers,
    albums,
    photos,
    comments,
    isLiveFromDb,
    hasUnsyncedDraft,
    loading,
    error,
    persistGardenCustomizations,
    persistFlowerAlbum,
    addCommentToPhoto,
    deleteCommentFromPhoto,
    syncLocalDraftToCloud,
  };
}
