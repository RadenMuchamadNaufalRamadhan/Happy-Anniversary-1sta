import { RotateCcw, X } from 'lucide-react';
import { ASCII_RAMPS, PALETTE_LIST } from '../bouquet/palettes';
import {
  BouquetSettings,
  DEFAULT_SETTINGS,
  RampId,
} from '../bouquet/types';

interface ControlPanelProps {
  open: boolean;
  onClose: () => void;
  settings: BouquetSettings;
  onChange: <K extends keyof BouquetSettings>(
    key: K,
    value: BouquetSettings[K],
  ) => void;
  onResetAll: () => void;
}

const RAMP_KEYS: RampId[] = ['classic', 'detail', 'botanical'];

function ToggleRow({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      role="switch"
      aria-checked={checked}
      className="group flex w-full items-center justify-between py-2 text-left text-[13px] text-[#e8e3ea] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4a3c0]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c0b10]"
    >
      <span>{label}</span>
      <span
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors duration-200 ${
          checked
            ? 'border-[#f4a3c0]/60 bg-[#f4a3c0]/30'
            : 'border-white/15 bg-white/[0.06]'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full transition-transform duration-200 ${
            checked
              ? 'translate-x-[17px] bg-[#ffd5e5]'
              : 'translate-x-[3px] bg-white/55'
          }`}
        />
      </span>
    </button>
  );
}

export function ControlPanel({
  open,
  onClose,
  settings,
  onChange,
  onResetAll,
}: ControlPanelProps) {
  if (!open) return null;

  const isDefault =
    settings.palette === DEFAULT_SETTINGS.palette &&
    settings.ramp === DEFAULT_SETTINGS.ramp &&
    settings.rotationSpeed === DEFAULT_SETTINGS.rotationSpeed &&
    settings.charSize === DEFAULT_SETTINGS.charSize &&
    settings.showButterflies === DEFAULT_SETTINGS.showButterflies &&
    settings.showGlow === DEFAULT_SETTINGS.showGlow &&
    settings.showPetals === DEFAULT_SETTINGS.showPetals &&
    settings.autoRotate === DEFAULT_SETTINGS.autoRotate;

  return (
    <aside
      aria-label="Pengaturan tampilan buket"
      className="fixed right-5 top-20 z-30 flex max-h-[calc(100vh-6.5rem)] w-[292px] flex-col overflow-y-auto rounded-2xl border border-white/[0.11] bg-[#0b0a0f]/80 p-5 text-[#f4f1f3] shadow-2xl shadow-black/60 backdrop-blur-xl"
    >
      <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
        <h2 className="font-display text-xl font-medium tracking-wide text-white">
          Pengaturan
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pengaturan"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/65 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4a3c0]/60"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Color Palette */}
      <div className="pt-4 pb-4 border-b border-white/[0.08]">
        <div className="mb-2.5 text-xs font-medium text-white/60">
          Palet warna
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {PALETTE_LIST.map((pal) => {
            const active = settings.palette === pal.id;
            return (
              <button
                key={pal.id}
                type="button"
                onClick={() => onChange('palette', pal.id)}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4a3c0]/60 ${
                  active
                    ? 'border-white/30 bg-white/[0.13] text-white'
                    : 'border-white/[0.07] bg-white/[0.03] text-white/70 hover:bg-white/[0.07] hover:text-white'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: pal.swatch }}
                  aria-hidden="true"
                />
                <span>{pal.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ASCII Ramp */}
      <div className="pt-4 pb-4 border-b border-white/[0.08]">
        <div className="mb-2.5 text-xs font-medium text-white/60">
          Gaya karakter
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-white/[0.05] p-1">
          {RAMP_KEYS.map((rk) => {
            const active = settings.ramp === rk;
            return (
              <button
                key={rk}
                type="button"
                onClick={() => onChange('ramp', rk)}
                className={`rounded-md px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4a3c0]/60 ${
                  active
                    ? 'bg-white/[0.16] text-white'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                {ASCII_RAMPS[rk].label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sliders */}
      <div className="space-y-4 pt-4 pb-4 border-b border-white/[0.08]">
        <div>
          <div className="mb-2 flex items-center justify-between text-xs">
            <label htmlFor="speed-slider" className="text-white/70">
              Kecepatan putar
            </label>
            <span className="font-mono tabular-nums text-white/90">
              {settings.rotationSpeed.toFixed(2)}×
            </span>
          </div>
          <input
            id="speed-slider"
            type="range"
            min={0}
            max={1.2}
            step={0.02}
            value={settings.rotationSpeed}
            onChange={(e) =>
              onChange('rotationSpeed', parseFloat(e.target.value))
            }
            className="bouquet-slider"
          />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between text-xs">
            <label htmlFor="size-slider" className="text-white/70">
              Ukuran karakter
            </label>
            <span className="font-mono tabular-nums text-white/90">
              {settings.charSize}px
            </span>
          </div>
          <input
            id="size-slider"
            type="range"
            min={7}
            max={13}
            step={1}
            value={settings.charSize}
            onChange={(e) => onChange('charSize', parseInt(e.target.value, 10))}
            className="bouquet-slider"
          />
        </div>
      </div>

      {/* Toggles */}
      <div className="pt-3 pb-3">
        <ToggleRow
          label="Kupu-kupu biru"
          checked={settings.showButterflies}
          onToggle={() => onChange('showButterflies', !settings.showButterflies)}
        />
        <ToggleRow
          label="Kelopak melayang"
          checked={settings.showPetals}
          onToggle={() => onChange('showPetals', !settings.showPetals)}
        />
        <ToggleRow
          label="Cahaya lembut"
          checked={settings.showGlow}
          onToggle={() => onChange('showGlow', !settings.showGlow)}
        />
      </div>

      {/* Reset Action */}
      <div className="pt-3 border-t border-white/[0.08]">
        <button
          type="button"
          onClick={onResetAll}
          disabled={isDefault}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.04] px-4 py-2 text-xs font-medium text-white/85 whitespace-nowrap transition-colors hover:bg-white/[0.09] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4a3c0]/60"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset bawaan</span>
        </button>
      </div>
    </aside>
  );
}
