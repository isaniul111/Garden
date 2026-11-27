import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Calendar, ImageOff } from 'lucide-react';
import { PhotoRecord } from '../../types/garden';

interface PolaroidCardProps {
  photo: PhotoRecord;
  index: number;
  total: number;
  direction: number;
}

export const PolaroidCard: React.FC<PolaroidCardProps> = ({
  photo,
  index,
  total,
  direction,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <motion.div
      key={photo.id}
      initial={{
        opacity: 0,
        scale: 0.88,
        x: direction >= 0 ? 55 : -55,
        rotateY: direction >= 0 ? 12 : -12,
      }}
      animate={{
        opacity: 1,
        scale: 1,
        x: 0,
        rotateY: 0,
      }}
      exit={{
        opacity: 0,
        scale: 0.9,
        x: direction >= 0 ? -55 : 55,
        rotateY: direction >= 0 ? -10 : 10,
      }}
      transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
      style={{ transformPerspective: 1100 }}
      className="relative w-full max-w-[440px] mx-auto bg-[#fbf6ec] text-[#2c2219] rounded-md p-4 pb-6 shadow-[0_28px_65px_rgba(0,0,0,0.55)] border border-[#e7dcc7]"
    >
      {/* Polaroid Photo Window */}
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-sm bg-[#e9dfd0]">
        {!imgFailed && photo.imageUrl ? (
          <img
            src={photo.imageUrl}
            alt={photo.caption}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-amber-100 to-rose-100 text-stone-600 p-6 text-center">
            <ImageOff className="w-8 h-8 mb-2 opacity-60" />
            <p className="text-xs font-medium">{photo.caption}</p>
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent" />
      </div>

      {/* Polaroid Handwritten Caption & Story */}
      <div className="pt-4 px-1">
        <div className="flex items-center justify-between gap-2 text-xs text-stone-500 mb-1.5">
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Calendar className="w-3.5 h-3.5 text-amber-700/75" />
            <span>{photo.memoryDate || 'A Cherished Day'}</span>
          </span>
          <span className="tabular-nums font-medium text-stone-400">
            {index + 1} / {total}
          </span>
        </div>

        <h3 className="font-display italic text-2xl font-semibold text-[#2a1f16] leading-snug mb-1.5">
          {photo.caption}
        </h3>

        {photo.story && (
          <p className="text-sm text-stone-600 leading-relaxed line-clamp-3">
            {photo.story}
          </p>
        )}
      </div>
    </motion.div>
  );
};
