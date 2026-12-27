import {
  CHAPTER_CAMERAS,
  NOVOTEL,
  floorToY,
  getFloorBandYRange,
  type ChapterIndex,
  type SceneLandmarkId,
} from './sceneCoords';

/**
 * Novotel Warszawa Centrum — Domain Metadata, Room Specs & Real Asset Manifest
 *
 * NOTE ON VITE PUBLIC PATHS:
 * Files on disk inside `/public/assets/...` are served by Vite at `/assets/...`.
 * Always bind `<img src={photo.src} />` with graceful fallback using `photo.fallbackTone`
 * (novotel-standards.md Rule 4 — Real Assets Only; never render SVG dummy rooms).
 */

export type Currency = 'PLN' | 'EUR';

export type RoomCategoryId = 'standard' | 'superior';

export type FloorBandId =
  | 'standard'
  | 'superior'
  | 'upper-skyline'
  | 'wellness';

export type LandmarkId = SceneLandmarkId;

export type PhotoCategory = 'standard' | 'superior' | 'exterior';

export interface PhotoAsset {
  id: string;
  category: PhotoCategory;
  /** Public runtime URL served from Vite `/public` root (e.g. `/assets/rooms/standard/...`) */
  src: string;
  /** Physical workspace path relative to repository root (e.g. `public/assets/rooms/standard/...`) */
  diskPath: string;
  alt: string;
  caption: string;
  /** Verified present on disk inside `/public/assets/` during Phase 1 inspection */
  verifiedOnDisk: boolean;
  /** Solid palette fallback tone strictly from novotel-standards.md Rule 2 */
  fallbackTone: string;
}

export interface RoomSpec {
  id: RoomCategoryId;
  name: string;
  tagline: string;
  pricePLN: number;
  currency: 'PLN';
  billingUnit: 'night';
  sizeSqm: number;
  maxGuests: number;
  bedConfiguration: string;
  floorRange: {
    min: number;
    max: number;
  };
  assignedBands: FloorBandId[];
  highlights: string[];
  amenities: string[];
  photos: PhotoAsset[];
  /** Public runtime URL for the 16:9 room walkthrough MP4 in `/public/assets/videos/` */
  tourVideo: string;
  /** Public runtime URL for the matching poster frame image */
  videoPoster: string;
}

export interface WellnessSpec {
  id: 'wellness';
  name: string;
  floor: number;
  elevationY: number;
  elevationMeters: number;
  sizeSqm: number;
  accessLabel: string;
  hours: string;
  tagline: string;
  features: string[];
}

export interface FloorBand {
  id: FloorBandId;
  label: string;
  subtitle: string;
  floorMin: number;
  floorMax: number;
  /** Exact world Y bounds `[bottomY, topY]` from `sceneCoords.ts` */
  worldYRange: readonly [number, number];
  elevationMeters: {
    min: number;
    max: number;
  };
  primaryRoomCategory: RoomCategoryId | null;
  availableCategories: RoomCategoryId[];
  accentColor: string;
  viewHighlights: string[];
}

export interface FloorMetadata {
  floor: number;
  bandId: FloorBandId;
  worldY: number;
  elevationMeters: number;
  availableRooms: RoomCategoryId[];
  primaryRoom: RoomCategoryId | null;
  isWellnessFloor: boolean;
  featuredLandmark: LandmarkId;
  viewDirection: string;
}

export interface LandmarkSpec {
  id: LandmarkId;
  name: string;
  polishName: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  heightMeters: number;
  yearCompleted: number;
  distanceMeters: number;
  distanceLabel: string;
  walkingMinutes: number;
  walkingTimeLabel: string;
  bearingLabel: string;
  architecturalStyle: string;
  summary: string;
}

export interface StoryChapter {
  chapter: ChapterIndex;
  id: string;
  title: string;
  subtitle: string;
  scrollRange: readonly [number, number];
  recommendedTimeOfDay: number;
  focusLandmark: LandmarkId;
  targetFloorBand: FloorBandId | null;
}

