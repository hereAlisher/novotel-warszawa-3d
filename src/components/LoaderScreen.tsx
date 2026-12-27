import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { HOTEL_META } from '../data/hotelData';
import { useHotelStore } from '../store/useHotelStore';

const SAFETY_REVEAL_MS = 2500;

export function LoaderScreen() {
  const sceneReady = useHotelStore((s) => s.sceneReady);
  const [fallbackRevealed, setFallbackRevealed] = useState(false);
  const [elevationProgress, setElevationProgress] = useState(12);

  const isVisible = !sceneReady && !fallbackRevealed;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFallbackRevealed(true);
    }, SAFETY_REVEAL_MS);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!isVisible) return;

    const interval = window.setInterval(() => {
      setElevationProgress((prev) => {
        if (prev >= 94) return 94;
        const step = prev < 50 ? 9 : prev < 80 ? 5 : 2;
        return Math.min(94, prev + step);
      });
    }, 130);

    return () => window.clearInterval(interval);
  }, [isVisible]);

  const displayedProgress = isVisible ? elevationProgress : 100;

  const currentFloor = Math.max(
    1,
    Math.min(
      HOTEL_META.totalFloors,
      Math.round((displayedProgress / 100) * HOTEL_META.totalFloors),
    ),
  );
  const currentMeters = Math.round(
    (displayedProgress / 100) * HOTEL_META.towerHeightMeters,
  );

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key="novotel-loader-curtain"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{
            opacity: 0,
            transition: { duration: 0.75, ease: [0.22, 1, 0.36, 1] },
          }}
          role="status"
          aria-live="polite"
          aria-label="Loading Novotel Warszawa Centrum 3D experience"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-obsidian text-ink-primary overflow-hidden select-none"
        >
          {/* Subtle architectural perimeter frame */}
          <div className="pointer-events-none absolute inset-4 sm:inset-8 border border-glass-border" />
          <div className="pointer-events-none absolute top-4 left-4 sm:top-8 sm:left-8 h-6 w-6 border-t border-l border-novotel-teal-light" />
          <div className="pointer-events-none absolute top-4 right-4 sm:top-8 sm:right-8 h-6 w-6 border-t border-r border-novotel-teal-light" />
          <div className="pointer-events-none absolute bottom-4 left-4 sm:bottom-8 sm:left-8 h-6 w-6 border-b border-l border-amber-glow/60" />
          <div className="pointer-events-none absolute bottom-4 right-4 sm:bottom-8 sm:right-8 h-6 w-6 border-b border-r border-amber-glow/60" />

          {/* Minimalist Left & Right Vertical Elevation Progress Hairlines */}
          <div className="pointer-events-none absolute left-8 sm:left-14 top-1/2 -translate-y-1/2 hidden sm:flex flex-col items-center gap-3">
            <span className="font-mono text-[10px] tracking-[0.2em] text-ink-subtle tabular-nums">
              33F
            </span>
            <div className="relative h-44 w-px bg-obsidian-border overflow-hidden">
              <motion.div
                className="absolute bottom-0 left-0 right-0 bg-novotel-teal-light"
                initial={{ height: '12%' }}
                animate={{ height: `${displayedProgress}%` }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
              />
              <motion.div
                className="absolute left-0 right-0 h-3 bg-amber-glow shadow-amber-glow"
                initial={{ bottom: '12%' }}
                animate={{ bottom: `calc(${displayedProgress}% - 6px)` }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
              />
            </div>
            <span className="font-mono text-[10px] tracking-[0.2em] text-ink-subtle tabular-nums">
              01F
            </span>
          </div>

          <div className="pointer-events-none absolute right-8 sm:right-14 top-1/2 -translate-y-1/2 hidden sm:flex flex-col items-center gap-3">
            <span className="font-mono text-[10px] tracking-[0.2em] text-ink-subtle tabular-nums">
              111M
            </span>
            <div className="relative h-44 w-px bg-obsidian-border overflow-hidden">
              <motion.div
                className="absolute bottom-0 left-0 right-0 bg-amber-glow/80"
                initial={{ height: '12%' }}
                animate={{ height: `${displayedProgress}%` }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
              />
            </div>
            <span className="font-mono text-[10px] tracking-[0.2em] text-ink-subtle tabular-nums">
              000M
            </span>
          </div>

          {/* Center Editorial Wordmark & Vertical Elevation Column */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex flex-col items-center text-center px-6 max-w-lg"
          >
            {/* Architectural Spire Hairline */}
            <div className="mb-7 flex flex-col items-center">
              <div className="relative h-16 w-px bg-obsidian-border">
                <motion.div
                  className="absolute bottom-0 left-0 right-0 bg-novotel-teal-light"
                  animate={{ height: `${displayedProgress}%` }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                />
                <motion.div
                  className="absolute -left-[2px] h-1.5 w-[5px] rounded-full bg-amber-glow shadow-amber-glow"
                  animate={{ bottom: `calc(${displayedProgress}% - 3px)` }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                />
              </div>
              <div className="mt-2 h-px w-8 bg-glass-border-teal" />
            </div>

            <p className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.34em] text-novotel-teal-light mb-3">
              Marszałkowska 94/98 · Warsaw
            </p>

            <h1 className="font-display text-3xl sm:text-5xl font-medium tracking-[0.04em] text-ink-primary leading-tight">
              {HOTEL_META.name}
            </h1>

            <p className="mt-3 text-xs sm:text-sm text-ink-secondary tracking-wide font-light">
              33-Story Modernist Landmark · Rondo Dmowskiego
            </p>

            {/* Horizontal Architectural Hairline Progress */}
            <div className="mt-9 w-56 sm:w-64 space-y-2.5">
              <div className="relative h-px w-full bg-obsidian-border overflow-hidden">
                <motion.div
                  className="absolute inset-y-0 left-0 bg-novotel-teal-light"
                  animate={{ width: `${displayedProgress}%` }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                />
                <motion.div
                  className="absolute inset-y-0 w-8 bg-amber-glow"
                  animate={{ left: `calc(${displayedProgress}% - 2rem)` }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                />
              </div>

              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-ink-secondary tabular-nums">
                <span>
                  Floor {String(currentFloor).padStart(2, '0')} / {HOTEL_META.totalFloors}
                </span>
                <span className="text-amber-glow">{currentMeters} m</span>
              </div>
            </div>
          </motion.div>

          {/* Subtle Bottom Coordinates */}
          <div className="pointer-events-none absolute bottom-7 sm:bottom-11 font-mono text-[10px] tracking-[0.24em] text-ink-subtle uppercase tabular-nums">
            52.2292° N · 21.0133° E
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default LoaderScreen;
