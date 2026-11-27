import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check } from 'lucide-react';
import { CharacterGender } from '../../types/garden';
import { CharacterPreviewCanvas } from './CharacterPreviewCanvas';

interface WelcomeOverlayProps {
  visible: boolean;
  selectedGender: CharacterGender;
  onSelectGender: (gender: CharacterGender) => void;
  onEnter: () => void;
}

export const WelcomeOverlay: React.FC<WelcomeOverlayProps> = ({
  visible,
  selectedGender,
  onSelectGender,
  onEnter,
}) => {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6 bg-[#18120d]/72 pointer-events-auto overflow-y-auto"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.97 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-2xl w-full rounded-2xl bg-[#1f1812]/95 border border-amber-100/20 px-6 py-7 sm:px-9 sm:py-8 text-center shadow-2xl my-auto"
          >
            <p className="text-xs tracking-[0.2em] uppercase text-amber-200/85 mb-2">
              Eternal Bloom
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#fdf8ef] leading-tight mb-2 text-balance">
              Welcome to Our Little Garden
            </h1>
            <p className="text-sm sm:text-base text-stone-300 leading-relaxed mb-5 max-w-lg mx-auto">
              Choose your character below, walk freely among the blossoms, and touch any flower to unfold its 3D memory album.
            </p>

            {/* Interactive 3D Full-Body Male / Female Character Turntable */}
            <CharacterPreviewCanvas
              selectedGender={selectedGender}
              onSelectGender={onSelectGender}
            />

            <div className="grid grid-cols-2 gap-3 mt-4 mb-6">
              <motion.button
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                onClick={() => onSelectGender('male')}
                className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                  selectedGender === 'male'
                    ? 'bg-[#f4c977] text-[#221911] border-[#f4c977] shadow-md'
                    : 'bg-white/5 text-stone-200 border-white/15 hover:bg-white/10'
                }`}
              >
                {selectedGender === 'male' && <Check className="w-4 h-4 shrink-0" />}
                <span>Male Character</span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                onClick={() => onSelectGender('female')}
                className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                  selectedGender === 'female'
                    ? 'bg-[#f4c977] text-[#221911] border-[#f4c977] shadow-md'
                    : 'bg-white/5 text-stone-200 border-white/15 hover:bg-white/10'
                }`}
              >
                {selectedGender === 'female' && <Check className="w-4 h-4 shrink-0" />}
                <span>Female Character</span>
              </motion.button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-stone-400">
                Drag preview to rotate · Click character to select
              </p>

              <motion.button
                type="button"
                whileHover={{ y: -2, scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                transition={{ type: 'spring', stiffness: 380, damping: 22 }}
                onClick={onEnter}
                className="inline-flex items-center gap-2.5 px-7 py-3 rounded-xl bg-[#f4c977] text-[#221911] font-semibold text-sm tracking-wide hover:bg-[#fae0a8] transition-colors shadow-lg cursor-pointer whitespace-nowrap ml-auto"
              >
                <span>Enter Garden</span>
                <ArrowRight className="w-4 h-4" />
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