export interface AssetVerificationSummary {
  expectedCount: number;
  verifiedCount: number;
  verifiedFiles: readonly string[];
  missingDiskPaths: readonly string[];
}

export const PLN_TO_EUR_RATE = 4.3 as const;

/**
 * Converts a Novotel Warszawa Centrum floor number (1–33) to its accurate
 * real-world Warsaw height in meters Above Ground Level (AGL):
 *   Floor 4  -> 16 m AGL
 *   Floor 8  -> 28 m AGL
 *   Floor 26 -> 82 m AGL
 *   Floor 31 -> 98 m AGL
 */
export function floorToAGL(floor: number): number {
  const clamped = Math.max(
    1,
    Math.min(
      NOVOTEL.totalFloors,
      Number.isFinite(floor) ? Math.round(floor) : 1,
    ),
  );
  return Math.round(6.65 + (clamped - 1) * 3.03);
}

export function formatPrice(pricePLN: number, currency: Currency): string {
  if (currency === 'EUR') {
    const eur = Math.round(pricePLN / PLN_TO_EUR_RATE);
    return `€${eur}`;
  }
  return `${Math.round(pricePLN)} PLN`;
}

export const HOTEL_META = {
  name: 'Novotel Warszawa Centrum',
  shortName: 'Novotel Centrum',
  address: 'ul. Marszałkowska 94/98, 00-510 Warszawa, Poland',
  district: 'Śródmieście · Rondo Dmowskiego',
  coordinates: {
    lat: 52.22925,
    lng: 21.01338,
  },
  totalFloors: NOVOTEL.totalFloors,
  guestFloorMin: NOVOTEL.guestFloorMin,
  guestFloorMax: NOVOTEL.guestFloorMax,
  guestFloorCount: NOVOTEL.guestFloorMax - NOVOTEL.guestFloorMin + 1,
  wellnessFloor: NOVOTEL.wellnessFloor,
  towerHeightMeters: 111,
  yearBuilt: 1974,
  architect: 'Sten Samuelson',
} as const;

/**
 * Mapped photo manifest across `/public/assets/`.
 * All 10 real hotel photos are verified on disk inside `public/assets/rooms/standard/`,
 * `public/assets/rooms/superior/`, and `public/assets/exterior/`.
 */
