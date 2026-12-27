import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useRef, type ComponentRef } from 'react';
import * as THREE from 'three';
import { STORY_CHAPTERS, type LandmarkId } from '../data/hotelData';
import {
  CHAPTER_CAMERAS,
  ORBIT_DEFAULT_CAMERA,
  SCENE_LANDMARKS,
  getFloorWindowView,
  type ChapterIndex,
} from '../data/sceneCoords';
import { useHotelStore, type CameraMode } from '../store/useHotelStore';

type OrbitControlsHandle = ComponentRef<typeof OrbitControls>;

interface OrbitGoal {
  position: THREE.Vector3 | null;
  target: THREE.Vector3;
  fov: number | null;
}

const WORLD_UP = new THREE.Vector3(0, 1, 0);
/** Continuous story progress knots aligned with CHAPTER_CAMERAS[0..3] */
const STORY_KNOTS: readonly [number, number, number, number] = [0.0, 0.375, 0.625, 1.0];
const STORY_WHEEL_PIXELS_TOTAL = 2400;
const STORY_TOUCH_PIXELS_TOTAL = 1100;
const MAX_STEP_PER_EVENT = 0.09;

/**
 * Pull-back & elevation adjustments for Chapter 0 (Arrival) and default Orbit
 * framing so Novotel's full 33-story silhouette — from Marszałkowska podium
 * (y = 0) to the rooftop blue NOVOTEL neon sign (y ≈ 21.8) — sits cleanly
 * inside the viewport below the top HUD bar without modifying sceneCoords.ts.
 */
const ARRIVAL_PULLBACK_RATIO = 0.36;
const ARRIVAL_POS_Y_OFFSET = 1.3;
const ARRIVAL_TARGET_Y_OFFSET = 3.2;
const ARRIVAL_FOV = 44;
const DRAWER_MIN_DISTANCE = 34.0;
const DRAWER_ANCHOR_Y = 12.4;

interface ResolvedCameraPose {
  position: readonly [number, number, number];
  target: readonly [number, number, number];
  fov: number;
}

function buildAdjustedPose(
  pos: readonly [number, number, number],
  target: readonly [number, number, number],
  pullbackRatio: number,
  posYOffset: number,
  targetYOffset: number,
  fov: number,
): ResolvedCameraPose {
  const dx = pos[0] - target[0];
  const dy = pos[1] - target[1];
  const dz = pos[2] - target[2];

  return {
    position: [
      pos[0] + dx * pullbackRatio,
      pos[1] + dy * pullbackRatio + posYOffset,
      pos[2] + dz * pullbackRatio,
    ],
    target: [target[0], target[1] + targetYOffset, target[2]],
    fov,
  };
}

const ADJUSTED_CHAPTER_CAMERAS: readonly [
  ResolvedCameraPose,
  ResolvedCameraPose,
  ResolvedCameraPose,
  ResolvedCameraPose,
] = [
  buildAdjustedPose(
    CHAPTER_CAMERAS[0].position,
    CHAPTER_CAMERAS[0].target,
    ARRIVAL_PULLBACK_RATIO,
    ARRIVAL_POS_Y_OFFSET,
    ARRIVAL_TARGET_Y_OFFSET,
    ARRIVAL_FOV,
  ),
  {
    position: CHAPTER_CAMERAS[1].position,
    target: CHAPTER_CAMERAS[1].target,
    fov: CHAPTER_CAMERAS[1].fov ?? 44,
  },
  {
    position: CHAPTER_CAMERAS[2].position,
    target: CHAPTER_CAMERAS[2].target,
    fov: CHAPTER_CAMERAS[2].fov ?? 40,
  },
  {
    position: CHAPTER_CAMERAS[3].position,
    target: CHAPTER_CAMERAS[3].target,
    fov: CHAPTER_CAMERAS[3].fov ?? 45,
  },
];

const ADJUSTED_ORBIT_DEFAULT: ResolvedCameraPose = buildAdjustedPose(
  ORBIT_DEFAULT_CAMERA.position,
  ORBIT_DEFAULT_CAMERA.target,
  0.32,
  1.2,
  2.6,
  44,
);

