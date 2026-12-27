import { useEffect, useRef, useState } from 'react';
import * as Cesium from 'cesium';
import { LANDMARKS, type FloorBandId, type LandmarkId } from '../data/hotelData';
import type { ChapterIndex } from '../data/sceneCoords';
import { selectNightFactor, useHotelStore, type CameraMode } from '../store/useHotelStore';

// Authoritative OSM Way 234820603 real-world coordinates & slab dimensions for Novotel Warszawa Centrum
const NOVOTEL_LAT = 52.22939;
const NOVOTEL_LON = 21.01339;
// 33-story tower slab (16.0m deep perpendicular to Marszałkowska, 62.2m long along Marszałkowska, ~95m roof)
const NOVOTEL_WIDTH_M = 16.0;
const NOVOTEL_LENGTH_M = 62.2;
const NOVOTEL_HEADING_DEG = -19.3;
const DEFAULT_WARSAW_GROUND_Z = 143.0;

/**
 * Computes real-world ellipsoid altitude (meters) for any Novotel floor (1–33)
 * aligned to Novotel's real ~95m roof height above geodetically clamped street level `groundZ`.
 * (F4 = +13.0m, F16 = +46.8m, F27 = +77.8m, F31 Wellness = +89.1m right below roof parapet)
 */
function floorToAltitude(floor: number, groundZ: number): number {
  const clamped = Math.max(1, Math.min(33, Math.round(floor)));
  return groundZ + 4.5 + (clamped - 1) * 2.82;
}

interface FloorBandOverlaySpec {
  id: FloorBandId;
  floorMin: number;
  floorMax: number;
  fillHex: string;
  fillAlpha: number;
  outlineHex: string;
}

const FLOOR_BAND_SPECS: Record<FloorBandId, FloorBandOverlaySpec> = {
  standard: {
    id: 'standard',
    floorMin: 4,
    floorMax: 16,
    fillHex: '#E87A3E',
    fillAlpha: 0.28,
    outlineHex: '#FF9D5C',
  },
  superior: {
    id: 'superior',
    floorMin: 17,
    floorMax: 27,
    fillHex: '#0E4D5C',
    fillAlpha: 0.34,
    outlineHex: '#28D4F5',
  },
  'upper-skyline': {
    id: 'upper-skyline',
    floorMin: 28,
    floorMax: 30,
    fillHex: '#166B7F',
    fillAlpha: 0.36,
    outlineHex: '#3CE0FF',
  },
  wellness: {
    id: 'wellness',
    floorMin: 31,
    floorMax: 31,
    fillHex: '#E87A3E',
    fillAlpha: 0.42,
    outlineHex: '#FFB774',
  },
};

interface GeodeticLandmarkPin {
  id: LandmarkId;
  label: string;
  lat: number;
  lon: number;
  heightAGL: number;
  walkingFallback: string;
  distanceFallback: string;
}

const GEODETIC_LANDMARKS: readonly GeodeticLandmarkPin[] = [
  {
    id: 'novotel',
    label: 'Novotel Warszawa Centrum',
    lat: 52.22939,
    lon: 21.01339,
    heightAGL: 102,
    walkingFallback: 'On site',
    distanceFallback: '0 m',
  },
  {
    id: 'pkin',
    label: 'PKiN — Palace of Culture',
    lat: 52.23184,
    lon: 21.00672,
    heightAGL: 242,
    walkingFallback: '6 min walk',
    distanceFallback: '450 m',
  },
  {
    id: 'pko-rotunda',
    label: 'PKO Rotunda',
    lat: 52.23052,
    lon: 21.01178,
    heightAGL: 22,
    walkingFallback: '2 min walk',
    distanceFallback: '110 m',
  },
  {
    id: 'varso-tower',
    label: "Varso Tower (EU's Tallest)",
    lat: 52.22868,
    lon: 21.00056,
    heightAGL: 314,
    walkingFallback: '11 min walk',
    distanceFallback: '850 m',
  },
  {
    id: 'zlota-44',
    label: 'Złota 44',
    lat: 52.23131,
    lon: 21.00263,
    heightAGL: 198,
    walkingFallback: '9 min walk',
    distanceFallback: '650 m',
  },
] as const;

interface CameraViewPreset {
  lon: number;
  lat: number;
  heightAGL: number;
  headingDeg: number;
  pitchDeg: number;
}

/**
 * Four narrative Story Chapters over real Warsaw Śródmieście:
 * - Ch 0: Dramatic aerial shot SE of Rondo Dmowskiego framing real Novotel + PKiN + Varso
 * - Ch 1: Sweeping low-angle view down Aleje Jerozolimskie showing PKO Rotunda & Novotel
 * - Ch 2: Directly outside Novotel's Floor 26 west-facing facade looking at real Warsaw skyline
 * - Ch 3: Wide twilight vista framing Novotel on the left third as RoomDrawer opens on the right
 */
const CHAPTER_PRESETS: Record<ChapterIndex, CameraViewPreset> = {
  0: {
    lon: 21.0168,
    lat: 52.227,
    heightAGL: 150,
    headingDeg: 318,
    pitchDeg: -18,
  },
  1: {
    lon: 21.0176,
    lat: 52.2314,
    heightAGL: 64,
    headingDeg: 252,
    pitchDeg: -9,
  },
  2: {
    lon: 21.01292,
    lat: 52.22952,
    heightAGL: 75, // Floor 26 west facade
    headingDeg: 292,
    pitchDeg: -3,
  },
  3: {
    lon: 21.0172,
    lat: 52.2272,
    heightAGL: 148,
    headingDeg: 330, // Shifted right so Novotel sits cleanly in the left third
    pitchDeg: -15,
  },
};