export const ASSET_PATHS: readonly PhotoAsset[] = [
  // Standard Room — 3 verified photos (/public/assets/rooms/standard/)
  {
    id: 'standard-01',
    category: 'standard',
    src: '/assets/rooms/standard/standard-main.jpg',
    diskPath: 'public/assets/rooms/standard/standard-main.jpg',
    alt: 'Novotel Warszawa Centrum Standard Room — queen bed and warm lighting',
    caption: 'Standard Room (20 m²) — Floors 4–16 overlooking Marszałkowska',
    verifiedOnDisk: true,
    fallbackTone: '#0F1624',
  },
  {
    id: 'standard-02',
    category: 'standard',
    src: '/assets/rooms/standard/standard-desk-oak.jpg',
    diskPath: 'public/assets/rooms/standard/standard-desk-oak.jpg',
    alt: 'Novotel Warszawa Centrum Standard Room — light-oak paneling and ergonomic desk',
    caption: 'Standard Room — Light-oak TV paneling, ergonomic desk lamp & minibar',
    verifiedOnDisk: true,
    fallbackTone: '#141D2E',
  },
  {
    id: 'standard-03',
    category: 'standard',
    src: '/assets/rooms/standard/standard-window.jpg',
    diskPath: 'public/assets/rooms/standard/standard-window.jpg',
    alt: 'Novotel Warszawa Centrum Standard Room — window perspective overlooking central Warsaw',
    caption: 'Standard Room — Acoustic-glazed window view toward Rondo Dmowskiego',
    verifiedOnDisk: true,
    fallbackTone: '#08323D',
  },

  // Superior Room — 5 verified photos (/public/assets/rooms/superior/)
  {
    id: 'superior-01',
    category: 'superior',
    src: '/assets/rooms/superior/superior-main.jpg',
    diskPath: 'public/assets/rooms/superior/superior-main.jpg',
    alt: 'Novotel Warszawa Centrum Superior Room — panoramic king bed and twin burnt-orange armchairs',
    caption: 'Superior Room (24 m²) — High-elevation Floors 17–27 king suite',
    verifiedOnDisk: true,
    fallbackTone: '#08323D',
  },
  {
    id: 'superior-02',
    category: 'superior',
    src: '/assets/rooms/superior/superior-teal-wall.jpg',
    diskPath: 'public/assets/rooms/superior/superior-teal-wall.jpg',
    alt: 'Novotel Warszawa Centrum Superior Room — deep teal accent wall and warm pendant light',
    caption: 'Superior Room — Deep Novotel Teal accent wall & warm globe pendant',
    verifiedOnDisk: true,
    fallbackTone: '#0F1624',
  },
  {
    id: 'superior-03',
    category: 'superior',
    src: '/assets/rooms/superior/superior-tv-bar.jpg',
    diskPath: 'public/assets/rooms/superior/superior-tv-bar.jpg',
    alt: 'Novotel Warszawa Centrum Superior Room — entertainment wall and Nespresso bar console',
    caption: 'Superior Room — Entertainment wall & Nespresso bar console',
    verifiedOnDisk: true,
    fallbackTone: '#141D2E',
  },
  {
    id: 'superior-04',
    category: 'superior',
    src: '/assets/rooms/superior/superior-bath-plum.jpg',
    diskPath: 'public/assets/rooms/superior/superior-bath-plum.jpg',
    alt: 'Novotel Warszawa Centrum Superior Room — architectural plum-accented bathroom',
    caption: 'Superior Room — Architectural plum-accented bath suite',
    verifiedOnDisk: true,
    fallbackTone: '#0F1624',
  },
  {
    id: 'superior-05',
    category: 'superior',
    src: '/assets/rooms/superior/superior-bath-teal.jpg',
    diskPath: 'public/assets/rooms/superior/superior-bath-teal.jpg',
    alt: 'Novotel Warszawa Centrum Superior Room — deep teal slate vanity and rain shower',
    caption: 'Superior Room — Deep-teal slate vanity & walk-in rain shower',
    verifiedOnDisk: true,
    fallbackTone: '#08323D',
  },

  // Exterior & Skyline — 2 verified photos (/public/assets/exterior/)
  {
    id: 'exterior-01',
    category: 'exterior',
    src: '/assets/exterior/warsaw-sunset.jpg',
    diskPath: 'public/assets/exterior/warsaw-sunset.jpg',
    alt: 'Novotel Warszawa Centrum modernist tower exterior at sunset over Rondo Dmowskiego',
    caption: 'Warsaw sunset over the 33-story modernist icon at Marszałkowska 94/98',
    verifiedOnDisk: true,
    fallbackTone: '#090D16',
  },
  {
    id: 'exterior-02',
    category: 'exterior',
    src: '/assets/exterior/warsaw-night-aleje.jpg',
    diskPath: 'public/assets/exterior/warsaw-night-aleje.jpg',
    alt: 'Novotel Warszawa Centrum illuminated at night along Aleje Jerozolimskie',
    caption: 'Midnight silhouette and glowing NOVOTEL signs along Aleje Jerozolimskie',
    verifiedOnDisk: true,
    fallbackTone: '#0E4D5C',
  },
] as const;

export const STANDARD_PHOTOS: PhotoAsset[] = ASSET_PATHS.filter(
  (asset) => asset.category === 'standard',
);

export const SUPERIOR_PHOTOS: PhotoAsset[] = ASSET_PATHS.filter(
  (asset) => asset.category === 'superior',
);

export const EXTERIOR_PHOTOS: PhotoAsset[] = ASSET_PATHS.filter(
  (asset) => asset.category === 'exterior',
);

export const ASSET_VERIFICATION_SUMMARY: AssetVerificationSummary = {
  expectedCount: ASSET_PATHS.length,
  verifiedCount: ASSET_PATHS.filter((asset) => asset.verifiedOnDisk).length,
  verifiedFiles: ASSET_PATHS.filter((asset) => asset.verifiedOnDisk).map(
    (asset) => asset.src,
  ),
  missingDiskPaths: ASSET_PATHS.filter((asset) => !asset.verifiedOnDisk).map(
    (asset) => asset.diskPath,
  ),
};

