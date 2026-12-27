import { useState, type ChangeEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Compass,
  DoorOpen,
  Layers,
  Moon,
  Sun,
} from 'lucide-react';
import {
  HOTEL_META,
  STORY_CHAPTERS,
  getFloorBandForFloor,
  getFloorMetadata,
  getLandmarkById,
  type FloorBandId,
} from '../data/hotelData';
import type { ChapterIndex } from '../data/sceneCoords';
import { useHotelStore } from '../store/useHotelStore';

function getTimePhaseLabel(timeOfDay: number): string {
  if (timeOfDay < 0.25) return 'Sunset';
  if (timeOfDay < 0.7) return 'Blue Hour';
  if (timeOfDay < 0.93) return 'Twilight';
  return 'Midnight';
}

function getBandShortLabel(bandId: FloorBandId): string {
  switch (bandId) {
    case 'standard':
      return 'Standard';
    case 'superior':
    case 'upper-skyline':
      return 'Superior';
    case 'wellness':
      return 'Wellness';
  }
}

function getBandAccentClasses(bandId: FloorBandId): string {
  switch (bandId) {
    case 'standard':
      return 'border-glass-border-amber bg-amber-glow/15 text-amber-glow';
    case 'superior':
    case 'upper-skyline':
      return 'border-glass-border-teal bg-novotel-teal-deep/85 text-ink-primary';
    case 'wellness':
      return 'border-glass-border-amber bg-amber-glow/25 text-amber-glow-hover shadow-amber-glow';
  }
}

const FLOOR_QUICK_JUMPS: readonly {
  floor: number;
  code: string;
  label: string;
  band: FloorBandId;
}[] = [
  { floor: 31, code: 'F31', label: 'Wellness', band: 'wellness' },
  { floor: 26, code: 'F26', label: 'Superior', band: 'superior' },
  { floor: 8, code: 'F08', label: 'Standard', band: 'standard' },
];

