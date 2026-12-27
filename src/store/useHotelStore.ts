import { create } from 'zustand';
import {
  HOTEL_META,
  ROOMS,
  STORY_CHAPTERS,
  getChapterForProgress,
  getFloorBandForFloor,
  type Currency,
  type FloorBandId,
  type LandmarkId,
  type RoomCategoryId,
} from '../data/hotelData';
import type { ChapterIndex } from '../data/sceneCoords';

/**
 * Novotel Warszawa Centrum — Authoritative Zustand State Contract
 *
 * Strictly enforces novotel-standards.md Rule 1:
 * - `cameraMode` ('story' | 'orbit' | 'floor-preview'), `timeOfDay` (0–1),
 *   `hoveredFloorBand`, and `drawerOpen` live exclusively in this store.
 * - Story scroll progression (`storyProgress` / `activeChapter`) MUST be driven
 *   by native DOM scroll listeners or chapter buttons — NEVER `@react-three/drei`'s `<ScrollControls>`.
 */

export type CameraMode = 'story' | 'orbit' | 'floor-preview';

export type DrawerTab = 'overview' | 'rooms' | 'floor-view' | 'wellness' | 'booking';

export type TimePreset = 'sunset' | 'blue-hour' | 'twilight' | 'midnight';

export type QualityTier = 'high' | 'medium' | 'low';

export interface BookingDraft {
  roomCategory: RoomCategoryId;
  preferredFloor: number;
  /** ISO date string YYYY-MM-DD */
  checkIn: string;
  /** ISO date string YYYY-MM-DD */
  checkOut: string;
  guests: number;
  breakfastIncluded: boolean;
}

export interface HotelStoreState {
  // Core Phase 1 Contract Fields
  cameraMode: CameraMode;
  activeChapter: ChapterIndex;
  /** Continuous Sunset-to-Midnight scrubber [0..1]: 0.0 = Sunset, 0.5 = Blue Hour, 0.85 = Late Twilight (default), 1.0 = Midnight */
  timeOfDay: number;
  selectedRoom: RoomCategoryId;
  hoveredFloorBand: FloorBandId | null;
  /** Active preview floor clamped to Floors 4–31; default `26` */
  previewFloor: number;
  drawerOpen: boolean;
  activeLandmark: LandmarkId | null;
  currency: Currency;

  // Supporting Camera, Scroll & UI State (never uses <ScrollControls>)
  previousCameraMode: CameraMode;
  storyProgress: number;
  cameraTransitioning: boolean;
  isTimeAnimating: boolean;
  drawerTab: DrawerTab;
  activeGalleryIndex: number;
  bookingDraft: BookingDraft;
  bookingConfirmed: boolean;

  // Scene Readiness & Diagnostics
  sceneReady: boolean;
  qualityTier: QualityTier;
  webglError: string | null;
}

export interface HotelStoreActions {
  // Core Contract Actions
  setCameraMode: (mode: CameraMode) => void;
  setActiveChapter: (chapter: ChapterIndex, switchToStory?: boolean) => void;
  setStoryProgress: (progress: number) => void;
  setTimeOfDay: (value: number) => void;
  setTimePreset: (preset: TimePreset) => void;
  toggleTimeAnimating: () => void;
  setSelectedRoom: (room: RoomCategoryId) => void;
  setHoveredFloorBand: (band: FloorBandId | null) => void;
  setPreviewFloor: (floor: number) => void;
  enterFloorPreview: (floor?: number) => void;
  exitFloorPreview: () => void;
  setDrawerOpen: (open: boolean, tab?: DrawerTab) => void;
  toggleDrawer: () => void;
  setDrawerTab: (tab: DrawerTab) => void;
  setActiveLandmark: (landmark: LandmarkId | null) => void;
  setCurrency: (currency: Currency) => void;
  toggleCurrency: () => void;

  // Gallery, Booking & Lifecycle Actions
  setActiveGalleryIndex: (index: number) => void;
  updateBookingDraft: (patch: Partial<BookingDraft>) => void;
  confirmBooking: () => void;
  resetBooking: () => void;
  setCameraTransitioning: (transitioning: boolean) => void;
  setSceneReady: (ready: boolean) => void;
  setQualityTier: (tier: QualityTier) => void;
  setWebglError: (error: string | null) => void;
  resetExperience: () => void;
}

export type HotelStore = HotelStoreState & HotelStoreActions;

export const TIME_PRESETS: Record<TimePreset, number> = {
  sunset: 0.0,
  'blue-hour': 0.5,
  twilight: 0.85,
  midnight: 1.0,
} as const;

