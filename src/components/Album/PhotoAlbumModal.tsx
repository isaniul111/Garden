import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Heart, X } from 'lucide-react';
import { SPECIES_MAP } from '../../data/defaultGardenData';
import { AlbumRecord, FlowerRecord, PhotoRecord } from '../../types/garden';
import { PolaroidCard } from './PolaroidCard';

interface PhotoAlbumModalProps {
  flower: FlowerRecord | null;
  album: AlbumRecord | null;
  photos: PhotoRecord[];
  onClose: () => void;
}

const HEART_OFFSETS = [
  { left: '12%', delay: 0, duration: 5.2, size: 16 },
  { left: '24%', delay: 1.1, duration: 6.1, size: 13 },
  { left: '76%', delay: 0.4, duration: 5.7, size: 15 },
  { left: '86%', delay: 1.8, duration: 6.4, size: 18 },
  { left: '48%', delay: 2.3, duration: 5.8, size: 12 },
];

export const PhotoAlbumModal: React.FC<PhotoAlbumModalProps> = ({
  flower,
  album,
  photos,
  onClose,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const sortedPhotos = useMemo(
    () => [...photos].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)),
    [photos],
  );

  useEffect(() => {
    setCurrentIndex(0);
    setDirection(1);
  }, [flower?.id, album?.id]);

  useEffect(() => {
    if (!flower || !containerRef.current) return;
    gsap.fromTo(
      containerRef.current,
      { opacity: 0, y: 26, scale: 0.94 },
      { opacity: 1, y: 0, scale: 1, duration: 0.55, ease: 'power3.out' },
    );
  }, [flower]);

  useEffect(() => {
    if (!flower) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' && sortedPhotos.length > 1) {
        setDirection(1);
        setCurrentIndex((i) => (i + 1) % sortedPhotos.length);
      } else if (e.key === 'ArrowLeft' && sortedPhotos.length > 1) {
        setDirection(-1);
        setCurrentIndex((i) => (i - 1 + sortedPhotos.length) % sortedPhotos.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [flower, sortedPhotos.length, onClose]);

  const handleNext = () => {
    if (sortedPhotos.length <= 1) return;
    setDirection(1);
    setCurrentIndex((i) => (i + 1) % sortedPhotos.length);
  };

  const handlePrev = () => {
    if (sortedPhotos.length <= 1) return;
    setDirection(-1);
    setCurrentIndex((i) => (i - 1 + sortedPhotos.length) % sortedPhotos.length);
  };

  if (!flower) return null;

  const speciesMeta = SPECIES_MAP[flower.flowerType];
  const currentPhoto = sortedPhotos[currentIndex];

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.35 }}
        className="fixed inset-0 z-40 flex items-center justify-center p-4 md:p-8 bg-[#120d09]/72"
      >
        {/* Subtle floating romantic heart particles */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          {HEART_OFFSETS.map((h, i) => (
            <motion.div
              key={i}
              initial={{ y: '105vh', opacity: 0 }}
              animate={{ y: '-10vh', opacity: [0, 0.5, 0.4, 0] }}
              transition={{
                duration: h.duration,
                delay: h.delay,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              style={{ left: h.left }}
              className="absolute text-rose-200/70"
            >
              <Heart style={{ width: h.size, height: h.size }} fill="currentColor" />
            </motion.div>
          ))}
        </div>

        <div
          ref={containerRef}
          className="relative w-full max-w-3xl rounded-2xl bg-[#1e1711]/95 border border-amber-100/20 p-5 sm:p-8 shadow-2xl"
        >
          {/* Album Header */}
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              <p className="text-xs tracking-wide text-amber-200/85 mb-1">
                {flower.name} · {speciesMeta?.label} ({speciesMeta?.botanicalName})
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#fdf7ec] leading-tight">
                {album?.title || flower.name}
              </h2>
              {album?.description && (
                <p className="text-sm text-stone-300 mt-1 max-w-xl">
                  {album.description}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close memory album"
              className="shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-amber-50 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Polaroid Stage */}
          {sortedPhotos.length > 0 && currentPhoto ? (
            <div className="relative flex items-center justify-center gap-3 sm:gap-5 py-2">
              <button
                type="button"
                onClick={handlePrev}
                disabled={sortedPhotos.length <= 1}
                aria-label="Previous memory"
                className="shrink-0 inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/10 hover:bg-amber-200/25 disabled:opacity-30 text-amber-50 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <div className="flex-1 min-w-0">
                <AnimatePresence mode="wait">
                  <PolaroidCard
                    key={currentPhoto.id}
                    photo={currentPhoto}
                    index={currentIndex}
                    total={sortedPhotos.length}
                    direction={direction}
                  />
                </AnimatePresence>
              </div>

              <button
                type="button"
                onClick={handleNext}
                disabled={sortedPhotos.length <= 1}
                aria-label="Next memory"
                className="shrink-0 inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/10 hover:bg-amber-200/25 disabled:opacity-30 text-amber-50 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-100/15 bg-black/20 p-10 text-center text-stone-300">
              <p className="font-display text-2xl text-amber-100 mb-2">
                Waiting for Memories
              </p>
              <p className="text-sm">
                This blossom’s album doesn’t have photographs yet. Add memories from the Admin Dashboard.
              </p>
            </div>
          )}

          {/* Footer Controls */}
          <div className="flex items-center justify-between gap-4 mt-5 pt-4 border-t border-white/10">
            <div className="flex items-center gap-2 overflow-x-auto py-1">
              {sortedPhotos.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setDirection(idx >= currentIndex ? 1 : -1);
                    setCurrentIndex(idx);
                  }}
                  aria-label={`View memory ${idx + 1}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === currentIndex
                      ? 'w-6 bg-amber-300'
                      : 'w-2 bg-white/25 hover:bg-white/45'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-amber-200/15 hover:bg-amber-200/25 text-xs font-medium text-amber-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              Return to Garden
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
