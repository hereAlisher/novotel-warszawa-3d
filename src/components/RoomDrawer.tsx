import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type TouchEvent,
  type WheelEvent,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Columns2,
  Eye,
  Film,
  Images,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  HOTEL_META,
  ROOMS,
  WELLNESS_SPEC,
  formatPrice,
  type PhotoAsset,
  type RoomCategoryId,
} from '../data/hotelData';
import {
  BREAKFAST_SUPPLEMENT_PLN,
  useHotelStore,
} from '../store/useHotelStore';

type MediaTab = 'video' | 'gallery';

const REEL_SLIDE_DURATION_MS = 4600;

const KEN_BURNS_MOTIONS = [
  {
    initial: { scale: 1.0, x: '0%', y: '0%' },
    target: { scale: 1.085, x: '-2.2%', y: '-1.1%' },
  },
  {
    initial: { scale: 1.08, x: '-1.8%', y: '0.8%' },
    target: { scale: 1.0, x: '1.8%', y: '-0.8%' },
  },
  {
    initial: { scale: 1.01, x: '1.6%', y: '-0.8%' },
    target: { scale: 1.085, x: '-1.6%', y: '1.1%' },
  },
  {
    initial: { scale: 1.07, x: '1.4%', y: '1.0%' },
    target: { scale: 1.0, x: '-1.4%', y: '-1.0%' },
  },
] as const;

function addDaysISO(isoDate: string, days: number): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