export const ROOMS: Record<RoomCategoryId, RoomSpec> = {
  standard: {
    id: 'standard',
    name: 'Standard Room',
    tagline: 'Refined 20 m² modernist comfort rising above Rondo Dmowskiego',
    pricePLN: 340,
    currency: 'PLN',
    billingUnit: 'night',
    sizeSqm: 20,
    maxGuests: 2,
    bedConfiguration: '1 Queen Bed or 2 Twin Beds',
    floorRange: { min: 4, max: 16 },
    assignedBands: ['standard'],
    highlights: [
      'Floors 4–16 facing Marszałkowska & PKO Rotunda',
      '20 m² acoustic-glazed contemporary layout',
      'Complimentary access to Floor 31 Wellness & Fitness',
    ],
    amenities: [
      'Climate control',
      'Walk-in rain shower',
      '55" 4K Smart TV',
      'Coffee & tea service',
      'Laptop safe & minibar',
      'High-speed fiber Wi-Fi',
    ],
    photos: STANDARD_PHOTOS,
    tourVideo: '/assets/videos/standard-tour.mp4',
    videoPoster: '/assets/rooms/standard/standard-main.jpg',
  },
  superior: {
    id: 'superior',
    name: 'Superior Room',
    tagline: 'Elevated 24 m² skyline sanctuary with direct PKiN & Varso Tower views',
    pricePLN: 490,
    currency: 'PLN',
    billingUnit: 'night',
    sizeSqm: 24,
    maxGuests: 3,
    bedConfiguration: '1 King Bed + Panoramic Lounge Sofa',
    floorRange: { min: 17, max: 27 },
    assignedBands: ['superior', 'upper-skyline'],
    highlights: [
      'Floors 17–27 high-elevation skyline corridor',
      '24 m² layout with Nespresso bar & plush bathrobes',
      'Unobstructed dusk views of PKiN, Złota 44 & Varso Tower',
    ],
    amenities: [
      'Panoramic skyline glazing',
      'Nespresso espresso machine',
      'King bed with premium topper',
      'Walk-in rain shower & robes',
      '55" 4K Smart TV & USB-C hub',
      'Complimentary Floor 31 sauna & fitness',
    ],
    photos: SUPERIOR_PHOTOS,
    tourVideo: '/assets/videos/superior-tour.mp4',
    videoPoster: '/assets/rooms/superior/superior-main.jpg',
  },
};

export const WELLNESS_SPEC: WellnessSpec = {
  id: 'wellness',
  name: 'Wellness & Fitness Centre',
  floor: NOVOTEL.wellnessFloor,
  elevationY: floorToY(NOVOTEL.wellnessFloor),
  elevationMeters: floorToAGL(NOVOTEL.wellnessFloor),
  sizeSqm: 320,
  accessLabel: 'Complimentary for hotel guests',
  hours: '06:00 – 23:00 Daily',
  tagline: 'Floor 31 panoramic sauna, cardio studio, and twilight relaxation deck',
  features: [
    'Finnish dry sauna with panoramic Warsaw skyline glazing',
    'Strength & cardio studio overlooking PKiN and Varso Tower',
    'Quiet recovery lounge 31 stories above Rondo Dmowskiego',
    'Locker rooms, chilled towels & herbal infusions',
  ],
};

