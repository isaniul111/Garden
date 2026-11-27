import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  MessageCircle,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { SPECIES_MAP } from '../../data/defaultGardenData';
import { useAuth } from '../../hooks/useAuth';
import { compressImageToDataUrl } from '../../services/gardenRepository';
import {
  AlbumRecord,
  FlowerRecord,
  PhotoCommentRecord,
  PhotoRecord,
} from '../../types/garden';

interface AlbumGalleryOverlayProps {
  flower: FlowerRecord | null;
  album: AlbumRecord | null;
  photos: PhotoRecord[];
  comments: PhotoCommentRecord[];
  activeIndex: number;
  onChangeIndex: (idx: number) => void;
  onOpenPhotoManager: () => void;
  onQuickUploadPhoto: (params: {
    flower: FlowerRecord;
    imageUrl: string;
    title: string;
    comment: string;
  }) => Promise<void>;
  onAddComment: (params: {
    photo: PhotoRecord;
    authorName: string;
    text: string;
  }) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
  onClose: () => void;
}

export const AlbumGalleryOverlay: React.FC<AlbumGalleryOverlayProps> = ({
  flower,
  album,
  photos,
  comments,
  activeIndex,
  onChangeIndex,
  onOpenPhotoManager,
  onQuickUploadPhoto,
  onAddComment,
  onDeleteComment,
  onClose,
}) => {
  const { user, isAdmin } = useAuth();
  const [panelMode, setPanelMode] = useState<'none' | 'comments' | 'upload'>('none');

  // Comment composer state
  const [authorName, setAuthorName] = useState(() => user?.displayName || '');
  const [commentText, setCommentText] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);

  // Quick upload composer state (Photo + Title + Comment)
  const [uploadPreviewUrl, setUploadPreviewUrl] = useState('');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadComment, setUploadComment] = useState('');
  const [uploadBusy, setUploadBusy] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const total = photos.length;
  const safeIdx = total > 0 ? ((activeIndex % total) + total) % total : 0;
  const currentPhoto = total > 0 ? photos[safeIdx] : null;
  const photoComments = currentPhoto
    ? comments.filter((c) => c.photoId === currentPhoto.id)
    : [];

  useEffect(() => {
    if (user?.displayName && !authorName) {
      setAuthorName(user.displayName);
    }
  }, [user?.displayName, authorName]);

  useEffect(() => {
    setFeedbackMsg(null);
    setErrorMsg(null);
  }, [flower?.id, safeIdx, panelMode]);

  useEffect(() => {
    if (!flower) return;
    const handleKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape') {
        if (panelMode !== 'none') setPanelMode('none');
        else onClose();
      } else if (e.key === 'ArrowRight' && total > 1) {
        onChangeIndex((safeIdx + 1) % total);
      } else if (e.key === 'ArrowLeft' && total > 1) {
        onChangeIndex((safeIdx - 1 + total) % total);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [flower, total, safeIdx, panelMode, onChangeIndex, onClose]);

  if (!flower) return null;
  const species = SPECIES_MAP[flower.flowerType];

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadBusy(true);
    setErrorMsg(null);
    try {
      const dataUrl = await compressImageToDataUrl(file, 960, 0.8);
      setUploadPreviewUrl(dataUrl);
      if (!uploadTitle.trim()) {
        const clean = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
        setUploadTitle(clean.slice(0, 80));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load photograph.');
    } finally {
      setUploadBusy(false);
      e.target.value = '';
    }
  };

  const handleSubmitQuickUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadPreviewUrl) {
      setErrorMsg('Please choose a photograph from your device.');
      return;
    }
    if (!uploadTitle.trim()) {
      setErrorMsg('Please enter a title for your photograph.');
      return;
    }
    setUploadBusy(true);
    setErrorMsg(null);
    try {
      await onQuickUploadPhoto({
        flower,
        imageUrl: uploadPreviewUrl,
        title: uploadTitle.trim(),
        comment: uploadComment.trim(),
      });
      setUploadPreviewUrl('');
      setUploadTitle('');
      setUploadComment('');
      setPanelMode('none');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save uploaded photograph.');
    } finally {
      setUploadBusy(false);
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPhoto || !commentText.trim()) return;
    setCommentBusy(true);
    setErrorMsg(null);
    try {
      await onAddComment({
        photo: currentPhoto,
        authorName: authorName.trim() || user?.displayName || 'Garden Visitor',
        text: commentText.trim(),
      });
      setCommentText('');
      setFeedbackMsg('Comment added to this memory.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not post comment.');
    } finally {
      setCommentBusy(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 24 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[min(900px,95vw)] pointer-events-auto"
      >
        <div className="rounded-2xl bg-[#1a140f]/94 border border-amber-200/25 px-4 py-4 sm:px-6 sm:py-5 shadow-2xl">
          {/* Expandable Comments Drawer */}
          {panelMode === 'comments' && currentPhoto && (
            <div className="mb-4 pb-4 border-b border-white/12 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-amber-100">
                  Comments on “{currentPhoto.caption}”
                </h3>
                <button
                  type="button"
                  onClick={() => setPanelMode('none')}
                  className="text-xs text-stone-400 hover:text-white cursor-pointer"
                >
                  Hide
                </button>
              </div>

              {errorMsg && (
                <p className="text-xs text-rose-200 bg-rose-950/60 border border-rose-400/25 rounded-lg px-3 py-1.5">
                  {errorMsg}
                </p>
              )}
              {feedbackMsg && (
                <p className="text-xs text-emerald-200 bg-emerald-950/50 border border-emerald-400/20 rounded-lg px-3 py-1.5">
                  {feedbackMsg}
                </p>
              )}

              <div className="max-h-36 overflow-y-auto space-y-2 pr-1">
                {photoComments.length === 0 ? (
                  <p className="text-xs text-stone-400 italic">
                    No comments yet — leave the first note on this photograph below.
                  </p>
                ) : (
                  photoComments.map((c) => {
                    const canDelete =
                      isAdmin ||
                      (user?.uid && c.authorUid === user.uid) ||
                      c.authorUid === 'local-visitor';
                    return (
                      <div
                        key={c.id}
                        className="rounded-xl bg-[#251d16] border border-white/8 px-3 py-2 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-[11px]">
                            <span className="font-semibold text-amber-200">{c.authorName}</span>
                            <span className="text-stone-500">· {c.createdAtText}</span>
                          </div>
                          <p className="text-xs text-stone-200 mt-0.5 break-words">{c.text}</p>
                        </div>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => onDeleteComment(c.id)}
                            aria-label="Delete comment"
                            className="p-1 rounded-md text-stone-400 hover:text-rose-300 hover:bg-white/5 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={handleSubmitComment} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  maxLength={60}
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Your name"
                  className="sm:col-span-3 rounded-lg bg-[#120d0a] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-300"
                />
                <input
                  type="text"
                  required
                  maxLength={400}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a romantic comment on this photo..."
                  className="sm:col-span-7 rounded-lg bg-[#120d0a] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-300"
                />
                <button
                  type="submit"
                  disabled={commentBusy || !commentText.trim()}
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#f4c977] hover:bg-[#fae0a8] text-[#221911] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Post</span>
                </button>
              </form>
            </div>
          )}

          {/* Expandable Quick Upload Photo + Title + Comment Form */}
          {panelMode === 'upload' && (
            <form
              onSubmit={handleSubmitQuickUpload}
              className="mb-4 pb-4 border-b border-white/12 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-amber-100">
                  Upload Photograph to {flower.name}
                </h3>
                <button
                  type="button"
                  onClick={() => setPanelMode('none')}
                  className="text-xs text-stone-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              {errorMsg && (
                <p className="text-xs text-rose-200 bg-rose-950/60 border border-rose-400/25 rounded-lg px-3 py-1.5">
                  {errorMsg}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                <div className="sm:col-span-4">
                  <label className="flex flex-col items-center justify-center h-28 rounded-xl border border-dashed border-amber-200/35 bg-[#120d0a] hover:bg-[#1e1711] cursor-pointer overflow-hidden transition-colors">
                    {uploadPreviewUrl ? (
                      <img
                        src={uploadPreviewUrl}
                        alt="Selected upload preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="text-center px-3">
                        <Upload className="w-5 h-5 text-amber-200 mx-auto mb-1" />
                        <span className="text-xs text-amber-100 font-medium block">
                          Choose Photo
                        </span>
                        <span className="text-[10px] text-stone-400">JPG, PNG, WebP</span>
                      </div>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFilePick}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="sm:col-span-8 space-y-2">
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="Photo Title (e.g. Golden Hour Under the Sunflowers)"
                    className="w-full rounded-lg bg-[#120d0a] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-300"
                  />
                  <textarea
                    rows={2}
                    maxLength={600}
                    value={uploadComment}
                    onChange={(e) => setUploadComment(e.target.value)}
                    placeholder="Add your memory comment on this photo..."
                    className="w-full rounded-lg bg-[#120d0a] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-300"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={uploadBusy}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#f4c977] hover:bg-[#fae0a8] text-[#221911] text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>{uploadBusy ? 'Uploading...' : 'Save Photo & Comment'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}

          {/* Header & Active Photo Summary */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] tracking-wide text-amber-200/85 truncate">
                {flower.name} · {species?.label} · {album?.title || 'Memory Album'}
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#fdf7ec] mt-0.5 truncate">
                {currentPhoto ? currentPhoto.caption : 'No Photographs Yet'}
              </h2>
              {currentPhoto ? (
                <p className="text-xs sm:text-sm text-stone-300 mt-1 line-clamp-2">
                  {currentPhoto.memoryDate && (
                    <span className="text-amber-200/90 font-medium mr-2">
                      {currentPhoto.memoryDate} —
                    </span>
                  )}
                  {currentPhoto.story || album?.description}
                </p>
              ) : (
                <p className="text-xs sm:text-sm text-stone-300 mt-1">
                  Upload a photograph with a title and comment to watch it bloom in 3D.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {currentPhoto && (
                <button
                  type="button"
                  onClick={() =>
                    setPanelMode((m) => (m === 'comments' ? 'none' : 'comments'))
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    panelMode === 'comments'
                      ? 'bg-amber-200 text-[#221911]'
                      : 'bg-white/10 hover:bg-white/20 text-amber-50'
                  }`}
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Comments ({photoComments.length})</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setPanelMode((m) => (m === 'upload' ? 'none' : 'upload'))}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#f4c977] text-[#221911] hover:bg-[#fae0a8] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Photo</span>
              </button>

              <button
                type="button"
                onClick={onOpenPhotoManager}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium text-amber-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Manage All</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close 3D album"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium text-amber-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <X className="w-4 h-4" />
                <span className="hidden sm:inline">Close</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 mt-3.5 pt-3 border-t border-white/10">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={total <= 1}
                onClick={() => onChangeIndex((safeIdx - 1 + total) % total)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-amber-200/20 disabled:opacity-35 text-xs font-medium text-amber-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={total <= 1}
                onClick={() => onChangeIndex((safeIdx + 1) % total)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-amber-200/20 disabled:opacity-35 text-xs font-medium text-amber-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto py-1">
              {photos.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onChangeIndex(idx)}
                  aria-label={`Focus memory ${idx + 1}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === safeIdx ? 'w-6 bg-amber-300' : 'w-2 bg-white/30 hover:bg-white/55'
                  }`}
                />
              ))}
            </div>

            <span className="text-xs font-mono tabular-nums text-stone-400 whitespace-nowrap">
              {total > 0 ? `${safeIdx + 1} / ${total}` : '0 / 0'}
            </span>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
