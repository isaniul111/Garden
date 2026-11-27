import React, { useRef, useState } from 'react';

interface TouchJoystickProps {
  joystickVectorRef: React.MutableRefObject<{ x: number; y: number }>;
}

export const TouchJoystick: React.FC<TouchJoystickProps> = ({ joystickVectorRef }) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const activePointerIdRef = useRef<number | null>(null);

  const maxRadius = 32;

  const updateStick = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    // +y in screen space is down, so negate for forward movement
    joystickVectorRef.current.x = dx / maxRadius;
    joystickVectorRef.current.y = -dy / maxRadius;
  };

  const resetStick = () => {
    activePointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    joystickVectorRef.current.x = 0;
    joystickVectorRef.current.y = 0;
  };

  return (
    <div className="fixed bottom-24 left-4 sm:bottom-6 sm:left-6 z-20 flex flex-col items-center gap-1.5 select-none touch-none">
      <div
        ref={padRef}
        onPointerDown={(e) => {
          e.stopPropagation();
          activePointerIdRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (activePointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          resetStick();
        }}
        onPointerCancel={resetStick}
        aria-label="Move character joystick"
        className="relative w-24 h-24 rounded-full bg-[#1d1712]/78 border border-amber-200/30 shadow-xl flex items-center justify-center cursor-pointer"
      >
        <div
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
          className="w-10 h-10 rounded-full bg-[#f4c977]/90 border border-amber-50/60 shadow-md pointer-events-none"
        />
      </div>
      <span className="text-[10px] font-medium tracking-wide text-amber-100/80 bg-[#1d1712]/70 px-2 py-0.5 rounded">
        Walk · WASD
      </span>
    </div>
  );
};
