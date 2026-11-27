import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Flower2,
  Moon,
  RotateCcw,
  Settings,
  Sun,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SPECIES_MAP } from '../../data/defaultGardenData';
import { CharacterGender, FlowerRecord } from '../../types/garden';
import { CameraPreset, GardenInteractionMode, TimeOfDay } from '../Garden/GardenCanvas';

interface GardenHUDProps {
  entered: boolean;
  isMuted: boolean;
  timeOfDay: TimeOfDay;
  characterGender: CharacterGender;
  studioOpen: boolean;
  interactionMode: GardenInteractionMode;
  onToggleAudio: () => void;
  onToggleTimeOfDay: () => void;
  onToggleCharacterGender: () => void;
  onToggleStudio: () => void;
  onSelectPreset: (preset: CameraPreset) => void;
  hoveredFlower: FlowerRecord | null;
  hoverPos: { x: number; y: number } | null;
  activeAlbumOpen: boolean;
  walkingNotice: string | null;
  flowerCount: number;
}

export const GardenHUD: React.FC<GardenHUDProps> = ({
  entered,
  isMuted,
  timeOfDay,
  characterGender,
  studioOpen,
  interactionMode,
  onToggleAudio,
  onToggleTimeOfDay,
  onToggleCharacterGender,
  onToggleStudio,
  onSelectPreset,
  hoveredFlower,
  hoverPos,
  activeAlbumOpen,
  walkingNotice,
  flowerCount,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.key === 'h' || e.key === 'H') && !activeAlbumOpen) {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeAlbumOpen]);

  return (
    <>
      {/* Top Bar */}
      <motion.header
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="fixed top-0 left-0 right-0 z-20 flex items-center justify-between gap-4 px-4 py-3.5 md:px-8 pointer-events-none"
      >
        <div className="pointer-events-auto">
          <Link
            to="/"
            className="font-display text-2xl md:text-3xl font-semibold tracking-tight text-[#fff8eb] drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)] whitespace-nowrap"
          >
            Eternal Bloom
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-2.5 pointer-events-auto">
          {entered && (
            <>
              <button
                type="button"
                onClick={onToggleCharacterGender}
                aria-label="Switch 3D character"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1d1712]/86 border border-amber-100/20 text-xs font-medium text-amber-50 hover:bg-[#2a211a]/95 hover:-translate-y-0.5 transition-all cursor-pointer whitespace-nowrap"
              >
                <User className="w-4 h-4 text-amber-200" />
                <span className="hidden sm:inline">
                  {characterGender === 'male' ? 'Male' : 'Female'}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleStudio}
                aria-label="Toggle garden flower designer"
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium hover:-translate-y-0.5 transition-all cursor-pointer whitespace-nowrap ${
                  studioOpen
                    ? 'bg-[#f4c977] text-[#221911] border-[#f4c977]'
                    : 'bg-[#1d1712]/86 border-amber-100/20 text-amber-50 hover:bg-[#2a211a]/95'
                }`}
              >
                <Flower2 className="w-4 h-4" />
                <span className="hidden sm:inline">Design Garden</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onToggleTimeOfDay}
            aria-label={timeOfDay === 'day' ? 'Switch to moonlit night mode' : 'Switch to golden day mode'}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1d1712]/86 border border-amber-100/20 text-xs font-medium text-amber-50 hover:bg-[#2a211a]/95 hover:-translate-y-0.5 transition-all cursor-pointer whitespace-nowrap"
          >
            {timeOfDay === 'day' ? (
              <>
                <Sun className="w-4 h-4 text-amber-300" />
                <span className="hidden sm:inline">Day</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-sky-200" />
                <span className="hidden sm:inline">Night</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleAudio}
            aria-label={isMuted ? 'Unmute garden music' : 'Mute garden music'}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1d1712]/86 border border-amber-100/20 text-xs font-medium text-amber-50 hover:bg-[#2a211a]/95 hover:-translate-y-0.5 transition-all cursor-pointer whitespace-nowrap"
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-amber-200" />
            ) : (
              <Volume2 className="w-4 h-4 text-amber-200" />
            )}
            <span className="hidden md:inline">{isMuted ? 'Sound Off' : 'Music On'}</span>
          </button>

          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1d1712]/86 border border-amber-100/20 text-xs font-medium text-amber-50 hover:bg-[#2a211a]/95 hover:-translate-y-0.5 transition-all whitespace-nowrap"
          >
            <Settings className="w-4 h-4 text-amber-200" />
            <span className="hidden sm:inline">Admin</span>
          </Link>
        </div>
      </motion.header>

      {/* Subtle character walking / planting indicator */}
      <AnimatePresence>
        {entered && !activeAlbumOpen && walkingNotice && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.96 }}
            transition={{ duration: 0.25 }}
            className="fixed top-16 left-1/2 -translate-x-1/2 z-20 pointer-events-none"
          >
            <div className="rounded-xl bg-[#1d1712]/90 border border-amber-200/25 px-4 py-1.5 text-xs text-amber-100 shadow-lg whitespace-nowrap">
              {walkingNotice}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hovered Flower Tooltip */}
      {entered && !activeAlbumOpen && hoveredFlower && hoverPos && (
        <div
          style={{
            transform: `translate3d(${Math.min(window.innerWidth - 220, Math.max(16, hoverPos.x - 95))}px, ${Math.max(72, hoverPos.y - 76)}px, 0)`,
          }}
          className="fixed top-0 left-0 z-20 pointer-events-none transition-transform duration-100 ease-out"
        >
          <div className="rounded-xl bg-[#1f1812]/92 border border-amber-200/30 px-3.5 py-2 shadow-xl max-w-[230px]">
            <p className="font-display text-lg font-semibold text-amber-100 leading-snug truncate">
              {hoveredFlower.name}
            </p>
            <p className="text-[11px] text-stone-300">
              {SPECIES_MAP[hoveredFlower.flowerType]?.label} ·{' '}
              {interactionMode === 'edit' ? 'Drag to move or click to edit' : 'Click to walk & touch'}
            </p>
          </div>
        </div>
      )}

      {/* Collapsible Bottom Control Dock */}
      {entered && !activeAlbumOpen && (
        <div
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(780px,92vw)] transition-transform duration-300 ease-out ${
            dockCollapsed ? 'translate-y-[calc(100%-26px)]' : 'translate-y-0'
          }`}
        >
          <div className="flex justify-center mb-1.5">
            <button
              type="button"
              onClick={() => setDockCollapsed((c) => !c)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#1d1712]/88 border border-amber-100/20 text-[11px] font-medium text-amber-100/90 hover:bg-[#2a211a] transition-colors cursor-pointer whitespace-nowrap"
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Show Controls</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Hide Controls</span>
                </>
              )}
            </button>
          </div>

          <div className="rounded-2xl bg-[#1d1712]/88 border border-amber-100/20 px-4 py-3 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onSelectPreset('overview')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-200/15 hover:bg-amber-200/25 text-xs font-medium text-amber-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-amber-200" />
                  <span>Reset View</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectPreset('sunflowers')}
                  className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-xs font-medium text-stone-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Sunflowers
                </button>
                <button
                  type="button"
                  onClick={() => onSelectPreset('cottage')}
                  className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-xs font-medium text-stone-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Cottage
                </button>
                <button
                  type="button"
                  onClick={() => onSelectPreset('gate')}
                  className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-xs font-medium text-stone-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Gate
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs text-stone-300">
                <Compass className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                <span className="truncate">
                  WASD/Drag character · Click any of {flowerCount} blooms
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