/**
 * Expands vertical FOV on portrait viewports (aspect < 1, e.g. Mobile 390x844)
 * so horizontal sightlines around Novotel, Rondo Dmowskiego, and the western
 * skyline are not tightly cropped while keeping landscape/desktop FOV exact.
 */
function compensateFovForAspect(
  baseFovDeg: number,
  viewportWidth: number,
  viewportHeight: number,
  maxFovDeg = 64,
): number {
  const aspect = viewportWidth / Math.max(1, viewportHeight);
  if (aspect >= 1) return baseFovDeg;

  const scale = THREE.MathUtils.clamp(1 / Math.pow(aspect, 0.52), 1, 1.52);
  const halfRad = Math.atan(
    Math.tan(THREE.MathUtils.degToRad(baseFovDeg) * 0.5) * scale,
  );
  return THREE.MathUtils.clamp(
    THREE.MathUtils.radToDeg(halfRad * 2),
    baseFovDeg,
    maxFovDeg,
  );
}

function isPerspectiveCamera(cam: THREE.Camera): cam is THREE.PerspectiveCamera {
  return (
    'isPerspectiveCamera' in cam &&
    (cam as THREE.PerspectiveCamera).isPerspectiveCamera === true
  );
}

/**
 * Returns true if the DOM event originated inside a drawer, dialog, form control,
 * or independently scrollable UI panel so native story wheel/touch never hijacks it.
 */
function isInsideScrollableOrInteractivePanel(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;

  let current: Element | null = target;
  while (current && current !== document.body && current !== document.documentElement) {
    const tag = current.tagName;
    if (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      tag === 'OPTION' ||
      tag === 'ASIDE' ||
      tag === 'DIALOG'
    ) {
      return true;
    }

    if (
      current.hasAttribute('data-drawer') ||
      current.hasAttribute('data-room-drawer') ||
      current.hasAttribute('data-scrollable') ||
      current.hasAttribute('data-modal') ||
      current.getAttribute('role') === 'dialog'
    ) {
      return true;
    }

    const style = window.getComputedStyle(current);
    const overflowY = style.overflowY;
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      current.scrollHeight > current.clientHeight + 2
    ) {
      return true;
    }

    current = current.parentElement;
  }

  return false;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

function isChapterMidpoint(progress: number): boolean {
  if (progress <= 0.0005) return true;
  return STORY_CHAPTERS.some((spec) => {
    const mid = (spec.scrollRange[0] + spec.scrollRange[1]) / 2;
    return Math.abs(progress - mid) < 0.002;
  });
}

function getDrawerShiftFraction(viewportWidth: number): number {
  if (viewportWidth >= 1024) return 0.36;
  if (viewportWidth >= 640) return 0.24;
  return 0;
}

/**
 * Computes the horizontal screen-right target shift required to frame the subject
 * cleanly inside the left third of the viewport beside the right-side RoomDrawer.
 */
function computeDrawerRightShift(
  cameraPos: THREE.Vector3,
  lookTarget: THREE.Vector3,
  fovDeg: number,
  viewportWidth: number,
  viewportHeight: number,
  forwardScratch: THREE.Vector3,
  rightScratch: THREE.Vector3,
  outShift: THREE.Vector3,
): void {
  const fraction = getDrawerShiftFraction(viewportWidth);
  if (fraction <= 0) {
    outShift.set(0, 0, 0);
    return;
  }

  forwardScratch.subVectors(lookTarget, cameraPos);
  const dist = forwardScratch.length();
  if (dist < 0.001) {
    outShift.set(0, 0, 0);
    return;
  }

  forwardScratch.divideScalar(dist);
  rightScratch.crossVectors(forwardScratch, WORLD_UP);
  if (rightScratch.lengthSq() < 1e-6) {
    outShift.set(0, 0, 0);
    return;
  }
  rightScratch.normalize();

  const aspect = viewportWidth / Math.max(1, viewportHeight);
  const halfHeight = dist * Math.tan(THREE.MathUtils.degToRad(fovDeg) * 0.5);
  const halfWidth = halfHeight * aspect;
  outShift.copy(rightScratch).multiplyScalar(halfWidth * fraction);
}