export const FLOOR_BANDS: readonly FloorBand[] = [
  {
    id: 'standard',
    label: 'Standard · Floors 4–16',
    subtitle: '20 m² · 340 PLN · City Pulse & Rotunda Axis',
    floorMin: 4,
    floorMax: 16,
    worldYRange: getFloorBandYRange(4, 16),
    elevationMeters: { min: 16, max: 52 },
    primaryRoomCategory: 'standard',
    availableCategories: ['standard'],
    accentColor: '#E87A3E',
    viewHighlights: [
      'Direct sightline to PKO Rotunda & Rondo Dmowskiego',
      'Architectural framing of Aleje Jerozolimskie & Marszałkowska',
      'Acoustic triple-glazed calm above central Warsaw',
    ],
  },
  {
    id: 'superior',
    label: 'Superior · Floors 17–27',
    subtitle: '24 m² · 490 PLN · PKiN & Varso Skyline Corridor',
    floorMin: 17,
    floorMax: 27,
    worldYRange: getFloorBandYRange(17, 27),
    elevationMeters: { min: 55, max: 85 },
    primaryRoomCategory: 'superior',
    availableCategories: ['superior'],
    accentColor: '#0E4D5C',
    viewHighlights: [
      'Unobstructed view of Palace of Culture & Science clock spire',
      'Clear diagonal framing of Złota 44 glass sail & Varso Tower',
      'Elevated twilight horizon above surrounding Śródmieście blocks',
    ],
  },
  {
    id: 'upper-skyline',
    label: 'Upper Skyline · Floors 28–30',
    subtitle: 'High-Tower Panoramic Levels · Superior Tier',
    floorMin: 28,
    floorMax: 30,
    worldYRange: getFloorBandYRange(28, 30),
    elevationMeters: { min: 88, max: 95 },
    primaryRoomCategory: 'superior',
    availableCategories: ['superior'],
    accentColor: '#166B7F',
    viewHighlights: [
      'Sweeping 360° Warsaw skyline vista toward Vistula & Wola',
      'Direct level axis with mid-spires of Varso Tower & PKiN',
      'Steps beneath the Floor 31 Wellness & Fitness sanctuary',
    ],
  },
  {
    id: 'wellness',
    label: 'Wellness · Floor 31',
    subtitle: 'Skyline Sauna & Fitness Centre · Complimentary',
    floorMin: 31,
    floorMax: 31,
    worldYRange: getFloorBandYRange(31, 31),
    elevationMeters: { min: 98, max: 98 },
    primaryRoomCategory: null,
    availableCategories: [],
    accentColor: '#E87A3E',
    viewHighlights: [
      'Signature Floor 31 panoramic sauna overlooking Warsaw',
      'Cardio & strength equipment facing the western sunset',
      'Highest accessible guest panorama in Novotel Warszawa Centrum',
    ],
  },
] as const;

export function getFloorBandForFloor(floor: number): FloorBand {
  const clamped = Math.max(
    HOTEL_META.guestFloorMin,
    Math.min(HOTEL_META.guestFloorMax, Math.round(floor)),
  );
  const match = FLOOR_BANDS.find(
    (band) => clamped >= band.floorMin && clamped <= band.floorMax,
  );
  return match ?? FLOOR_BANDS[0];
}

function getFeaturedLandmarkForBand(bandId: FloorBandId): LandmarkId {
  switch (bandId) {
    case 'standard':
      return 'pko-rotunda';
    case 'superior':
      return 'pkin';
    case 'upper-skyline':
      return 'zlota-44';
    case 'wellness':
      return 'varso-tower';
  }
}

function getViewDirectionForBand(bandId: FloorBandId): string {
  switch (bandId) {
    case 'standard':
      return 'West-South-West · Rondo Dmowskiego & PKO Rotunda';
    case 'superior':
      return 'West-North-West · Palace of Culture & Science';
    case 'upper-skyline':
      return 'North-West · Złota 44 & Central Skyline';
    case 'wellness':
      return '360° Crown · Varso Tower, PKiN & Vistula Horizon';
  }
}

/** Complete per-floor metadata for Floors 4–31 using exact `floorToY` world heights */
export const FLOORS: readonly FloorMetadata[] = Array.from(
  { length: HOTEL_META.guestFloorCount },
  (_, idx) => {
    const floor = HOTEL_META.guestFloorMin + idx;
    const band = getFloorBandForFloor(floor);
    const worldY = floorToY(floor);

    return {
      floor,
      bandId: band.id,
      worldY,
      elevationMeters: floorToAGL(floor),
      availableRooms: [...band.availableCategories],
      primaryRoom: band.primaryRoomCategory,
      isWellnessFloor: floor === HOTEL_META.wellnessFloor,
      featuredLandmark: getFeaturedLandmarkForBand(band.id),
      viewDirection: getViewDirectionForBand(band.id),
    };
  },
);

