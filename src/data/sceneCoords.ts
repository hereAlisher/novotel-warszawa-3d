/**
 * Novotel Warszawa Centrum — Authoritative 3D Spatial & Camera Contract
 *
 * World Scale: 1 scene unit ≈ 3 meters (`METERS_PER_UNIT = 3`).
 * Coordinate Convention:
 *   +Y = elevation (up)
 *   -X = west (toward Rondo Dmowskiego, PKiN, Złota 44, Varso Tower)
 *   +X = east (rear facade of Novotel)
 *   -Z = north along Marszałkowska
 *   +Z = south toward PKO Rotunda
 *
 * All 3D scene workers MUST import landmark footprints, elevations, and camera
 * poses exclusively from this file to guarantee zero coordinate drift.
 */

export type Vec3Tuple = readonly [number, number, number];

export type ChapterIndex = 0 | 1 | 2 | 3;

export type SceneLandmarkId =
  | 'novotel'
  | 'rondo-dmowskiego'
  | 'pko-rotunda'
  | 'widok-towers'
  | 'pkin'
  | 'zlota-44'
  | 'varso-tower';

export interface CameraPose {
  position: Vec3Tuple;
  target: Vec3Tuple;
  fov?: number;
}

export interface ChapterCamera extends CameraPose {
  chapter: ChapterIndex;
  id: string;
  label: string;
  recommendedTimeOfDay: number;
}

export interface FloorWindowView extends CameraPose {
  floor: number;
  elevationY: number;
  elevationMeters: number;
}

export const METERS_PER_UNIT = 3 as const;

/** Major Warsaw street corridors intersecting at Rondo Dmowskiego [-6.5, 0, -2.0] */
export const WARSAW_AXES = {
  alejeJerozolimskie: {
    axis: 'x' as const,
    z: -2.0,
    width: 3.2,
  },
  marszalkowska: {
    axis: 'z' as const,
    x: -6.5,
    width: 3.4,
  },
} as const;

/**
 * Hero Landmark: Novotel Warszawa Centrum (Marszałkowska 94/98)
 * 33 floors total: Floors 1–3 podium (`podiumHeight: 1.6`),
 * Floors 4–33 tower shaft (`towerHeight: 18.5`, total height `20.1`).
 */
export const NOVOTEL = {
  center: [0, 0, 0] as Vec3Tuple,
  width: 4.6,
  depth: 1.8,
  podiumHeight: 1.6,
  towerHeight: 18.5,
  totalHeight: 20.1,
  totalFloors: 33,
  podiumFloors: 3,
  guestFloorMin: 4,
  guestFloorMax: 31,
  wellnessFloor: 31,
  /** Outer west-facing facade plane in world X (`center[0] - width / 2`) */
  westFacadeX: -2.3,
} as const;

/** Intersection of Aleje Jerozolimskie (X-axis) and Marszałkowska (Z-axis) */
export const RONDO_DMOWSKIEGO = {
  center: [-6.5, 0, -2.0] as Vec3Tuple,
  radius: 2.6,
  height: 0.12,
} as const;

/** Ribbed circular modernist drum pavilion */
export const PKO_ROTUNDA = {
  center: [-9.8, 0, 2.2] as Vec3Tuple,
  radius: 1.9,
  height: 2.4,
  ribs: 48,
} as const;

/** Contemporary office tower immediately west of Rondo Dmowskiego */
export const WIDOK_TOWERS = {
  center: [-11.5, 0, -3.5] as Vec3Tuple,
  width: 3.4,
  depth: 2.6,
  height: 14.5,
} as const;

/** Palace of Culture and Science (Pałac Kultury i Nauki) — stepped tiers + clock + spire */
export const PKIN = {
  center: [-20.0, 0, -14.0] as Vec3Tuple,
  base: 8.5,
  totalHeight: 34.0,
  tiers: [
    { width: 8.5, depth: 8.5, height: 6.0, yOffset: 0 },
    { width: 6.2, depth: 6.2, height: 8.0, yOffset: 6.0 },
    { width: 4.1, depth: 4.1, height: 8.5, yOffset: 14.0 },
    { width: 2.4, depth: 2.4, height: 4.5, yOffset: 22.5 },
  ] as const,
  clockTowerY: 22.5,
  spireBaseY: 27.0,
  spireHeight: 7.0,
} as const;