/** Left-third framing preset when RoomDrawer is open on the right side */
const DRAWER_LEFT_THIRD_PRESET: CameraViewPreset = {
  lon: 21.017,
  lat: 52.2273,
  heightAGL: 142,
  headingDeg: 332,
  pitchDeg: -16,
};

/**
 * Luxury Sunset -> Blue Hour -> Warsaw Midnight CustomShader for Google Photorealistic 3D Tiles.
 * Eliminates harsh midday photogrammetry wash-out while preserving architectural detail & crisp
 * luminous highlights at midnight.
 */
function createWarsawCustomShader(initialTimeOfDay: number): Cesium.CustomShader {
  return new Cesium.CustomShader({
    lightingModel: Cesium.LightingModel.UNLIT,
    uniforms: {
      u_timeOfDay: {
        type: Cesium.UniformType.FLOAT,
        value: initialTimeOfDay,
      },
    },
    fragmentShaderText: /* glsl */ `
      void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
        vec3 base = material.diffuse;
        float lum = dot(base, vec3(0.299, 0.587, 0.114));

        // Gentle normal-based directional warmth without accentuating photogrammetry noise
        vec3 nEC = normalize(fsInput.attributes.normalEC);
        float upBias = clamp(nEC.y * 0.5 + 0.5, 0.0, 1.0);
        float westLight = clamp(dot(nEC, normalize(vec3(-0.75, 0.35, 0.55))) * 0.5 + 0.5, 0.0, 1.0);

        float t = clamp(u_timeOfDay, 0.0, 1.0);
        float s1 = smoothstep(0.0, 0.5, t);
        float s2 = smoothstep(0.5, 1.0, t);

        // Compress harsh midday albedo brightness for cinematic architectural contrast
        vec3 filmBase = pow(max(base, vec3(0.001)), vec3(1.08));

        // Stage 0 (0.0): Golden Warsaw Sunset (#FFB067 warm highlights, subtle violet-slate shadows)
        vec3 sunsetShadow = vec3(0.46, 0.41, 0.58);
        vec3 sunsetWarm   = vec3(1.16, 0.80, 0.52);
        vec3 sunsetGrade  = filmBase * mix(sunsetShadow, sunsetWarm, mix(lum, westLight, 0.45));
        sunsetGrade      += vec3(0.11, 0.048, 0.015) * pow(westLight, 2.0) * (0.4 + 0.6 * lum);

        // Stage 1 (0.5): Deep Indigo / Novotel Teal Architectural Blue Hour
        vec3 blueShadow = vec3(0.22, 0.33, 0.48);
        vec3 blueMid    = vec3(0.42, 0.62, 0.74);
        vec3 blueGrade  = filmBase * mix(blueShadow, blueMid, 0.35 + 0.65 * lum);
        blueGrade      += vec3(0.025, 0.095, 0.125) * upBias * 0.45;

        // Stage 2 (1.0): Warsaw Midnight (~0.28x obsidian-navy diffuse + luminous window accents)
        vec3 nightTint  = vec3(0.19, 0.27, 0.41);
        vec3 nightGrade = filmBase * mix(vec3(0.18, 0.23, 0.34), nightTint * 1.45, lum) * 0.68;
        nightGrade      = max(nightGrade, vec3(0.022, 0.032, 0.056));

        vec3 graded = mix(mix(sunsetGrade, blueGrade, s1), nightGrade, s2);

        // Selective luminous facade & window highlight boost (strongest from Blue Hour -> Midnight)
        float nightMask = smoothstep(0.22, 0.95, t);
        float windowHighlight = smoothstep(0.46, 0.84, lum);
        float warmUrban = smoothstep(0.26, 0.58, lum) * (1.0 - smoothstep(0.62, 0.88, lum));
        vec3 emissiveGlow =
          vec3(0.92, 0.58, 0.30) * warmUrban * 0.14 * nightMask +
          vec3(0.32, 0.74, 0.92) * windowHighlight * 0.16 * nightMask;

        // Subtle horizon atmospheric depth fog blending distant Warsaw into twilight sky
        float dist = length(fsInput.attributes.positionEC);
        float fogAmt = smoothstep(750.0, 4200.0, dist) * 0.58;
        vec3 fogSunset = vec3(0.26, 0.18, 0.24);
        vec3 fogBlue   = vec3(0.055, 0.125, 0.185);
        vec3 fogNight  = vec3(0.035, 0.051, 0.086);
        vec3 fogCol    = mix(mix(fogSunset, fogBlue, s1), fogNight, s2);

        material.diffuse = mix(graded, fogCol, fogAmt);
        material.emissive = emissiveGlow * (1.0 - fogAmt * 0.65);
      }
    `,
  });
}

/**
 * Computes world-space ECEF corner ring for a rectangular perimeter around Novotel
 * at a given ellipsoid altitude `altMeters` (for crisp glowing floor-band outlines).
 */