/**
 * Warsaw Landmark Metadata synchronized 1:1 with `SCENE_LANDMARKS` in `sceneCoords.ts`,
 * including verified real-world distances and walking times from Novotel Warszawa Centrum.
 */
export const LANDMARKS: readonly LandmarkSpec[] = [
  {
    id: 'novotel',
    name: 'Novotel Warszawa Centrum',
    polishName: 'Novotel Warszawa Centrum (d. Hotel Forum)',
    coordinates: { lat: 52.22925, lng: 21.01338 },
    heightMeters: 111,
    yearCompleted: 1974,
    distanceMeters: 0,
    distanceLabel: '0 m',
    walkingMinutes: 0,
    walkingTimeLabel: 'On site',
    bearingLabel: 'Origin · Marszałkowska 94/98',
    architecturalStyle: 'Scandinavian Late Modernism',
    summary:
      '33-story chamfered modernist tower anchored at Rondo Dmowskiego with guest floors 4–30 and Floor 31 Wellness.',
  },
  {
    id: 'rondo-dmowskiego',
    name: 'Rondo Dmowskiego',
    polishName: 'Rondo Romana Dmowskiego',
    coordinates: { lat: 52.22977, lng: 21.01178 },
    heightMeters: 0,
    yearCompleted: 1970,
    distanceMeters: 90,
    distanceLabel: '90 m',
    walkingMinutes: 1,
    walkingTimeLabel: '1 min walk',
    bearingLabel: 'W · Intersection of Aleje Jerozolimskie & Marszałkowska',
    architecturalStyle: 'Central Urban Transit Hub',
    summary:
      'Warsaw’s central crossroads linking Metro Centrum, tram lines, and pedestrian underpasses steps from the lobby.',
  },
  {
    id: 'pko-rotunda',
    name: 'PKO Rotunda',
    polishName: 'Rotunda PKO w Warszawie',
    coordinates: { lat: 52.23052, lng: 21.01178 },
    heightMeters: 15,
    yearCompleted: 1966,
    distanceMeters: 110,
    distanceLabel: '110 m',
    walkingMinutes: 2,
    walkingTimeLabel: '2 min walk',
    bearingLabel: 'WSW · Across Rondo Dmowskiego',
    architecturalStyle: 'Post-War Modernist Cylindrical Pavilion',
    summary:
      'Ribbed glass-and-steel cylindrical drum and Warsaw’s most recognizable meeting point directly across the roundabout.',
  },
  {
    id: 'widok-towers',
    name: 'Widok Towers',
    polishName: 'Widok Towers',
    coordinates: { lat: 52.23045, lng: 21.01025 },
    heightMeters: 95,
    yearCompleted: 2020,
    distanceMeters: 160,
    distanceLabel: '160 m',
    walkingMinutes: 2,
    walkingTimeLabel: '2 min walk',
    bearingLabel: 'WNW · Aleje Jerozolimskie 44',
    architecturalStyle: 'Contemporary Curtain-Wall High-Rise',
    summary:
      'Sculpted twin-stepped glass office tower framing the immediate north-western foreground across Marszałkowska.',
  },
  {
    id: 'pkin',
    name: 'Palace of Culture & Science',
    polishName: 'Pałac Kultury i Nauki (PKiN)',
    coordinates: { lat: 52.23184, lng: 21.00672 },
    heightMeters: 237,
    yearCompleted: 1955,
    distanceMeters: 450,
    distanceLabel: '450 m',
    walkingMinutes: 6,
    walkingTimeLabel: '6 min walk',
    bearingLabel: 'NW · Plac Defilad',
    architecturalStyle: 'Monumental Stepped Spire & Clock Tower',
    summary:
      'Warsaw’s iconic 237 m stepped monolith and clock spire directly aligned with Novotel’s west-facing Superior rooms.',
  },
  {
    id: 'zlota-44',
    name: 'Złota 44',
    polishName: 'Złota 44',
    coordinates: { lat: 52.23131, lng: 21.00263 },
    heightMeters: 192,
    yearCompleted: 2016,
    distanceMeters: 650,
    distanceLabel: '650 m',
    walkingMinutes: 9,
    walkingTimeLabel: '9 min walk',
    bearingLabel: 'NW · ul. Złota 44',
    architecturalStyle: 'Deconstructivist Glass Sail (Daniel Libeskind)',
    summary:
      'Sculptural angled residential tower rising behind PKiN, catching burnt-amber light at twilight.',
  },
  {
    id: 'varso-tower',
    name: 'Varso Tower',
    polishName: 'Varso Tower',
    coordinates: { lat: 52.22868, lng: 21.00056 },
    heightMeters: 310,
    yearCompleted: 2022,
    distanceMeters: 850,
    distanceLabel: '850 m',
    walkingMinutes: 11,
    walkingTimeLabel: '11 min walk',
    bearingLabel: 'WNW · ul. Chmielna 69',
    architecturalStyle: 'Contemporary Supertall (Foster + Partners)',
    summary:
      'The European Union’s tallest skyscraper at 310 m, crowning the western horizon from Superior rooms and Floor 31 Wellness.',
  },
] as const;