/** Złota 44 — Daniel Libeskind angled residential glass sail */
export const ZLOTA_44 = {
  center: [-26.0, 0, -22.0] as Vec3Tuple,
  width: 3.8,
  depth: 2.4,
  height: 28.0,
} as const;

/** Varso Tower — tallest EU skyscraper with stepped pinnacle + spire */
export const VARSO_TOWER = {
  center: [-34.0, 0, -19.0] as Vec3Tuple,
  width: 4.2,
  depth: 3.4,
  height: 42.0,
  crownHeight: 32.5,
  spireHeight: 9.5,
} as const;

export interface SceneLandmarkAnchor {
  id: SceneLandmarkId;
  center: Vec3Tuple;
  focusTarget: Vec3Tuple;
  approximateHeight: number;
}

export const SCENE_LANDMARKS: Record<SceneLandmarkId, SceneLandmarkAnchor> = {
  novotel: {
    id: 'novotel',
    center: NOVOTEL.center,
    focusTarget: [0, 10.5, 0],
    approximateHeight: NOVOTEL.totalHeight,
  },
  'rondo-dmowskiego': {
    id: 'rondo-dmowskiego',
    center: RONDO_DMOWSKIEGO.center,
    focusTarget: [-6.5, 1.0, -2.0],
    approximateHeight: RONDO_DMOWSKIEGO.height,
  },
  'pko-rotunda': {
    id: 'pko-rotunda',
    center: PKO_ROTUNDA.center,
    focusTarget: [-9.8, 1.6, 2.2],
    approximateHeight: PKO_ROTUNDA.height,
  },
  'widok-towers': {
    id: 'widok-towers',
    center: WIDOK_TOWERS.center,
    focusTarget: [-11.5, 7.5, -3.5],
    approximateHeight: WIDOK_TOWERS.height,
  },
  pkin: {
    id: 'pkin',
    center: PKIN.center,
    focusTarget: [-20.0, 17.0, -14.0],
    approximateHeight: PKIN.totalHeight,
  },
  'zlota-44': {
    id: 'zlota-44',
    center: ZLOTA_44.center,
    focusTarget: [-26.0, 15.0, -22.0],
    approximateHeight: ZLOTA_44.height,
  },
  'varso-tower': {
    id: 'varso-tower',
    center: VARSO_TOWER.center,
    focusTarget: [-34.0, 21.0, -19.0],
    approximateHeight: VARSO_TOWER.height,
  },
};

const TOWER_FLOOR_COUNT = NOVOTEL.totalFloors - NOVOTEL.podiumFloors; // 30 floors (4..33)
const TOWER_STORY_HEIGHT = NOVOTEL.towerHeight / TOWER_FLOOR_COUNT; // ~0.6167 units/floor

/**
 * Converts a Novotel floor number (1–33) into its exact 3D world Y coordinate
 * at the mid-window elevation of that floor.
 */
export function floorToY(floor: number): number {
  const clamped = Math.max(
    1,
    Math.min(NOVOTEL.totalFloors, Number.isFinite(floor) ? floor : 1),
  );

  if (clamped <= NOVOTEL.podiumFloors) {
    const podiumStoryHeight = NOVOTEL.podiumHeight / NOVOTEL.podiumFloors;
    return Number(((clamped - 0.5) * podiumStoryHeight).toFixed(4));
  }

  const towerFloorOffset = clamped - NOVOTEL.podiumFloors - 0.5;
  return Number(
    (NOVOTEL.podiumHeight + towerFloorOffset * TOWER_STORY_HEIGHT).toFixed(4),
  );
}