function buildNovotelPerimeterRing(
  altMeters: number,
  halfWidthM: number,
  halfLengthM: number,
): Cesium.Cartesian3[] {
  const center = Cesium.Cartesian3.fromDegrees(NOVOTEL_LON, NOVOTEL_LAT, altMeters);
  const enu = Cesium.Transforms.eastNorthUpToFixedFrame(center);
  const hRad = Cesium.Math.toRadians(NOVOTEL_HEADING_DEG);
  const cosH = Math.cos(hRad);
  const sinH = Math.sin(hRad);

  const localCorners: ReadonlyArray<readonly [number, number]> = [
    [-halfWidthM, -halfLengthM],
    [halfWidthM, -halfLengthM],
    [halfWidthM, halfLengthM],
    [-halfWidthM, halfLengthM],
    [-halfWidthM, -halfLengthM],
  ];

  return localCorners.map(([lx, ly]) => {
    // Rotate clockwise by headingDeg around local +Z (Up)
    const east = lx * cosH + ly * sinH;
    const north = -lx * sinH + ly * cosH;
    return Cesium.Matrix4.multiplyByPoint(
      enu,
      new Cesium.Cartesian3(east, north, 0),
      new Cesium.Cartesian3(),
    );
  });
}

function normalizeCesiumToken(raw?: string): string {
  const trimmed = (raw ?? '').trim().replace(/^["']|["']$/g, '');
  if (!trimmed) return '';
  const jwtStart = trimmed.indexOf('eyJ');
  return jwtStart > 0 ? trimmed.slice(jwtStart) : trimmed;
}

/**
 * Updates Cesium clock, sky atmosphere, and fog continuously for Sunset (0.0) ->
 * Blue Hour (0.5) -> Warsaw Midnight (1.0).
 */
function applyAtmosphereForTimeOfDay(viewer: Cesium.Viewer, timeOfDay: number) {
  const t = Math.max(0, Math.min(1, timeOfDay));
  const s1 = Cesium.Math.clamp(t / 0.5, 0, 1);
  const s2 = Cesium.Math.clamp((t - 0.5) / 0.5, 0, 1);
  const night = selectNightFactor(t);

  // Interpolate solar time over Warsaw on Sept 10:
  // 0.0 -> 16:52 UTC (warm low western sunset), 0.5 -> 17:36 UTC (blue hour), 1.0 -> 21:45 UTC (midnight)
  const sunsetEpoch = Date.UTC(2026, 8, 10, 16, 52, 0);
  const blueHourEpoch = Date.UTC(2026, 8, 10, 17, 36, 0);
  const midnightEpoch = Date.UTC(2026, 8, 10, 21, 45, 0);

  const currentEpoch =
    t <= 0.5
      ? sunsetEpoch + (blueHourEpoch - sunsetEpoch) * s1
      : blueHourEpoch + (midnightEpoch - blueHourEpoch) * s2;

  viewer.clock.currentTime = Cesium.JulianDate.fromDate(new Date(currentEpoch));

  const sky = viewer.scene.skyAtmosphere;
  if (sky) {
    sky.show = true;
    // Negative hueShift shifts Rayleigh sky toward warm amber/violet dusk; deeper Blue Hour & Midnight twilight
    sky.hueShift = Cesium.Math.lerp(Cesium.Math.lerp(-0.09, -0.02, s1), -0.04, s2);
    sky.saturationShift = Cesium.Math.lerp(Cesium.Math.lerp(0.18, 0.04, s1), -0.2, s2);
    sky.brightnessShift = Cesium.Math.lerp(Cesium.Math.lerp(-0.18, -0.48, s1), -0.72, s2);
  }

  // Smooth warm plum-amber sunset -> deep teal-indigo blue hour -> #090D16 obsidian midnight
  const bgR = Cesium.Math.lerp(Cesium.Math.lerp(0.145, 0.038, s1), 0.035, s2);
  const bgG = Cesium.Math.lerp(Cesium.Math.lerp(0.082, 0.078, s1), 0.051, s2);
  const bgB = Cesium.Math.lerp(Cesium.Math.lerp(0.118, 0.135, s1), 0.086, s2);
  viewer.scene.backgroundColor = new Cesium.Color(bgR, bgG, bgB, 1.0);

  viewer.scene.fog.enabled = true;
  viewer.scene.fog.density = Cesium.Math.lerp(0.00042, 0.00062, night);
  viewer.scene.fog.minimumBrightness = Cesium.Math.lerp(0.07, 0.025, night);
}

function getFloorPreviewView(floor: number, groundZ: number): CameraViewPreset {
  const clamped = Math.max(4, Math.min(31, Math.round(floor)));
  const progress = (clamped - 4) / (31 - 4);
  const alt = floorToAltitude(clamped, groundZ);
  // Position just outside Novotel's west-facing Marszałkowska facade looking WNW toward PKiN & Varso
  return {
    lon: 21.01292,
    lat: 52.22952,
    heightAGL: alt - groundZ,
    headingDeg: 292,
    pitchDeg: Cesium.Math.lerp(3.5, -5.5, progress),
  };
}

function flyToPreset(
  viewer: Cesium.Viewer,
  preset: CameraViewPreset,
  groundZ: number,
  duration = 1.65,
) {
  if (viewer.isDestroyed()) return;
  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(
      preset.lon,
      preset.lat,
      groundZ + preset.heightAGL,
    ),
    orientation: {
      heading: Cesium.Math.toRadians(preset.headingDeg),
      pitch: Cesium.Math.toRadians(preset.pitchDeg),
      roll: 0,
    },
    duration,
    easingFunction: Cesium.EasingFunction.CUBIC_IN_OUT,
  });
}

