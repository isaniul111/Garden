import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Flower2,
  FolderHeart,
  ImagePlus,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { pathCenterXAt } from '../components/Garden/gardenMath';
import { FLOWER_SPECIES, SPECIES_MAP } from '../data/defaultGardenData';
import { useAuth } from '../hooks/useAuth';
import { useGardenData } from '../hooks/useGardenData';
import {
  compressImageToDataUrl,
  generateRecordId,
  removeAlbum,
  removeFlower,
  removePhoto,
  seedDefaultGardenToFirestore,
  upsertAlbum,
  upsertFlower,
  upsertPhoto,
} from '../services/gardenRepository';
import { AlbumRecord, FlowerRecord, FlowerType, PhotoRecord } from '../types/garden';

type AdminTab = 'flowers' | 'albums' | 'photos';

export const AdminDashboard: React.FC = () => {
  const { user, loading: authLoading, isAdmin, signInWithGoogle, logout, authError } = useAuth();
  const { flowers, albums, photos, isLiveFromDb } = useGardenData();

  const [activeTab, setActiveTab] = useState<AdminTab>('flowers');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Flower Form State
  const [editingFlowerId, setEditingFlowerId] = useState<string | null>(null);
  const [flowerName, setFlowerName] = useState('');
  const [flowerType, setFlowerType] = useState<FlowerType>('sunflower');
  const [posX, setPosX] = useState('3.2');
  const [posY, setPosY] = useState('0');
  const [posZ, setPosZ] = useState('2.5');
  const [flowerScale, setFlowerScale] = useState('1.15');
  const [flowerAlbumId, setFlowerAlbumId] = useState(albums[0]?.id || 'album-sunflower-garden');
  const [flowerDesc, setFlowerDesc] = useState('');

  // Album Form State
  const [editingAlbumId, setEditingAlbumId] = useState<string | null>(null);
  const [albumTitle, setAlbumTitle] = useState('');
  const [albumDesc, setAlbumDesc] = useState('');
  const [albumCover, setAlbumCover] = useState('/src/assets/images/memory_sunflower_field_1795798793360.jpg');
  const [albumFlowerId, setAlbumFlowerId] = useState('');
  const [albumOrder, setAlbumOrder] = useState('1');

  // Photo Form State
  const [photoFilterAlbumId, setPhotoFilterAlbumId] = useState<string>('all');
  const [editingPhotoId, setEditingPhotoId] = useState<string | null>(null);
  const [photoAlbumId, setPhotoAlbumId] = useState(albums[0]?.id || 'album-sunflower-garden');
  const [photoImageUrl, setPhotoImageUrl] = useState('');
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoStory, setPhotoStory] = useState('');
  const [photoDate, setPhotoDate] = useState('');
  const [photoOrder, setPhotoOrder] = useState('1');

  const notify = (msg: string) => {
    setErrorMessage(null);
    setStatusMessage(msg);
  };

  const notifyError = (err: unknown) => {
    setStatusMessage(null);
    setErrorMessage(err instanceof Error ? err.message : 'Operation failed.');
  };

  const ensureSeededBeforeMutation = async () => {
    if (!isLiveFromDb) {
      await seedDefaultGardenToFirestore(false);
    }
  };

  const handleSeedGarden = async () => {
    setBusy(true);
    try {
      await seedDefaultGardenToFirestore(true);
      notify('Default 68-flower garden, 10 albums, and 42 Polaroid memories synced to Firestore.');
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleAutoPlaceFlower = () => {
    const z = Number(((Math.random() - 0.5) * 20).toFixed(2));
    const side = Math.random() > 0.5 ? 1 : -1;
    const x = Number((pathCenterXAt(z) + side * (2.4 + Math.random() * 4.2)).toFixed(2));
    setPosX(String(x));
    setPosY('0');
    setPosZ(String(z));
  };

  const resetFlowerForm = () => {
    setEditingFlowerId(null);
    setFlowerName('');
    setFlowerType('sunflower');
    setPosX('3.2');
    setPosY('0');
    setPosZ('2.5');
    setFlowerScale('1.15');
    setFlowerAlbumId(albums[0]?.id || 'album-sunflower-garden');
    setFlowerDesc('');
  };

  const startEditFlower = (f: FlowerRecord) => {
    setEditingFlowerId(f.id);
    setFlowerName(f.name);
    setFlowerType(f.flowerType);
    setPosX(String(f.positionX));
    setPosY(String(f.positionY));
    setPosZ(String(f.positionZ));
    setFlowerScale(String(f.scale));
    setFlowerAlbumId(f.albumId);
    setFlowerDesc(f.description || '');
    setActiveTab('flowers');
  };

  const handleSaveFlower = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await ensureSeededBeforeMutation();
      const id = editingFlowerId || generateRecordId('flower');
      await upsertFlower(
        {
          id,
          name: flowerName.trim() || `${SPECIES_MAP[flowerType].label} Bloom`,
          flowerType,
          positionX: Number(posX) || 0,
          positionY: Number(posY) || 0,
          positionZ: Number(posZ) || 0,
          scale: Number(flowerScale) || 1.1,
          albumId: flowerAlbumId,
          description: flowerDesc.trim(),
        },
        !editingFlowerId,
      );
      notify(editingFlowerId ? 'Flower updated in garden.' : 'New flower planted in garden.');
      resetFlowerForm();
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteFlower = async (id: string) => {
    setBusy(true);
    try {
      await ensureSeededBeforeMutation();
      await removeFlower(id);
      notify('Flower removed from garden.');
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  };

  const resetAlbumForm = () => {
    setEditingAlbumId(null);
    setAlbumTitle('');
    setAlbumDesc('');
    setAlbumCover('/src/assets/images/memory_sunflower_field_1795798793360.jpg');
    setAlbumFlowerId('');
    setAlbumOrder(String(albums.length + 1));
  };

  const startEditAlbum = (a: AlbumRecord) => {
    setEditingAlbumId(a.id);
    setAlbumTitle(a.title);
    setAlbumDesc(a.description);
    setAlbumCover(a.coverImage);
    setAlbumFlowerId(a.flowerId);
    setAlbumOrder(String(a.displayOrder ?? 1));
    setActiveTab('albums');
  };

  const handleSaveAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await ensureSeededBeforeMutation();
      const id = editingAlbumId || generateRecordId('album');
      await upsertAlbum(
        {
          id,
          title: albumTitle.trim() || 'Untitled Album',
          description: albumDesc.trim(),
          flowerId: albumFlowerId.trim(),
          coverImage: albumCover.trim() || '/src/assets/images/memory_sunflower_field_1795798793360.jpg',
          displayOrder: Number(albumOrder) || 1,
        },
        !editingAlbumId,
      );
      notify(editingAlbumId ? 'Memory album updated.' : 'New memory album created.');
      resetAlbumForm();
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleMoveAlbumOrder = async (album: AlbumRecord, delta: number) => {
    setBusy(true);
    try {
      await ensureSeededBeforeMutation();
      await upsertAlbum(
        {
          ...album,
          displayOrder: Math.max(0, (album.displayOrder ?? 0) + delta),
        },
        false,
      );
      notify('Album display order updated.');
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleAlbumCoverFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 900, 0.78);
      setAlbumCover(dataUrl);
      notify('Cover image prepared.');
    } catch (err) {
      notifyError(err);
    }
  };

  const resetPhotoForm = () => {
    setEditingPhotoId(null);
    setPhotoAlbumId(albums[0]?.id || 'album-sunflower-garden');
    setPhotoImageUrl('');
    setPhotoCaption('');
    setPhotoStory('');
    setPhotoDate('');
    setPhotoOrder('1');
  };

  const startEditPhoto = (p: PhotoRecord) => {
    setEditingPhotoId(p.id);
    setPhotoAlbumId(p.albumId);
    setPhotoImageUrl(p.imageUrl);
    setPhotoCaption(p.caption);
    setPhotoStory(p.story);
    setPhotoDate(p.memoryDate);
    setPhotoOrder(String(p.displayOrder ?? 1));
    setActiveTab('photos');
  };

  const handlePhotoUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 1080, 0.8);
      setPhotoImageUrl(dataUrl);
      notify('Photograph compressed and ready to save.');
    } catch (err) {
      notifyError(err);
    }
  };

  const handleSavePhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photoImageUrl.trim()) {
      notifyError(new Error('Please upload an image or enter an image path/URL.'));
      return;
    }
    setBusy(true);
    try {
      await ensureSeededBeforeMutation();
      const id = editingPhotoId || generateRecordId('photo');
      await upsertPhoto(
        {
          id,
          albumId: photoAlbumId,
          imageUrl: photoImageUrl.trim(),
          caption: photoCaption.trim() || 'Cherished Moment',
          story: photoStory.trim(),
          memoryDate: photoDate.trim() || '2025',
          displayOrder: Number(photoOrder) || 1,
        },
        !editingPhotoId,
      );
      notify(editingPhotoId ? 'Photograph updated.' : 'New photograph added to album.');
      resetPhotoForm();
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleMovePhotoOrder = async (photo: PhotoRecord, delta: number) => {
    setBusy(true);
    try {
      await ensureSeededBeforeMutation();
      await upsertPhoto(
        {
          ...photo,
          displayOrder: Math.max(0, (photo.displayOrder ?? 0) + delta),
        },
        false,
      );
      notify('Photo order updated.');
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  };

  const filteredPhotos = useMemo(() => {
    if (photoFilterAlbumId === 'all') return photos;
    return photos.filter((p) => p.albumId === photoFilterAlbumId);
  }, [photos, photoFilterAlbumId]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#1b1612] text-amber-100">
        <p className="font-display text-2xl">Verifying Gardener Access...</p>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#1b1612] text-[#faf6ef] p-6">
        <div className="max-w-md w-full rounded-2xl bg-[#241d17] border border-amber-100/15 p-8 shadow-2xl">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs text-amber-200 hover:text-amber-100 mb-6"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to 3D Garden</span>
          </Link>

          <h1 className="font-display text-3xl font-semibold text-amber-100 mb-2">
            Garden Curator Sign In
          </h1>
          <p className="text-sm text-stone-300 leading-relaxed mb-6">
            Sign in with your authorized curator account to plant new flowers, organize albums, and upload Polaroid memories.
          </p>

          {user && !isAdmin && (
            <div className="mb-5 rounded-xl bg-rose-950/50 border border-rose-300/20 p-4 text-xs text-rose-100 leading-relaxed">
              Signed in as <span className="font-medium">{user.email}</span>, which does not have curator permissions for this garden.
            </div>
          )}

          {authError && (
            <div className="mb-5 rounded-xl bg-rose-950/50 border border-rose-300/20 p-4 text-xs text-rose-100">
              {authError}
            </div>
          )}

          {!user ? (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-[#f4c977] text-[#221911] font-semibold text-sm hover:bg-[#fae0a8] transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign in with Google</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={logout}
              className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-white/10 text-stone-100 font-medium text-sm hover:bg-white/15 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#18130f] text-[#faf6ef]">
      {/* Top Bar */}
      <header className="border-b border-amber-100/12 bg-[#1e1712]">
        <div className="max-w-7xl mx-auto px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-5">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-xs font-medium text-amber-200 hover:text-amber-100 whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>View 3D Garden</span>
            </Link>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-amber-50 whitespace-nowrap">
              Eternal Bloom Studio
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={handleSeedGarden}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-amber-200/15 hover:bg-amber-200/25 border border-amber-200/25 text-xs font-medium text-amber-100 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isLiveFromDb ? 'Reset Starter Garden' : 'Sync Garden to Database'}</span>
            </button>

            <span className="text-xs text-stone-400 hidden sm:inline">
              {user.email}
            </span>

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-medium text-stone-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-5 py-8">
        {/* Feedback Banner */}
        {(statusMessage || errorMessage) && (
          <div
            className={`mb-6 rounded-xl px-4 py-3 text-sm border ${
              errorMessage
                ? 'bg-rose-950/60 border-rose-400/30 text-rose-100'
                : 'bg-emerald-950/50 border-emerald-400/25 text-emerald-100'
            }`}
          >
            {errorMessage || statusMessage}
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#241c15] border border-amber-100/10">
            <button
              type="button"
              onClick={() => setActiveTab('flowers')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'flowers'
                  ? 'bg-[#f4c977] text-[#221911]'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              <Flower2 className="w-4 h-4" />
              <span>Flowers ({flowers.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('albums')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'albums'
                  ? 'bg-[#f4c977] text-[#221911]'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              <FolderHeart className="w-4 h-4" />
              <span>Albums ({albums.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('photos')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'photos'
                  ? 'bg-[#f4c977] text-[#221911]'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              <ImagePlus className="w-4 h-4" />
              <span>Photographs ({photos.length})</span>
            </button>
          </div>

          <p className="text-xs text-stone-400">
            {isLiveFromDb
              ? 'Connected to live Firestore garden records'
              : 'Showing starter garden — save any change or click Sync Garden to Database'}
          </p>
        </div>

        {/* TAB 1: FLOWERS */}
        {activeTab === 'flowers' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleSaveFlower}
              className="lg:col-span-4 rounded-2xl bg-[#221a14] border border-amber-100/12 p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-semibold text-amber-100">
                  {editingFlowerId ? 'Edit Flower' : 'Plant New Flower'}
                </h2>
                {editingFlowerId && (
                  <button
                    type="button"
                    onClick={resetFlowerForm}
                    className="text-xs text-stone-400 hover:text-white cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs text-stone-300 mb-1.5">Flower Name</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={flowerName}
                  onChange={(e) => setFlowerName(e.target.value)}
                  placeholder="e.g. Sunset Sunflower"
                  className="w-full rounded-lg bg-[#16110d] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-300"
                />
              </div>

              <div>
                <label className="block text-xs text-stone-300 mb-1.5">Species</label>
                <select
                  value={flowerType}
                  onChange={(e) => setFlowerType(e.target.value as FlowerType)}
                  className="w-full rounded-lg bg-[#16110d] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-300"
                >
                  {FLOWER_SPECIES.map((s) => (
                    <option key={s.type} value={s.type}>
                      {s.label} ({s.botanicalName})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-stone-300 mb-1.5">Assigned Memory Album</label>
                <select
                  value={flowerAlbumId}
                  onChange={(e) => setFlowerAlbumId(e.target.value)}
                  className="w-full rounded-lg bg-[#16110d] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-300"
                >
                  {albums.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs text-stone-300">3D Position (X, Y, Z) &amp; Scale</label>
                  <button
                    type="button"
                    onClick={handleAutoPlaceFlower}
                    className="text-[11px] text-amber-300 hover:text-amber-200 cursor-pointer"
                  >
                    Auto-Place in Bed
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  <input
                    type="number"
                    step="0.1"
                    value={posX}
                    onChange={(e) => setPosX(e.target.value)}
                    placeholder="X"
                    className="rounded-lg bg-[#16110d] border border-white/15 px-2.5 py-2 text-xs font-mono tabular-nums text-white"
                  />
                  <input
                    type="number"
                    step="0.1"
                    value={posY}
                    onChange={(e) => setPosY(e.target.value)}
                    placeholder="Y"
                    className="rounded-lg bg-[#16110d] border border-white/15 px-2.5 py-2 text-xs font-mono tabular-nums text-white"
                  />
                  <input
                    type="number"
                    step="0.1"
                    value={posZ}
                    onChange={(e) => setPosZ(e.target.value)}
                    placeholder="Z"
                    className="rounded-lg bg-[#16110d] border border-white/15 px-2.5 py-2 text-xs font-mono tabular-nums text-white"
                  />
                  <input
                    type="number"
                    step="0.05"
                    min="0.5"
                    max="2.5"
                    value={flowerScale}
                    onChange={(e) => setFlowerScale(e.target.value)}
                    placeholder="Scale"
                    className="rounded-lg bg-[#16110d] border border-white/15 px-2.5 py-2 text-xs font-mono tabular-nums text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-stone-300 mb-1.5">Description</label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={flowerDesc}
                  onChange={(e) => setFlowerDesc(e.target.value)}
                  placeholder="Where this flower blooms and what memory it marks..."
                  className="w-full rounded-lg bg-[#16110d] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-300"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#f4c977] text-[#221911] text-sm font-semibold hover:bg-[#fae0a8] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>{editingFlowerId ? 'Save Flower Changes' : 'Plant Flower'}</span>
              </button>
            </form>

            <div className="lg:col-span-8 space-y-3">
              {flowers.map((f) => {
                const album = albums.find((a) => a.id === f.albumId);
                const sp = SPECIES_MAP[f.flowerType];
                return (
                  <div
                    key={f.id}
                    className="rounded-xl bg-[#221a14] border border-amber-100/10 p-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: sp?.accentHex || '#f4c977' }}
                        />
                        <h3 className="font-display text-xl font-semibold text-amber-50 truncate">
                          {f.name}
                        </h3>
                      </div>
                      <p className="text-xs text-stone-400 mt-1">
                        {sp?.label} · Album: {album?.title || f.albumId} ·{' '}
                        <span className="font-mono tabular-nums">
                          ({f.positionX.toFixed(1)}, {f.positionY.toFixed(1)}, {f.positionZ.toFixed(1)})
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEditFlower(f)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-xs text-stone-200 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDeleteFlower(f.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-xs text-rose-200 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: ALBUMS */}
        {activeTab === 'albums' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleSaveAlbum}
              className="lg:col-span-4 rounded-2xl bg-[#221a14] border border-amber-100/12 p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-semibold text-amber-100">
                  {editingAlbumId ? 'Edit Memory Album' : 'Create Memory Album'}
                </h2>
                {editingAlbumId && (
                  <button
                    type="button"
                    onClick={resetAlbumForm}
                    className="text-xs text-stone-400 hover:text-white cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs text-stone-300 mb-1.5">Album Title</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={albumTitle}
                  onChange={(e) => setAlbumTitle(e.target.value)}
                  placeholder="e.g. Autumn Anniversary"
                  className="w-full rounded-lg bg-[#16110d] border border-white/15 px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-stone-300 mb-1.5">Description</label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={albumDesc}
                  onChange={(e) => setAlbumDesc(e.target.value)}
                  placeholder="The story behind this collection of memories..."
                  className="w-full rounded-lg bg-[#16110d] border border-white/15 px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-stone-300 mb-1.5">Cover Image (Upload or URL)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAlbumCoverFile}
                  className="block w-full text-xs text-stone-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-amber-200/15 file:text-amber-100 hover:file:bg-amber-200/25 mb-2"
                />
                <input
                  type="text"
                  value={albumCover}
                  onChange={(e) => setAlbumCover(e.target.value)}
                  placeholder="https://... or /src/assets/images/..."
                  className="w-full rounded-lg bg-[#16110d] border border-white/15 px-3 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-stone-300 mb-1.5">Display Order</label>
                <input
                  type="number"
                  min="0"
                  value={albumOrder}
                  onChange={(e) => setAlbumOrder(e.target.value)}
                  className="w-full rounded-lg bg-[#16110d] border border-white/15 px-3 py-2 text-sm font-mono tabular-nums text-white"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#f4c977] text-[#221911] text-sm font-semibold hover:bg-[#fae0a8] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>{editingAlbumId ? 'Update Album' : 'Create Album'}</span>
              </button>
            </form>

            <div className="lg:col-span-8 space-y-3">
              {albums.map((a) => {
                const count = photos.filter((p) => p.albumId === a.id).length;
                return (
                  <div
                    key={a.id}
                    className="rounded-xl bg-[#221a14] border border-amber-100/10 p-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4 min-w-0 flex-1">
                      <img
                        src={a.coverImage}
                        alt={a.title}
                        className="w-16 h-12 rounded-lg object-cover bg-stone-800 shrink-0"
                      />
                      <div className="min-w-0">
                        <h3 className="font-display text-xl font-semibold text-amber-50 truncate">
                          {a.title}
                        </h3>
                        <p className="text-xs text-stone-400 truncate">
                          Order #{a.displayOrder ?? 0} · {count} photographs · {a.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleMoveAlbumOrder(a, -1)}
                        aria-label="Move album up"
                        className="p-2 rounded-lg bg-white/8 hover:bg-white/15 text-stone-200 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleMoveAlbumOrder(a, 1)}
                        aria-label="Move album down"
                        className="p-2 rounded-lg bg-white/8 hover:bg-white/15 text-stone-200 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditAlbum(a)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-xs text-stone-200 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await ensureSeededBeforeMutation();
                            await removeAlbum(a.id);
                            notify('Album deleted.');
                          } catch (err) {
                            notifyError(err);
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-xs text-rose-200 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: PHOTOGRAPHS */}
        {activeTab === 'photos' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleSavePhoto}
              className="lg:col-span-4 rounded-2xl bg-[#221a14] border border-amber-100/12 p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-semibold text-amber-100">
                  {editingPhotoId ? 'Edit Memory Photo' : 'Upload New Memory'}
                </h2>
                {editingPhotoId && (
                  <button
                    type="button"
                    onClick={resetPhotoForm}
                    className="text-xs text-stone-400 hover:text-white cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs text-stone-300 mb-1.5">Target Album</label>
                <select
                  value={photoAlbumId}
                  onChange={(e) => setPhotoAlbumId(e.target.value)}
                  className="w-full rounded-lg bg-[#16110d] border border-white/15 px-3 py-2 text-sm text-white"
                >
                  {albums.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-stone-300 mb-1.5">
                  Upload Photo File (or paste URL)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUploadFile}
                  className="block w-full text-xs text-stone-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-amber-200/15 file:text-amber-100 hover:file:bg-amber-200/25 mb-2"
                />
                <input
                  type="text"
                  required
                  value={photoImageUrl}
                  onChange={(e) => setPhotoImageUrl(e.target.value)}
                  placeholder="Uploaded image data or URL"
                  className="w-full rounded-lg bg-[#16110d] border border-white/15 px-3 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-stone-300 mb-1.5">Polaroid Caption</label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={photoCaption}
                  onChange={(e) => setPhotoCaption(e.target.value)}
                  placeholder="e.g. Golden Afternoon Walk"
                  className="w-full rounded-lg bg-[#16110d] border border-white/15 px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-stone-300 mb-1.5">Memory Story</label>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={photoStory}
                  onChange={(e) => setPhotoStory(e.target.value)}
                  placeholder="Write a short memory note..."
                  className="w-full rounded-lg bg-[#16110d] border border-white/15 px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-stone-300 mb-1.5">Memory Date</label>
                  <input
                    type="text"
                    maxLength={40}
                    value={photoDate}
                    onChange={(e) => setPhotoDate(e.target.value)}
                    placeholder="August 14, 2024"
                    className="w-full rounded-lg bg-[#16110d] border border-white/15 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-stone-300 mb-1.5">Display Order</label>
                  <input
                    type="number"
                    min="0"
                    value={photoOrder}
                    onChange={(e) => setPhotoOrder(e.target.value)}
                    className="w-full rounded-lg bg-[#16110d] border border-white/15 px-3 py-2 text-sm font-mono tabular-nums text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#f4c977] text-[#221911] text-sm font-semibold hover:bg-[#fae0a8] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>{editingPhotoId ? 'Update Photograph' : 'Save Memory Photo'}</span>
              </button>
            </form>

            <div className="lg:col-span-8 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <label className="text-xs text-stone-300">Filter by Album:</label>
                <select
                  value={photoFilterAlbumId}
                  onChange={(e) => setPhotoFilterAlbumId(e.target.value)}
                  className="rounded-lg bg-[#221a14] border border-amber-100/15 px-3 py-2 text-xs text-white"
                >
                  <option value="all">All Albums ({photos.length})</option>
                  {albums.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredPhotos.map((p) => {
                  const alb = albums.find((a) => a.id === p.albumId);
                  return (
                    <div
                      key={p.id}
                      className="rounded-xl bg-[#221a14] border border-amber-100/10 overflow-hidden flex flex-col"
                    >
                      <div className="aspect-[4/3] bg-stone-900">
                        <img
                          src={p.imageUrl}
                          alt={p.caption}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div>
                          <p className="text-[11px] text-amber-200/80 mb-1">
                            {alb?.title || p.albumId} · {p.memoryDate} · #{p.displayOrder}
                          </p>
                          <h3 className="font-display text-lg font-semibold text-amber-50">
                            {p.caption}
                          </h3>
                          {p.story && (
                            <p className="text-xs text-stone-400 mt-1 line-clamp-2">{p.story}</p>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleMovePhotoOrder(p, -1)}
                              aria-label="Move photo up"
                              className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-stone-200 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleMovePhotoOrder(p, 1)}
                              aria-label="Move photo down"
                              className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-stone-200 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEditPhoto(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-xs text-stone-200 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={async () => {
                                setBusy(true);
                                try {
                                  await ensureSeededBeforeMutation();
                                  await removePhoto(p.id);
                                  notify('Photograph deleted.');
                                } catch (err) {
                                  notifyError(err);
                                } finally {
                                  setBusy(false);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-xs text-rose-200 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