/**
 * Computes exact `[bottomY, topY]` world elevation bounds for a contiguous band
 * of tower floors (used by 3D facade highlight ribbons & raycast hit volumes).
 */
export function getFloorBandYRange(
  floorMin: number,
  floorMax: number,
): readonly [number, number] {
  const low = Math.max(NOVOTEL.guestFloorMin, Math.min(NOVOTEL.totalFloors, floorMin));
  const high = Math.max(low, Math.min(NOVOTEL.totalFloors, floorMax));
  const bottomY =
    NOVOTEL.podiumHeight + (low - NOVOTEL.podiumFloors - 1) * TOWER_STORY_HEIGHT;
  const topY =
    NOVOTEL.podiumHeight + (high - NOVOTEL.podiumFloors) * TOWER_STORY_HEIGHT;
  return [Number(bottomY.toFixed(4)), Number(topY.toFixed(4))] as const;
}

/**
 * Authoritative scroll-story camera poses for Chapters 0–3.
 * Every position clears all hero towers and frames clear architectural sightlines.
 */
export const CHAPTER_CAMERAS: readonly [
  ChapterCamera,
  ChapterCamera,
  ChapterCamera,
  ChapterCamera,
] = [
  {
    chapter: 0,
    id: 'arrival',
    label: 'Marszałkowska Arrival',
    position: [14.5, 13.5, 18.5],
    target: [-5.5, 9.0, -4.0],
    fov: 42,
    recommendedTimeOfDay: 0.85,
  },
  {
    chapter: 1,
    id: 'urban-axis',
    label: 'Rondo Dmowskiego & Rotunda',
    position: [-4.0, 7.5, 14.5],
    target: [-3.5, 8.5, -1.5],
    fov: 44,
    recommendedTimeOfDay: 0.72,
  },
  {
    chapter: 2,
    id: 'tower-bands',
    label: 'Floors 4–31 Facade & Suites',
    position: [-12.0, 14.5, 10.5],
    target: [0.0, 11.2, 0.0],
    fov: 40,
    recommendedTimeOfDay: 0.82,
  },
  {
    chapter: 3,
    id: 'skyline-panorama',
    label: 'Warsaw Twilight Skyline',
    position: [12.0, 28.0, 16.0],
    target: [-16.0, 14.0, -11.0],
    fov: 45,
    recommendedTimeOfDay: 0.9,
  },
] as const;

/** Default starting camera pose when user switches to interactive `orbit` mode */
export const ORBIT_DEFAULT_CAMERA: CameraPose = {
  position: [13.5, 15.0, 17.5],
  target: [-6.0, 9.5, -3.5],
  fov: 42,
} as const;

/**
 * Computes the exact first-person window camera pose for `floor-preview` mode:
 * positioned just outside Novotel's west-facing facade (`x = -2.65`) and aimed
 * west-northwest across PKiN (`[-20, 0, -14]`) and Varso Tower (`[-34, 0, -19]`).
 */
export function getFloorWindowView(floor: number): FloorWindowView {
  const clampedFloor = Math.max(
    NOVOTEL.guestFloorMin,
    Math.min(NOVOTEL.guestFloorMax, Math.round(floor)),
  );
  const elevationY = floorToY(clampedFloor);
  const progress =
    (clampedFloor - NOVOTEL.guestFloorMin) /
    (NOVOTEL.guestFloorMax - NOVOTEL.guestFloorMin);

  // Lower floors tilt slightly up toward PKiN & Varso spires; top floors level across horizon
  const targetY = Number((11.5 + progress * 6.5).toFixed(4));
  const cameraX = Number((NOVOTEL.westFacadeX - 0.35).toFixed(4)); // -2.65

  return {
    floor: clampedFloor,
    elevationY,
    elevationMeters: Math.round(elevationY * METERS_PER_UNIT),
    position: [cameraX, elevationY, -0.25],
    target: [-25.5, targetY, -16.5],
    fov: 46,
  };
}