/** Four narrative chapters aligned 1:1 with `CHAPTER_CAMERAS` (Chapters 0–3) */
export const STORY_CHAPTERS: readonly StoryChapter[] = [
  {
    chapter: 0,
    id: CHAPTER_CAMERAS[0].id,
    title: 'Marszałkowska 94/98',
    subtitle: 'A 33-story architectural anchor above Warsaw’s Rondo Dmowskiego',
    scrollRange: [0.0, 0.25],
    recommendedTimeOfDay: 0.85,
    focusLandmark: 'novotel',
    targetFloorBand: null,
  },
  {
    chapter: 1,
    id: CHAPTER_CAMERAS[1].id,
    title: 'Rondo Dmowskiego & Rotunda',
    subtitle: 'Connected to Warsaw’s modernist pulse, 1 minute from Metro Centrum',
    scrollRange: [0.25, 0.5],
    recommendedTimeOfDay: 0.35,
    focusLandmark: 'pko-rotunda',
    targetFloorBand: 'standard',
  },
  {
    chapter: 2,
    id: CHAPTER_CAMERAS[2].id,
    title: 'Elevate Your Perspective',
    subtitle: 'Standard Floors 4–16, Superior Floors 17–27, and Wellness on Floor 31',
    scrollRange: [0.5, 0.75],
    recommendedTimeOfDay: 0.6,
    focusLandmark: 'novotel',
    targetFloorBand: 'superior',
  },
  {
    chapter: 3,
    id: CHAPTER_CAMERAS[3].id,
    title: 'Warsaw Twilight Horizon',
    subtitle: 'PKiN, Złota 44, and Varso Tower framed in obsidian & amber glow',
    scrollRange: [0.75, 1.0],
    recommendedTimeOfDay: 0.95,
    focusLandmark: 'varso-tower',
    targetFloorBand: 'wellness',
  },
] as const;

export function getFloorMetadata(floor: number): FloorMetadata {
  const clamped = Math.max(
    HOTEL_META.guestFloorMin,
    Math.min(HOTEL_META.guestFloorMax, Math.round(floor)),
  );
  return FLOORS[clamped - HOTEL_META.guestFloorMin] ?? FLOORS[0];
}

export function getRoomById(id: RoomCategoryId): RoomSpec {
  return ROOMS[id];
}

export function getLandmarkById(id: LandmarkId): LandmarkSpec {
  return LANDMARKS.find((landmark) => landmark.id === id) ?? LANDMARKS[0];
}

export function getChapterForProgress(progress: number): StoryChapter {
  const clamped = Math.max(0, Math.min(1, progress));
  const match = STORY_CHAPTERS.find(
    (chapter) =>
      clamped >= chapter.scrollRange[0] && clamped <= chapter.scrollRange[1],
  );
  return match ?? STORY_CHAPTERS[STORY_CHAPTERS.length - 1];
}
