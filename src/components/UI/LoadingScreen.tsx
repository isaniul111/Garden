import React from 'react';
import { Flower2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface LoadingScreenProps {
  visible: boolean;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ visible }) => {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#1d1712] text-[#faf6ef]"
        >
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
            className="w-16 h-16 rounded-full border border-amber-200/30 flex items-center justify-center mb-6 bg-amber-200/5"
          >
            <Flower2 className="w-7 h-7 text-amber-200" strokeWidth={1.5} />
          </motion.div>
          <p className="font-display text-3xl tracking-wide text-amber-100 mb-2">
            Eternal Bloom
          </p>
          <p className="text-xs tracking-widest uppercase text-stone-400">
            Preparing sunlight &amp; blossoms
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