/**
 * Evaluates either the exact chapter camera pose (after chapter pill / arrow-key step)
 * or a smoothstep-interpolated pose across CHAPTER_CAMERAS[0..3] (during continuous scroll).
 */
function evaluateStoryPose(
  progress: number,
  activeChapter: ChapterIndex,
  exactChapter: boolean,
  outPos: THREE.Vector3,
  outTarget: THREE.Vector3,
): number {
  if (exactChapter) {
    const cam = ADJUSTED_CHAPTER_CAMERAS[activeChapter];
    outPos.set(cam.position[0], cam.position[1], cam.position[2]);
    outTarget.set(cam.target[0], cam.target[1], cam.target[2]);
    return cam.fov;
  }

  const p = THREE.MathUtils.clamp(progress, 0, 1);
  let segIndex = 0;
  for (let i = 0; i < STORY_KNOTS.length - 1; i++) {
    if (p >= STORY_KNOTS[i]) {
      segIndex = i;
    }
  }

  const nextIndex = Math.min(ADJUSTED_CHAPTER_CAMERAS.length - 1, segIndex + 1);
  const startKnot = STORY_KNOTS[segIndex];
  const endKnot = STORY_KNOTS[nextIndex];
  const span = Math.max(1e-5, endKnot - startKnot);
  const rawT = THREE.MathUtils.clamp((p - startKnot) / span, 0, 1);
  const smoothT = rawT * rawT * (3 - 2 * rawT);

  const a = ADJUSTED_CHAPTER_CAMERAS[segIndex];
  const b = ADJUSTED_CHAPTER_CAMERAS[nextIndex];

  outPos.set(
    THREE.MathUtils.lerp(a.position[0], b.position[0], smoothT),
    THREE.MathUtils.lerp(a.position[1], b.position[1], smoothT),
    THREE.MathUtils.lerp(a.position[2], b.position[2], smoothT),
  );
  outTarget.set(
    THREE.MathUtils.lerp(a.target[0], b.target[0], smoothT),
    THREE.MathUtils.lerp(a.target[1], b.target[1], smoothT),
    THREE.MathUtils.lerp(a.target[2], b.target[2], smoothT),
  );

  return THREE.MathUtils.lerp(a.fov, b.fov, smoothT);
}

function applyCameraFov(cam: THREE.Camera, nextFov: number): void {
  if (!isPerspectiveCamera(cam)) return;
  if (Math.abs(nextFov - cam.fov) > 0.001) {
    cam.fov = nextFov;
    cam.updateProjectionMatrix();
  }
}