export function HudOverlay() {
  const cameraMode = useHotelStore((s) => s.cameraMode);
  const activeChapter = useHotelStore((s) => s.activeChapter);
  const timeOfDay = useHotelStore((s) => s.timeOfDay);
  const previewFloor = useHotelStore((s) => s.previewFloor);
  const drawerOpen = useHotelStore((s) => s.drawerOpen);
  const currency = useHotelStore((s) => s.currency);

  const setCameraMode = useHotelStore((s) => s.setCameraMode);
  const setActiveChapter = useHotelStore((s) => s.setActiveChapter);
  const setTimeOfDay = useHotelStore((s) => s.setTimeOfDay);
  const enterFloorPreview = useHotelStore((s) => s.enterFloorPreview);
  const exitFloorPreview = useHotelStore((s) => s.exitFloorPreview);
  const setHoveredFloorBand = useHotelStore((s) => s.setHoveredFloorBand);
  const setDrawerOpen = useHotelStore((s) => s.setDrawerOpen);
  const toggleCurrency = useHotelStore((s) => s.toggleCurrency);

  const [mobileChaptersExpanded, setMobileChaptersExpanded] = useState(false);

  const phaseLabel = getTimePhaseLabel(timeOfDay);
  const floorMeta = getFloorMetadata(previewFloor);
  const floorBand = getFloorBandForFloor(previewFloor);
  const bandShortLabel = getBandShortLabel(floorBand.id);
  const activeStoryChapter = STORY_CHAPTERS[activeChapter] ?? STORY_CHAPTERS[0];
  const activeChapterLandmark = getLandmarkById(activeStoryChapter.focusLandmark);

  const floorRangeSpan = HOTEL_META.guestFloorMax - HOTEL_META.guestFloorMin;
  const floorRatio =
    (previewFloor - HOTEL_META.guestFloorMin) / Math.max(1, floorRangeSpan);

  const handleTimeScrub = (event: ChangeEvent<HTMLInputElement>) => {
    setTimeOfDay(Number.parseFloat(event.target.value));
  };

  const handleFloorScrub = (event: ChangeEvent<HTMLInputElement>) => {
    const nextFloor = Number.parseInt(event.target.value, 10);
    if (!Number.isNaN(nextFloor)) {
      enterFloorPreview(nextFloor);
    }
  };

  const handleChapterClick = (chapter: ChapterIndex) => {
    setActiveChapter(chapter, true);
    setMobileChaptersExpanded(false);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between select-none">
      {/* Subtle Full-Width Top Dark Gradient Scrim for High-Contrast Header over Bright Sunset Skies */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-28 sm:h-32 bg-gradient-to-b from-[#090D16]/75 via-[#090D16]/25 to-transparent"
      />

      {/* ================================================================= */}
      {/* MINIMALIST TOP BAR                                                */}
      {/* ================================================================= */}
      <header
        className={`relative z-10 w-full px-3 pt-3 sm:px-6 sm:pt-5 transition-[padding,opacity] duration-300 ${
          drawerOpen
            ? 'opacity-0 sm:opacity-100 sm:pr-[484px] md:pr-[524px]'
            : 'opacity-100'
        }`}
      >
        <div className="mx-auto flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          {/* Top Row on Mobile / Left & Right Anchors on Desktop */}
          <div className="flex items-center justify-between gap-2 lg:contents">
            {/* Left: Frosted Dark Glass Pill for Editorial Serif Wordmark + Marszałkowska 94/98 */}
            <div className="pointer-events-auto flex flex-col shrink-0">
              <button
                type="button"
                onClick={() => setActiveChapter(0, true)}
                className="group text-left rounded-panel bg-[#090D16]/65 backdrop-blur-xl border border-glass-border px-2.5 py-1.5 sm:px-3.5 sm:py-2 shadow-panel hover:border-glass-border-amber transition-colors focus:outline-none cursor-pointer"
                aria-label="Return to Marszałkowska Arrival view"
              >
                <span className="block font-display text-base sm:text-xl xl:text-2xl font-medium tracking-[0.03em] text-ink-primary leading-none whitespace-nowrap group-hover:text-amber-glow transition-colors">
                  <span className="sm:hidden">{HOTEL_META.shortName}</span>
                  <span className="hidden sm:inline">{HOTEL_META.name}</span>
                </span>
                <span className="mt-1 inline-flex items-center gap-1.5 font-mono text-[9px] sm:text-[10px] uppercase tracking-[0.14em] sm:tracking-[0.22em] text-ink-secondary whitespace-nowrap">
                  <span className="h-1 w-1 rounded-full bg-amber-glow shrink-0" />
                  <span>Marszałkowska 94/98</span>
                </span>
              </button>
            </div>

            {/* Right: PLN / EUR Toggle + Explore Rooms Glass CTA (hidden when RoomDrawer is open) */}
            {!drawerOpen && (
              <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2.5 shrink-0 lg:order-3">
                <button
                  type="button"
                  onClick={toggleCurrency}
                  aria-label={`Switch currency, currently ${currency}`}
                  className="inline-flex items-center gap-1 rounded-full bg-glass-surface backdrop-blur-xl border border-glass-border px-2 py-1.5 sm:px-3 sm:py-2 font-mono text-[10px] sm:text-[11px] tabular-nums whitespace-nowrap text-ink-secondary hover:border-glass-border-teal hover:text-ink-primary transition-colors cursor-pointer"
                >
                  <span
                    className={
                      currency === 'PLN'
                        ? 'text-ink-primary font-medium'
                        : 'text-ink-subtle'
                    }
                  >
                    PLN
                  </span>
                  <span className="text-ink-subtle">/</span>
                  <span
                    className={
                      currency === 'EUR'
                        ? 'text-amber-glow font-medium'
                        : 'text-ink-subtle'
                    }
                  >
                    EUR
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setDrawerOpen(!drawerOpen, 'rooms')}
                  className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full bg-novotel-teal/35 hover:bg-novotel-teal/55 backdrop-blur-xl border border-glass-border-teal px-2.5 py-1.5 sm:px-4 sm:py-2 text-[11px] sm:text-xs font-medium tracking-wide whitespace-nowrap text-ink-primary shadow-teal-glow transition-all cursor-pointer"
                >
                  <DoorOpen className="h-3.5 w-3.5 text-amber-glow shrink-0" />
                  <span>Explore Rooms</span>
                </button>
              </div>
            )}
          </div>

          {/* Center: Story / 360° Orbit Switch + Sunset-to-Midnight Scrubber */}
          <div className="pointer-events-auto flex flex-wrap items-center justify-between sm:justify-center gap-2 sm:gap-2.5 rounded-panel sm:rounded-full bg-glass-surface backdrop-blur-xl border border-glass-border px-2.5 py-1.5 sm:px-3 sm:py-1.5 shadow-panel lg:order-2 max-w-full">
            {/* Story / 360° Orbit Pill Mode Switch */}
            <div
              role="group"
              aria-label="Camera navigation mode"
              className="inline-flex items-center rounded-full bg-obsidian-elevated/90 border border-obsidian-border p-0.5 shrink-0"
            >
              <button
                type="button"
                onClick={() => setCameraMode('story')}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium tracking-wide whitespace-nowrap transition-colors cursor-pointer ${
                  cameraMode === 'story'
                    ? 'bg-novotel-teal text-ink-primary'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <Layers className="h-3 w-3 shrink-0" />
                <span>Story</span>
              </button>
              <button
                type="button"
                onClick={() => setCameraMode('orbit')}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium tracking-wide whitespace-nowrap transition-colors cursor-pointer ${
                  cameraMode === 'orbit'
                    ? 'bg-novotel-teal text-ink-primary'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <Compass className="h-3 w-3 shrink-0" />
                <span>360° Orbit</span>
              </button>
            </div>

            <div className="hidden sm:block h-4 w-px bg-glass-border shrink-0" />

            {/* Continuous Sunset-to-Midnight Scrubber */}
            <div className="flex flex-1 sm:flex-initial items-center gap-1.5 sm:gap-2 min-w-[160px]">
              <button
                type="button"
                onClick={() => setTimeOfDay(0.0)}
                aria-label="Set Sunset lighting"
                title="Sunset (0.0)"
                className={`inline-flex items-center gap-1 rounded-full px-1 py-0.5 text-[10px] font-mono uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer ${
                  timeOfDay <= 0.08
                    ? 'text-amber-glow'
                    : 'text-ink-secondary hover:text-amber-glow'
                }`}
              >
                <Sun className="h-3.5 w-3.5 shrink-0" />
                {!drawerOpen && <span className="hidden xl:inline">Sunset</span>}
              </button>

              <div
                className={`relative flex flex-1 items-center ${
                  drawerOpen ? 'sm:w-24' : 'sm:w-28 md:w-32'
                }`}
              >
                <div className="pointer-events-none absolute inset-x-0 h-1 rounded-full bg-obsidian-border overflow-hidden">
                  <div
                    className="h-full bg-amber-glow/85"
                    style={{ width: `${Math.round(timeOfDay * 100)}%` }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={timeOfDay}
                  onChange={handleTimeScrub}
                  aria-label="Sunset to Midnight lighting scrubber"
                  className="relative z-10 h-4 w-full cursor-pointer appearance-none bg-transparent accent-amber-glow"
                />
              </div>

              <button
                type="button"
                onClick={() => setTimeOfDay(1.0)}
                aria-label="Set Midnight lighting"
                title="Midnight (1.0)"
                className={`inline-flex items-center gap-1 rounded-full px-1 py-0.5 text-[10px] font-mono uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer ${
                  timeOfDay >= 0.93
                    ? 'text-novotel-teal-light'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <Moon className="h-3.5 w-3.5 shrink-0" />
                {!drawerOpen && <span className="hidden xl:inline">Midnight</span>}
              </button>

              <span className="inline-block min-w-[62px] text-right font-mono text-[10px] uppercase tracking-[0.12em] text-amber-glow tabular-nums whitespace-nowrap">
                {phaseLabel}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* ================================================================= */}
      {/* LEFT-SIDE 4-CHAPTER INDICATOR (Desktop Architectural Rail)        */}
      {/* ================================================================= */}
      <nav
        aria-label="Story chapters"
        className="pointer-events-auto hidden md:flex fixed left-6 top-1/2 -translate-y-1/2 flex-col gap-3 max-w-[270px]"
      >
        <div className="relative pl-4">
          {/* Continuous architectural hairline spine */}
          <div className="pointer-events-none absolute left-[5px] top-2 bottom-2 w-px bg-glass-border" />

          <ol className="space-y-2.5">
            {STORY_CHAPTERS.map((ch) => {
              const isActive =
                cameraMode === 'story' && activeChapter === ch.chapter;
              const num = String(ch.chapter + 1).padStart(2, '0');
              return (
                <li key={ch.id} className="relative">
                  {/* Spine Node */}
                  <span
                    className={`pointer-events-none absolute -left-[14px] top-3 h-2 w-2 rounded-full border transition-all ${
                      isActive
                        ? 'bg-amber-glow border-amber-glow shadow-amber-glow scale-110'
                        : 'bg-obsidian border-ink-subtle'
                    }`}
                  />

                  <button
                    type="button"
                    onClick={() => handleChapterClick(ch.chapter)}
                    aria-current={isActive ? 'step' : undefined}
                    className={`w-full text-left rounded-architectural px-3 py-2 transition-all cursor-pointer ${
                      isActive
                        ? 'bg-glass-surface backdrop-blur-xl border border-glass-border-amber shadow-panel'
                        : 'border border-transparent hover:bg-glass-surface/60 hover:border-glass-border'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-[10px] tracking-[0.18em] tabular-nums ${
                          isActive ? 'text-amber-glow' : 'text-ink-subtle'
                        }`}
                      >
                        {num}
                      </span>
                      <span
                        className={`text-xs font-medium tracking-wide transition-colors ${
                          isActive
                            ? 'text-ink-primary'
                            : 'text-ink-secondary hover:text-ink-primary'
                        }`}
                      >
                        {ch.title}
                      </span>
                    </div>

                    <AnimatePresence initial={false}>
                      {isActive && (
                        <motion.div
                          key={`chapter-detail-${ch.id}`}
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.28, ease: 'easeOut' }}
                          className="overflow-hidden"
                        >
                          <p className="mt-1.5 text-[11px] leading-relaxed text-ink-secondary">
                            {ch.subtitle}
                          </p>
                          <div className="mt-2 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-novotel-teal-light">
                            <span>{activeChapterLandmark.name}</span>
                            {activeChapterLandmark.distanceMeters > 0 && (
                              <>
                                <span className="text-ink-subtle">·</span>
                                <span className="tabular-nums text-ink-secondary">
                                  {activeChapterLandmark.distanceLabel}
                                </span>
                              </>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </nav>

      {/* ================================================================= */}
      {/* RIGHT-SIDE VERTICAL FLOOR 4–31 ELEVATION SCRUBBER                 */}
      {/* Tucks away cleanly whenever RoomDrawer is open so zero overlap    */}
      {/* ================================================================= */}
      <aside
        aria-label="Floor 4 to 31 elevation scrubber"
        className={`fixed right-3 sm:right-6 top-1/2 -translate-y-1/2 transition-all duration-300 ${
          drawerOpen
            ? 'pointer-events-none opacity-0 translate-x-6'
            : 'pointer-events-auto opacity-100 translate-x-0'
        }`}
      >
        <div className="flex flex-col items-center gap-2.5 rounded-panel bg-glass-surface backdrop-blur-xl border border-glass-border px-2 py-2.5 sm:px-3 sm:py-3.5 shadow-panel w-[76px] sm:w-[98px]">
          {/* Active Floor & Elevation Telemetry */}
          <div className="flex flex-col items-center text-center w-full border-b border-glass-border pb-2">
            <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-ink-subtle">
              Floor
            </span>
            <span className="font-mono text-lg sm:text-2xl font-semibold text-ink-primary tabular-nums leading-tight">
              {String(previewFloor).padStart(2, '0')}
            </span>
            <span className="font-mono text-[9px] sm:text-[10px] text-ink-secondary tabular-nums whitespace-nowrap">
              {floorMeta.elevationMeters} m AGL
            </span>
            <span
              className={`mt-1.5 inline-flex items-center rounded-full border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider whitespace-nowrap ${getBandAccentClasses(
                floorBand.id,
              )}`}
            >
              {bandShortLabel}
            </span>
          </div>

          {/* Interactive Vertical Range Scrubber (Floors 4–31) */}
          <div className="relative flex flex-col items-center py-0.5">
            <span className="font-mono text-[9px] text-ink-subtle tabular-nums mb-1">
              31F
            </span>

            <div className="relative h-28 sm:h-40 w-8 flex items-center justify-center">
              {/* Visual Architectural Elevation Rail (Synced: Standard=Amber, Superior=Teal, Wellness=Warm Amber) */}
              <div className="pointer-events-none relative h-full w-1 rounded-full bg-obsidian-border overflow-hidden">
                {/* Wellness band top tick (31) */}
                <div className="absolute top-0 inset-x-0 h-[4%] bg-amber-glow" />
                {/* Superior band (17–30) */}
                <div className="absolute top-[4%] inset-x-0 h-[50%] bg-novotel-teal-light/75" />
                {/* Standard band (4–16) */}
                <div className="absolute bottom-0 inset-x-0 h-[46%] bg-amber-glow/65" />
                {/* Active Elevation Fill */}
                <div
                  className="absolute bottom-0 inset-x-0 bg-ink-primary/80 transition-all duration-150"
                  style={{ height: `${Math.round(floorRatio * 100)}%` }}
                />
              </div>

              {/* Glowing Active Elevation Indicator */}
              <div
                className="pointer-events-none absolute left-1/2 -translate-x-1/2 h-3 w-3 rounded-full bg-amber-glow border border-ink-primary shadow-amber-glow transition-all duration-150"
                style={{
                  bottom: `calc(${floorRatio * 100}% - 6px)`,
                }}
              />

              {/* Accessible Rotated Native Range Input */}
              <input
                type="range"
                min={HOTEL_META.guestFloorMin}
                max={HOTEL_META.guestFloorMax}
                step={1}
                value={previewFloor}
                onChange={handleFloorScrub}
                aria-label="Select tower floor between 4 and 31"
                className="absolute h-8 w-28 sm:w-40 -rotate-90 cursor-pointer opacity-0"
              />
            </div>

            <span className="font-mono text-[9px] text-ink-subtle tabular-nums mt-1">
              04F
            </span>
          </div>

          {/* Quick-Jump Buttons: F31 Wellness, F26 Superior, F08 Standard */}
          <div className="flex flex-col gap-1.5 w-full border-t border-glass-border pt-2">
            {FLOOR_QUICK_JUMPS.map((jump) => {
              const isCurrent =
                cameraMode === 'floor-preview' && previewFloor === jump.floor;
              const isTealBand = jump.band === 'superior';
              return (
                <button
                  key={jump.floor}
                  type="button"
                  onClick={() => enterFloorPreview(jump.floor)}
                  onMouseEnter={() => setHoveredFloorBand(jump.band)}
                  onMouseLeave={() => setHoveredFloorBand(null)}
                  onFocus={() => setHoveredFloorBand(jump.band)}
                  onBlur={() => setHoveredFloorBand(null)}
                  aria-label={`Jump to Floor ${jump.floor} ${jump.label} window view`}
                  className={`flex flex-col items-center rounded-architectural border px-1 py-1 text-center transition-all cursor-pointer ${
                    isCurrent
                      ? isTealBand
                        ? 'border-glass-border-teal bg-novotel-teal-deep/85 text-ink-primary shadow-teal-glow'
                        : 'border-glass-border-amber bg-amber-glow/20 text-ink-primary shadow-amber-glow'
                      : isTealBand
                        ? 'border-glass-border bg-obsidian-elevated/70 text-ink-secondary hover:border-glass-border-teal hover:text-ink-primary'
                        : 'border-glass-border bg-obsidian-elevated/70 text-ink-secondary hover:border-glass-border-amber hover:text-ink-primary'
                  }`}
                >
                  <span className="font-mono text-[10px] font-medium tabular-nums leading-none">
                    {jump.code}
                  </span>
                  <span className="mt-0.5 text-[8px] sm:text-[9px] uppercase tracking-wider text-ink-subtle leading-none">
                    {jump.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* ================================================================= */}
      {/* BOTTOM REGION: Exit Window View Pill + Mobile Chapter Bar         */}
      {/* Keeps bottom-left Google/Cesium attribution completely clear      */}
      {/* ================================================================= */}
      <footer className="w-full px-3 pb-16 sm:px-6 sm:pb-14 flex flex-col items-center gap-2">
        {/* Floating Exit Window View Pill (Active in floor-preview mode) */}
        <AnimatePresence>
          {cameraMode === 'floor-preview' && !drawerOpen && (
            <motion.div
              key="exit-window-view-pill"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 sm:gap-3 rounded-full bg-glass-surface-strong backdrop-blur-xl border border-glass-border-amber px-3.5 py-2 shadow-panel"
            >
              <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-glow" />
                <span className="text-ink-primary font-medium">
                  Floor {previewFloor}
                </span>
                <span className="text-ink-subtle">·</span>
                <span className="text-ink-secondary whitespace-nowrap">
                  {floorMeta.elevationMeters} m AGL
                </span>
                <span className="hidden sm:inline text-ink-subtle">·</span>
                <span className="hidden sm:inline text-ink-secondary">
                  {floorMeta.viewDirection}
                </span>
              </div>

              <button
                type="button"
                onClick={exitFloorPreview}
                className="inline-flex items-center gap-1.5 rounded-full bg-amber-glow hover:bg-amber-glow-hover px-3 py-1 text-xs font-semibold text-obsidian transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Exit Window View</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mobile Compact/Collapsible Chapter Indicator (< md) */}
        <div
          className={`md:hidden w-full max-w-sm transition-all duration-300 ${
            drawerOpen
              ? 'pointer-events-none opacity-0 translate-y-4'
              : 'pointer-events-auto opacity-100 translate-y-0'
          }`}
        >
          <div className="rounded-panel bg-glass-surface backdrop-blur-xl border border-glass-border shadow-panel overflow-hidden">
            <AnimatePresence initial={false}>
              {mobileChaptersExpanded && (
                <motion.div
                  key="mobile-chapter-drawer"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.22 }}
                  className="border-b border-glass-border p-2 space-y-1"
                >
                  {STORY_CHAPTERS.map((ch) => {
                    const isActive =
                      cameraMode === 'story' && activeChapter === ch.chapter;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => handleChapterClick(ch.chapter)}
                        className={`w-full flex items-start gap-2.5 rounded-architectural px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-novotel-teal-deep/80 border border-glass-border-teal text-ink-primary'
                            : 'text-ink-secondary hover:text-ink-primary'
                        }`}
                      >
                        <span className="font-mono text-[10px] text-amber-glow tabular-nums mt-0.5">
                          {String(ch.chapter + 1).padStart(2, '0')}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-medium truncate">
                            {ch.title}
                          </span>
                          <span className="block text-[10px] text-ink-subtle line-clamp-1">
                            {ch.subtitle}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex items-center justify-between gap-2 px-3 py-2">
              <button
                type="button"
                onClick={() => setMobileChaptersExpanded((v) => !v)}
                className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                aria-expanded={mobileChaptersExpanded}
                aria-label="Toggle story chapters"
              >
                <span className="font-mono text-[10px] text-amber-glow tabular-nums">
                  {String(activeChapter + 1).padStart(2, '0')}
                </span>
                <span className="text-xs font-medium text-ink-primary truncate">
                  {activeStoryChapter.title}
                </span>
                {mobileChaptersExpanded ? (
                  <ChevronDown className="h-3.5 w-3.5 text-ink-secondary shrink-0" />
                ) : (
                  <ChevronUp className="h-3.5 w-3.5 text-ink-secondary shrink-0" />
                )}
              </button>

              <div className="flex items-center gap-1 shrink-0">
                {STORY_CHAPTERS.map((ch) => {
                  const isActive =
                    cameraMode === 'story' && activeChapter === ch.chapter;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => handleChapterClick(ch.chapter)}
                      aria-label={`Jump to chapter ${ch.chapter + 1}: ${ch.title}`}
                      className={`h-6 w-6 rounded-full font-mono text-[10px] tabular-nums transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-amber-glow text-obsidian font-semibold'
                          : 'bg-obsidian-elevated text-ink-secondary hover:text-ink-primary'
                      }`}
                    >
                      {ch.chapter + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default HudOverlay;
