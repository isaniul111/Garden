import React from 'react';
import {
  Flower2,
  Hand,
  ImagePlus,
  LogIn,
  MousePointerClick,
  Move,
  RotateCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { FLOWER_SPECIES } from '../../data/defaultGardenData';
import { FlowerRecord, FlowerType } from '../../types/garden';
import { GardenInteractionMode } from '../Garden/GardenCanvas';

interface GardenStudioPanelProps {
  open: boolean;
  interactionMode: GardenInteractionMode;
  plantingSpecies: FlowerType;
  plantingName: string;
  selectedFlower: FlowerRecord | null;
  hasUnsavedGardenEdits: boolean;
  hasUnsyncedDraft: boolean;
  isSignedIn: boolean;
  saving: boolean;
  studioFeedback: string | null;
  onChangeMode: (mode: GardenInteractionMode) => void;
  onChangePlantingSpecies: (species: FlowerType) => void;
  onChangePlantingName: (name: string) => void;
  onUpdateSelectedFlower: (patch: Partial<FlowerRecord>) => void;
  onDeleteSelectedFlower: (flowerId: string) => void;
  onOpenSelectedPhotoManager: (flower: FlowerRecord) => void;
  onSaveGarden: () => void;
  onSignInForSync: () => void;
  onClose: () => void;
}

export const GardenStudioPanel: React.FC<GardenStudioPanelProps> = ({
  open,
  interactionMode,
  plantingSpecies,
  plantingName,
  selectedFlower,
  hasUnsavedGardenEdits,
  hasUnsyncedDraft,
  isSignedIn,
  saving,
  studioFeedback,
  onChangeMode,
  onChangePlantingSpecies,
  onChangePlantingName,
  onUpdateSelectedFlower,
  onDeleteSelectedFlower,
  onOpenSelectedPhotoManager,
  onSaveGarden,
  onSignInForSync,
  onClose,
}) => {
  if (!open) return null;

  const rotDeg = Math.round(((selectedFlower?.rotationY ?? 0) * 180) / Math.PI);

  return (
    <aside className="fixed top-20 right-4 z-20 w-[min(340px,92vw)] max-h-[calc(100vh-140px)] rounded-2xl bg-[#1d1712]/94 border border-amber-100/20 shadow-2xl flex flex-col overflow-hidden text-[#faf6ef] pointer-events-auto">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-[#241c15]">
        <div className="flex items-center gap-2">
          <Flower2 className="w-4 h-4 text-amber-300" />
          <h2 className="font-display text-lg font-semibold text-amber-50">
            Garden Designer
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close garden designer"
          className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-stone-300 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Mode Switcher */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#140f0c] border border-white/10">
          <button
            type="button"
            onClick={() => onChangeMode('explore')}
            className={`inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
              interactionMode === 'explore'
                ? 'bg-[#f4c977] text-[#221911]'
                : 'text-stone-300 hover:text-white'
            }`}
          >
            <Hand className="w-3.5 h-3.5" />
            <span>Explore</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('plant')}
            className={`inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
              interactionMode === 'plant'
                ? 'bg-[#f4c977] text-[#221911]'
                : 'text-stone-300 hover:text-white'
            }`}
          >
            <MousePointerClick className="w-3.5 h-3.5" />
            <span>Plant</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('edit')}
            className={`inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
              interactionMode === 'edit'
                ? 'bg-[#f4c977] text-[#221911]'
                : 'text-stone-300 hover:text-white'
            }`}
          >
            <Move className="w-3.5 h-3.5" />
            <span>Edit</span>
          </button>
        </div>

        {studioFeedback && (
          <div className="rounded-lg bg-emerald-950/60 border border-emerald-400/25 px-3 py-2 text-xs text-emerald-100">
            {studioFeedback}
          </div>
        )}

        {/* PLANT MODE */}
        {interactionMode === 'plant' && (
          <div className="space-y-3">
            <p className="text-xs text-amber-100/90 leading-relaxed">
              Select a species below, then click anywhere on the 3D garden ground to plant it with its own album.
            </p>

            <div>
              <label className="block text-[11px] text-stone-300 mb-1">
                Optional Bloom Name
              </label>
              <input
                type="text"
                maxLength={80}
                value={plantingName}
                onChange={(e) => onChangePlantingName(e.target.value)}
                placeholder="e.g. Our Anniversary Rose"
                className="w-full rounded-lg bg-[#140f0c] border border-white/15 px-3 py-1.5 text-xs text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] text-stone-300 mb-1.5">
                Flower Collection
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {FLOWER_SPECIES.map((sp) => (
                  <button
                    key={sp.type}
                    type="button"
                    onClick={() => onChangePlantingSpecies(sp.type)}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                      plantingSpecies === sp.type
                        ? 'bg-amber-200/20 border-amber-300 text-amber-50'
                        : 'bg-white/5 border-white/10 text-stone-300 hover:bg-white/10'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: sp.accentHex }}
                    />
                    <span className="truncate">{sp.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* EDIT MODE */}
        {interactionMode === 'edit' && (
          <div className="space-y-3">
            {!selectedFlower ? (
              <div className="rounded-xl bg-[#140f0c]/80 border border-white/10 p-4 text-center">
                <Move className="w-6 h-6 text-amber-200/80 mx-auto mb-2" />
                <p className="text-xs text-stone-200 font-medium mb-1">
                  Click or Drag Any Flower
                </p>
                <p className="text-[11px] text-stone-400">
                  Drag any flower directly across the garden to move it, or click it to rotate, resize, change species, or remove.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] text-stone-300 mb-1">Flower Name</label>
                  <input
                    type="text"
                    maxLength={80}
                    value={selectedFlower.name}
                    onChange={(e) => onUpdateSelectedFlower({ name: e.target.value })}
                    className="w-full rounded-lg bg-[#140f0c] border border-white/15 px-3 py-1.5 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-stone-300 mb-1">Flower Type</label>
                  <select
                    value={selectedFlower.flowerType}
                    onChange={(e) =>
                      onUpdateSelectedFlower({ flowerType: e.target.value as FlowerType })
                    }
                    className="w-full rounded-lg bg-[#140f0c] border border-white/15 px-3 py-1.5 text-xs text-white"
                  >
                    {FLOWER_SPECIES.map((sp) => (
                      <option key={sp.type} value={sp.type}>
                        {sp.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] text-stone-300 mb-1">
                    <span className="inline-flex items-center gap-1">
                      <RotateCw className="w-3 h-3 text-amber-200" />
                      Rotate
                    </span>
                    <span className="font-mono tabular-nums text-amber-100">{rotDeg}°</span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={5}
                    value={rotDeg}
                    onChange={(e) =>
                      onUpdateSelectedFlower({
                        rotationY: (Number(e.target.value) * Math.PI) / 180,
                      })
                    }
                    className="w-full accent-[#f4c977]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] text-stone-300 mb-1">
                    <span>Resize Bloom</span>
                    <span className="font-mono tabular-nums text-amber-100">
                      {selectedFlower.scale.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.55}
                    max={2.2}
                    step={0.05}
                    value={selectedFlower.scale}
                    onChange={(e) =>
                      onUpdateSelectedFlower({ scale: Number(e.target.value) })
                    }
                    className="w-full accent-[#f4c977]"
                  />
                </div>

                <p className="text-[11px] text-stone-400 font-mono tabular-nums">
                  Pos: ({selectedFlower.positionX.toFixed(1)}, {selectedFlower.positionZ.toFixed(1)}) · Drag in 3D to move
                </p>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenSelectedPhotoManager(selectedFlower)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-amber-100 cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>Photos</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteSelectedFlower(selectedFlower.id)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-xs font-medium text-rose-200 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* EXPLORE HINT */}
        {interactionMode === 'explore' && (
          <div className="rounded-xl bg-[#140f0c]/80 border border-white/10 p-3.5 text-xs text-stone-300 space-y-1.5">
            <p className="text-amber-100 font-medium">Explore Mode Active</p>
            <p>• Use WASD / Arrows or the joystick to walk around.</p>
            <p>• Drag your character anywhere across the garden.</p>
            <p>• Click any flower so your character walks over, touches it, and opens its 3D album.</p>
          </div>
        )}
      </div>

      {/* Footer Save Bar */}
      <div className="p-4 border-t border-white/10 bg-[#241c15] space-y-2">
        <button
          type="button"
          disabled={saving || (!hasUnsavedGardenEdits && !hasUnsyncedDraft)}
          onClick={onSaveGarden}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#f4c977] hover:bg-[#fae0a8] text-[#221911] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45"
        >
          <Save className="w-4 h-4" />
          <span>
            {saving
              ? 'Saving Garden...'
              : isSignedIn
                ? 'Save Garden to Cloud'
                : 'Save Garden Changes'}
          </span>
        </button>

        {!isSignedIn && (
          <button
            type="button"
            onClick={onSignInForSync}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] text-amber-100 cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign in with Google to Sync Cloud</span>
          </button>
        )}
      </div>
    </aside>
  );
};
