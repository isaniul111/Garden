import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ImagePlus,
  LogIn,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { compressImageToDataUrl, generateRecordId } from '../../services/gardenRepository';
import { AlbumRecord, FlowerRecord, PhotoRecord } from '../../types/garden';

interface FlowerPhotoManagerModalProps {
  flower: FlowerRecord | null;
  album: AlbumRecord | null;
  photos: PhotoRecord[];
  onSaveAlbum: (params: {
    flower: FlowerRecord;
    albumTitle: string;
    albumDescription: string;
    nextPhotos: PhotoRecord[];
    canWriteToCloud: boolean;
  }) => Promise<{ mode: 'cloud' | 'local'; isolatedAlbumId: string }>;
  onClose: () => void;
}

export const FlowerPhotoManagerModal: React.FC<FlowerPhotoManagerModalProps> = ({
  flower,
  album,
  photos,
  onSaveAlbum,
  onClose,
}) => {
  const { user, signInWithGoogle } = useAuth();
  const [albumTitle, setAlbumTitle] = useState('');
  const [albumDesc, setAlbumDesc] = useState('');
  const [draftPhotos, setDraftPhotos] = useState<PhotoRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!flower) return;
    setAlbumTitle(album?.title || `${flower.name} · Memories`);
    setAlbumDesc(album?.description || flower.description || '');
    const sorted = [...photos]
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
      .map((p) => ({ ...p }));
    setDraftPhotos(sorted);
    setStatusMsg(null);
    setErrorMsg(null);
  }, [flower?.id, album?.id]);

  if (!flower) return null;

  const handleUploadMultiple = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const added: PhotoRecord[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const dataUrl = await compressImageToDataUrl(file, 960, 0.78);
        const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
        added.push({
          id: generateRecordId('photo'),
          albumId: album?.id || `album-${flower.id}`,
          imageUrl: dataUrl,
          caption: cleanName.slice(0, 80) || 'Cherished Memory',
          story: '',
          memoryDate: new Date().toLocaleDateString('en-US', {
            month: 'long',
            day: 'numeric',
            year: 'numeric',
          }),
          displayOrder: draftPhotos.length + added.length + 1,
        });
      }
      setDraftPhotos((prev) => [...prev, ...added]);
      setStatusMsg(`Added ${added.length} photograph${added.length > 1 ? 's' : ''}. Click Save All Changes to apply.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to process selected photos.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleReplacePhoto = async (photoId: string, file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const dataUrl = await compressImageToDataUrl(file, 960, 0.78);
      setDraftPhotos((prev) =>
        prev.map((p) => (p.id === photoId ? { ...p, imageUrl: dataUrl } : p)),
      );
      setStatusMsg('Photograph replaced. Click Save All Changes to save.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not replace photograph.');
    } finally {
      setBusy(false);
    }
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= draftPhotos.length) return;
    setDraftPhotos((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy.map((p, idx) => ({ ...p, displayOrder: idx + 1 }));
    });
  };

  const handleDelete = (photoId: string) => {
    setDraftPhotos((prev) =>
      prev
        .filter((p) => p.id !== photoId)
        .map((p, idx) => ({ ...p, displayOrder: idx + 1 })),
    );
  };

  const handleSave = async () => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const canCloud = Boolean(user && user.emailVerified);
      const result = await onSaveAlbum({
        flower,
        albumTitle,
        albumDescription: albumDesc,
        nextPhotos: draftPhotos,
        canWriteToCloud: canCloud,
      });
      setStatusMsg(
        result.mode === 'cloud'
          ? 'Saved directly to this flower’s independent cloud album.'
          : 'Saved to your garden draft. Sign in with Google anytime to sync to the cloud.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 pointer-events-auto">
      <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl bg-[#1d1611] border border-amber-100/20 shadow-2xl flex flex-col overflow-hidden text-[#faf6ef]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/10 bg-[#241c15]">
          <div className="min-w-0">
            <p className="text-xs text-amber-200/85">
              Independent Flower Album · {flower.name}
            </p>
            <h2 className="font-display text-2xl font-semibold text-amber-50 truncate">
              Personal Photo Album Manager
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo manager"
            className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-stone-200 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {(statusMsg || errorMsg) && (
            <div
              className={`rounded-xl px-4 py-3 text-xs border ${
                errorMsg
                  ? 'bg-rose-950/60 border-rose-400/30 text-rose-100'
                  : 'bg-emerald-950/50 border-emerald-400/25 text-emerald-100'
              }`}
            >
              {errorMsg || statusMsg}
            </div>
          )}

          {/* Album metadata + multi-file upload */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            <div className="md:col-span-7 space-y-3">
              <div>
                <label className="block text-xs text-stone-300 mb-1">Album Title</label>
                <input
                  type="text"
                  maxLength={100}
                  value={albumTitle}
                  onChange={(e) => setAlbumTitle(e.target.value)}
                  className="w-full rounded-lg bg-[#140f0c] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-300"
                />
              </div>
              <div>
                <label className="block text-xs text-stone-300 mb-1">Album Story Note</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={albumDesc}
                  onChange={(e) => setAlbumDesc(e.target.value)}
                  className="w-full rounded-lg bg-[#140f0c] border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-300"
                />
              </div>
            </div>

            <div className="md:col-span-5 rounded-xl bg-[#251d16] border border-amber-200/20 p-4 space-y-3">
              <p className="text-xs font-medium text-amber-100">
                Upload Personal Photographs
              </p>
              <p className="text-[11px] text-stone-400">
                Select one or multiple photos from your device. Changes only affect this flower’s album.
              </p>
              <label className="inline-flex w-full items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#f4c977] text-[#221911] hover:bg-[#fae0a8] text-xs font-semibold cursor-pointer transition-colors">
                <Upload className="w-4 h-4" />
                <span>Add Photographs</span>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleUploadMultiple}
                  className="hidden"
                />
              </label>

              {!user && (
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="inline-flex w-full items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-medium text-amber-100 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign in with Google for Cloud Sync</span>
                </button>
              )}
            </div>
          </div>

          {/* Photo Cards List */}
          {draftPhotos.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-[#140f0c]/60 p-8 text-center text-stone-400">
              <ImagePlus className="w-8 h-8 text-amber-200/70 mx-auto mb-2" />
              <p className="text-sm text-stone-200 mb-1">No photographs in this flower’s album yet</p>
              <p className="text-xs">Click “Add Photographs” above to upload your personal memories.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {draftPhotos.map((photo, idx) => (
                <div
                  key={photo.id}
                  className="rounded-xl bg-[#251d16] border border-white/10 p-3.5 flex flex-col gap-3"
                >
                  <div className="relative aspect-[4/3] rounded-lg overflow-hidden bg-stone-900">
                    <img
                      src={photo.imageUrl}
                      alt={photo.caption}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-2 right-2 flex items-center gap-1.5">
                      <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-black/75 hover:bg-black/90 text-[11px] font-medium text-amber-100 cursor-pointer">
                        <RefreshCw className="w-3 h-3" />
                        <span>Replace</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleReplacePhoto(photo.id, e.target.files?.[0])}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div>
                      <label className="block text-[10px] text-stone-400 mb-1">Photo Title</label>
                      <input
                        type="text"
                        maxLength={160}
                        value={photo.caption}
                        onChange={(e) =>
                          setDraftPhotos((prev) =>
                            prev.map((p) => (p.id === photo.id ? { ...p, caption: e.target.value } : p)),
                          )
                        }
                        placeholder="Give this photograph a title..."
                        className="w-full rounded-lg bg-[#140f0c] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        maxLength={40}
                        value={photo.memoryDate}
                        onChange={(e) =>
                          setDraftPhotos((prev) =>
                            prev.map((p) =>
                              p.id === photo.id ? { ...p, memoryDate: e.target.value } : p,
                            ),
                          )
                        }
                        placeholder="Date (e.g. Oct 2024)"
                        className="w-full rounded-lg bg-[#140f0c] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                      />
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMove(idx, -1)}
                          aria-label="Move photograph earlier"
                          className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 disabled:opacity-30 text-stone-200 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === draftPhotos.length - 1}
                          onClick={() => handleMove(idx, 1)}
                          aria-label="Move photograph later"
                          className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 disabled:opacity-30 text-stone-200 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(photo.id)}
                          aria-label="Delete photograph"
                          className="p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] text-stone-400 mb-1">
                        Comment / Memory Story
                      </label>
                      <textarea
                        rows={2}
                        maxLength={600}
                        value={photo.story}
                        onChange={(e) =>
                          setDraftPhotos((prev) =>
                            prev.map((p) => (p.id === photo.id ? { ...p, story: e.target.value } : p)),
                          )
                        }
                        placeholder="Write a comment or memory note on this photo..."
                        className="w-full rounded-lg bg-[#140f0c] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-white/10 bg-[#241c15]">
          <span className="text-xs text-stone-400">
            {draftPhotos.length} photograph{draftPhotos.length === 1 ? '' : 's'} in this flower’s album
          </span>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-stone-200 cursor-pointer"
            >
              Done
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleSave}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#f4c977] hover:bg-[#fae0a8] text-[#221911] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{busy ? 'Saving...' : 'Save All Changes'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