function isEventInsideScrollableOverlay(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  let el: HTMLElement | null = target;
  while (el) {
    if (
      el.dataset.scrollIsolated === 'true' ||
      el.getAttribute('role') === 'dialog' ||
      el.tagName === 'INPUT' ||
      el.tagName === 'TEXTAREA' ||
      el.tagName === 'SELECT'
    ) {
      return true;
    }
    const style = window.getComputedStyle(el);
    if (
      (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
      el.scrollHeight > el.clientHeight + 2
    ) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

export function WarsawCesiumScene() {
  const token = normalizeCesiumToken(import.meta.env.VITE_CESIUM_ION_TOKEN);
  const activeLandmark = useHotelStore((s) => s.activeLandmark);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<Cesium.Viewer | null>(null);
  const customShaderRef = useRef<Cesium.CustomShader | null>(null);
  const groundZRef = useRef<number>(DEFAULT_WARSAW_GROUND_Z);
  const pinDomRefs = useRef<Partial<Record<LandmarkId, HTMLDivElement | null>>>({});

  const hitEntityRef = useRef<Cesium.Entity | null>(null);
  const bandBoxEntityRef = useRef<Cesium.Entity | null>(null);
  const bandTopRingRef = useRef<Cesium.Entity | null>(null);
  const bandBottomRingRef = useRef<Cesium.Entity | null>(null);

  const [tilesError, setTilesError] = useState<string | null>(null);

  // If token is missing, mark scene ready immediately so LoaderScreen reveals our clean obsidian guide
  useEffect(() => {
    if (!token) {
      useHotelStore.getState().setSceneReady(true);
    }
  }, [token]);

  // Mount & manage CesiumJS Viewer + Google Photorealistic 3D Tiles (React 19 StrictMode safe)
  useEffect(() => {
    if (!token) return;
    const container = containerRef.current;
    if (!container) return;

    let destroyed = false;
    Cesium.Ion.defaultAccessToken = token;

    const viewer = new Cesium.Viewer(container, {
      globe: false,
      skyAtmosphere: new Cesium.SkyAtmosphere(),
      animation: false,
      timeline: false,
      baseLayerPicker: false,
      geocoder: false,
      navigationHelpButton: false,
      fullscreenButton: false,
      homeButton: false,
      sceneModePicker: false,
      infoBox: false,
      selectionIndicator: false,
      vrButton: false,
      shadows: false,
      msaaSamples: 4,
    });

    viewerRef.current = viewer;

    // Configure high-craft rendering, ACES tonemapping, and subtle bloom
    viewer.scene.highDynamicRange = true;
    viewer.scene.postProcessStages.tonemapper = Cesium.Tonemapper.ACES;
    const bloom = viewer.scene.postProcessStages.bloom;
    bloom.enabled = true;
    bloom.uniforms.contrast = 128;
    bloom.uniforms.brightness = -0.22;
    bloom.uniforms.delta = 1.0;
    bloom.uniforms.sigma = 2.2;
    bloom.uniforms.stepSize = 1.0;

    // Configure camera controller for smooth Warsaw urban exploration
    const controller = viewer.scene.screenSpaceCameraController;
    controller.enableCollisionDetection = true;
    controller.minimumZoomDistance = 24;
    controller.maximumZoomDistance = 2200;
    controller.inertiaSpin = 0.88;
    controller.inertiaTranslate = 0.88;
    controller.inertiaZoom = 0.82;

    const initialState = useHotelStore.getState();
    applyAtmosphereForTimeOfDay(viewer, initialState.timeOfDay);

    // Position initial arrival camera cleanly at Chapter 0
    const initPreset = CHAPTER_PRESETS[initialState.activeChapter] ?? CHAPTER_PRESETS[0];
    viewer.camera.setView({
      destination: Cesium.Cartesian3.fromDegrees(
        initPreset.lon,
        initPreset.lat,
        groundZRef.current + initPreset.heightAGL,
      ),
      orientation: {
        heading: Cesium.Math.toRadians(initPreset.headingDeg),
        pitch: Cesium.Math.toRadians(initPreset.pitchDeg),
        roll: 0,
      },
    });

    // Helper to build/update Novotel hit volume & active floor-band 3D perimeter overlay
    const syncNovotelOverlays = (band: FloorBandId | null, groundZ: number) => {
      if (destroyed || viewer.isDestroyed()) return;

      const hpr = new Cesium.HeadingPitchRoll(
        Cesium.Math.toRadians(NOVOTEL_HEADING_DEG),
        0,
        0,
      );

      // Full-height invisible clickable hit volume aligned flush to real 95m Novotel slab
      const towerHeight = 96;
      const hitCenter = Cesium.Cartesian3.fromDegrees(
        NOVOTEL_LON,
        NOVOTEL_LAT,
        groundZ + towerHeight / 2,
      );
      const hitOrientation = Cesium.Transforms.headingPitchRollQuaternion(hitCenter, hpr);

      if (!hitEntityRef.current) {
        hitEntityRef.current = viewer.entities.add({
          id: 'novotel-hit-volume',
          name: 'Novotel Warszawa Centrum',
          position: hitCenter,
          orientation: hitOrientation,
          box: {
            dimensions: new Cesium.Cartesian3(
              NOVOTEL_WIDTH_M + 1.0,
              NOVOTEL_LENGTH_M + 1.0,
              towerHeight,
            ),
            material: Cesium.Color.WHITE.withAlpha(0.005),
            outline: false,
          },
        });
      } else {
        hitEntityRef.current.position = new Cesium.ConstantPositionProperty(hitCenter);
        hitEntityRef.current.orientation = new Cesium.ConstantProperty(hitOrientation);
      }

      // Remove existing band overlays if no band is hovered
      const removeBandOverlays = () => {
        if (bandBoxEntityRef.current) {
          viewer.entities.remove(bandBoxEntityRef.current);
          bandBoxEntityRef.current = null;
        }
        if (bandTopRingRef.current) {
          viewer.entities.remove(bandTopRingRef.current);
          bandTopRingRef.current = null;
        }
        if (bandBottomRingRef.current) {
          viewer.entities.remove(bandBottomRingRef.current);
          bandBottomRingRef.current = null;
        }
      };

      removeBandOverlays();
      if (!band) return;

      const spec = FLOOR_BAND_SPECS[band];
      const bottomAlt = floorToAltitude(spec.floorMin, groundZ) - 1.25;
      const topAlt = floorToAltitude(spec.floorMax, groundZ) + 1.35;
      const bandHeight = Math.max(3.0, topAlt - bottomAlt);
      const midAlt = (bottomAlt + topAlt) / 2;

      const bandCenter = Cesium.Cartesian3.fromDegrees(NOVOTEL_LON, NOVOTEL_LAT, midAlt);
      const bandOrientation = Cesium.Transforms.headingPitchRollQuaternion(bandCenter, hpr);
      const fillColor = Cesium.Color.fromCssColorString(spec.fillHex).withAlpha(spec.fillAlpha);
      const outlineColor = Cesium.Color.fromCssColorString(spec.outlineHex);

      bandBoxEntityRef.current = viewer.entities.add({
        id: 'novotel-floor-band',
        position: bandCenter,
        orientation: bandOrientation,
        box: {
          dimensions: new Cesium.Cartesian3(
            NOVOTEL_WIDTH_M + 0.9,
            NOVOTEL_LENGTH_M + 0.9,
            bandHeight,
          ),
          material: fillColor,
          outline: true,
          outlineColor,
          outlineWidth: 2,
        },
      });

      const halfW = (NOVOTEL_WIDTH_M + 1.1) / 2;
      const halfL = (NOVOTEL_LENGTH_M + 1.1) / 2;
      const glowMaterial = new Cesium.PolylineGlowMaterialProperty({
        glowPower: 0.3,
        color: outlineColor,
      });

      bandTopRingRef.current = viewer.entities.add({
        polyline: {
          positions: buildNovotelPerimeterRing(topAlt, halfW, halfL),
          width: 6,
          material: glowMaterial,
        },
      });

      bandBottomRingRef.current = viewer.entities.add({
        polyline: {
          positions: buildNovotelPerimeterRing(bottomAlt, halfW, halfL),
          width: 6,
          material: glowMaterial,
        },
      });
    };

    syncNovotelOverlays(initialState.hoveredFloorBand, groundZRef.current);

    // Click & hover interaction on real Novotel via ScreenSpaceEventHandler
    const eventHandler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
    eventHandler.setInputAction((movement: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
      if (destroyed || viewer.isDestroyed()) return;
      const picked = viewer.scene.pick(movement.position);
      if (
        Cesium.defined(picked) &&
        picked.id instanceof Cesium.Entity &&
        (picked.id.id === 'novotel-hit-volume' || picked.id.id === 'novotel-floor-band')
      ) {
        useHotelStore.getState().setDrawerOpen(true, 'rooms');
      }
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

    eventHandler.setInputAction((movement: Cesium.ScreenSpaceEventHandler.MotionEvent) => {
      if (destroyed || viewer.isDestroyed()) return;
      const picked = viewer.scene.pick(movement.endPosition);
      const isNovotel =
        Cesium.defined(picked) &&
        picked.id instanceof Cesium.Entity &&
        (picked.id.id === 'novotel-hit-volume' || picked.id.id === 'novotel-floor-band');
      container.style.cursor = isNovotel ? 'pointer' : '';
    }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

    // Sync Orbit safety floor & project floating Obsidian glass landmark pins every frame
    const scratchWindowPos = new Cesium.Cartesian2();
    const scratchCameraCarto = new Cesium.Cartographic();
    const removePostRender = viewer.scene.postRender.addEventListener(() => {
      if (destroyed || viewer.isDestroyed()) return;

      const storeState = useHotelStore.getState();

      // Clamp camera altitude safely above street level in Orbit mode so user never clips underground
      if (storeState.cameraMode === 'orbit') {
        Cesium.Cartographic.fromCartesian(
          viewer.camera.positionWC,
          Cesium.Ellipsoid.WGS84,
          scratchCameraCarto,
        );
        const minOrbitAlt = groundZRef.current + 18;
        if (scratchCameraCarto.height < minOrbitAlt) {
          viewer.camera.position = Cesium.Cartesian3.fromRadians(
            scratchCameraCarto.longitude,
            scratchCameraCarto.latitude,
            minOrbitAlt,
          );
        }
      }

      // Project geodetic landmark pins cleanly into screen-space DOM overlay
      const width = viewer.scene.canvas.clientWidth;
      const height = viewer.scene.canvas.clientHeight;
      const groundZ = groundZRef.current;

      for (const pin of GEODETIC_LANDMARKS) {
        const el = pinDomRefs.current[pin.id];
        if (!el) continue;

        const worldPos = Cesium.Cartesian3.fromDegrees(
          pin.lon,
          pin.lat,
          groundZ + pin.heightAGL,
        );
        const win = Cesium.SceneTransforms.worldToWindowCoordinates(
          viewer.scene,
          worldPos,
          scratchWindowPos,
        );

        const inBounds =
          Cesium.defined(win) &&
          Number.isFinite(win.x) &&
          Number.isFinite(win.y) &&
          win.x >= -80 &&
          win.x <= width + 80 &&
          win.y >= -60 &&
          win.y <= height + 60;

        if (!inBounds || !win) {
          if (el.style.visibility !== 'hidden') {
            el.style.visibility = 'hidden';
          }
          continue;
        }

        el.style.transform = `translate3d(${win.x.toFixed(1)}px, ${win.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
        if (el.style.visibility !== 'visible') {
          el.style.visibility = 'visible';
        }
      }
    });

    // Helper to update controller permissions per cameraMode
    const applyControllerMode = (mode: CameraMode) => {
      const allowFreeOrbit = mode === 'orbit';
      controller.enableRotate = allowFreeOrbit;
      controller.enableTilt = allowFreeOrbit;
      controller.enableZoom = allowFreeOrbit;
      controller.enableTranslate = allowFreeOrbit;
      controller.enableLook = allowFreeOrbit;
    };
    applyControllerMode(initialState.cameraMode);

    // Subscribe to Zustand store transitions without tearing down Cesium Viewer
    let prevTimeOfDay = initialState.timeOfDay;
    let prevHoveredBand = initialState.hoveredFloorBand;
    let prevCameraMode = initialState.cameraMode;
    let prevChapter = initialState.activeChapter;
    let prevPreviewFloor = initialState.previewFloor;
    let prevDrawerOpen = initialState.drawerOpen;
    let prevLandmark = initialState.activeLandmark;

    const unsubscribeStore = useHotelStore.subscribe((state) => {
      if (destroyed || viewer.isDestroyed()) return;

      // 1. Reactive Sunset -> Blue Hour -> Midnight CustomShader & Sky
      if (state.timeOfDay !== prevTimeOfDay) {
        prevTimeOfDay = state.timeOfDay;
        if (customShaderRef.current) {
          customShaderRef.current.setUniform('u_timeOfDay', state.timeOfDay);
        }
        applyAtmosphereForTimeOfDay(viewer, state.timeOfDay);
      }

      // 2. Reactive 3D Novotel Floor-Band Perimeter Selection
      if (state.hoveredFloorBand !== prevHoveredBand) {
        prevHoveredBand = state.hoveredFloorBand;
        syncNovotelOverlays(state.hoveredFloorBand, groundZRef.current);
      }

      // 3. Camera Mode, Story Chapter, Floor Preview & Drawer Left-Third Framing
      const modeChanged = state.cameraMode !== prevCameraMode;
      const chapterChanged = state.activeChapter !== prevChapter;
      const floorChanged = state.previewFloor !== prevPreviewFloor;
      const drawerChanged = state.drawerOpen !== prevDrawerOpen;
      const landmarkChanged = state.activeLandmark !== prevLandmark;

      prevCameraMode = state.cameraMode;
      prevChapter = state.activeChapter;
      prevPreviewFloor = state.previewFloor;
      prevDrawerOpen = state.drawerOpen;
      prevLandmark = state.activeLandmark;

      if (modeChanged) {
        applyControllerMode(state.cameraMode);
      }

      if (state.cameraMode === 'floor-preview') {
        if (modeChanged || floorChanged) {
          const view = getFloorPreviewView(state.previewFloor, groundZRef.current);
          flyToPreset(viewer, view, groundZRef.current, modeChanged ? 1.35 : 0.45);
        }
        return;
      }

      if (drawerChanged && state.drawerOpen) {
        flyToPreset(viewer, DRAWER_LEFT_THIRD_PRESET, groundZRef.current, 1.25);
        return;
      }

      if (drawerChanged && !state.drawerOpen && state.cameraMode === 'story') {
        flyToPreset(
          viewer,
          CHAPTER_PRESETS[state.activeChapter] ?? CHAPTER_PRESETS[0],
          groundZRef.current,
          1.2,
        );
        return;
      }

      if (state.cameraMode === 'story' && (modeChanged || chapterChanged)) {
        flyToPreset(
          viewer,
          CHAPTER_PRESETS[state.activeChapter] ?? CHAPTER_PRESETS[0],
          groundZRef.current,
          1.7,
        );
        return;
      }

      if (state.cameraMode === 'orbit' && modeChanged) {
        // Gentle entry view centered over Novotel & Rondo Dmowskiego for 360° Orbit
        flyToPreset(
          viewer,
          {
            lon: 21.0174,
            lat: 52.2263,
            heightAGL: 162,
            headingDeg: 318,
            pitchDeg: -20,
          },
          groundZRef.current,
          1.3,
        );
        return;
      }

      if (
        landmarkChanged &&
        state.activeLandmark &&
        state.cameraMode === 'orbit' &&
        !state.drawerOpen
      ) {
        const pin = GEODETIC_LANDMARKS.find((p) => p.id === state.activeLandmark);
        if (pin) {
          viewer.camera.flyTo({
            destination: Cesium.Cartesian3.fromDegrees(
              pin.lon + 0.0038,
              pin.lat - 0.0026,
              groundZRef.current + Math.max(95, pin.heightAGL * 0.72),
            ),
            orientation: {
              heading: Cesium.Math.toRadians(312),
              pitch: Cesium.Math.toRadians(-16),
              roll: 0,
            },
            duration: 1.4,
          });
        }
      }
    });

    // Native Story Mode wheel, touch swipe, and keyboard stepping (auto-paused when drawerOpen or non-story)
    let lastStepAt = 0;
    const stepChapter = (delta: 1 | -1) => {
      const now = performance.now();
      if (now - lastStepAt < 650) return;
      const store = useHotelStore.getState();
      if (store.cameraMode !== 'story' || store.drawerOpen) return;
      const next = Math.max(0, Math.min(3, store.activeChapter + delta)) as ChapterIndex;
      if (next !== store.activeChapter) {
        lastStepAt = now;
        store.setActiveChapter(next, true);
      }
    };

    const handleWheel = (e: WheelEvent) => {
      const store = useHotelStore.getState();
      if (store.cameraMode !== 'story' || store.drawerOpen) return;
      if (isEventInsideScrollableOverlay(e.target)) return;
      if (Math.abs(e.deltaY) < 18) return;
      stepChapter(e.deltaY > 0 ? 1 : -1);
    };

    let touchStartY: number | null = null;
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || isEventInsideScrollableOverlay(e.target)) {
        touchStartY = null;
        return;
      }
      touchStartY = e.touches[0].clientY;
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (touchStartY === null || e.changedTouches.length === 0) return;
      const dy = touchStartY - e.changedTouches[0].clientY;
      touchStartY = null;
      if (Math.abs(dy) > 48) {
        stepChapter(dy > 0 ? 1 : -1);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const store = useHotelStore.getState();
      if (store.cameraMode !== 'story' || store.drawerOpen) return;
      if (isEventInsideScrollableOverlay(e.target)) return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        stepChapter(1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        stepChapter(-1);
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('keydown', handleKeyDown);

    // Async load Google Photorealistic 3D Tiles (Cesium ion Asset ID 2275207) & clamp groundZ
    let clampTimer: number | null = null;

    const loadPhotorealisticWarsaw = async () => {
      try {
        const tileset = await Cesium.Cesium3DTileset.fromIonAssetId(2275207);
        if (destroyed || viewer.isDestroyed()) return;

        tileset.maximumScreenSpaceError = 8;
        tileset.dynamicScreenSpaceError = true;
        tileset.dynamicScreenSpaceErrorFactor = 4.0;
        tileset.skipLevelOfDetail = true;
        tileset.immediatelyLoadDesiredLevelOfDetail = false;
        const shader = createWarsawCustomShader(useHotelStore.getState().timeOfDay);
        customShaderRef.current = shader;
        tileset.customShader = shader;

        viewer.scene.primitives.add(tileset);
        useHotelStore.getState().setSceneReady(true);

        // Clamp exact Warsaw street elevation at open Rondo Dmowskiego center (avoiding Novotel podium roof)
        const clampStreetHeight = async () => {
          if (destroyed || viewer.isDestroyed()) return;
          try {
            const streetSample = Cesium.Cartesian3.fromDegrees(21.01218, 52.22968);
            const results = await viewer.scene.clampToHeightMostDetailed([streetSample]);
            if (destroyed || viewer.isDestroyed()) return;

            const clampedCartesian = results[0];
            if (Cesium.defined(clampedCartesian)) {
              const carto = Cesium.Cartographic.fromCartesian(clampedCartesian);
              if (Number.isFinite(carto.height) && carto.height >= 110 && carto.height <= 170) {
                groundZRef.current = Number(carto.height.toFixed(2));
                syncNovotelOverlays(
                  useHotelStore.getState().hoveredFloorBand,
                  groundZRef.current,
                );
              }
            }
          } catch {
            // Retain verified Warsaw Śródmieście fallback (143m ellipsoid) if clamp is unavailable
          }
        };

        tileset.initialTilesLoaded.addEventListener(() => {
          void clampStreetHeight();
        });
        clampTimer = window.setTimeout(() => {
          void clampStreetHeight();
        }, 2800);
      } catch (err) {
        if (destroyed) return;
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to stream Google Photorealistic 3D Tiles from Cesium ion.';
        setTilesError(message);
        useHotelStore.getState().setSceneReady(true);
      }
    };

    void loadPhotorealisticWarsaw();

    return () => {
      destroyed = true;
      if (clampTimer !== null) {
        window.clearTimeout(clampTimer);
      }
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('keydown', handleKeyDown);
      unsubscribeStore();
      removePostRender();
      eventHandler.destroy();
      hitEntityRef.current = null;
      bandBoxEntityRef.current = null;
      bandTopRingRef.current = null;
      bandBottomRingRef.current = null;
      customShaderRef.current = null;
      if (!viewer.isDestroyed()) {
        viewer.destroy();
      }
      viewerRef.current = null;
    };
  }, [token]);

  if (!token) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#090D16] p-6 text-[#F8FAFC]">
        <div className="surface-glass max-w-md rounded-lg border border-[#0E4D5C]/60 bg-[#0F1624]/92 p-6 shadow-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#E87A3E]">
            Cesium ion Configuration Required
          </p>
          <h2 className="mt-2 font-display text-2xl font-medium text-[#F8FAFC]">
            Photorealistic 3D Warsaw
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">
            Set <code className="rounded bg-[#090D16] px-1.5 py-0.5 font-mono text-xs text-[#F8FAFC]">VITE_CESIUM_ION_TOKEN</code> in your
            project root <code className="rounded bg-[#090D16] px-1.5 py-0.5 font-mono text-xs text-[#F8FAFC]">.env</code> file and restart the
            Vite dev server to stream Google Photorealistic 3D Tiles over Marszałkowska 94/98.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#090D16]">
      <div ref={containerRef} className="h-full w-full" />

      {/* Tileset connection error banner if Cesium ion request fails */}
      {tilesError && (
        <div className="pointer-events-auto absolute bottom-16 left-4 z-30 max-w-sm rounded-lg border border-[#E87A3E]/50 bg-[#090D16]/90 px-4 py-3 text-xs text-[#F8FAFC] backdrop-blur-xl">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#E87A3E]">
            3D Tiles Notice
          </p>
          <p className="mt-1 text-[#94A3B8]">{tilesError}</p>
        </div>
      )}

      {/* Floating Obsidian Glass Landmark Pins (projected via Cesium postRender) */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {GEODETIC_LANDMARKS.map((pin) => {
          const spec = LANDMARKS.find((l) => l.id === pin.id);
          const isOpen = activeLandmark === pin.id;
          const distanceLabel = spec?.distanceLabel ?? pin.distanceFallback;
          const walkingLabel = spec?.walkingTimeLabel ?? pin.walkingFallback;

          return (
            <div
              key={pin.id}
              ref={(el) => {
                pinDomRefs.current[pin.id] = el;
              }}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                visibility: 'hidden',
                zIndex: isOpen ? 18 : 10,
                willChange: 'transform',
              }}
              className="pointer-events-auto select-none"
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  useHotelStore.getState().setActiveLandmark(isOpen ? null : pin.id);
                }}
                aria-expanded={isOpen}
                aria-label={`${pin.label} (${distanceLabel}, ${walkingLabel})`}
                className={`group flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] backdrop-blur-xl transition-all duration-200 ${
                  isOpen
                    ? 'border-[#E87A3E]/75 bg-[#090D16]/92 text-[#F8FAFC] shadow-[0_0_20px_rgba(232,122,62,0.38)]'
                    : pin.id === 'novotel'
                      ? 'border-[#0E4D5C]/80 bg-[#090D16]/82 text-[#F8FAFC] hover:border-[#E87A3E]/75'
                      : 'border-[#94A3B8]/30 bg-[#090D16]/76 text-[#E2E8F0] hover:border-[#0E4D5C]/85 hover:text-[#F8FAFC]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full transition-colors ${
                    isOpen || pin.id === 'novotel'
                      ? 'bg-[#E87A3E] shadow-[0_0_8px_#E87A3E]'
                      : 'bg-[#166B7F] group-hover:bg-[#E87A3E]'
                  }`}
                />
                <span className="whitespace-nowrap">{pin.label}</span>
              </button>

              {isOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="surface-glass mt-2 w-64 rounded-lg border border-[#0E4D5C]/60 bg-[#090D16]/94 p-3 text-left shadow-[0_18px_40px_rgba(4,7,13,0.82)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold tracking-wide text-[#F8FAFC]">
                        {pin.label}
                      </p>
                      {spec?.architecturalStyle && (
                        <p className="mt-0.5 text-[10px] text-[#94A3B8]">
                          {spec.architecturalStyle}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        useHotelStore.getState().setActiveLandmark(null);
                      }}
                      aria-label="Close landmark popover"
                      className="rounded px-1 text-xs text-[#94A3B8] hover:bg-[#141D2E] hover:text-[#F8FAFC]"
                    >
                      ×
                    </button>
                  </div>

                  <div className="mt-2.5 flex items-center gap-2 border-y border-[#94A3B8]/15 py-1.5 font-mono text-[10px]">
                    <span className="text-[#E87A3E]">{distanceLabel}</span>
                    <span className="text-[#64748B]">·</span>
                    <span className="text-[#F8FAFC]">{walkingLabel}</span>
                    {spec && spec.heightMeters > 0 && (
                      <>
                        <span className="text-[#64748B]">·</span>
                        <span className="text-[#94A3B8]">{spec.heightMeters} m</span>
                      </>
                    )}
                  </div>

                  {spec?.summary && (
                    <p className="mt-2 text-[10.5px] leading-relaxed text-[#94A3B8]">
                      {spec.summary}
                    </p>
                  )}

                  {pin.id === 'novotel' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        useHotelStore.getState().setDrawerOpen(true, 'rooms');
                      }}
                      className="mt-2.5 w-full rounded border border-[#E87A3E]/60 bg-[#E87A3E]/15 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#F8FAFC] transition-colors hover:bg-[#E87A3E]/25"
                    >
                      Explore Rooms & Floor Views
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default WarsawCesiumScene;