function diffDaysISO(checkIn: string, checkOut: string): number {
  const start = new Date(`${checkIn}T00:00:00Z`).getTime();
  const end = new Date(`${checkOut}T00:00:00Z`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return 2;
  const diff = Math.round((end - start) / 86_400_000);
  return Math.max(1, Math.min(14, diff));
}

interface PhotoPlateProps {
  photo: PhotoAsset;
  plateIndex: number;
  plateTotal: number;
  roomLabel: string;
  dimensionsLabel: string;
  floorRangeLabel: string;
  hasError: boolean;
  isLoaded: boolean;
  onImageError: (src: string) => void;
  onImageLoad: (src: string) => void;
  compact?: boolean;
  cinemaMode?: boolean;
  accent?: 'amber' | 'teal';
}

function ArchitecturalPhotoPlate({
  photo,
  plateIndex,
  plateTotal,
  roomLabel,
  dimensionsLabel,
  floorRangeLabel,
  hasError,
  isLoaded,
  onImageError,
  onImageLoad,
  compact = false,
  cinemaMode = false,
  accent = 'teal',
}: PhotoPlateProps) {
  const showPlate = !isLoaded || hasError;
  return (
    <div
      className="relative h-full w-full overflow-hidden select-none"
      style={{ backgroundColor: photo.fallbackTone }}
    >
      {/* Refined Architectural Photo / Cinema Plate Fallback (Zero broken icons, zero SVG dummy rooms) */}
      <div
        className={`absolute inset-0 flex flex-col justify-between p-3 sm:p-4 transition-opacity duration-300 ${
          showPlate ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {/* Subtle palette-locked architectural depth wash (strictly Obsidian / Teal / Burnt Amber) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              accent === 'amber'
                ? 'radial-gradient(ellipse at 72% 28%, rgba(232, 122, 62, 0.16), rgba(9, 13, 22, 0.55) 72%)'
                : 'radial-gradient(ellipse at 72% 28%, rgba(14, 77, 92, 0.28), rgba(9, 13, 22, 0.58) 72%)',
          }}
        />

        {/* Subtle hairline architectural framing */}
        <div className="pointer-events-none absolute inset-2.5 border border-glass-border" />
        <div className="pointer-events-none absolute inset-x-6 top-1/2 h-px bg-glass-border/35" />
        <div className="pointer-events-none absolute inset-y-6 left-1/2 w-px bg-glass-border/35" />

        {compact ? (
          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-ink-secondary tabular-nums whitespace-nowrap">
              {String(plateIndex + 1).padStart(2, '0')}
            </span>
          </div>
        ) : (
          <div className="relative z-10 my-auto pt-9 pb-9 text-center px-3">
            <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-amber-glow/90 mb-1 tabular-nums">
              {cinemaMode ? 'Cinema Motion Reel' : 'Architectural Plate'} ·{' '}
              {String(plateIndex + 1).padStart(2, '0')} /{' '}
              {String(plateTotal).padStart(2, '0')}
            </p>
            <p className="font-display text-lg sm:text-xl font-medium text-ink-primary leading-snug">
              {roomLabel}
            </p>
            <p className="mt-1 text-[11px] text-ink-secondary max-w-xs mx-auto leading-relaxed line-clamp-2">
              {photo.caption}
            </p>
            <p className="hidden sm:block mt-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-ink-subtle tabular-nums">
              {dimensionsLabel} · {floorRangeLabel}
            </p>
          </div>
        )}
      </div>

      {/* Real Photography Layer — Loads automatically whenever files exist in /public/assets/rooms/ */}
      {!hasError && (
        <img
          src={photo.src}
          alt={photo.alt}
          loading={compact ? 'lazy' : 'eager'}
          onLoad={() => onImageLoad(photo.src)}
          onError={() => onImageError(photo.src)}
          className={`relative z-20 h-full w-full object-cover transition-opacity duration-500 ${
            isLoaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
}

interface KenBurnsReelProps {
  photos: readonly PhotoAsset[];
  activeIndex: number;
  isAnimating: boolean;
  roomLabel: string;
  dimensionsLabel: string;
  floorRangeLabel: string;
  accent: 'amber' | 'teal';
  failedImages: Record<string, boolean>;
  loadedImages: Record<string, boolean>;
  onImageError: (src: string) => void;
  onImageLoad: (src: string) => void;
}

function KenBurnsMotionReel({
  photos,
  activeIndex,
  isAnimating,
  roomLabel,
  dimensionsLabel,
  floorRangeLabel,
  accent,
  failedImages,
  loadedImages,
  onImageError,
  onImageLoad,
}: KenBurnsReelProps) {
  const currentPhoto = photos[activeIndex] ?? photos[0];
  if (!currentPhoto) return null;

  const motionSpec = KEN_BURNS_MOTIONS[activeIndex % KEN_BURNS_MOTIONS.length];

  return (
    <div className="relative h-full w-full overflow-hidden bg-obsidian">
      <AnimatePresence mode="sync" initial={false}>
        <motion.div
          key={currentPhoto.id}
          initial={{
            opacity: 0,
            scale: motionSpec.initial.scale,
            x: motionSpec.initial.x,
            y: motionSpec.initial.y,
          }}
          animate={{
            opacity: 1,
            scale: isAnimating
              ? motionSpec.target.scale
              : motionSpec.initial.scale,
            x: isAnimating ? motionSpec.target.x : motionSpec.initial.x,
            y: isAnimating ? motionSpec.target.y : motionSpec.initial.y,
          }}
          exit={{
            opacity: 0,
            transition: { duration: 0.75, ease: 'easeInOut' },
          }}
          transition={{
            opacity: { duration: 0.8, ease: 'easeInOut' },
            scale: {
              duration: REEL_SLIDE_DURATION_MS / 1000,
              ease: 'linear',
            },
            x: {
              duration: REEL_SLIDE_DURATION_MS / 1000,
              ease: 'linear',
            },
            y: {
              duration: REEL_SLIDE_DURATION_MS / 1000,
              ease: 'linear',
            },
          }}
          style={{ willChange: 'transform, opacity' }}
          className="absolute inset-0"
        >
          <ArchitecturalPhotoPlate
            photo={currentPhoto}
            plateIndex={activeIndex}
            plateTotal={photos.length}
            roomLabel={roomLabel}
            dimensionsLabel={dimensionsLabel}
            floorRangeLabel={floorRangeLabel}
            hasError={Boolean(failedImages[currentPhoto.src])}
            isLoaded={Boolean(loadedImages[currentPhoto.src])}
            onImageError={onImageError}
            onImageLoad={onImageLoad}
            cinemaMode
            accent={accent}
          />
        </motion.div>
      </AnimatePresence>

      {/* Subtle architectural vignette framing for top & bottom glass controls */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-20 h-14 bg-gradient-to-b from-obsidian/70 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-16 bg-gradient-to-t from-obsidian/75 to-transparent"
      />

      {/* Minimalist GPU-composited Reel Progress Hairline */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[2px] bg-obsidian-border/80 overflow-hidden">
        <motion.div
          key={`${currentPhoto.id}-${isAnimating ? 'play' : 'pause'}`}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: isAnimating ? 1 : 0.35 }}
          transition={{
            duration: isAnimating ? REEL_SLIDE_DURATION_MS / 1000 : 0.2,
            ease: 'linear',
          }}
          style={{ transformOrigin: 'left center', willChange: 'transform' }}
          className={`h-full w-full ${
            accent === 'amber' ? 'bg-amber-glow' : 'bg-novotel-teal-light'
          }`}
        />
      </div>
    </div>
  );
}

export function RoomDrawer() {
  const drawerOpen = useHotelStore((s) => s.drawerOpen);
  const selectedRoom = useHotelStore((s) => s.selectedRoom);
  const previewFloor = useHotelStore((s) => s.previewFloor);
  const currency = useHotelStore((s) => s.currency);
  const activeGalleryIndex = useHotelStore((s) => s.activeGalleryIndex);
  const bookingDraft = useHotelStore((s) => s.bookingDraft);
  const bookingConfirmed = useHotelStore((s) => s.bookingConfirmed);

  const setDrawerOpen = useHotelStore((s) => s.setDrawerOpen);
  const setSelectedRoom = useHotelStore((s) => s.setSelectedRoom);
  const setHoveredFloorBand = useHotelStore((s) => s.setHoveredFloorBand);
  const enterFloorPreview = useHotelStore((s) => s.enterFloorPreview);
  const toggleCurrency = useHotelStore((s) => s.toggleCurrency);
  const setActiveGalleryIndex = useHotelStore((s) => s.setActiveGalleryIndex);
  const updateBookingDraft = useHotelStore((s) => s.updateBookingDraft);
  const confirmBooking = useHotelStore((s) => s.confirmBooking);
  const resetBooking = useHotelStore((s) => s.resetBooking);

  const [mediaTab, setMediaTab] = useState<MediaTab>('video');
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [reelTick, setReelTick] = useState(0);
  const [cinemaModalOpen, setCinemaModalOpen] = useState(false);

  const [showCompare, setShowCompare] = useState(false);
  const [wellnessExpanded, setWellnessExpanded] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [parallax, setParallax] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [loadedImages, setLoadedImages] = useState<Record<string, boolean>>({});
  const [failedVideos, setFailedVideos] = useState<Record<string, boolean>>({});
  const [loadedVideos, setLoadedVideos] = useState<Record<string, boolean>>({});

  const inlineVideoRef = useRef<HTMLVideoElement | null>(null);
  const modalVideoRef = useRef<HTMLVideoElement | null>(null);

  const roomSpec = ROOMS[selectedRoom];
  const photos = roomSpec.photos;
  const safeGalleryIndex =
    photos.length > 0 ? activeGalleryIndex % photos.length : 0;
  const activePhoto = photos[safeGalleryIndex] ?? photos[0];
  const activeReelIndex = photos.length > 0 ? reelTick % photos.length : 0;
  const activeReelPhoto = photos[activeReelIndex] ?? photos[0];

  const isCinemaFullscreen = drawerOpen && cinemaModalOpen;
  const isLightboxVisible = drawerOpen && lightboxOpen;

  const videoSrc = roomSpec.tourVideo;
  const videoPoster = roomSpec.videoPoster;
  const videoFailed = Boolean(failedVideos[videoSrc]);
  const videoLoaded = Boolean(loadedVideos[videoSrc]);

  const roomAccent: 'amber' | 'teal' =
    selectedRoom === 'standard' ? 'amber' : 'teal';
  const walkthroughFloor = selectedRoom === 'superior' ? 26 : 8;

  const shouldPlayInlineVideo =
    drawerOpen &&
    mediaTab === 'video' &&
    isPlaying &&
    !videoFailed &&
    !isCinemaFullscreen;

  const shouldPlayModalVideo =
    isCinemaFullscreen && isPlaying && !videoFailed;

  const shouldAnimateInlineReel =
    drawerOpen &&
    mediaTab === 'video' &&
    isPlaying &&
    !isCinemaFullscreen &&
    (videoFailed || !videoLoaded);

  const shouldAnimateModalReel =
    isCinemaFullscreen && isPlaying && (videoFailed || !videoLoaded);

  const nights = useMemo(
    () => diffDaysISO(bookingDraft.checkIn, bookingDraft.checkOut),
    [bookingDraft.checkIn, bookingDraft.checkOut],
  );
  const clampedGuests = Math.max(
    1,
    Math.min(roomSpec.maxGuests, bookingDraft.guests),
  );
  const targetPreviewFloor = useMemo(() => {
    if (
      previewFloor >= roomSpec.floorRange.min &&
      previewFloor <= roomSpec.floorRange.max
    ) {
      return previewFloor;
    }
    return selectedRoom === 'standard' ? 8 : 26;
  }, [
    previewFloor,
    roomSpec.floorRange.max,
    roomSpec.floorRange.min,
    selectedRoom,
  ]);

  const roomSubtotalPLN = roomSpec.pricePLN * nights;
  const breakfastSubtotalPLN = bookingDraft.breakfastIncluded
    ? BREAKFAST_SUPPLEMENT_PLN * clampedGuests * nights
    : 0;
  const totalPLN = roomSubtotalPLN + breakfastSubtotalPLN;
  const secondaryCurrency = currency === 'PLN' ? 'EUR' : 'PLN';

  // Ensure hovered band clears if drawer closes
  useEffect(() => {
    if (!drawerOpen) {
      setHoveredFloorBand(null);
    }
  }, [drawerOpen, setHoveredFloorBand]);

  // GPU-Safe Inline <video> Lifecycle & Auto-Pause
  useEffect(() => {
    const videoEl = inlineVideoRef.current;
    if (!videoEl) return;

    videoEl.muted = isMuted;

    if (shouldPlayInlineVideo) {
      const playPromise = videoEl.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          // Autoplay may be blocked when unmuted; keep controls responsive
        });
      }
    } else {
      videoEl.pause();
    }
  }, [shouldPlayInlineVideo, isMuted, videoSrc]);

  // GPU-Safe Fullscreen Cinema Modal <video> Lifecycle
  useEffect(() => {
    const videoEl = modalVideoRef.current;
    if (!videoEl) return;

    videoEl.muted = isMuted;

    if (shouldPlayModalVideo) {
      const playPromise = videoEl.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          // Graceful fallback if browser blocks unmuted autoplay
        });
      }
    } else {
      videoEl.pause();
    }
  }, [shouldPlayModalVideo, isMuted, videoSrc]);

  // GPU-Safe Ken Burns Fallback Motion-Reel Interval (Auto-Pauses when drawer closes or gallery active)
  useEffect(() => {
    if (!shouldAnimateInlineReel && !shouldAnimateModalReel) return;
    if (photos.length <= 1) return;

    const timer = window.setInterval(() => {
      setReelTick((prev) => prev + 1);
    }, REEL_SLIDE_DURATION_MS);

    return () => window.clearInterval(timer);
  }, [shouldAnimateInlineReel, shouldAnimateModalReel, photos.length, selectedRoom]);

  // Keyboard navigation for Cinema Modal, Lightbox, Booking Modal, and Drawer
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (isCinemaFullscreen) {
          setCinemaModalOpen(false);
        } else if (isLightboxVisible) {
          setLightboxOpen(false);
        } else if (bookingConfirmed) {
          resetBooking();
        } else if (drawerOpen) {
          setDrawerOpen(false);
        }
        return;
      }

      if (isLightboxVisible && event.key === 'ArrowRight') {
        setActiveGalleryIndex(safeGalleryIndex + 1);
      } else if (isLightboxVisible && event.key === 'ArrowLeft') {
        setActiveGalleryIndex(safeGalleryIndex - 1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    bookingConfirmed,
    drawerOpen,
    isCinemaFullscreen,
    isLightboxVisible,
    resetBooking,
    safeGalleryIndex,
    setActiveGalleryIndex,
    setDrawerOpen,
  ]);

  const handleImageError = (src: string) => {
    setFailedImages((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  const handleImageLoad = (src: string) => {
    setLoadedImages((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  const handleVideoError = (src: string) => {
    setFailedVideos((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  const handleVideoLoaded = (src: string) => {
    setLoadedVideos((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  const handleSelectRoom = (id: RoomCategoryId) => {
    setSelectedRoom(id);
    setReelTick(0);
    setIsPlaying(true);
  };

  const handleCloseDrawer = () => {
    setLightboxOpen(false);
    setCinemaModalOpen(false);
    setDrawerOpen(false);
  };

  const handleGalleryMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    setParallax({
      rx: Number((-ny * 5.5).toFixed(2)),
      ry: Number((nx * 6.5).toFixed(2)),
      gx: Math.round(((nx + 1) / 2) * 100),
      gy: Math.round(((ny + 1) / 2) * 100),
    });
  };

  const handleGalleryMouseLeave = () => {
    setParallax({ rx: 0, ry: 0, gx: 50, gy: 50 });
  };

  const handleNightsChange = (delta: number) => {
    const nextNights = Math.max(1, Math.min(14, nights + delta));
    updateBookingDraft({
      checkOut: addDaysISO(bookingDraft.checkIn, nextNights),
    });
  };

  const handleGuestsChange = (delta: number) => {
    const nextGuests = Math.max(
      1,
      Math.min(roomSpec.maxGuests, clampedGuests + delta),
    );
    updateBookingDraft({ guests: nextGuests });
  };

  const handlePreviewWindowView = (floor: number) => {
    setHoveredFloorBand(null);
    setCinemaModalOpen(false);
    setLightboxOpen(false);
    enterFloorPreview(floor);
    setDrawerOpen(false);
  };

  const stopWheelPropagation = (event: WheelEvent<HTMLElement>) => {
    event.stopPropagation();
  };

  const stopTouchPropagation = (event: TouchEvent<HTMLElement>) => {
    event.stopPropagation();
  };

  const roomCards: readonly {
    id: RoomCategoryId;
    band: 'standard' | 'superior';
    accent: 'amber' | 'teal';
  }[] = [
    { id: 'standard', band: 'standard', accent: 'amber' },
    { id: 'superior', band: 'superior', accent: 'teal' },
  ];

  const reservationRef = `NVC-${selectedRoom === 'superior' ? 'SUP' : 'STD'}-F${String(
    targetPreviewFloor,
  ).padStart(2, '0')}`;

  return (
    <>
      <AnimatePresence>
        {drawerOpen && (
          <motion.aside
            key="novotel-room-drawer"
            role="dialog"
            aria-modal="false"
            aria-label="Novotel Warszawa Centrum Rooms and Stay Calculator"
            initial={{ x: '100%', opacity: 0.9 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0.9 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            onWheel={stopWheelPropagation}
            onTouchMove={stopTouchPropagation}
            className="fixed top-0 right-0 bottom-0 z-30 flex w-full sm:w-[460px] md:w-[500px] flex-col bg-obsidian/92 backdrop-blur-xl border-l border-glass-border shadow-panel text-ink-primary"
          >
            {/* ============================================================= */}
            {/* DRAWER HEADER                                                 */}
            {/* ============================================================= */}
            <header className="flex items-start justify-between gap-3 border-b border-glass-border px-5 py-4 sm:px-6 sm:py-5 shrink-0">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-novotel-teal-light">
                  {HOTEL_META.shortName} · Floors 4–31
                </p>
                <h2 className="mt-1 font-display text-2xl sm:text-3xl font-medium tracking-wide text-ink-primary leading-none">
                  Suites &amp; Skyline Views
                </h2>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={toggleCurrency}
                  aria-label={`Toggle currency, currently ${currency}`}
                  className="rounded-full border border-glass-border bg-obsidian-elevated px-2.5 py-1.5 font-mono text-[11px] tabular-nums whitespace-nowrap text-ink-secondary hover:border-glass-border-teal hover:text-ink-primary transition-colors cursor-pointer"
                >
                  <span
                    className={
                      currency === 'PLN' ? 'text-ink-primary' : 'text-ink-subtle'
                    }
                  >
                    PLN
                  </span>
                  <span className="mx-1 text-ink-subtle">/</span>
                  <span
                    className={
                      currency === 'EUR' ? 'text-amber-glow' : 'text-ink-subtle'
                    }
                  >
                    EUR
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleCloseDrawer}
                  aria-label="Close rooms drawer"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-glass-border bg-obsidian-elevated text-ink-secondary hover:border-glass-border-amber hover:text-ink-primary transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </header>

            {/* ============================================================= */}
            {/* SCROLLABLE DRAWER BODY (Isolated from Story scroll behind)    */}
            {/* ============================================================= */}
            <div
              onWheel={stopWheelPropagation}
              onTouchMove={stopTouchPropagation}
              className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6 space-y-6"
            >
              {/* 1. Interactive Room & Wellness Cards (Illuminate 3D Floor Bands) */}
              <section
                aria-label="Room categories and Wellness floor"
                className="space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] sm:tracking-[0.2em] text-ink-secondary truncate">
                    Hover to illuminate bands
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCompare((prev) => !prev)}
                    aria-expanded={showCompare}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      showCompare
                        ? 'border-glass-border-amber bg-amber-glow/15 text-amber-glow'
                        : 'border-glass-border bg-obsidian-elevated text-ink-secondary hover:border-glass-border-teal hover:text-ink-primary'
                    }`}
                  >
                    <Columns2 className="h-3 w-3 shrink-0" />
                    <span>{showCompare ? 'Hide Compare' : 'Spec Compare'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {roomCards.map(({ id, band, accent }) => {
                    const spec = ROOMS[id];
                    const isSelected = selectedRoom === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleSelectRoom(id)}
                        onMouseEnter={() => setHoveredFloorBand(band)}
                        onMouseLeave={() => setHoveredFloorBand(null)}
                        onFocus={() => setHoveredFloorBand(band)}
                        onBlur={() => setHoveredFloorBand(null)}
                        aria-pressed={isSelected}
                        className={`group relative rounded-panel border p-3.5 text-left transition-all cursor-pointer ${
                          isSelected
                            ? accent === 'amber'
                              ? 'border-glass-border-amber bg-obsidian-surface shadow-amber-glow'
                              : 'border-glass-border-teal bg-novotel-teal-deep/45 shadow-teal-glow'
                            : accent === 'amber'
                              ? 'border-glass-border bg-obsidian-elevated/80 hover:border-glass-border-amber'
                              : 'border-glass-border bg-obsidian-elevated/80 hover:border-glass-border-teal'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-secondary tabular-nums">
                            F{spec.floorRange.min}–{spec.floorRange.max}
                          </span>
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              accent === 'amber'
                                ? 'bg-amber-glow'
                                : 'bg-novotel-teal-light'
                            }`}
                          />
                        </div>

                        <h3 className="mt-1.5 font-display text-lg font-medium text-ink-primary leading-tight">
                          {spec.name}
                        </h3>

                        <div className="mt-2 flex items-baseline justify-between gap-1 border-t border-glass-border pt-2">
                          <span className="font-mono text-sm font-semibold text-ink-primary tabular-nums">
                            {formatPrice(spec.pricePLN, currency)}
                          </span>
                          <span className="font-mono text-[10px] text-ink-secondary tabular-nums">
                            {spec.sizeSqm} m²
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Wellness Floor 31 Card */}
                <div
                  onMouseEnter={() => setHoveredFloorBand('wellness')}
                  onMouseLeave={() => setHoveredFloorBand(null)}
                  className="rounded-panel border border-glass-border bg-obsidian-elevated/80 hover:border-glass-border-amber hover:shadow-amber-glow transition-all"
                >
                  <div className="flex items-center justify-between gap-3 p-3.5">
                    <button
                      type="button"
                      onClick={() => setWellnessExpanded((prev) => !prev)}
                      onFocus={() => setHoveredFloorBand('wellness')}
                      onBlur={() => setHoveredFloorBand(null)}
                      aria-expanded={wellnessExpanded}
                      className="flex-1 text-left cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="inline-flex items-center rounded-full border border-glass-border-amber bg-amber-glow/18 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-amber-glow tabular-nums whitespace-nowrap shrink-0">
                          Floor {WELLNESS_SPEC.floor} · {WELLNESS_SPEC.elevationMeters} m AGL
                        </span>
                        <span className="font-mono text-[10px] text-ink-secondary whitespace-nowrap">
                          {WELLNESS_SPEC.hours}
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-display text-lg font-medium text-ink-primary leading-snug">
                        {WELLNESS_SPEC.name}
                      </h3>
                      <p className="text-[11px] text-ink-secondary">
                        {WELLNESS_SPEC.sizeSqm} m² panoramic sauna &amp; fitness ·{' '}
                        {WELLNESS_SPEC.accessLabel}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => handlePreviewWindowView(WELLNESS_SPEC.floor)}
                      onFocus={() => setHoveredFloorBand('wellness')}
                      onBlur={() => setHoveredFloorBand(null)}
                      className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-architectural border border-glass-border-amber bg-amber-glow/15 hover:bg-amber-glow/25 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-amber-glow transition-colors cursor-pointer"
                    >
                      <Eye className="h-3 w-3 shrink-0" />
                      <span>F31 View</span>
                    </button>
                  </div>

                  <AnimatePresence initial={false}>
                    {wellnessExpanded && (
                      <motion.div
                        key="wellness-features"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.22 }}
                        className="overflow-hidden border-t border-glass-border px-3.5 py-3"
                      >
                        <ul className="space-y-1.5">
                          {WELLNESS_SPEC.features.map((feat) => (
                            <li
                              key={feat}
                              className="flex items-start gap-2 text-[11px] text-ink-secondary"
                            >
                              <Sparkles className="mt-0.5 h-3 w-3 text-amber-glow shrink-0" />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </section>

              {/* 2. Side-by-Side Spec Compare Table (Collapsible) */}
              <AnimatePresence initial={false}>
                {showCompare && (
                  <motion.section
                    key="spec-compare-panel"
                    aria-label="Room specification comparison"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.28, ease: 'easeOut' }}
                    className="overflow-hidden"
                  >
                    <div className="rounded-panel border border-glass-border bg-obsidian-elevated/90 overflow-hidden">
                      <div className="border-b border-glass-border px-3.5 py-2.5 flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-secondary">
                          Side-by-Side Specification
                        </span>
                        <span className="font-mono text-[10px] text-amber-glow whitespace-nowrap">
                          Floor 31 Wellness Included
                        </span>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-glass-border font-mono text-[10px] uppercase tracking-wider text-ink-secondary">
                              <th className="py-2 pl-3.5 pr-2 font-normal">Metric</th>
                              <th className="py-2 px-2 font-medium text-amber-glow">
                                Standard
                              </th>
                              <th className="py-2 pl-2 pr-3.5 font-medium text-novotel-teal-light">
                                Superior
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-glass-border/60 text-[11px]">
                            <tr>
                              <td className="py-2 pl-3.5 pr-2 text-ink-secondary">
                                Nightly Rate
                              </td>
                              <td className="py-2 px-2 font-mono tabular-nums text-ink-primary">
                                {formatPrice(ROOMS.standard.pricePLN, currency)}
                              </td>
                              <td className="py-2 pl-2 pr-3.5 font-mono tabular-nums text-ink-primary">
                                {formatPrice(ROOMS.superior.pricePLN, currency)}
                              </td>
                            </tr>
                            <tr>
                              <td className="py-2 pl-3.5 pr-2 text-ink-secondary">
                                Floor Area
                              </td>
                              <td className="py-2 px-2 font-mono tabular-nums text-ink-primary">
                                {ROOMS.standard.sizeSqm} m²
                              </td>
                              <td className="py-2 pl-2 pr-3.5 font-mono tabular-nums text-ink-primary">
                                {ROOMS.superior.sizeSqm} m²
                              </td>
                            </tr>
                            <tr>
                              <td className="py-2 pl-3.5 pr-2 text-ink-secondary">
                                Tower Band
                              </td>
                              <td className="py-2 px-2 font-mono tabular-nums text-ink-primary">
                                Floors {ROOMS.standard.floorRange.min}–
                                {ROOMS.standard.floorRange.max}
                              </td>
                              <td className="py-2 pl-2 pr-3.5 font-mono tabular-nums text-ink-primary">
                                Floors {ROOMS.superior.floorRange.min}–
                                {ROOMS.superior.floorRange.max}
                              </td>
                            </tr>
                            <tr>
                              <td className="py-2 pl-3.5 pr-2 text-ink-secondary">
                                Occupancy
                              </td>
                              <td className="py-2 px-2 font-mono tabular-nums text-ink-primary">
                                Up to {ROOMS.standard.maxGuests}
                              </td>
                              <td className="py-2 pl-2 pr-3.5 font-mono tabular-nums text-ink-primary">
                                Up to {ROOMS.superior.maxGuests}
                              </td>
                            </tr>
                            <tr>
                              <td className="py-2 pl-3.5 pr-2 text-ink-secondary">
                                Primary Axis
                              </td>
                              <td className="py-2 px-2 text-ink-primary">
                                Rondo &amp; Rotunda
                              </td>
                              <td className="py-2 pl-2 pr-3.5 text-ink-primary">
                                PKiN &amp; Varso Tower
                              </td>
                            </tr>
                            <tr>
                              <td className="py-2 pl-3.5 pr-2 text-ink-secondary">
                                Floor 31 Sauna
                              </td>
                              <td className="py-2 px-2 text-amber-glow">
                                Complimentary
                              </td>
                              <td className="py-2 pl-2 pr-3.5 text-novotel-teal-light">
                                Complimentary
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </motion.section>
                )}
              </AnimatePresence>

              {/* 3. 16:9 Cinema Tour Video Showcase paired with Editorial Description */}
              <section
                aria-label={`${roomSpec.name} cinema tour and editorial description`}
                className="space-y-3.5"
              >
                {/* 16:9 Rounded Glass-Bordered Media Frame */}
                <div className="relative aspect-video w-full overflow-hidden rounded-panel border border-glass-border bg-obsidian shadow-panel">
                  {/* Top Overlay Row: Tour Video | Photo Gallery Switcher + Walkthrough Badge */}
                  <div className="pointer-events-none absolute inset-x-2 top-2 sm:inset-x-2.5 sm:top-2.5 z-40 flex items-center justify-between gap-2">
                    <div
                      role="tablist"
                      aria-label="Room media view"
                      className="pointer-events-auto inline-flex items-center rounded-full bg-obsidian/75 backdrop-blur-xl border border-glass-border p-0.5 shadow-panel shrink-0"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={mediaTab === 'video'}
                        onClick={() => setMediaTab('video')}
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 sm:px-2.5 sm:py-1 font-mono text-[9px] sm:text-[10px] uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer ${
                          mediaTab === 'video'
                            ? 'bg-novotel-teal text-ink-primary'
                            : 'text-ink-secondary hover:text-ink-primary'
                        }`}
                      >
                        <Film className="h-3 w-3 shrink-0" />
                        <span className="sm:hidden">Video</span>
                        <span className="hidden sm:inline">Tour Video</span>
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={mediaTab === 'gallery'}
                        onClick={() => setMediaTab('gallery')}
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 sm:px-2.5 sm:py-1 font-mono text-[9px] sm:text-[10px] uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer ${
                          mediaTab === 'gallery'
                            ? 'bg-novotel-teal text-ink-primary'
                            : 'text-ink-secondary hover:text-ink-primary'
                        }`}
                      >
                        <Images className="h-3 w-3 shrink-0" />
                        <span className="sm:hidden">Photos</span>
                        <span className="hidden sm:inline">Photo Gallery</span>
                      </button>
                    </div>

                    <div className="inline-flex items-center gap-1.5 rounded-full bg-obsidian/75 backdrop-blur-xl border border-glass-border px-2 py-0.5 sm:px-2.5 sm:py-1 font-mono text-[9px] sm:text-[10px] uppercase tracking-[0.1em] sm:tracking-[0.12em] text-ink-primary tabular-nums whitespace-nowrap shrink-0 shadow-panel">
                      <span
                        className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                          roomAccent === 'amber'
                            ? 'bg-amber-glow'
                            : 'bg-novotel-teal-light'
                        }`}
                      />
                      <span>
                        <span className="hidden sm:inline">Walkthrough • </span>
                        Floor {walkthroughFloor}
                      </span>
                    </div>
                  </div>

                  {/* Media Body: Cinema Video Player OR 2.5D Mouse-Parallax Photo Gallery */}
                  {mediaTab === 'video' ? (
                    <div className="relative h-full w-full">
                      {/* GPU-Accelerated Ken Burns Motion-Reel Fallback (visible seamlessly until .mp4 is loaded or onError) */}
                      <div
                        className={`absolute inset-0 transition-opacity duration-500 ${
                          videoLoaded && !videoFailed
                            ? 'opacity-0 pointer-events-none'
                            : 'opacity-100'
                        }`}
                      >
                        <KenBurnsMotionReel
                          photos={photos}
                          activeIndex={activeReelIndex}
                          isAnimating={shouldAnimateInlineReel}
                          roomLabel={roomSpec.name}
                          dimensionsLabel={`${roomSpec.sizeSqm} m²`}
                          floorRangeLabel={`F${roomSpec.floorRange.min}–${roomSpec.floorRange.max}`}
                          accent={roomAccent}
                          failedImages={failedImages}
                          loadedImages={loadedImages}
                          onImageError={handleImageError}
                          onImageLoad={handleImageLoad}
                        />
                      </div>

                      {/* Real 16:9 Cinema <video> Layer (keyed on tourVideo for zero-flicker room switching) */}
                      {!videoFailed && (
                        <video
                          key={videoSrc}
                          ref={inlineVideoRef}
                          src={videoSrc}
                          poster={videoPoster}
                          autoPlay
                          loop
                          muted={isMuted}
                          playsInline
                          preload="metadata"
                          onLoadedData={() => handleVideoLoaded(videoSrc)}
                          onCanPlay={() => handleVideoLoaded(videoSrc)}
                          onError={() => handleVideoError(videoSrc)}
                          className={`relative z-10 h-full w-full object-cover transition-opacity duration-500 ${
                            videoLoaded ? 'opacity-100' : 'opacity-0'
                          }`}
                        />
                      )}

                      {/* Bottom-Left Subtle Status / Reel Plate Selector */}
                      <div className="absolute bottom-2.5 left-2.5 z-40 flex items-center gap-1.5">
                        {videoFailed || !videoLoaded ? (
                          <div
                            aria-label="Motion reel frames"
                            className="inline-flex items-center gap-1 rounded-full bg-obsidian/70 backdrop-blur-xl border border-glass-border px-2 py-1"
                          >
                            {photos.map((photo, index) => {
                              const isCurrent = index === activeReelIndex;
                              return (
                                <button
                                  key={photo.id}
                                  type="button"
                                  onClick={() => setReelTick(index)}
                                  aria-label={`Jump to reel frame ${index + 1}`}
                                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                                    isCurrent
                                      ? roomAccent === 'amber'
                                        ? 'w-4 bg-amber-glow'
                                        : 'w-4 bg-novotel-teal-light'
                                      : 'w-1.5 bg-ink-subtle hover:bg-ink-secondary'
                                  }`}
                                />
                              );
                            })}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-obsidian/70 backdrop-blur-xl border border-glass-border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-ink-secondary whitespace-nowrap">
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-glow" />
                            <span>Cinema Tour</span>
                          </span>
                        )}
                      </div>

                      {/* Bottom-Right Minimalist Glass Overlay Controls: Play/Pause, Mute/Unmute, Fullscreen */}
                      <div className="absolute bottom-2.5 right-2.5 z-40 inline-flex items-center gap-1 rounded-full bg-obsidian/70 backdrop-blur-xl border border-glass-border p-1 shadow-panel">
                        <button
                          type="button"
                          onClick={() => setIsPlaying((prev) => !prev)}
                          aria-label={isPlaying ? 'Pause room tour' : 'Play room tour'}
                          title={isPlaying ? 'Pause' : 'Play'}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-primary hover:bg-obsidian-surface hover:text-amber-glow transition-colors cursor-pointer"
                        >
                          {isPlaying ? (
                            <Pause className="h-3.5 w-3.5" />
                          ) : (
                            <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setIsMuted((prev) => !prev)}
                          aria-label={isMuted ? 'Unmute ambient audio' : 'Mute ambient audio'}
                          title={isMuted ? 'Unmute ambient audio' : 'Mute'}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-primary hover:bg-obsidian-surface hover:text-amber-glow transition-colors cursor-pointer"
                        >
                          {isMuted ? (
                            <VolumeX className="h-3.5 w-3.5 text-ink-secondary" />
                          ) : (
                            <Volume2 className="h-3.5 w-3.5 text-amber-glow" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setCinemaModalOpen(true)}
                          aria-label="Expand room tour fullscreen"
                          title="Fullscreen Cinema"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-primary hover:bg-obsidian-surface hover:text-amber-glow transition-colors cursor-pointer"
                        >
                          <Maximize2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    activePhoto && (
                      <div
                        onMouseMove={handleGalleryMouseMove}
                        onMouseLeave={handleGalleryMouseLeave}
                        className="relative h-full w-full"
                        style={{ perspective: '960px' }}
                      >
                        <div
                          className="relative h-full w-full transition-transform duration-200 ease-out"
                          style={{
                            transform: `rotateX(${parallax.rx}deg) rotateY(${parallax.ry}deg)`,
                          }}
                        >
                          <ArchitecturalPhotoPlate
                            photo={activePhoto}
                            plateIndex={safeGalleryIndex}
                            plateTotal={photos.length}
                            roomLabel={roomSpec.name}
                            dimensionsLabel={`${roomSpec.sizeSqm} m²`}
                            floorRangeLabel={`F${roomSpec.floorRange.min}–${roomSpec.floorRange.max}`}
                            hasError={Boolean(failedImages[activePhoto.src])}
                            isLoaded={Boolean(loadedImages[activePhoto.src])}
                            onImageError={handleImageError}
                            onImageLoad={handleImageLoad}
                            accent={roomAccent}
                          />

                          {/* Subtle architectural specular sheen following pointer */}
                          <div
                            className="pointer-events-none absolute inset-0 z-30 transition-opacity duration-300"
                            style={{
                              background: `radial-gradient(circle at ${parallax.gx}% ${parallax.gy}%, rgba(248, 250, 252, 0.08), transparent 55%)`,
                            }}
                          />
                        </div>

                        {/* Prev / Next & Lightbox Controls */}
                        <div className="absolute inset-x-2.5 bottom-2.5 z-40 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setActiveGalleryIndex(safeGalleryIndex - 1)
                              }
                              aria-label="Previous room photo"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-obsidian/80 backdrop-blur-md border border-glass-border text-ink-primary hover:border-glass-border-amber transition-colors cursor-pointer"
                            >
                              <ChevronLeft className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setActiveGalleryIndex(safeGalleryIndex + 1)
                              }
                              aria-label="Next room photo"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-obsidian/80 backdrop-blur-md border border-glass-border text-ink-primary hover:border-glass-border-amber transition-colors cursor-pointer"
                            >
                              <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => setLightboxOpen(true)}
                            aria-label="Open fullscreen photo lightbox"
                            className="inline-flex items-center gap-1.5 rounded-full bg-obsidian/80 backdrop-blur-md border border-glass-border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider whitespace-nowrap text-ink-primary hover:border-glass-border-amber transition-colors cursor-pointer"
                          >
                            <Maximize2 className="h-3 w-3 text-amber-glow" />
                            <span>Lightbox</span>
                          </button>
                        </div>
                      </div>
                    )
                  )}
                </div>

                {/* Thumbnail Strip (Photo Gallery Tab) */}
                {mediaTab === 'gallery' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-4 gap-2">
                      {photos.map((photo, index) => {
                        const isCurrent = index === safeGalleryIndex;
                        return (
                          <button
                            key={photo.id}
                            type="button"
                            onClick={() => setActiveGalleryIndex(index)}
                            aria-label={`View photo ${index + 1}: ${photo.caption}`}
                            className={`relative aspect-video overflow-hidden rounded-architectural border transition-all cursor-pointer ${
                              isCurrent
                                ? roomAccent === 'amber'
                                  ? 'border-amber-glow ring-1 ring-amber-glow/40'
                                  : 'border-novotel-teal-light ring-1 ring-novotel-teal-light/40'
                                : 'border-glass-border opacity-75 hover:opacity-100 hover:border-glass-border-teal'
                            }`}
                          >
                            <ArchitecturalPhotoPlate
                              photo={photo}
                              plateIndex={index}
                              plateTotal={photos.length}
                              roomLabel={roomSpec.name}
                              dimensionsLabel={`${roomSpec.sizeSqm} m²`}
                              floorRangeLabel={`F${roomSpec.floorRange.min}–${roomSpec.floorRange.max}`}
                              hasError={Boolean(failedImages[photo.src])}
                              isLoaded={Boolean(loadedImages[photo.src])}
                              onImageError={handleImageError}
                              onImageLoad={handleImageLoad}
                              compact
                              accent={roomAccent}
                            />
                          </button>
                        );
                      })}
                    </div>
                    {activePhoto && (
                      <p className="text-[11px] text-ink-secondary">
                        {activePhoto.caption}
                      </p>
                    )}
                  </div>
                )}

                {/* Paired Editorial Description, Highlights, Key Amenity Pills & Preview Real 3D Window View CTA */}
                <div className="rounded-panel border border-glass-border bg-obsidian-elevated/70 p-4 space-y-3.5">
                  <div className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-2xl font-medium text-ink-primary leading-tight">
                        {roomSpec.name}
                      </h3>
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-secondary tabular-nums whitespace-nowrap">
                        {roomSpec.sizeSqm} m² · F{roomSpec.floorRange.min}–
                        {roomSpec.floorRange.max}
                      </span>
                    </div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-novotel-teal-light">
                      {roomSpec.bedConfiguration}
                    </p>
                    <p className="pt-1 text-xs leading-relaxed text-ink-secondary">
                      {roomSpec.tagline}
                    </p>
                  </div>

                  <ul className="space-y-1.5 border-t border-glass-border pt-3">
                    {roomSpec.highlights.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-xs text-ink-secondary"
                      >
                        <Check
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                            roomAccent === 'amber'
                              ? 'text-amber-glow'
                              : 'text-novotel-teal-light'
                          }`}
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {roomSpec.amenities.map((amenity) => (
                      <span
                        key={amenity}
                        className="rounded-full border border-glass-border bg-obsidian px-2.5 py-0.5 text-[10px] text-ink-secondary"
                      >
                        {amenity}
                      </span>
                    ))}
                  </div>

                  {/* Prominent "Preview Real 3D Window View" Trigger directly beneath description */}
                  <button
                    type="button"
                    onClick={() => handlePreviewWindowView(targetPreviewFloor)}
                    onMouseEnter={() =>
                      setHoveredFloorBand(
                        selectedRoom === 'standard' ? 'standard' : 'superior',
                      )
                    }
                    onMouseLeave={() => setHoveredFloorBand(null)}
                    className="w-full flex items-center justify-between gap-3 rounded-panel border border-glass-border-amber bg-novotel-teal/35 hover:bg-novotel-teal/55 px-4 py-3 text-left shadow-teal-glow transition-all cursor-pointer group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-glass-border-amber bg-amber-glow/20 text-amber-glow">
                        <Eye className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <span className="block text-sm font-semibold text-ink-primary group-hover:text-amber-glow-hover transition-colors">
                          Preview Real 3D Window View
                        </span>
                        <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-ink-secondary tabular-nums truncate">
                          Floor {targetPreviewFloor} · West Axis toward PKiN &amp; Varso
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-amber-glow shrink-0 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                </div>
              </section>

              {/* 4. Live PLN / EUR Stay Calculator */}
              <section
                aria-label="Live stay calculator and demo reservation"
                className="rounded-panel border border-glass-border bg-obsidian-elevated/90 p-4 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-glass-border pb-3">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-amber-glow">
                      Stay Calculator
                    </p>
                    <h3 className="font-display text-xl font-medium text-ink-primary">
                      {roomSpec.name} Estimate
                    </h3>
                  </div>
                  <span className="font-mono text-xs text-ink-secondary tabular-nums whitespace-nowrap">
                    {formatPrice(roomSpec.pricePLN, currency)} / night
                  </span>
                </div>

                {/* Nights & Guests Steppers */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-architectural border border-glass-border bg-obsidian/80 p-2.5">
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-ink-secondary">
                      Nights (1–14)
                    </span>
                    <div className="mt-2 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => handleNightsChange(-1)}
                        disabled={nights <= 1}
                        aria-label="Decrease nights"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-architectural border border-glass-border bg-obsidian-elevated text-ink-primary hover:border-glass-border-teal disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="font-mono text-sm font-semibold tabular-nums text-ink-primary">
                        {nights}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleNightsChange(1)}
                        disabled={nights >= 14}
                        aria-label="Increase nights"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-architectural border border-glass-border bg-obsidian-elevated text-ink-primary hover:border-glass-border-teal disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="rounded-architectural border border-glass-border bg-obsidian/80 p-2.5">
                    <span className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-ink-secondary">
                      <span>Guests</span>
                      <span className="text-ink-subtle tabular-nums">
                        max {roomSpec.maxGuests}
                      </span>
                    </span>
                    <div className="mt-2 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => handleGuestsChange(-1)}
                        disabled={clampedGuests <= 1}
                        aria-label="Decrease guests"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-architectural border border-glass-border bg-obsidian-elevated text-ink-primary hover:border-glass-border-teal disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="inline-flex items-center gap-1 font-mono text-sm font-semibold tabular-nums text-ink-primary">
                        <Users className="h-3.5 w-3.5 text-ink-secondary" />
                        {clampedGuests}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleGuestsChange(1)}
                        disabled={clampedGuests >= roomSpec.maxGuests}
                        aria-label="Increase guests"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-architectural border border-glass-border bg-obsidian-elevated text-ink-primary hover:border-glass-border-teal disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* +85 PLN Breakfast Buffet Toggle */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={bookingDraft.breakfastIncluded}
                  onClick={() =>
                    updateBookingDraft({
                      breakfastIncluded: !bookingDraft.breakfastIncluded,
                    })
                  }
                  className={`w-full flex items-center justify-between gap-3 rounded-architectural border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    bookingDraft.breakfastIncluded
                      ? 'border-glass-border-amber bg-amber-glow/12'
                      : 'border-glass-border bg-obsidian/70 hover:border-glass-border-teal'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Coffee
                      className={`h-4 w-4 shrink-0 ${
                        bookingDraft.breakfastIncluded
                          ? 'text-amber-glow'
                          : 'text-ink-secondary'
                      }`}
                    />
                    <div>
                      <span className="block text-xs font-medium text-ink-primary">
                        Breakfast Buffet
                      </span>
                      <span className="block font-mono text-[10px] text-ink-secondary tabular-nums">
                        +{formatPrice(BREAKFAST_SUPPLEMENT_PLN, currency)} / guest / night
                        {currency === 'EUR' && ` (+${BREAKFAST_SUPPLEMENT_PLN} PLN)`}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                      bookingDraft.breakfastIncluded
                        ? 'bg-amber-glow border-amber-glow'
                        : 'bg-obsidian-surface border-glass-border'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-obsidian transition-transform ${
                        bookingDraft.breakfastIncluded
                          ? 'translate-x-4'
                          : 'translate-x-0.5 bg-ink-secondary'
                      }`}
                    />
                  </span>
                </button>

                {/* Itemized Breakdown */}
                <div className="space-y-1.5 border-t border-glass-border pt-3 text-xs">
                  <div className="flex items-center justify-between text-ink-secondary">
                    <span>
                      {roomSpec.name} ({nights} {nights === 1 ? 'night' : 'nights'})
                    </span>
                    <span className="font-mono tabular-nums text-ink-primary">
                      {formatPrice(roomSubtotalPLN, currency)}
                    </span>
                  </div>

                  {bookingDraft.breakfastIncluded && (
                    <div className="flex items-center justify-between text-ink-secondary">
                      <span>
                        Breakfast ({clampedGuests}{' '}
                        {clampedGuests === 1 ? 'guest' : 'guests'} × {nights}n)
                      </span>
                      <span className="font-mono tabular-nums text-ink-primary">
                        {formatPrice(breakfastSubtotalPLN, currency)}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-ink-secondary">
                    <span>Floor 31 Wellness &amp; Sauna</span>
                    <span className="font-mono text-[11px] text-novotel-teal-light">
                      Complimentary
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between border-t border-glass-border pt-2.5 mt-2">
                    <div>
                      <span className="block text-xs font-medium uppercase tracking-wider text-ink-secondary">
                        Total Estimate
                      </span>
                      <span className="block font-mono text-[10px] text-ink-subtle tabular-nums">
                        {bookingDraft.checkIn} → {bookingDraft.checkOut} · Floor{' '}
                        {targetPreviewFloor}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="block font-mono text-xl font-semibold text-ink-primary tabular-nums">
                        {formatPrice(totalPLN, currency)}
                      </span>
                      <span className="block font-mono text-[10px] text-ink-subtle tabular-nums">
                        ≈ {formatPrice(totalPLN, secondaryCurrency)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Confirm Demo Reservation CTA */}
                <button
                  type="button"
                  onClick={confirmBooking}
                  className="w-full rounded-architectural bg-amber-glow hover:bg-amber-glow-hover px-4 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-obsidian shadow-amber-glow transition-colors cursor-pointer"
                >
                  Confirm Demo Reservation
                </button>
              </section>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* FULLSCREEN CINEMA TOUR VIDEO MODAL                                */}
      {/* ================================================================= */}
      <AnimatePresence>
        {isCinemaFullscreen && (
          <motion.div
            key="room-cinema-fullscreen"
            role="dialog"
            aria-modal="true"
            aria-label={`${roomSpec.name} fullscreen cinema tour`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={() => setCinemaModalOpen(false)}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-obsidian/95 backdrop-blur-2xl p-4 sm:p-8"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-5xl space-y-4"
            >
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-amber-glow tabular-nums">
                    {roomSpec.name} · Walkthrough • Floor {walkthroughFloor}
                  </p>
                  <p className="text-sm text-ink-secondary mt-0.5">
                    {videoFailed || !videoLoaded
                      ? activeReelPhoto?.caption ?? roomSpec.tagline
                      : roomSpec.tagline}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setCinemaModalOpen(false)}
                  aria-label="Close fullscreen room tour"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-glass-border bg-obsidian-elevated text-ink-primary hover:border-glass-border-amber transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="relative aspect-video w-full overflow-hidden rounded-panel border border-glass-border bg-obsidian shadow-panel">
                <div
                  className={`absolute inset-0 transition-opacity duration-500 ${
                    videoLoaded && !videoFailed
                      ? 'opacity-0 pointer-events-none'
                      : 'opacity-100'
                  }`}
                >
                  <KenBurnsMotionReel
                    photos={photos}
                    activeIndex={activeReelIndex}
                    isAnimating={shouldAnimateModalReel}
                    roomLabel={roomSpec.name}
                    dimensionsLabel={`${roomSpec.sizeSqm} m²`}
                    floorRangeLabel={`F${roomSpec.floorRange.min}–${roomSpec.floorRange.max}`}
                    accent={roomAccent}
                    failedImages={failedImages}
                    loadedImages={loadedImages}
                    onImageError={handleImageError}
                    onImageLoad={handleImageLoad}
                  />
                </div>

                {!videoFailed && (
                  <video
                    key={`modal-${videoSrc}`}
                    ref={modalVideoRef}
                    src={videoSrc}
                    poster={videoPoster}
                    autoPlay
                    loop
                    muted={isMuted}
                    playsInline
                    preload="metadata"
                    onLoadedData={() => handleVideoLoaded(videoSrc)}
                    onCanPlay={() => handleVideoLoaded(videoSrc)}
                    onError={() => handleVideoError(videoSrc)}
                    className={`relative z-10 h-full w-full object-cover transition-opacity duration-500 ${
                      videoLoaded ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                )}

                {/* Bottom-Right Fullscreen Cinema Controls */}
                <div className="absolute bottom-3 right-3 z-40 inline-flex items-center gap-1.5 rounded-full bg-obsidian/75 backdrop-blur-xl border border-glass-border p-1.5 shadow-panel">
                  <button
                    type="button"
                    onClick={() => setIsPlaying((prev) => !prev)}
                    aria-label={isPlaying ? 'Pause room tour' : 'Play room tour'}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-primary hover:bg-obsidian-surface hover:text-amber-glow transition-colors cursor-pointer"
                  >
                    {isPlaying ? (
                      <Pause className="h-4 w-4" />
                    ) : (
                      <Play className="h-4 w-4 translate-x-[0.5px]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsMuted((prev) => !prev)}
                    aria-label={isMuted ? 'Unmute ambient audio' : 'Mute ambient audio'}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-primary hover:bg-obsidian-surface hover:text-amber-glow transition-colors cursor-pointer"
                  >
                    {isMuted ? (
                      <VolumeX className="h-4 w-4 text-ink-secondary" />
                    ) : (
                      <Volume2 className="h-4 w-4 text-amber-glow" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* FULLSCREEN PHOTO LIGHTBOX MODAL                                   */}
      {/* ================================================================= */}
      <AnimatePresence>
        {isLightboxVisible && activePhoto && (
          <motion.div
            key="room-gallery-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label="Room photo fullscreen lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={() => setLightboxOpen(false)}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-obsidian/95 backdrop-blur-2xl p-4 sm:p-8"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-4xl space-y-4"
            >
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-amber-glow tabular-nums">
                    {roomSpec.name} · Plate{' '}
                    {String(safeGalleryIndex + 1).padStart(2, '0')} /{' '}
                    {String(photos.length).padStart(2, '0')}
                  </p>
                  <p className="text-sm text-ink-secondary mt-0.5">
                    {activePhoto.caption}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  aria-label="Close fullscreen lightbox"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-glass-border bg-obsidian-elevated text-ink-primary hover:border-glass-border-amber transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="relative aspect-video w-full overflow-hidden rounded-panel border border-glass-border shadow-panel">
                <ArchitecturalPhotoPlate
                  photo={activePhoto}
                  plateIndex={safeGalleryIndex}
                  plateTotal={photos.length}
                  roomLabel={roomSpec.name}
                  dimensionsLabel={`${roomSpec.sizeSqm} m²`}
                  floorRangeLabel={`F${roomSpec.floorRange.min}–${roomSpec.floorRange.max}`}
                  hasError={Boolean(failedImages[activePhoto.src])}
                  isLoaded={Boolean(loadedImages[activePhoto.src])}
                  onImageError={handleImageError}
                  onImageLoad={handleImageLoad}
                  accent={roomAccent}
                />

                <button
                  type="button"
                  onClick={() => setActiveGalleryIndex(safeGalleryIndex - 1)}
                  aria-label="Previous photo"
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-40 inline-flex h-10 w-10 items-center justify-center rounded-full bg-obsidian/80 backdrop-blur-md border border-glass-border text-ink-primary hover:border-glass-border-amber transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveGalleryIndex(safeGalleryIndex + 1)}
                  aria-label="Next photo"
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-40 inline-flex h-10 w-10 items-center justify-center rounded-full bg-obsidian/80 backdrop-blur-md border border-glass-border text-ink-primary hover:border-glass-border-amber transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* ARCHITECTURAL DEMO RESERVATION CONFIRMATION MODAL                 */}
      {/* ================================================================= */}
      <AnimatePresence>
        {bookingConfirmed && (
          <motion.div
            key="demo-reservation-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Demo reservation confirmation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={resetBooking}
            className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/85 backdrop-blur-xl p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-panel border border-glass-border-amber bg-obsidian-elevated p-6 shadow-panel space-y-5"
            >
              <div className="flex items-start justify-between gap-3 border-b border-glass-border pb-4">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-glass-border-teal bg-novotel-teal-deep text-amber-glow">
                    <CheckCircle2 className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-novotel-teal-light tabular-nums">
                      Ref {reservationRef}
                    </p>
                    <h3 className="font-display text-2xl font-medium text-ink-primary leading-tight">
                      Reservation Reserved
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={resetBooking}
                  aria-label="Close confirmation modal"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-glass-border text-ink-secondary hover:text-ink-primary cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-architectural border border-glass-border bg-obsidian p-3">
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-ink-subtle">
                    Suite
                  </span>
                  <span className="mt-1 block font-medium text-ink-primary">
                    {roomSpec.name}
                  </span>
                  <span className="block font-mono text-[10px] text-ink-secondary tabular-nums">
                    {roomSpec.sizeSqm} m² · Floor {targetPreviewFloor}
                  </span>
                </div>

                <div className="rounded-architectural border border-glass-border bg-obsidian p-3">
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-ink-subtle">
                    Stay
                  </span>
                  <span className="mt-1 block font-mono text-ink-primary tabular-nums">
                    {nights} {nights === 1 ? 'Night' : 'Nights'} · {clampedGuests}{' '}
                    {clampedGuests === 1 ? 'Guest' : 'Guests'}
                  </span>
                  <span className="block font-mono text-[10px] text-ink-secondary tabular-nums">
                    {bookingDraft.checkIn} → {bookingDraft.checkOut}
                  </span>
                </div>

                <div className="col-span-2 flex items-center justify-between rounded-architectural border border-glass-border bg-obsidian p-3">
                  <div className="flex items-center gap-2 text-ink-secondary">
                    <Building2 className="h-4 w-4 text-novotel-teal-light shrink-0" />
                    <span>
                      {bookingDraft.breakfastIncluded
                        ? 'Breakfast Buffet + Floor 31 Wellness'
                        : 'Room Only + Floor 31 Wellness'}
                    </span>
                  </div>
                  <span className="font-mono text-base font-semibold text-amber-glow tabular-nums">
                    {formatPrice(totalPLN, currency)}
                  </span>
                </div>
              </div>

              <p className="font-mono text-[10px] text-ink-subtle text-center">
                Architectural demo reservation · {HOTEL_META.address} · No payment processed
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    resetBooking();
                    handlePreviewWindowView(targetPreviewFloor);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-architectural border border-glass-border-teal bg-novotel-teal/35 hover:bg-novotel-teal/55 px-3 py-2.5 text-xs font-medium whitespace-nowrap text-ink-primary transition-colors cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5 text-amber-glow" />
                  <span>Window View</span>
                </button>
                <button
                  type="button"
                  onClick={resetBooking}
                  className="rounded-architectural bg-amber-glow hover:bg-amber-glow-hover px-3 py-2.5 text-xs font-semibold text-obsidian transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export default RoomDrawer;