export const BREAKFAST_SUPPLEMENT_PLN = 85 as const;

export function clampTimeOfDay(value: number): number {
  if (!Number.isFinite(value)) return TIME_PRESETS.twilight;
  return Math.max(0, Math.min(1, value));
}

export function clampGuestFloor(floor: number): number {
  if (!Number.isFinite(floor)) return 26;
  return Math.max(
    HOTEL_META.guestFloorMin,
    Math.min(HOTEL_META.guestFloorMax, Math.round(floor)),
  );
}

/**
 * Pure lighting selector returning [0..1] along the Sunset (0.0) -> Blue Hour (0.5)
 * -> Midnight (1.0) continuum. Drives warm interior window emissives & night starfield.
 */
export function selectNightFactor(timeOfDay: number): number {
  const t = clampTimeOfDay(timeOfDay);
  const smooth = t * t * (3 - 2 * t);
  return Number(Math.max(0, Math.min(1, smooth)).toFixed(4));
}

/**
 * Pure selector computing the nightly rate in PLN from the active booking draft.
 */
export function selectEstimatedNightlyRatePLN(state: HotelStoreState): number {
  const baseRate = ROOMS[state.bookingDraft.roomCategory].pricePLN;
  const breakfast = state.bookingDraft.breakfastIncluded
    ? BREAKFAST_SUPPLEMENT_PLN * Math.max(1, state.bookingDraft.guests)
    : 0;
  return baseRate + breakfast;
}

const DEFAULT_BOOKING_DRAFT: BookingDraft = {
  roomCategory: 'superior',
  preferredFloor: 26,
  checkIn: '2026-12-18',
  checkOut: '2026-12-20',
  guests: 2,
  breakfastIncluded: true,
};

export const INITIAL_HOTEL_STATE: HotelStoreState = {
  cameraMode: 'story',
  activeChapter: 0,
  timeOfDay: 0.85,
  selectedRoom: 'superior',
  hoveredFloorBand: null,
  previewFloor: 26,
  drawerOpen: false,
  activeLandmark: null,
  currency: 'PLN',

  previousCameraMode: 'story',
  storyProgress: 0,
  cameraTransitioning: false,
  isTimeAnimating: false,
  drawerTab: 'rooms',
  activeGalleryIndex: 0,
  bookingDraft: { ...DEFAULT_BOOKING_DRAFT },
  bookingConfirmed: false,

  sceneReady: false,
  qualityTier: 'high',
  webglError: null,
};

function clampChapter(chapter: number): ChapterIndex {
  const rounded = Math.round(chapter);
  if (rounded <= 0) return 0;
  if (rounded === 1) return 1;
  if (rounded === 2) return 2;
  return 3;
}

