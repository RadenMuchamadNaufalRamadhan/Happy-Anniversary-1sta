/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ArrowDown,
  ArrowUp,
  Download,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BouquetSettings, DEFAULT_SETTINGS } from './bouquet/types';
import { BouquetCanvas, BouquetCanvasHandle } from './components/BouquetCanvas';
import { ControlPanel } from './components/ControlPanel';

export default function App() {
  const canvasRef = useRef<BouquetCanvasHandle | null>(null);
  const messageRef = useRef<HTMLElement | null>(null);
  const [settings, setSettings] = useState<BouquetSettings>(DEFAULT_SETTINGS);
  const [panelOpen, setPanelOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReducedMotion(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  const handleSettingChange = useCallback(
    <K extends keyof BouquetSettings>(key: K, value: BouquetSettings[K]) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const handleToggleRotate = useCallback(() => {
    setSettings((prev) => ({ ...prev, autoRotate: !prev.autoRotate }));
  }, []);

  const handleResetView = useCallback(() => {
    canvasRef.current?.resetView();
  }, []);

  const handleExport = useCallback(() => {
    canvasRef.current?.exportSnapshot();
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  }, []);

  const handleResetAll = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    canvasRef.current?.resetView();
  }, []);

  const handleScrollToMessage = useCallback(() => {
    messageRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [reducedMotion]);

  const handleScrollTop = useCallback(() => {
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [reducedMotion]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleToggleRotate();
      } else if (e.key === 'r' || e.key === 'R') {
        handleResetView();
      } else if (e.key === 'Escape') {
        setPanelOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleResetView, handleToggleRotate]);

  return (
    <main className="relative min-h-screen w-full bg-[#050507]">
      {/* Minimal Top Bar Overlay */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-4 px-5 py-4 sm:px-7 sm:py-5">
        <div className="pointer-events-auto min-w-0">
          <h1 className="font-display text-[24px] font-medium leading-none tracking-[0.02em] text-white/95 whitespace-nowrap sm:text-[28px]">
            happy anniversary
          </h1>
        </div>

        <nav
          aria-label="Kontrol utama"
          className="pointer-events-auto flex items-center gap-1 rounded-xl border border-white/[0.1] bg-[#0b0a0f]/65 p-1 backdrop-blur-md"
        >
          <button
            type="button"
            onClick={handleToggleRotate}
            title={settings.autoRotate ? 'Jeda putaran (Spasi)' : 'Putar otomatis (Spasi)'}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-white/85 whitespace-nowrap shrink-0 transition-colors hover:bg-white/[0.1] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4a3c0]/60"
          >
            {settings.autoRotate ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Jeda</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Putar</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleResetView}
            title="Reset sudut pandang (R)"
            aria-label="Reset sudut pandang"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-white/75 shrink-0 transition-colors hover:bg-white/[0.1] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4a3c0]/60"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={handleExport}
            title="Simpan gambar PNG"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-white/85 whitespace-nowrap shrink-0 transition-colors hover:bg-white/[0.1] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4a3c0]/60"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Simpan</span>
          </button>

          <span className="mx-0.5 h-5 w-px bg-white/[0.1]" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setPanelOpen((v) => !v)}
            aria-expanded={panelOpen}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4a3c0]/60 ${
              panelOpen
                ? 'bg-white/[0.16] text-white'
                : 'text-white/85 hover:bg-white/[0.1] hover:text-white'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Atur</span>
          </button>
        </nav>
      </header>

      {/* Collapsible Settings Drawer */}
      <ControlPanel
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        settings={settings}
        onChange={handleSettingChange}
        onResetAll={handleResetAll}
      />

      {/* Section 1: Full-Viewport 3D ASCII Bouquet */}
      <section className="relative h-screen w-full overflow-hidden">
        <BouquetCanvas settings={settings} reducedMotion={reducedMotion} ref={canvasRef} />

        {/* Subtle Scroll Down Cue (Bottom Center) */}
        <button
          type="button"
          onClick={handleScrollToMessage}
          className="absolute bottom-6 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#0b0a0f]/60 px-4 py-2 text-xs font-medium text-white/80 backdrop-blur-md whitespace-nowrap transition-colors hover:border-white/25 hover:bg-white/[0.1] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4a3c0]/60"
        >
          <span>Baca pesan</span>
          <ArrowDown className="h-3.5 w-3.5" />
        </button>

        {/* Discreet Interaction Hint (Bottom Right) */}
        <div className="pointer-events-none absolute bottom-6 right-6 z-10 hidden items-center gap-2 text-xs text-white/45 lg:flex">
          <span>Seret untuk memutar</span>
          <span aria-hidden="true">·</span>
          <span>Gulir ke bawah untuk pesan</span>
        </div>
      </section>

      {/* Section 2: Anniversary Message */}
      <section
        ref={messageRef}
        aria-label="Pesan anniversary"
        className="relative flex min-h-[88vh] w-full flex-col items-center justify-center overflow-hidden bg-[#050507] px-6 py-24 text-center"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(220, 96, 146, 0.11) 0%, rgba(16, 12, 20, 0.04) 42%, rgba(5, 5, 7, 0) 72%)',
          }}
        />

        <div className="relative z-10 mx-auto max-w-2xl">
          <div
            aria-hidden="true"
            className="mx-auto mb-10 h-px w-14 bg-white/20"
          />

          <h2
            className="font-display text-[clamp(2.4rem,5.4vw,4rem)] font-medium leading-[1.15] tracking-[0.01em] text-white/95"
            style={{ textWrap: 'balance' }}
          >
            Selamat 1 tahun! 🤍
          </h2>

          <p className="mx-auto mt-8 max-w-[50ch] font-sans text-[16px] leading-[1.9] tracking-[0.01em] text-[#e7e0e5]/90 sm:text-[18px]">
            Bekasi – Ponorogo mungkin jauh, tapi terima kasih sudah selalu bikin
            aku merasa dekat dan dicintai setiap hari. Here’s to many more years
            with you.
          </p>

          <button
            type="button"
            onClick={handleScrollTop}
            className="mt-14 inline-flex items-center gap-2 rounded-lg border border-white/[0.12] bg-white/[0.04] px-5 py-2.5 text-xs font-medium text-white/75 whitespace-nowrap transition-colors hover:border-white/25 hover:bg-white/[0.09] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4a3c0]/60"
          >
            <ArrowUp className="h-3.5 w-3.5" />
            <span>Kembali ke atas</span>
          </button>
        </div>
      </section>

      {/* Brief Snapshot Confirmation */}
      {savedNotice && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-8 left-1/2 z-40 -translate-x-1/2 rounded-lg border border-white/15 bg-[#0e0c14]/90 px-4 py-2 text-xs font-medium text-white shadow-lg backdrop-blur-md"
        >
          Gambar PNG berhasil disimpan
        </div>
      )}
    </main>
  );
}
