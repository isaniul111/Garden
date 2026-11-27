import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlbumGalleryOverlay } from '../components/Album/AlbumGalleryOverlay';
import { FlowerPhotoManagerModal } from '../components/Album/FlowerPhotoManagerModal';
import {
  CameraPreset,
  GardenCanvas,
  GardenInteractionMode,
  TimeOfDay,
} from '../components/Garden/GardenCanvas';
import { GardenHUD } from '../components/UI/GardenHUD';
import { GardenStudioPanel } from '../components/UI/GardenStudioPanel';
import { LoadingScreen } from '../components/UI/LoadingScreen';
import { TouchJoystick } from '../components/UI/TouchJoystick';
import { WelcomeOverlay } from '../components/UI/WelcomeOverlay';
import { SPECIES_MAP } from '../data/defaultGardenData';
import { useAuth } from '../hooks/useAuth';
import { useGardenData } from '../hooks/useGardenData';
import { generateRecordId, sanitizeId } from '../services/gardenRepository';
import { AlbumRecord, CharacterGender, FlowerRecord, FlowerType, PhotoRecord } from '../types/garden';
import { gardenAudio } from '../utils/audioSynth';

const CHARACTER_STORAGE_KEY = 'eternal-bloom-character-gender';

export const Home: React.FC = () => {
  const { user, signInWithGoogle } = useAuth();
  const {
    flowers,
    albums,
    photos,
    comments,
    hasUnsyncedDraft,
    persistGardenCustomizations,
    persistFlowerAlbum,
    addCommentToPhoto,
    deleteCommentFromPhoto,
    syncLocalDraftToCloud,
  } = useGardenData();

  const [sceneReady, setSceneReady] = useState(false);
  const [entered, setEntered] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('day');
  const [webglError, setWebglError] = useState(false);

  const [characterGender, setCharacterGender] = useState<CharacterGender>(() => {
    try {
      const saved = localStorage.getItem(CHARACTER_STORAGE_KEY);
      return saved === 'male' ? 'male' : 'female';
    } catch {
      return 'female';
    }
  });

  // 3D Emerging Album state
  const [selectedFlowerId, setSelectedFlowerId] = useState<string | null>(null);
  const [albumGalleryVisible, setAlbumGalleryVisible] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [photoManagerFlowerId, setPhotoManagerFlowerId] = useState<string | null>(null);
  const [walkingNotice, setWalkingNotice] = useState<string | null>(null);

  // Garden Studio (Planting / Moving / Rotating / Resizing / Removing)
  const [studioOpen, setStudioOpen] = useState(false);
  const [interactionMode, setInteractionMode] = useState<GardenInteractionMode>('explore');
  const [plantingSpecies, setPlantingSpecies] = useState<FlowerType>('sunflower');
  const [plantingName, setPlantingName] = useState('');
  const [studioSelectedFlowerId, setStudioSelectedFlowerId] = useState<string | null>(null);
  const [stagedFlowers, setStagedFlowers] = useState<FlowerRecord[] | null>(null);
  const [stagedAlbums, setStagedAlbums] = useState<AlbumRecord[]>([]);
  const [stagedPhotos, setStagedPhotos] = useState<PhotoRecord[]>([]);
  const [studioSaving, setStudioSaving] = useState(false);
  const [studioFeedback, setStudioFeedback] = useState<string | null>(null);

  const [hoveredFlower, setHoveredFlower] = useState<FlowerRecord | null>(null);
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null);

  const [cameraPresetRequest, setCameraPresetRequest] = useState<{
    preset: CameraPreset;
    seq: number;
  } | null>(null);

  const joystickVectorRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Sync local draft automatically once user signs in with verified email
  useEffect(() => {
    if (user?.emailVerified && hasUnsyncedDraft) {
      syncLocalDraftToCloud(user.uid).catch(() => {});
    }
  }, [user, hasUnsyncedDraft, syncLocalDraftToCloud]);

  const handleSelectGender = useCallback((g: CharacterGender) => {
    setCharacterGender(g);
    try {
      localStorage.setItem(CHARACTER_STORAGE_KEY, g);
    } catch {
      // ignore
    }
  }, []);

  const handleEnterGarden = () => {
    setEntered(true);
    gardenAudio.startAmbience();
    setIsMuted(gardenAudio.getMuted());
  };

  const handleToggleAudio = () => {
    const nextMuted = gardenAudio.toggleMute();
    setIsMuted(nextMuted);
  };

  const handleToggleTimeOfDay = () => {
    setTimeOfDay((prev) => (prev === 'day' ? 'night' : 'day'));
  };

  const handleWalkToFlowerRequest = useCallback((flower: FlowerRecord) => {
    setWalkingNotice(`Walking to ${flower.name}...`);
  }, []);

  const handleFlowerTouchedAndOpened = useCallback((flower: FlowerRecord) => {
    setWalkingNotice(null);
    setHoveredFlower(null);
    setHoverPos(null);
    setSelectedFlowerId(flower.id);
    setActivePhotoIndex(0);
    setAlbumGalleryVisible(true);
    gardenAudio.playBloomChime();
  }, []);

  const handleCloseAlbum = useCallback(() => {
    setAlbumGalleryVisible(false);
    setSelectedFlowerId(null);
    gardenAudio.playCloseChime();
  }, []);

  const handleHoverFlower = useCallback(
    (flower: FlowerRecord | null, screenPos: { x: number; y: number } | null) => {
      setHoveredFlower(flower);
      setHoverPos(screenPos);
    },
    [],
  );

  const handleSelectPreset = useCallback((preset: CameraPreset) => {
    setCameraPresetRequest((prev) => ({ preset, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  const activeFlowers = useMemo(() => stagedFlowers ?? flowers, [stagedFlowers, flowers]);
  const activeAlbums = useMemo(() => {
    const map = new Map(albums.map((a) => [a.id, a]));
    stagedAlbums.forEach((a) => map.set(a.id, a));
    return Array.from(map.values());
  }, [albums, stagedAlbums]);

  const activePhotos = useMemo(() => {
    const map = new Map(photos.map((p) => [p.id, p]));
    stagedPhotos.forEach((p) => map.set(p.id, p));
    return Array.from(map.values());
  }, [photos, stagedPhotos]);

  const ensureStagedList = useCallback(() => {
    return stagedFlowers ? [...stagedFlowers] : flowers.map((f) => ({ ...f }));
  }, [stagedFlowers, flowers]);

  const handlePlantFlowerAt = useCallback(
    (x: number, z: number) => {
      const id = sanitizeId(generateRecordId('flower'));
      const albumId = sanitizeId(`album-${id}`);
      const sp = SPECIES_MAP[plantingSpecies];
      const name = plantingName.trim() || `${sp?.label || 'Garden'} Bloom`;

      const newFlower: FlowerRecord = {
        id,
        name,
        flowerType: plantingSpecies,
        positionX: x,
        positionY: 0,
        positionZ: z,
        rotationY: 0,
        scale: 1.15,
        albumId,
        description: `Planted at (${x.toFixed(1)}, ${z.toFixed(1)}) in our garden.`,
      };

      const newAlbum: AlbumRecord = {
        id: albumId,
        title: `${name} · Memories`,
        description: `Personal album for ${name}.`,
        flowerId: id,
        coverImage: '/src/assets/images/memory_sunflower_field_1795798793360.jpg',
        displayOrder: activeAlbums.length + 1,
      };

      const nextList = [...ensureStagedList(), newFlower];
      setStagedFlowers(nextList);
      setStagedAlbums((prev) => [...prev, newAlbum]);
      setStudioSelectedFlowerId(id);
      setPlantingName('');
      setStudioFeedback(`Planted "${name}". Click Save Garden to persist.`);
    },
    [plantingSpecies, plantingName, activeAlbums.length, ensureStagedList],
  );

  const handleStudioDragFlower = useCallback(
    (flowerId: string, x: number, z: number) => {
      const next = ensureStagedList().map((f) =>
        f.id === flowerId ? { ...f, positionX: x, positionZ: z } : f,
      );
      setStagedFlowers(next);
      setStudioFeedback('Moved flower position. Click Save Garden to persist.');
    },
    [ensureStagedList],
  );

  const handleUpdateStudioSelectedFlower = useCallback(
    (patch: Partial<FlowerRecord>) => {
      if (!studioSelectedFlowerId) return;
      const next = ensureStagedList().map((f) =>
        f.id === studioSelectedFlowerId ? { ...f, ...patch } : f,
      );
      setStagedFlowers(next);
    },
    [studioSelectedFlowerId, ensureStagedList],
  );

  const handleDeleteStudioSelectedFlower = useCallback(
    (flowerId: string) => {
      const next = ensureStagedList().filter((f) => f.id !== flowerId);
      setStagedFlowers(next);
      setStudioSelectedFlowerId(null);
      setStudioFeedback('Flower removed. Click Save Garden to persist.');
    },
    [ensureStagedList],
  );

  const handleSaveGarden = async () => {
    setStudioSaving(true);
    setStudioFeedback(null);
    try {
      const canCloud = Boolean(user && user.emailVerified);
      const nextList = stagedFlowers ?? flowers;
      const result = await persistGardenCustomizations({
        nextFlowers: nextList,
        newAlbums: stagedAlbums,
        newPhotos: stagedPhotos,
        canWriteToCloud: canCloud,
      });
      setStagedFlowers(null);
      setStagedAlbums([]);
      setStagedPhotos([]);
      setStudioFeedback(
        result === 'cloud'
          ? 'All customized flowers & albums saved to cloud.'
          : 'Garden saved locally. Sign in with Google to sync to the cloud.',
      );
    } catch (err) {
      setStudioFeedback(err instanceof Error ? err.message : 'Failed to save garden.');
    } finally {
      setStudioSaving(false);
    }
  };

  const handleToggleStudio = () => {
    setStudioOpen((prev) => {
      const next = !prev;
      if (!next) {
        setInteractionMode('explore');
        setStudioSelectedFlowerId(null);
      } else {
        setInteractionMode('plant');
        if (selectedFlowerId) {
          handleCloseAlbum();
        }
      }
      return next;
    });
  };

  const selectedFlower = useMemo(
    () => activeFlowers.find((f) => f.id === selectedFlowerId) ?? null,
    [activeFlowers, selectedFlowerId],
  );

  const selectedAlbum = useMemo(() => {
    if (!selectedFlower) return null;
    return activeAlbums.find((a) => a.id === selectedFlower.albumId) ?? null;
  }, [activeAlbums, selectedFlower]);

  const selectedPhotos = useMemo(() => {
    if (!selectedAlbum) return [];
    return activePhotos
      .filter((p) => p.albumId === selectedAlbum.id)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  }, [activePhotos, selectedAlbum]);

  const studioSelectedFlower = useMemo(
    () => activeFlowers.find((f) => f.id === studioSelectedFlowerId) ?? null,
    [activeFlowers, studioSelectedFlowerId],
  );

  const photoManagerFlower = useMemo(
    () => activeFlowers.find((f) => f.id === photoManagerFlowerId) ?? null,
    [activeFlowers, photoManagerFlowerId],
  );

  const photoManagerAlbum = useMemo(() => {
    if (!photoManagerFlower) return null;
    return activeAlbums.find((a) => a.id === photoManagerFlower.albumId) ?? null;
  }, [activeAlbums, photoManagerFlower]);

  const photoManagerPhotos = useMemo(() => {
    if (!photoManagerAlbum) return [];
    return activePhotos
      .filter((p) => p.albumId === photoManagerAlbum.id)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  }, [activePhotos, photoManagerAlbum]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#1d1712]">
      {webglError ? (
        <div
          className="w-full h-full flex items-center justify-center p-6 bg-cover bg-center"
          style={{ backgroundImage: 'url(/assets/aistudio/image_3f5dc64e.png)' }}
        >
          <div className="max-w-md rounded-2xl bg-[#1d1712]/90 border border-amber-200/20 p-8 text-center">
            <h1 className="font-display text-3xl text-amber-100 mb-3">
              3D Graphics Unavailable
            </h1>
            <p className="text-sm text-stone-300 leading-relaxed">
              Your browser does not currently support WebGL rendering. Please enable hardware acceleration to explore the 3D garden.
            </p>
          </div>
        </div>
      ) : (
        <GardenCanvas
          flowers={activeFlowers}
          albums={activeAlbums}
          photos={activePhotos}
          characterGender={characterGender}
          entered={entered}
          selectedFlowerId={selectedFlowerId}
          activePhotoIndex={activePhotoIndex}
          timeOfDay={timeOfDay}
          interactionMode={interactionMode}
          studioSelectedFlowerId={studioSelectedFlowerId}
          joystickVectorRef={joystickVectorRef}
          cameraPresetRequest={cameraPresetRequest}
          onWalkToFlowerRequest={handleWalkToFlowerRequest}
          onFlowerTouchedAndOpened={handleFlowerTouchedAndOpened}
          onSelectGalleryPhotoIndex={setActivePhotoIndex}
          onHoverFlower={handleHoverFlower}
          onPlantFlowerAt={handlePlantFlowerAt}
          onStudioSelectFlower={setStudioSelectedFlowerId}
          onStudioDragFlower={handleStudioDragFlower}
          onSceneReady={() => setSceneReady(true)}
          onWebGLError={() => {
            setWebglError(true);
            setSceneReady(true);
          }}
        />
      )}

      <LoadingScreen visible={!sceneReady} />

      <WelcomeOverlay
        visible={sceneReady && !entered}
        selectedGender={characterGender}
        onSelectGender={handleSelectGender}
        onEnter={handleEnterGarden}
      />

      <GardenHUD
        entered={entered}
        isMuted={isMuted}
        timeOfDay={timeOfDay}
        characterGender={characterGender}
        studioOpen={studioOpen}
        interactionMode={interactionMode}
        onToggleAudio={handleToggleAudio}
        onToggleTimeOfDay={handleToggleTimeOfDay}
        onToggleCharacterGender={() =>
          handleSelectGender(characterGender === 'male' ? 'female' : 'male')
        }
        onToggleStudio={handleToggleStudio}
        onSelectPreset={handleSelectPreset}
        hoveredFlower={hoveredFlower}
        hoverPos={hoverPos}
        activeAlbumOpen={albumGalleryVisible}
        walkingNotice={walkingNotice}
        flowerCount={activeFlowers.length}
      />

      {entered && !albumGalleryVisible && !webglError && (
        <TouchJoystick joystickVectorRef={joystickVectorRef} />
      )}

      <GardenStudioPanel
        open={entered && studioOpen && !albumGalleryVisible}
        interactionMode={interactionMode}
        plantingSpecies={plantingSpecies}
        plantingName={plantingName}
        selectedFlower={studioSelectedFlower}
        hasUnsavedGardenEdits={Boolean(stagedFlowers)}
        hasUnsyncedDraft={hasUnsyncedDraft}
        isSignedIn={Boolean(user && user.emailVerified)}
        saving={studioSaving}
        studioFeedback={studioFeedback}
        onChangeMode={(m) => {
          setInteractionMode(m);
          setStudioFeedback(null);
        }}
        onChangePlantingSpecies={setPlantingSpecies}
        onChangePlantingName={setPlantingName}
        onUpdateSelectedFlower={handleUpdateStudioSelectedFlower}
        onDeleteSelectedFlower={handleDeleteStudioSelectedFlower}
        onOpenSelectedPhotoManager={(fl) => setPhotoManagerFlowerId(fl.id)}
        onSaveGarden={handleSaveGarden}
        onSignInForSync={signInWithGoogle}
        onClose={() => {
          setStudioOpen(false);
          setInteractionMode('explore');
          setStudioSelectedFlowerId(null);
        }}
      />

      {albumGalleryVisible && selectedFlower && (
        <AlbumGalleryOverlay
          flower={selectedFlower}
          album={selectedAlbum}
          photos={selectedPhotos}
          comments={comments}
          activeIndex={activePhotoIndex}
          onChangeIndex={setActivePhotoIndex}
          onOpenPhotoManager={() => setPhotoManagerFlowerId(selectedFlower.id)}
          onQuickUploadPhoto={async ({ flower, imageUrl, title, comment }) => {
            const canWriteToCloud = Boolean(user && user.emailVerified);
            if (stagedFlowers && canWriteToCloud) {
              await persistGardenCustomizations({
                nextFlowers: stagedFlowers,
                newAlbums: stagedAlbums,
                newPhotos: stagedPhotos,
                canWriteToCloud: true,
              });
              setStagedFlowers(null);
              setStagedAlbums([]);
              setStagedPhotos([]);
            }
            const existingAlbum = activeAlbums.find((a) => a.id === flower.albumId);
            const currentAlbumPhotos = activePhotos
              .filter((p) => p.albumId === flower.albumId)
              .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
            const newPhoto: PhotoRecord = {
              id: generateRecordId('photo'),
              albumId: flower.albumId,
              imageUrl,
              caption: title,
              story: comment,
              memoryDate: new Date().toLocaleDateString('en-US', {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              }),
              displayOrder: currentAlbumPhotos.length + 1,
            };
            const nextPhotos = [...currentAlbumPhotos, newPhoto];
            const res = await persistFlowerAlbum({
              flower,
              albumTitle: existingAlbum?.title || `${flower.name} · Memories`,
              albumDescription: existingAlbum?.description || flower.description || '',
              nextPhotos,
              canWriteToCloud,
            });
            if (comment.trim()) {
              await addCommentToPhoto({
                photo: { ...newPhoto, albumId: res.isolatedAlbumId },
                authorName: user?.displayName || 'Garden Visitor',
                text: comment.trim(),
                authorUid: user?.uid,
                canWriteToCloud,
              });
            }
            setActivePhotoIndex(nextPhotos.length - 1);
          }}
          onAddComment={async ({ photo, authorName, text }) => {
            const canWriteToCloud = Boolean(user && user.emailVerified);
            await addCommentToPhoto({
              photo,
              authorName,
              text,
              authorUid: user?.uid,
              canWriteToCloud,
            });
          }}
          onDeleteComment={async (commentId) => {
            const canWriteToCloud = Boolean(user && user.emailVerified);
            await deleteCommentFromPhoto(commentId, canWriteToCloud);
          }}
          onClose={handleCloseAlbum}
        />
      )}

      {photoManagerFlower && (
        <FlowerPhotoManagerModal
          flower={photoManagerFlower}
          album={photoManagerAlbum}
          photos={photoManagerPhotos}
          onSaveAlbum={async (params) => {
            // If user had unsaved planted flower in studio, save staged garden first if signed in
            if (stagedFlowers && params.canWriteToCloud) {
              await persistGardenCustomizations({
                nextFlowers: stagedFlowers,
                newAlbums: stagedAlbums,
                newPhotos: stagedPhotos,
                canWriteToCloud: true,
              });
              setStagedFlowers(null);
              setStagedAlbums([]);
              setStagedPhotos([]);
            }
            const res = await persistFlowerAlbum(params);
            setActivePhotoIndex(0);
            return res;
          }}
          onClose={() => setPhotoManagerFlowerId(null)}
        />
      )}
    </main>
  );
};