export const useHotelStore = create<HotelStore>((set) => ({
  ...INITIAL_HOTEL_STATE,

  setCameraMode: (mode) =>
    set((state) => ({
      previousCameraMode:
        state.cameraMode !== mode ? state.cameraMode : state.previousCameraMode,
      cameraMode: mode,
      cameraTransitioning: state.cameraMode !== mode,
    })),

  setActiveChapter: (chapter, switchToStory = true) =>
    set((state) => {
      const nextChapter = clampChapter(chapter);
      const spec = STORY_CHAPTERS[nextChapter];
      const midpointProgress = Number(
        ((spec.scrollRange[0] + spec.scrollRange[1]) / 2).toFixed(4),
      );
      return {
        activeChapter: nextChapter,
        storyProgress: midpointProgress,
        activeLandmark: spec.focusLandmark,
        ...(switchToStory
          ? {
              previousCameraMode:
                state.cameraMode !== 'story'
                  ? state.cameraMode
                  : state.previousCameraMode,
              cameraMode: 'story' as const,
              cameraTransitioning: true,
            }
          : {}),
      };
    }),

  setStoryProgress: (progress) =>
    set(() => {
      const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
      const spec = getChapterForProgress(clamped);
      return {
        storyProgress: clamped,
        activeChapter: spec.chapter,
      };
    }),

  setTimeOfDay: (value) =>
    set({
      timeOfDay: clampTimeOfDay(value),
    }),

  setTimePreset: (preset) =>
    set({
      timeOfDay: TIME_PRESETS[preset],
      isTimeAnimating: false,
    }),

  toggleTimeAnimating: () =>
    set((state) => ({ isTimeAnimating: !state.isTimeAnimating })),

  setSelectedRoom: (room) =>
    set((state) => {
      const spec = ROOMS[room];
      const nextFloor = Math.max(
        spec.floorRange.min,
        Math.min(spec.floorRange.max, state.previewFloor),
      );
      return {
        selectedRoom: room,
        activeGalleryIndex: 0,
        previewFloor: nextFloor,
        bookingDraft: {
          ...state.bookingDraft,
          roomCategory: room,
          preferredFloor: nextFloor,
        },
      };
    }),

  setHoveredFloorBand: (band) => set({ hoveredFloorBand: band }),

  setPreviewFloor: (floor) =>
    set((state) => {
      const clampedFloor = clampGuestFloor(floor);
      const band = getFloorBandForFloor(clampedFloor);
      const nextRoom = band.primaryRoomCategory ?? state.selectedRoom;
      return {
        previewFloor: clampedFloor,
        selectedRoom: nextRoom,
        activeGalleryIndex:
          nextRoom !== state.selectedRoom ? 0 : state.activeGalleryIndex,
        bookingDraft: {
          ...state.bookingDraft,
          preferredFloor: clampedFloor,
          roomCategory: nextRoom,
        },
      };
    }),

  enterFloorPreview: (floor) =>
    set((state) => {
      const targetFloor =
        floor !== undefined ? clampGuestFloor(floor) : state.previewFloor;
      const band = getFloorBandForFloor(targetFloor);
      const nextRoom = band.primaryRoomCategory ?? state.selectedRoom;
      return {
        previousCameraMode:
          state.cameraMode !== 'floor-preview'
            ? state.cameraMode
            : state.previousCameraMode,
        cameraMode: 'floor-preview',
        cameraTransitioning: true,
        previewFloor: targetFloor,
        selectedRoom: nextRoom,
        bookingDraft: {
          ...state.bookingDraft,
          preferredFloor: targetFloor,
          roomCategory: nextRoom,
        },
      };
    }),

  exitFloorPreview: () =>
    set((state) => ({
      cameraMode:
        state.previousCameraMode === 'floor-preview'
          ? 'orbit'
          : state.previousCameraMode,
      cameraTransitioning: true,
    })),

  setDrawerOpen: (open, tab) =>
    set((state) => ({
      drawerOpen: open,
      drawerTab: tab ?? state.drawerTab,
    })),

  toggleDrawer: () => set((state) => ({ drawerOpen: !state.drawerOpen })),

  setDrawerTab: (tab) => set({ drawerTab: tab, drawerOpen: true }),

  setActiveLandmark: (landmark) => set({ activeLandmark: landmark }),

  setCurrency: (currency) => set({ currency }),

  toggleCurrency: () =>
    set((state) => ({ currency: state.currency === 'PLN' ? 'EUR' : 'PLN' })),

  setActiveGalleryIndex: (index) =>
    set((state) => {
      const count = ROOMS[state.selectedRoom].photos.length;
      if (count === 0) return { activeGalleryIndex: 0 };
      const wrapped = ((Math.trunc(index) % count) + count) % count;
      return { activeGalleryIndex: wrapped };
    }),

  updateBookingDraft: (patch) =>
    set((state) => {
      const nextRoom = patch.roomCategory ?? state.bookingDraft.roomCategory;
      const roomSpec = ROOMS[nextRoom];
      const rawFloor = patch.preferredFloor ?? state.bookingDraft.preferredFloor;
      const clampedFloor = Math.max(
        roomSpec.floorRange.min,
        Math.min(roomSpec.floorRange.max, clampGuestFloor(rawFloor)),
      );
      const nextGuests = Math.max(
        1,
        Math.min(
          roomSpec.maxGuests,
          Math.round(patch.guests ?? state.bookingDraft.guests),
        ),
      );

      return {
        selectedRoom: nextRoom,
        previewFloor: clampedFloor,
        bookingConfirmed: false,
        bookingDraft: {
          ...state.bookingDraft,
          ...patch,
          roomCategory: nextRoom,
          preferredFloor: clampedFloor,
          guests: nextGuests,
        },
      };
    }),

  confirmBooking: () => set({ bookingConfirmed: true }),

  resetBooking: () =>
    set({
      bookingDraft: { ...DEFAULT_BOOKING_DRAFT },
      bookingConfirmed: false,
    }),

  setCameraTransitioning: (transitioning) =>
    set({ cameraTransitioning: transitioning }),

  setSceneReady: (ready) => set({ sceneReady: ready }),

  setQualityTier: (tier) => set({ qualityTier: tier }),

  setWebglError: (error) => set({ webglError: error }),

  resetExperience: () =>
    set((state) => ({
      ...INITIAL_HOTEL_STATE,
      bookingDraft: { ...DEFAULT_BOOKING_DRAFT },
      sceneReady: state.sceneReady,
      qualityTier: state.qualityTier,
    })),
}));