export function CameraRig() {
  const getThree = useThree((s) => s.get);
  const cameraMode = useHotelStore((s) => s.cameraMode);

  const controlsRef = useRef<OrbitControlsHandle | null>(null);
  const initializedRef = useRef(false);

  // Persistent tracked state across frames (zero per-frame allocations)
  const currentTargetRef = useRef(
    new THREE.Vector3(...ADJUSTED_CHAPTER_CAMERAS[0].target),
  );
  const desiredPosRef = useRef(new THREE.Vector3());
  const desiredTargetRef = useRef(new THREE.Vector3());
  const forwardScratchRef = useRef(new THREE.Vector3());
  const rightScratchRef = useRef(new THREE.Vector3());
  const drawerShiftScratchRef = useRef(new THREE.Vector3());
  const novotelAnchorRef = useRef(
    new THREE.Vector3(
      SCENE_LANDMARKS.novotel.focusTarget[0],
      DRAWER_ANCHOR_Y,
      SCENE_LANDMARKS.novotel.focusTarget[2],
    ),
  );
  const landmarkAnchorRef = useRef(new THREE.Vector3());
  const radialScratchRef = useRef(new THREE.Vector3());

  // Mode, story input, drawer & landmark transition bookkeeping
  const prevModeRef = useRef<CameraMode>(useHotelStore.getState().cameraMode);
  const prevDrawerOpenRef = useRef<boolean>(useHotelStore.getState().drawerOpen);
  const prevChapterRef = useRef<ChapterIndex>(
    useHotelStore.getState().activeChapter,
  );
  const prevLandmarkRef = useRef<LandmarkId | null>(
    useHotelStore.getState().activeLandmark,
  );
  const storyInputModeRef = useRef<'chapter' | 'continuous'>('chapter');
  const lastWheelProgressRef = useRef<number>(
    useHotelStore.getState().storyProgress,
  );
  const storyLandmarkOverrideRef = useRef<LandmarkId | null>(null);

  // Orbit one-shot transitions (immediately cancelled when user drags)
  const orbitGoalRef = useRef<OrbitGoal | null>(null);
  const orbitDrawerOffsetRef = useRef(new THREE.Vector3());
  const orbitDrawerAppliedRef = useRef(false);

  // Touch tracking for native story swipe
  const touchActiveRef = useRef(false);
  const touchLastYRef = useRef(0);

  // Initialize exact starting pose on mount before first frame
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    const { camera, size } = getThree();
    const state = useHotelStore.getState();
    let initFov = ARRIVAL_FOV;

    if (state.cameraMode === 'floor-preview') {
      const view = getFloorWindowView(state.previewFloor);
      camera.position.set(...view.position);
      currentTargetRef.current.set(...view.target);
      initFov = compensateFovForAspect(
        view.fov ?? 46,
        size.width,
        size.height,
        58,
      );
    } else if (state.cameraMode === 'orbit') {
      camera.position.set(...ADJUSTED_ORBIT_DEFAULT.position);
      currentTargetRef.current.set(...ADJUSTED_ORBIT_DEFAULT.target);
      initFov = compensateFovForAspect(
        ADJUSTED_ORBIT_DEFAULT.fov,
        size.width,
        size.height,
      );
    } else {
      const ch = ADJUSTED_CHAPTER_CAMERAS[state.activeChapter];
      camera.position.set(...ch.position);
      currentTargetRef.current.set(...ch.target);
      initFov = compensateFovForAspect(ch.fov, size.width, size.height);
    }

    applyCameraFov(camera, initFov);
    camera.lookAt(currentTargetRef.current);

    if (controlsRef.current) {
      controlsRef.current.target.copy(currentTargetRef.current);
      controlsRef.current.update();
    }
  }, [getThree]);

  // Native window wheel, touch swipe, and ArrowUp/ArrowDown listeners for Story Mode
  // (Strictly avoids @react-three/drei <ScrollControls> per novotel-standards.md Rule 1)
  useEffect(() => {
    const advanceStoryByStep = (step: number) => {
      const state = useHotelStore.getState();
      if (state.drawerOpen || state.cameraMode !== 'story') return;
      if (Math.abs(step) < 1e-5) return;

      const nextProgress = THREE.MathUtils.clamp(state.storyProgress + step, 0, 1);
      storyInputModeRef.current = 'continuous';
      storyLandmarkOverrideRef.current = null;
      lastWheelProgressRef.current = nextProgress;
      state.setStoryProgress(nextProgress);
    };

    const handleWheel = (event: WheelEvent) => {
      const state = useHotelStore.getState();
      if (state.drawerOpen || state.cameraMode !== 'story') return;
      if (isInsideScrollableOrInteractivePanel(event.target)) return;

      let deltaY = event.deltaY;
      if (event.deltaMode === 1) {
        deltaY *= 32; // Line mode
      } else if (event.deltaMode === 2) {
        deltaY *= 400; // Page mode
      }

      const step = THREE.MathUtils.clamp(
        deltaY / STORY_WHEEL_PIXELS_TOTAL,
        -MAX_STEP_PER_EVENT,
        MAX_STEP_PER_EVENT,
      );
      advanceStoryByStep(step);
    };

    const handleTouchStart = (event: TouchEvent) => {
      const state = useHotelStore.getState();
      if (
        state.drawerOpen ||
        state.cameraMode !== 'story' ||
        event.touches.length !== 1 ||
        isInsideScrollableOrInteractivePanel(event.target)
      ) {
        touchActiveRef.current = false;
        return;
      }

      touchActiveRef.current = true;
      touchLastYRef.current = event.touches[0].clientY;
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (!touchActiveRef.current || event.touches.length !== 1) return;
      const state = useHotelStore.getState();
      if (state.drawerOpen || state.cameraMode !== 'story') {
        touchActiveRef.current = false;
        return;
      }

      const currentY = event.touches[0].clientY;
      const deltaY = touchLastYRef.current - currentY;
      touchLastYRef.current = currentY;

      const step = THREE.MathUtils.clamp(
        deltaY / STORY_TOUCH_PIXELS_TOTAL,
        -MAX_STEP_PER_EVENT,
        MAX_STEP_PER_EVENT,
      );
      advanceStoryByStep(step);
    };

    const handleTouchEnd = () => {
      touchActiveRef.current = false;
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      const state = useHotelStore.getState();
      if (state.drawerOpen || state.cameraMode !== 'story') return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableTarget(event.target) || isEditableTarget(document.activeElement)) {
        return;
      }

      if (event.key === 'ArrowDown' || event.key === 'PageDown') {
        event.preventDefault();
        const nextChapter = Math.min(3, state.activeChapter + 1) as ChapterIndex;
        storyInputModeRef.current = 'chapter';
        storyLandmarkOverrideRef.current = null;
        state.setActiveChapter(nextChapter, true);
      } else if (event.key === 'ArrowUp' || event.key === 'PageUp') {
        event.preventDefault();
        const prevChapter = Math.max(0, state.activeChapter - 1) as ChapterIndex;
        storyInputModeRef.current = 'chapter';
        storyLandmarkOverrideRef.current = null;
        state.setActiveChapter(prevChapter, true);
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleOrbitStart = useCallback(() => {
    // Immediately yield to user drag/zoom so orbit controls never fight input
    orbitGoalRef.current = null;
    const state = useHotelStore.getState();
    if (state.cameraTransitioning) {
      state.setCameraTransitioning(false);
    }
  }, []);

  useFrame((rootState, rawDelta) => {
    const { camera, size } = rootState;
    const delta = Math.min(rawDelta, 0.1);
    const state = useHotelStore.getState();
    const {
      cameraMode: mode,
      activeChapter,
      storyProgress,
      previewFloor,
      drawerOpen,
      activeLandmark,
      cameraTransitioning,
    } = state;

    const controls = controlsRef.current;
    const prevMode = prevModeRef.current;
    const prevDrawerOpen = prevDrawerOpenRef.current;
    const prevChapter = prevChapterRef.current;
    const prevLandmark = prevLandmarkRef.current;

    const modeChanged = mode !== prevMode;
    const drawerChanged = drawerOpen !== prevDrawerOpen;
    const chapterChanged = activeChapter !== prevChapter;
    const landmarkChanged = activeLandmark !== prevLandmark;

    // Detect external storyProgress jumps (e.g. chapter pill click or resetExperience)
    if (Math.abs(storyProgress - lastWheelProgressRef.current) > 1e-4) {
      storyInputModeRef.current = isChapterMidpoint(storyProgress)
        ? 'chapter'
        : 'continuous';
      lastWheelProgressRef.current = storyProgress;
    }

    if (chapterChanged) {
      storyLandmarkOverrideRef.current = null;
    } else if (landmarkChanged && mode === 'story') {
      storyLandmarkOverrideRef.current = activeLandmark;
    }

    // Handle mode transitions cleanly without harsh snapping
    if (modeChanged) {
      storyLandmarkOverrideRef.current = null;
      orbitGoalRef.current = null;

      if (mode === 'orbit' && controls) {
        controls.target.copy(currentTargetRef.current);
        controls.update();
        orbitDrawerOffsetRef.current.set(0, 0, 0);
        orbitDrawerAppliedRef.current = false;

        // When exiting first-person floor window preview into orbit, glide smoothly
        // back to the panoramic exterior orbit vantage point.
        if (prevMode === 'floor-preview') {
          const targetVec = new THREE.Vector3(...ADJUSTED_ORBIT_DEFAULT.target);
          const posVec = new THREE.Vector3(...ADJUSTED_ORBIT_DEFAULT.position);
          const goalFov = compensateFovForAspect(
            ADJUSTED_ORBIT_DEFAULT.fov,
            size.width,
            size.height,
          );

          if (drawerOpen) {
            computeDrawerRightShift(
              posVec,
              targetVec,
              goalFov,
              size.width,
              size.height,
              forwardScratchRef.current,
              rightScratchRef.current,
              drawerShiftScratchRef.current,
            );
            targetVec.add(drawerShiftScratchRef.current);
            orbitDrawerOffsetRef.current.copy(drawerShiftScratchRef.current);
            orbitDrawerAppliedRef.current = true;
          }

          orbitGoalRef.current = {
            position: posVec,
            target: targetVec,
            fov: goalFov,
          };
        }
      }
    }

    // -------------------------------------------------------------------------
    // MODE 1: FLOOR VIEWPOINT MODE ('floor-preview')
    // -------------------------------------------------------------------------
    if (mode === 'floor-preview') {
      const view = getFloorWindowView(previewFloor);
      const desiredPos = desiredPosRef.current.set(
        view.position[0],
        view.position[1],
        view.position[2],
      );
      const desiredTarget = desiredTargetRef.current.set(
        view.target[0],
        view.target[1],
        view.target[2],
      );
      const desiredFov = compensateFovForAspect(
        view.fov ?? 46,
        size.width,
        size.height,
        58,
      );
      const lambda = 5.5;

      camera.position.set(
        THREE.MathUtils.damp(camera.position.x, desiredPos.x, lambda, delta),
        THREE.MathUtils.damp(camera.position.y, desiredPos.y, lambda, delta),
        THREE.MathUtils.damp(camera.position.z, desiredPos.z, lambda, delta),
      );

      currentTargetRef.current.set(
        THREE.MathUtils.damp(
          currentTargetRef.current.x,
          desiredTarget.x,
          lambda,
          delta,
        ),
        THREE.MathUtils.damp(
          currentTargetRef.current.y,
          desiredTarget.y,
          lambda,
          delta,
        ),
        THREE.MathUtils.damp(
          currentTargetRef.current.z,
          desiredTarget.z,
          lambda,
          delta,
        ),
      );

      let fovDelta = 0;
      if (isPerspectiveCamera(camera)) {
        const nextFov = THREE.MathUtils.damp(camera.fov, desiredFov, lambda, delta);
        applyCameraFov(camera, nextFov);
        fovDelta = Math.abs(camera.fov - desiredFov);
      }

      camera.lookAt(currentTargetRef.current);

      if (
        cameraTransitioning &&
        camera.position.distanceTo(desiredPos) < 0.04 &&
        currentTargetRef.current.distanceTo(desiredTarget) < 0.05 &&
        fovDelta < 0.05
      ) {
        state.setCameraTransitioning(false);
      }
    }

    // -------------------------------------------------------------------------
    // MODE 2: FREE 360° ORBIT MODE ('orbit')
    // -------------------------------------------------------------------------
    else if (mode === 'orbit' && controls) {
      const currentFov = isPerspectiveCamera(camera) ? camera.fov : 42;

      // Smoothly shift lookAt target along camera right vector when drawer opens/closes
      if (drawerChanged && !modeChanged) {
        if (drawerOpen && !orbitDrawerAppliedRef.current) {
          computeDrawerRightShift(
            camera.position,
            controls.target,
            currentFov,
            size.width,
            size.height,
            forwardScratchRef.current,
            rightScratchRef.current,
            drawerShiftScratchRef.current,
          );
          orbitDrawerOffsetRef.current.copy(drawerShiftScratchRef.current);
          orbitDrawerAppliedRef.current = true;

          const shiftedTarget = controls.target
            .clone()
            .add(orbitDrawerOffsetRef.current);
          orbitGoalRef.current = {
            position: orbitGoalRef.current?.position ?? null,
            target: shiftedTarget,
            fov: orbitGoalRef.current?.fov ?? null,
          };
        } else if (!drawerOpen && orbitDrawerAppliedRef.current) {
          const restoredTarget = controls.target
            .clone()
            .sub(orbitDrawerOffsetRef.current);
          orbitDrawerOffsetRef.current.set(0, 0, 0);
          orbitDrawerAppliedRef.current = false;

          orbitGoalRef.current = {
            position: orbitGoalRef.current?.position ?? null,
            target: restoredTarget,
            fov: orbitGoalRef.current?.fov ?? null,
          };
        }
      }

      // Smoothly focus clicked landmark in orbit mode without fighting user drag
      if (landmarkChanged && activeLandmark && !modeChanged) {
        const anchor = SCENE_LANDMARKS[activeLandmark];
        const focusTarget = new THREE.Vector3(...anchor.focusTarget);

        // Preserve current horizontal viewing bearing around the landmark
        radialScratchRef.current.subVectors(camera.position, focusTarget);
        radialScratchRef.current.y = 0;
        if (radialScratchRef.current.lengthSq() < 1) {
          radialScratchRef.current.set(0.55, 0, 0.835);
        }
        radialScratchRef.current.normalize();

        const viewDist = THREE.MathUtils.clamp(
          anchor.approximateHeight * 0.85 + 13,
          15,
          36,
        );
        const focusPos = new THREE.Vector3(
          focusTarget.x + radialScratchRef.current.x * viewDist,
          Math.max(7.5, focusTarget.y + anchor.approximateHeight * 0.22 + 3.5),
          focusTarget.z + radialScratchRef.current.z * viewDist,
        );

        if (drawerOpen) {
          computeDrawerRightShift(
            focusPos,
            focusTarget,
            ORBIT_DEFAULT_CAMERA.fov ?? 42,
            size.width,
            size.height,
            forwardScratchRef.current,
            rightScratchRef.current,
            drawerShiftScratchRef.current,
          );
          focusTarget.add(drawerShiftScratchRef.current);
          orbitDrawerOffsetRef.current.copy(drawerShiftScratchRef.current);
          orbitDrawerAppliedRef.current = true;
        }

        orbitGoalRef.current = {
          position: focusPos,
          target: focusTarget,
          fov: compensateFovForAspect(
            ADJUSTED_ORBIT_DEFAULT.fov,
            size.width,
            size.height,
          ),
        };
      }

      const goal = orbitGoalRef.current;
      if (goal) {
        const lambda = 5.0;
        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          goal.target.x,
          lambda,
          delta,
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          goal.target.y,
          lambda,
          delta,
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          goal.target.z,
          lambda,
          delta,
        );

        let posSettled = true;
        if (goal.position) {
          camera.position.set(
            THREE.MathUtils.damp(
              camera.position.x,
              goal.position.x,
              lambda,
              delta,
            ),
            THREE.MathUtils.damp(
              camera.position.y,
              goal.position.y,
              lambda,
              delta,
            ),
            THREE.MathUtils.damp(
              camera.position.z,
              goal.position.z,
              lambda,
              delta,
            ),
          );
          posSettled = camera.position.distanceTo(goal.position) < 0.05;
        }

        let fovSettled = true;
        if (goal.fov !== null && isPerspectiveCamera(camera)) {
          const nextFov = THREE.MathUtils.damp(camera.fov, goal.fov, lambda, delta);
          applyCameraFov(camera, nextFov);
          fovSettled = Math.abs(camera.fov - goal.fov) < 0.05;
        }

        const targetSettled = controls.target.distanceTo(goal.target) < 0.05;
        if (posSettled && targetSettled && fovSettled) {
          orbitGoalRef.current = null;
          if (cameraTransitioning) {
            state.setCameraTransitioning(false);
          }
        }
      } else if (cameraTransitioning) {
        state.setCameraTransitioning(false);
      }

      controls.update();
      currentTargetRef.current.copy(controls.target);
    }

    // -------------------------------------------------------------------------
    // MODE 3: STORY MODE ('story')
    // -------------------------------------------------------------------------
    else {
      const desiredPos = desiredPosRef.current;
      const desiredTarget = desiredTargetRef.current;
      const baseStoryFov = evaluateStoryPose(
        storyProgress,
        activeChapter,
        storyInputModeRef.current === 'chapter',
        desiredPos,
        desiredTarget,
      );
      let desiredFov = compensateFovForAspect(
        baseStoryFov,
        size.width,
        size.height,
      );

      // Optional gentle landmark glance if user explicitly clicked a landmark pin
      if (!drawerOpen && storyLandmarkOverrideRef.current) {
        const anchor = SCENE_LANDMARKS[storyLandmarkOverrideRef.current];
        landmarkAnchorRef.current.set(
          anchor.focusTarget[0],
          anchor.focusTarget[1],
          anchor.focusTarget[2],
        );
        desiredTarget.lerp(landmarkAnchorRef.current, 0.65);
      }

      // Drawer Left-Third Framing: ensure the full 33-story Novotel tower (podium
      // through rooftop blue NOVOTEL neon sign) stays cleanly framed in the left
      // third beside the right-side RoomDrawer, returning smoothly when closed.
      if (drawerOpen) {
        desiredTarget.lerp(novotelAnchorRef.current, 0.9);
        desiredFov = compensateFovForAspect(
          Math.max(baseStoryFov, ARRIVAL_FOV),
          size.width,
          size.height,
        );

        radialScratchRef.current.subVectors(desiredPos, novotelAnchorRef.current);
        const distToNovotel = radialScratchRef.current.length();
        if (distToNovotel > 0.001 && distToNovotel < DRAWER_MIN_DISTANCE) {
          radialScratchRef.current
            .divideScalar(distToNovotel)
            .multiplyScalar(DRAWER_MIN_DISTANCE);
          desiredPos.copy(novotelAnchorRef.current).add(radialScratchRef.current);
          desiredPos.y = Math.max(desiredPos.y, 14.2);
        }

        computeDrawerRightShift(
          desiredPos,
          desiredTarget,
          desiredFov,
          size.width,
          size.height,
          forwardScratchRef.current,
          rightScratchRef.current,
          drawerShiftScratchRef.current,
        );
        desiredTarget.add(drawerShiftScratchRef.current);
      }

      const lambda = drawerOpen ? 5.0 : 4.5;

      camera.position.set(
        THREE.MathUtils.damp(camera.position.x, desiredPos.x, lambda, delta),
        THREE.MathUtils.damp(camera.position.y, desiredPos.y, lambda, delta),
        THREE.MathUtils.damp(camera.position.z, desiredPos.z, lambda, delta),
      );

      currentTargetRef.current.set(
        THREE.MathUtils.damp(
          currentTargetRef.current.x,
          desiredTarget.x,
          lambda,
          delta,
        ),
        THREE.MathUtils.damp(
          currentTargetRef.current.y,
          desiredTarget.y,
          lambda,
          delta,
        ),
        THREE.MathUtils.damp(
          currentTargetRef.current.z,
          desiredTarget.z,
          lambda,
          delta,
        ),
      );

      let fovDelta = 0;
      if (isPerspectiveCamera(camera)) {
        const nextFov = THREE.MathUtils.damp(camera.fov, desiredFov, lambda, delta);
        applyCameraFov(camera, nextFov);
        fovDelta = Math.abs(camera.fov - desiredFov);
      }

      camera.lookAt(currentTargetRef.current);

      if (
        cameraTransitioning &&
        camera.position.distanceTo(desiredPos) < 0.05 &&
        currentTargetRef.current.distanceTo(desiredTarget) < 0.05 &&
        fovDelta < 0.05
      ) {
        state.setCameraTransitioning(false);
      }
    }

    prevModeRef.current = mode;
    prevDrawerOpenRef.current = drawerOpen;
    prevChapterRef.current = activeChapter;
    prevLandmarkRef.current = activeLandmark;
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enabled={cameraMode === 'orbit'}
      enableDamping
      dampingFactor={0.06}
      minDistance={8}
      maxDistance={65}
      minPolarAngle={0.18}
      maxPolarAngle={Math.PI / 2 - 0.06}
      onStart={handleOrbitStart}
    />
  );
}

export default CameraRig;
