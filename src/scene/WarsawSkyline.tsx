import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  NOVOTEL,
  PKIN,
  PKO_ROTUNDA,
  RONDO_DMOWSKIEGO,
  SCENE_LANDMARKS,
  VARSO_TOWER,
  WARSAW_AXES,
  WIDOK_TOWERS,
  ZLOTA_44,
  type SceneLandmarkId,
} from '../data/sceneCoords';
import { LANDMARKS, type LandmarkSpec } from '../data/hotelData';
import { selectNightFactor, useHotelStore } from '../store/useHotelStore';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a subtle matte obsidian window-speck emissive texture shared by
 * instanced surrounding Warsaw architectural-maquette city blocks.
 */
function createCitySpeckTexture(): THREE.CanvasTexture {
  const rng = mulberry32(202604);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const rows = 28;
    const cols = 12;
    const rowH = canvas.height / rows;
    const colW = canvas.width / cols;

    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        const roll = rng();
        if (roll < 0.17) {
          const warm = rng() < 0.72;
          const alpha = 0.22 + rng() * 0.45;
          ctx.fillStyle = warm
            ? `rgba(232, 146, 86, ${alpha.toFixed(2)})`
            : `rgba(118, 178, 204, ${(alpha * 0.72).toFixed(2)})`;
          ctx.fillRect(
            c * colW + 4,
            r * rowH + 5,
            Math.max(2, colW - 8),
            Math.max(2, rowH * 0.36),
          );
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates contemporary dark curtain-wall glass texture with subtle illuminated
 * office bands for Varso Tower, Złota 44, and Widok Towers.
 */
function createGlassTowerTextures(
  seed: number,
  warmRatio: number,
): { colorMap: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const rng = mulberry32(seed);
  const cCanvas = document.createElement('canvas');
  cCanvas.width = 512;
  cCanvas.height = 1024;
  const cCtx = cCanvas.getContext('2d');

  const eCanvas = document.createElement('canvas');
  eCanvas.width = 512;
  eCanvas.height = 1024;
  const eCtx = eCanvas.getContext('2d');

  if (cCtx && eCtx) {
    cCtx.fillStyle = '#0F1B2B';
    cCtx.fillRect(0, 0, cCanvas.width, cCanvas.height);

    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, eCanvas.width, eCanvas.height);

    const floors = 42;
    const cols = 14;
    const fH = cCanvas.height / floors;
    const cW = cCanvas.width / cols;

    for (let f = 0; f < floors; f++) {
      const y = f * fH;
      // Horizontal floor slab dark mullion
      cCtx.fillStyle = '#1B2B40';
      cCtx.fillRect(0, y, cCanvas.width, 3);

      const floorLitBias = rng() < 0.28 ? 0.55 : 0.14;
      for (let c = 0; c < cols; c++) {
        const x = c * cW;
        cCtx.fillStyle = '#19283C';
        cCtx.fillRect(x, y, 2, fH);

        if (rng() < floorLitBias) {
          const isWarm = rng() < warmRatio;
          const intensity = 0.25 + rng() * 0.55;
          eCtx.fillStyle = isWarm
            ? `rgba(242, 168, 108, ${intensity.toFixed(2)})`
            : `rgba(130, 198, 224, ${(intensity * 0.85).toFixed(2)})`;
          eCtx.fillRect(x + 3, y + 5, cW - 6, fH - 9);
        }
      }
    }
  }

  const colorMap = new THREE.CanvasTexture(cCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.anisotropy = 4;

  const emissiveMap = new THREE.CanvasTexture(eCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.anisotropy = 4;

  return { colorMap, emissiveMap };
}

/**
 * Generates crisp monumental limestone facade textures for PKiN
 * (vertical pilasters, recessed arched/rectangular window bays,
 * horizontal stone cornice bands, and subtle warm architectural uplighting).
 */
function createPkinFacadeTextures(): {
  colorMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const rng = mulberry32(195507);
  const w = 512;
  const h = 1024;

  const cCanvas = document.createElement('canvas');
  cCanvas.width = w;
  cCanvas.height = h;
  const cCtx = cCanvas.getContext('2d');

  const rCanvas = document.createElement('canvas');
  rCanvas.width = w;
  rCanvas.height = h;
  const rCtx = rCanvas.getContext('2d');

  const eCanvas = document.createElement('canvas');
  eCanvas.width = w;
  eCanvas.height = h;
  const eCtx = eCanvas.getContext('2d');

  if (cCtx && rCtx && eCtx) {
    // Pale Warsaw sandstone / limestone base
    cCtx.fillStyle = '#9D968A';
    cCtx.fillRect(0, 0, w, h);

    rCtx.fillStyle = '#E0E0E0'; // matte carved limestone (~0.88)
    rCtx.fillRect(0, 0, w, h);

    // Subtle warm upward architectural floodlight wash on the limestone
    const uplightGrad = eCtx.createLinearGradient(0, h, 0, 0);
    uplightGrad.addColorStop(0, 'rgba(220, 140, 82, 0.34)');
    uplightGrad.addColorStop(0.45, 'rgba(195, 130, 86, 0.16)');
    uplightGrad.addColorStop(0.85, 'rgba(130, 152, 175, 0.10)');
    uplightGrad.addColorStop(1, 'rgba(232, 150, 92, 0.28)');
    eCtx.fillStyle = uplightGrad;
    eCtx.fillRect(0, 0, w, h);

    // Subtle ashlar stone masonry horizontal courses
    const courseStep = 16;
    for (let y = 0; y < h; y += courseStep) {
      const shade = Math.round((rng() - 0.5) * 14);
      cCtx.fillStyle = `rgb(${156 + shade}, ${149 + shade}, ${138 + shade})`;
      cCtx.fillRect(0, y, w, courseStep);
      cCtx.fillStyle = 'rgba(28, 25, 22, 0.18)';
      cCtx.fillRect(0, y + courseStep - 1, w, 1);
    }

    const stories = 16;
    const bays = 8;
    const storyH = h / stories;
    const bayW = w / bays;

    // Prominent vertical classical limestone pilasters
    for (let b = 0; b <= bays; b++) {
      const px = b * bayW;
      const pilW = b === 0 || b === bays ? 14 : 11;
      cCtx.fillStyle = '#B2ABA0';
      cCtx.fillRect(px - pilW / 2, 0, pilW, h);
      // Pilaster side shadow flutes
      cCtx.fillStyle = 'rgba(24, 22, 20, 0.36)';
      cCtx.fillRect(px + pilW / 2, 0, 3, h);
      cCtx.fillStyle = 'rgba(255, 250, 240, 0.18)';
      cCtx.fillRect(px - pilW / 2 - 2, 0, 2, h);
    }

    // Recessed window bays and carved horizontal cornice bands
    for (let s = 0; s < stories; s++) {
      const y0 = s * storyH;

      // Every 4th story has a bold projecting stone entablature cornice
      const isMajorCornice = s % 4 === 0;
      cCtx.fillStyle = isMajorCornice ? '#BAB3A7' : '#A69F93';
      cCtx.fillRect(0, y0, w, isMajorCornice ? 11 : 6);
      cCtx.fillStyle = 'rgba(20, 18, 16, 0.45)';
      cCtx.fillRect(0, y0 + (isMajorCornice ? 11 : 6), w, isMajorCornice ? 5 : 2.5);

      // Warm cornice uplight rim
      if (isMajorCornice) {
        eCtx.fillStyle = 'rgba(236, 152, 90, 0.34)';
        eCtx.fillRect(0, y0 + 2, w, 8);
      }

      const winY = y0 + (isMajorCornice ? 19 : 14);
      const winH = storyH - (isMajorCornice ? 26 : 21);

      for (let b = 0; b < bays; b++) {
        const winX = b * bayW + 14;
        const winW = bayW - 28;

        // Deep stone window reveal
        cCtx.fillStyle = '#1D222B';
        cCtx.fillRect(winX, winY, winW, winH);

        // Dark reflective glass roughness inside window recess
        rCtx.fillStyle = '#383838';
        rCtx.fillRect(winX + 2, winY + 2, winW - 4, winH - 4);

        // Stone window sill & mullions
        cCtx.fillStyle = '#ACA599';
        cCtx.fillRect(winX - 2, winY + winH, winW + 4, 3);
        cCtx.fillStyle = '#4B4843';
        cCtx.fillRect(winX + winW / 2 - 1, winY, 2, winH);
        cCtx.fillRect(winX, winY + winH * 0.42, winW, 2);

        // Occasional subtle warm interior hall / exhibition room glow
        if (rng() < 0.24) {
          const alpha = 0.26 + rng() * 0.42;
          eCtx.fillStyle = `rgba(255, 206, 146, ${alpha.toFixed(2)})`;
          eCtx.fillRect(winX + 2, winY + 2, winW - 4, winH - 4);
        }
      }
    }
  }

  const configure = (canvas: HTMLCanvasElement, isSRGB: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    colorMap: configure(cCanvas, true),
    roughnessMap: configure(rCanvas, false),
    emissiveMap: configure(eCanvas, true),
  };
}

/**
 * Generates an illuminated circular architectural clock face for PKiN's clock tower.
 */
function createClockFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const cx = 128;
    const cy = 128;
    const r = 114;

    // Warm illuminated clock dial
    const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, r);
    grad.addColorStop(0, '#FFF4DC');
    grad.addColorStop(0.78, '#F6CE92');
    grad.addColorStop(1, '#D88E4A');

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Dark bronze outer bezel
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#2B2622';
    ctx.stroke();

    // Hour tick marks
    ctx.strokeStyle = '#1E1A18';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const inner = i % 3 === 0 ? r * 0.72 : r * 0.8;
      ctx.lineWidth = i % 3 === 0 ? 6 : 3.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * (r * 0.92), cy + Math.sin(a) * (r * 0.92));
      ctx.stroke();
    }

    // Clock hands (approx. 20:40 twilight hour)
    ctx.lineCap = 'round';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx - 48, cy + 28);
    ctx.stroke();

    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx - 68, cy - 36);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#1E1A18';
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates dark reflective asphalt road texture with subtle dashed lane lines
 * and central Warsaw tramway rails.
 */
function createRoadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#0C121D';
    ctx.fillRect(0, 0, 256, 512);

    // Subtle damp wheel tracks
    ctx.fillStyle = 'rgba(22, 34, 52, 0.45)';
    ctx.fillRect(36, 0, 44, 512);
    ctx.fillRect(176, 0, 44, 512);

    // Central tramway track bed & metallic rails
    ctx.fillStyle = '#101826';
    ctx.fillRect(108, 0, 40, 512);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.fillRect(114, 0, 2, 512);
    ctx.fillRect(124, 0, 2, 512);
    ctx.fillRect(130, 0, 2, 512);
    ctx.fillRect(140, 0, 2, 512);

    // Crisp dashed lane markings
    ctx.fillStyle = 'rgba(226, 232, 240, 0.28)';
    for (let y = 16; y < 512; y += 64) {
      ctx.fillRect(58, y, 3, 28);
      ctx.fillRect(195, y, 3, 28);
    }

    // Curb edge lines
    ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.fillRect(6, 0, 3, 512);
    ctx.fillRect(247, 0, 3, 512);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 24);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a sculpted angled sail BufferGeometry for Złota 44 (Daniel Libeskind).
 */
function createZlota44Geometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const hw = ZLOTA_44.width / 2;
  const hd = ZLOTA_44.depth / 2;

  // Faceted wing/sail floorplan
  shape.moveTo(-hw, -hd * 0.75);
  shape.lineTo(hw * 0.75, -hd);
  shape.lineTo(hw, hd * 0.35);
  shape.lineTo(hw * 0.2, hd);
  shape.lineTo(-hw * 0.85, hd * 0.7);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: ZLOTA_44.height,
    bevelEnabled: false,
    steps: 24,
  });

  // Rotate so extrusion extends along +Y
  geo.rotateX(-Math.PI / 2);

  // Sculpt graceful sweeping sail taper & diagonal crown cut
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, y / ZLOTA_44.height));

    // Gentle sculptural curve & narrowing toward upper sail tip
    const taperX = 1 - t * 0.34;
    const taperZ = 1 - t * 0.26;
    const curveShiftX = Math.sin(t * Math.PI * 0.85) * 0.75;
    const curveShiftZ = -t * 0.45;

    // Dramatic diagonal crown slash above 76% height
    const diagonalCut = t > 0.76 ? ((x + hw) / (hw * 2)) * 4.4 * ((t - 0.76) / 0.24) : 0;

    pos.setXYZ(
      i,
      x * taperX + curveShiftX,
      Math.max(0, y - diagonalCut),
      z * taperZ + curveShiftZ,
    );
  }

  geo.computeVertexNormals();
  return geo;
}

interface CityBlockDatum {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  tone: number;
}

/**
 * Generates deterministic surrounding Warsaw architectural-maquette city blocks
 * while strictly clearing street corridors, all 7 hero landmarks, and camera sightlines.
 */
function generateCityBlocks(): CityBlockDatum[] {
  const rng = mulberry32(84217);
  const blocks: CityBlockDatum[] = [];

  const exclusionZones: ReadonlyArray<{ x: number; z: number; r: number }> = [
    { x: NOVOTEL.center[0], z: NOVOTEL.center[2], r: 5.8 },
    { x: RONDO_DMOWSKIEGO.center[0], z: RONDO_DMOWSKIEGO.center[2], r: 5.4 },
    { x: PKO_ROTUNDA.center[0], z: PKO_ROTUNDA.center[2], r: 4.2 },
    { x: WIDOK_TOWERS.center[0], z: WIDOK_TOWERS.center[2], r: 4.8 },
    { x: PKIN.center[0], z: PKIN.center[2], r: 10.6 },
    { x: ZLOTA_44.center[0], z: ZLOTA_44.center[2], r: 5.2 },
    { x: VARSO_TOWER.center[0], z: VARSO_TOWER.center[2], r: 6.2 },
    // Keep Chapter 0 & 1 foreground approach uncluttered
    { x: 14.5, z: 18.5, r: 5.5 },
    { x: -4.0, z: 14.5, r: 4.5 },
    { x: -12.0, z: 10.5, r: 4.5 },
  ];

  const isClear = (x: number, z: number, halfW: number, halfD: number): boolean => {
    const pad = Math.max(halfW, halfD) + 0.9;

    // Clear Aleje Jerozolimskie (X-axis at z = -2.0)
    if (Math.abs(z - WARSAW_AXES.alejeJerozolimskie.z) < WARSAW_AXES.alejeJerozolimskie.width / 2 + pad) {
      return false;
    }

    // Clear Marszałkowska (Z-axis at x = -6.5)
    if (Math.abs(x - WARSAW_AXES.marszalkowska.x) < WARSAW_AXES.marszalkowska.width / 2 + pad) {
      return false;
    }

    // Clear secondary urban cross-streets for authentic Warsaw city-grid rhythm
    if (Math.abs(z - 12.0) < 1.3 + halfD * 0.5) return false;
    if (Math.abs(z + 18.0) < 1.3 + halfD * 0.5) return false;
    if (Math.abs(x - 10.5) < 1.3 + halfW * 0.5) return false;
    if (Math.abs(x + 29.0) < 1.2 + halfW * 0.5) return false;

    for (const zone of exclusionZones) {
      const dx = x - zone.x;
      const dz = z - zone.z;
      if (dx * dx + dz * dz < (zone.r + pad * 0.65) * (zone.r + pad * 0.65)) {
        return false;
      }
    }

    return true;
  };

  for (let gx = -64; gx <= 40; gx += 5.4) {
    for (let gz = -58; gz <= 42; gz += 5.4) {
      const x = gx + (rng() - 0.5) * 1.6;
      const z = gz + (rng() - 0.5) * 1.6;
      const w = 2.1 + rng() * 2.5;
      const d = 1.9 + rng() * 2.4;

      if (!isClear(x, z, w / 2, d / 2)) continue;

      // Taller modern high-rises clustered in far NW Wola business district (-X, -Z),
      // lower mid-century Śródmieście blocks near foreground
      const distToWola = Math.hypot(x + 36, z + 28);
      const distToOrigin = Math.hypot(x, z);
      let h = 2.6 + rng() * 4.8;

      if (distToWola < 26 && rng() < 0.34) {
        h = 8.5 + rng() * 11.5;
      } else if (distToOrigin < 20) {
        h = 2.2 + rng() * 3.8;
      }

      blocks.push({
        x,
        z,
        w,
        h,
        d,
        rotY: rng() < 0.85 ? 0 : (rng() - 0.5) * 0.14,
        tone: rng(),
      });
    }
  }

  return blocks;
}

interface TrafficAgent {
  mode: 'aleje' | 'marszalkowska' | 'rondo';
  direction: 1 | -1;
  laneOffset: number;
  position: number; // along road [-70..60] or angle [0..2PI] for rondo
  speed: number;
  streakLength: number;
}

const TRAFFIC_COUNT = 84;

function generateTrafficAgents(): TrafficAgent[] {
  const rng = mulberry32(99103);
  const agents: TrafficAgent[] = [];

  for (let i = 0; i < TRAFFIC_COUNT; i++) {
    if (i < 38) {
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const laneIdx = i % 4 < 2 ? 0.52 : 1.05;
      agents.push({
        mode: 'aleje',
        direction: dir,
        // Right-hand traffic: eastbound (+X) on south side (+Z), westbound (-X) on north side (-Z)
        laneOffset: dir === 1 ? laneIdx : -laneIdx,
        position: -70 + rng() * 130,
        speed: 4.5 + rng() * 4.2,
        streakLength: 0.72 + rng() * 0.65,
      });
    } else if (i < 74) {
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const laneIdx = i % 4 < 2 ? 0.56 : 1.12;
      agents.push({
        mode: 'marszalkowska',
        direction: dir,
        // Right-hand traffic: southbound (+Z) on west side (-X), northbound (-Z) on east side (+X)
        laneOffset: dir === 1 ? -laneIdx : laneIdx,
        position: -65 + rng() * 120,
        speed: 4.2 + rng() * 4.0,
        streakLength: 0.72 + rng() * 0.65,
      });
    } else {
      // Vehicles circling Rondo Dmowskiego counter-clockwise
      agents.push({
        mode: 'rondo',
        direction: 1,
        laneOffset: RONDO_DMOWSKIEGO.radius + 0.35 + (i % 2) * 0.32,
        position: rng() * Math.PI * 2,
        speed: 0.9 + rng() * 0.45,
        streakLength: 0.58 + rng() * 0.28,
      });
    }
  }

  return agents;
}

const BEACON_LANDMARK_IDS: readonly SceneLandmarkId[] = [
  'pkin',
  'varso-tower',
  'zlota-44',
  'widok-towers',
  'pko-rotunda',
  'rondo-dmowskiego',
] as const;

function getBeaconPosition(id: SceneLandmarkId): readonly [number, number, number] {
  const anchor = SCENE_LANDMARKS[id];
  switch (id) {
    case 'pkin':
      return [anchor.center[0], PKIN.totalHeight + 2.4, anchor.center[2]];
    case 'varso-tower':
      return [anchor.center[0], VARSO_TOWER.height + 2.4, anchor.center[2]];
    case 'zlota-44':
      return [anchor.center[0], ZLOTA_44.height + 2.2, anchor.center[2]];
    case 'widok-towers':
      return [anchor.center[0], WIDOK_TOWERS.height + 1.8, anchor.center[2]];
    case 'pko-rotunda':
      return [anchor.center[0], PKO_ROTUNDA.height + 1.6, anchor.center[2]];
    case 'rondo-dmowskiego':
      return [anchor.center[0], 1.75, anchor.center[2]];
    default:
      return [anchor.center[0], anchor.approximateHeight + 2, anchor.center[2]];
  }
}

const BEACON_LANDMARKS: ReadonlyArray<{
  spec: LandmarkSpec;
  position: readonly [number, number, number];
}> = BEACON_LANDMARK_IDS.map((id) => ({
  spec: LANDMARKS.find((l) => l.id === id) as LandmarkSpec,
  position: getBeaconPosition(id),
}));

const beaconDomElements = new Map<SceneLandmarkId, HTMLDivElement>();

/**
 * Projected screen-space overlay for Warsaw landmark beacons.
 * Mounted inside `SceneCanvas` in standard React DOM (avoiding `@react-three/drei`
 * `<Html>` nested `createRoot` synchronous unmount errors under React 19 StrictMode)
 * while driven at 60fps from `WarsawSkyline`'s `useFrame` projection.
 */
export function LandmarkBeaconsOverlay() {
  const activeLandmark = useHotelStore((s) => s.activeLandmark);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {BEACON_LANDMARKS.map(({ spec }) => {
        const isOpen = activeLandmark === spec.id;
        return (
          <div
            key={spec.id}
            ref={(el) => {
              if (el) {
                beaconDomElements.set(spec.id, el);
              } else {
                beaconDomElements.delete(spec.id);
              }
            }}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              visibility: 'hidden',
              zIndex: isOpen ? 15 : 10,
              willChange: 'transform',
            }}
            className="pointer-events-auto select-none"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                useHotelStore
                  .getState()
                  .setActiveLandmark(isOpen ? null : spec.id);
              }}
              aria-expanded={isOpen}
              aria-label={`${spec.name} (${spec.distanceLabel}, ${spec.walkingTimeLabel})`}
              className={`group flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium tracking-[0.12em] uppercase transition-all duration-200 backdrop-blur-md ${
                isOpen
                  ? 'border-[#E87A3E]/70 bg-[#090D16]/90 text-[#F8FAFC] shadow-[0_0_18px_rgba(232,122,62,0.35)]'
                  : 'border-[#94A3B8]/25 bg-[#090D16]/72 text-[#94A3B8] hover:border-[#0E4D5C]/80 hover:text-[#F8FAFC]'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full transition-colors ${
                  isOpen
                    ? 'bg-[#E87A3E] shadow-[0_0_8px_#E87A3E]'
                    : 'bg-[#166B7F] group-hover:bg-[#E87A3E]'
                }`}
              />
              <span className="whitespace-nowrap">{spec.name}</span>
            </button>

            {isOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="surface-glass mt-2 w-60 rounded-lg border border-[#0E4D5C]/55 bg-[#090D16]/92 p-3 text-left shadow-[0_18px_40px_rgba(4,7,13,0.78)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold tracking-wide text-[#F8FAFC]">
                      {spec.name}
                    </p>
                    <p className="mt-0.5 text-[10px] text-[#94A3B8]">
                      {spec.architecturalStyle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      useHotelStore.getState().setActiveLandmark(null);
                    }}
                    aria-label="Close landmark details"
                    className="rounded px-1 text-xs text-[#94A3B8] hover:bg-[#141D2E] hover:text-[#F8FAFC]"
                  >
                    ×
                  </button>
                </div>

                <div className="mt-2.5 flex items-center gap-2 border-y border-[#94A3B8]/15 py-1.5 font-mono text-[10px]">
                  <span className="text-[#E87A3E]">{spec.distanceLabel}</span>
                  <span className="text-[#64748B]">·</span>
                  <span className="text-[#F8FAFC]">{spec.walkingTimeLabel}</span>
                  {spec.heightMeters > 0 && (
                    <>
                      <span className="text-[#64748B]">·</span>
                      <span className="text-[#94A3B8]">{spec.heightMeters} m</span>
                    </>
                  )}
                </div>

                <p className="mt-2 text-[10.5px] leading-relaxed text-[#94A3B8]">
                  {spec.summary}
                </p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function WarsawSkyline() {
  const cityBlocksRef = useRef<THREE.InstancedMesh | null>(null);
  const rotundaRibsRef = useRef<THREE.InstancedMesh | null>(null);
  const headlightsRef = useRef<THREE.InstancedMesh | null>(null);
  const taillightsRef = useRef<THREE.InstancedMesh | null>(null);

  const smoothNightRef = useRef<number>(
    selectNightFactor(useHotelStore.getState().timeOfDay),
  );

  const cityBlocks = useMemo(() => generateCityBlocks(), []);
  const trafficAgentsRef = useRef<TrafficAgent[] | null>(null);
  const dummyObjRef = useRef(new THREE.Object3D());
  const projectScratchRef = useRef(new THREE.Vector3());

  // Procedural textures
  const citySpeckTex = useMemo(() => createCitySpeckTexture(), []);
  const varsoTextures = useMemo(() => createGlassTowerTextures(55101, 0.35), []);
  const zlotaTextures = useMemo(() => createGlassTowerTextures(55202, 0.72), []);
  const widokTextures = useMemo(() => createGlassTowerTextures(55303, 0.42), []);
  const pkinTextures = useMemo(() => createPkinFacadeTextures(), []);
  const clockFaceTex = useMemo(() => createClockFaceTexture(), []);
  const roadTex = useMemo(() => createRoadTexture(), []);

  // Geometries & materials with explicit disposal
  const resources = useMemo(() => {
    const groundGeo = new THREE.PlaneGeometry(210, 210);
    const groundMat = new THREE.MeshStandardMaterial({
      color: '#080C15',
      roughness: 0.92,
      metalness: 0.08,
    });

    const alejeRoadGeo = new THREE.PlaneGeometry(
      WARSAW_AXES.alejeJerozolimskie.width,
      175,
    );
    const marszalkowskaRoadGeo = new THREE.PlaneGeometry(
      WARSAW_AXES.marszalkowska.width,
      175,
    );
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      color: '#1A2434',
      roughness: 0.24,
      metalness: 0.56,
    });

    // Rondo Dmowskiego
    const rondoApronGeo = new THREE.CylinderGeometry(
      RONDO_DMOWSKIEGO.radius + 1.15,
      RONDO_DMOWSKIEGO.radius + 1.15,
      0.04,
      48,
    );
    const rondoApronMat = new THREE.MeshStandardMaterial({
      color: '#101826',
      roughness: 0.26,
      metalness: 0.52,
    });
    const rondoIslandGeo = new THREE.CylinderGeometry(
      RONDO_DMOWSKIEGO.radius,
      RONDO_DMOWSKIEGO.radius + 0.08,
      RONDO_DMOWSKIEGO.height,
      48,
    );
    const rondoIslandMat = new THREE.MeshStandardMaterial({
      color: '#172233',
      roughness: 0.82,
      metalness: 0.16,
    });
    const rondoRingGeo = new THREE.RingGeometry(
      RONDO_DMOWSKIEGO.radius - 0.55,
      RONDO_DMOWSKIEGO.radius - 0.36,
      48,
    );
    const rondoRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#0E4D5C').multiplyScalar(1.9),
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    // PKO Rotunda
    const rotundaGlassGeo = new THREE.CylinderGeometry(
      PKO_ROTUNDA.radius - 0.06,
      PKO_ROTUNDA.radius - 0.06,
      PKO_ROTUNDA.height - 0.25,
      48,
    );
    const rotundaGlassMat = new THREE.MeshStandardMaterial({
      color: '#102030',
      roughness: 0.14,
      metalness: 0.82,
      transparent: true,
      opacity: 0.68,
    });
    const rotundaCoreGeo = new THREE.CylinderGeometry(
      PKO_ROTUNDA.radius - 0.28,
      PKO_ROTUNDA.radius - 0.28,
      PKO_ROTUNDA.height - 0.45,
      32,
    );
    const rotundaCoreMat = new THREE.MeshStandardMaterial({
      color: '#3D2418',
      emissive: new THREE.Color('#E87A3E'),
      emissiveIntensity: 1.6,
      roughness: 0.6,
    });
    const rotundaCrownGeo = new THREE.CylinderGeometry(
      PKO_ROTUNDA.radius + 0.18,
      PKO_ROTUNDA.radius + 0.04,
      0.34,
      48,
    );
    const rotundaPlinthGeo = new THREE.CylinderGeometry(
      PKO_ROTUNDA.radius + 0.12,
      PKO_ROTUNDA.radius + 0.16,
      0.2,
      48,
    );
    const rotundaMetalMat = new THREE.MeshStandardMaterial({
      color: '#2A3649',
      roughness: 0.45,
      metalness: 0.68,
    });
    const rotundaRibGeo = new THREE.BoxGeometry(0.045, PKO_ROTUNDA.height - 0.18, 0.12);

    // Widok Towers
    const widokMainGeo = new THREE.BoxGeometry(
      WIDOK_TOWERS.width,
      WIDOK_TOWERS.height,
      WIDOK_TOWERS.depth,
    );
    const widokStepGeo = new THREE.BoxGeometry(
      WIDOK_TOWERS.width * 0.56,
      WIDOK_TOWERS.height * 0.72,
      WIDOK_TOWERS.depth * 0.62,
    );
    const widokMat = new THREE.MeshStandardMaterial({
      map: widokTextures.colorMap,
      emissiveMap: widokTextures.emissiveMap,
      emissive: new THREE.Color('#CFE8F6'),
      emissiveIntensity: 0.9,
      roughness: 0.16,
      metalness: 0.84,
    });
    const widokCapGeo = new THREE.BoxGeometry(
      WIDOK_TOWERS.width + 0.08,
      0.16,
      WIDOK_TOWERS.depth + 0.08,
    );

    // PKiN (Palace of Culture & Science)
    const pkinTierGeos = PKIN.tiers.map(
      (tier) => new THREE.BoxGeometry(tier.width, tier.height, tier.depth),
    );
    const pkinCorniceGeos = PKIN.tiers.map(
      (tier) => new THREE.BoxGeometry(tier.width + 0.38, 0.34, tier.depth + 0.38),
    );
    const pkinWingXGeo = new THREE.BoxGeometry(PKIN.base + 3.2, 3.8, 3.6);
    const pkinWingZGeo = new THREE.BoxGeometry(3.6, 3.8, PKIN.base + 3.2);
    const pkinTurretGeo = new THREE.BoxGeometry(1.35, 9.6, 1.35);
    const pkinLanternGeo = new THREE.CylinderGeometry(0.65, 1.05, 1.8, 8);
    const pkinSpireGeo = new THREE.ConeGeometry(0.32, PKIN.spireHeight - 1.2, 8);
    const pkinClockGeo = new THREE.CircleGeometry(0.66, 24);
    const pkinClockMat = new THREE.MeshBasicMaterial({
      map: clockFaceTex,
      color: new THREE.Color().setRGB(1.55, 1.36, 1.04),
      toneMapped: false,
    });
    const pkinSpireMat = new THREE.MeshStandardMaterial({
      color: '#6C737E',
      roughness: 0.42,
      metalness: 0.65,
    });
    const pkinLimestoneMat = new THREE.MeshStandardMaterial({
      map: pkinTextures.colorMap,
      roughnessMap: pkinTextures.roughnessMap,
      emissiveMap: pkinTextures.emissiveMap,
      color: '#C2BAB0',
      emissive: new THREE.Color('#FFD2A0'),
      emissiveIntensity: 0.42,
      roughness: 0.9,
      metalness: 0.08,
    });
    const pkinWingMat = new THREE.MeshStandardMaterial({
      map: pkinTextures.colorMap,
      roughnessMap: pkinTextures.roughnessMap,
      emissiveMap: pkinTextures.emissiveMap,
      color: '#ACA49A',
      emissive: new THREE.Color('#E8A672'),
      emissiveIntensity: 0.28,
      roughness: 0.9,
      metalness: 0.08,
    });
    const pkinCorniceMat = new THREE.MeshStandardMaterial({
      color: '#B5AEA3',
      roughness: 0.84,
      metalness: 0.1,
    });
    const pkinBeaconMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#FF3B30'),
      toneMapped: false,
    });
    const varsoBeaconMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#FF3B30'),
      toneMapped: false,
    });

    // Złota 44
    const zlotaGeo = createZlota44Geometry();
    const zlotaMat = new THREE.MeshStandardMaterial({
      map: zlotaTextures.colorMap,
      emissiveMap: zlotaTextures.emissiveMap,
      emissive: new THREE.Color('#FFD2A6'),
      emissiveIntensity: 0.95,
      color: '#25394E',
      roughness: 0.11,
      metalness: 0.9,
    });

    // Varso Tower
    const varsoLowerGeo = new THREE.BoxGeometry(
      VARSO_TOWER.width,
      VARSO_TOWER.crownHeight * 0.48,
      VARSO_TOWER.depth,
    );
    const varsoMidGeo = new THREE.BoxGeometry(
      VARSO_TOWER.width * 0.78,
      VARSO_TOWER.crownHeight * 0.78,
      VARSO_TOWER.depth * 0.82,
    );
    const varsoTopGeo = new THREE.BoxGeometry(
      VARSO_TOWER.width * 0.56,
      VARSO_TOWER.crownHeight,
      VARSO_TOWER.depth * 0.64,
    );
    const varsoSpireGeo = new THREE.CylinderGeometry(0.05, 0.24, VARSO_TOWER.spireHeight, 8);
    const varsoMat = new THREE.MeshStandardMaterial({
      map: varsoTextures.colorMap,
      emissiveMap: varsoTextures.emissiveMap,
      emissive: new THREE.Color('#C4E6F7'),
      emissiveIntensity: 0.95,
      color: '#17273A',
      roughness: 0.12,
      metalness: 0.88,
    });
    const varsoObsGlowGeo = new THREE.BoxGeometry(
      VARSO_TOWER.width * 0.58,
      0.42,
      VARSO_TOWER.depth * 0.66,
    );
    const varsoObsGlowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#E87A3E').multiplyScalar(1.45),
      transparent: true,
      opacity: 0.78,
      toneMapped: false,
    });

    // Surrounding Warsaw Architectural-Maquette City Blocks
    const cityBlockGeo = new THREE.BoxGeometry(1, 1, 1);
    const cityBlockMat = new THREE.MeshStandardMaterial({
      color: '#192233',
      roughness: 0.88,
      metalness: 0.12,
      emissive: new THREE.Color('#FFBE8A'),
      emissiveMap: citySpeckTex,
      emissiveIntensity: 0.45,
    });

    // Animated Traffic Light Trails (Headlights & Crimson Tail Streaks)
    const lightStreakGeo = new THREE.BoxGeometry(1, 0.06, 0.11);
    const headlightMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color().setRGB(2.45, 2.48, 2.6),
      toneMapped: false,
    });
    const taillightMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color().setRGB(2.85, 0.34, 0.22),
      toneMapped: false,
    });

    const aviationBeaconGeo = new THREE.SphereGeometry(0.14, 10, 10);

    return {
      groundGeo,
      groundMat,
      alejeRoadGeo,
      marszalkowskaRoadGeo,
      roadMat,
      rondoApronGeo,
      rondoApronMat,
      rondoIslandGeo,
      rondoIslandMat,
      rondoRingGeo,
      rondoRingMat,
      rotundaGlassGeo,
      rotundaGlassMat,
      rotundaCoreGeo,
      rotundaCoreMat,
      rotundaCrownGeo,
      rotundaPlinthGeo,
      rotundaMetalMat,
      rotundaRibGeo,
      widokMainGeo,
      widokStepGeo,
      widokMat,
      widokCapGeo,
      pkinTierGeos,
      pkinCorniceGeos,
      pkinWingXGeo,
      pkinWingZGeo,
      pkinTurretGeo,
      pkinLanternGeo,
      pkinSpireGeo,
      pkinClockGeo,
      pkinClockMat,
      pkinSpireMat,
      pkinLimestoneMat,
      pkinWingMat,
      pkinCorniceMat,
      pkinBeaconMat,
      varsoBeaconMat,
      zlotaGeo,
      zlotaMat,
      varsoLowerGeo,
      varsoMidGeo,
      varsoTopGeo,
      varsoSpireGeo,
      varsoMat,
      varsoObsGlowGeo,
      varsoObsGlowMat,
      cityBlockGeo,
      cityBlockMat,
      lightStreakGeo,
      headlightMat,
      taillightMat,
      aviationBeaconGeo,
    };
  }, [
    citySpeckTex,
    varsoTextures,
    zlotaTextures,
    widokTextures,
    pkinTextures,
    clockFaceTex,
    roadTex,
  ]);

  // Populate static InstancedMeshes (city blocks + 48 PKO Rotunda vertical ribs)
  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    if (cityBlocksRef.current) {
      for (let i = 0; i < cityBlocks.length; i++) {
        const b = cityBlocks[i];
        dummy.position.set(b.x, b.h / 2, b.z);
        dummy.rotation.set(0, b.rotY, 0);
        dummy.scale.set(b.w, b.h, b.d);
        dummy.updateMatrix();
        cityBlocksRef.current.setMatrixAt(i, dummy.matrix);

        // Subtle matte obsidian/slate maquette tonal variation
        const shade = 0.72 + b.tone * 0.42;
        color.setRGB(0.11 * shade, 0.145 * shade, 0.215 * shade);
        cityBlocksRef.current.setColorAt(i, color);
      }
      cityBlocksRef.current.instanceMatrix.needsUpdate = true;
      if (cityBlocksRef.current.instanceColor) {
        cityBlocksRef.current.instanceColor.needsUpdate = true;
      }
    }

    if (rotundaRibsRef.current) {
      const ribRadius = PKO_ROTUNDA.radius + 0.01;
      for (let i = 0; i < PKO_ROTUNDA.ribs; i++) {
        const angle = (i / PKO_ROTUNDA.ribs) * Math.PI * 2;
        dummy.position.set(
          Math.cos(angle) * ribRadius,
          PKO_ROTUNDA.height / 2,
          Math.sin(angle) * ribRadius,
        );
        dummy.rotation.set(0, -angle, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        rotundaRibsRef.current.setMatrixAt(i, dummy.matrix);
      }
      rotundaRibsRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [cityBlocks]);

  const resourcesRef = useRef<typeof resources | null>(null);

  // Explicit disposal on unmount
  useEffect(() => {
    resourcesRef.current = resources;
    if (!trafficAgentsRef.current) {
      trafficAgentsRef.current = generateTrafficAgents();
    }
    return () => {
      resourcesRef.current = null;
      citySpeckTex.dispose();
      varsoTextures.colorMap.dispose();
      varsoTextures.emissiveMap.dispose();
      zlotaTextures.colorMap.dispose();
      zlotaTextures.emissiveMap.dispose();
      widokTextures.colorMap.dispose();
      widokTextures.emissiveMap.dispose();
      pkinTextures.colorMap.dispose();
      pkinTextures.roughnessMap.dispose();
      pkinTextures.emissiveMap.dispose();
      clockFaceTex.dispose();
      roadTex.dispose();

      resources.groundGeo.dispose();
      resources.groundMat.dispose();
      resources.alejeRoadGeo.dispose();
      resources.marszalkowskaRoadGeo.dispose();
      resources.roadMat.dispose();
      resources.rondoApronGeo.dispose();
      resources.rondoApronMat.dispose();
      resources.rondoIslandGeo.dispose();
      resources.rondoIslandMat.dispose();
      resources.rondoRingGeo.dispose();
      resources.rondoRingMat.dispose();
      resources.rotundaGlassGeo.dispose();
      resources.rotundaGlassMat.dispose();
      resources.rotundaCoreGeo.dispose();
      resources.rotundaCoreMat.dispose();
      resources.rotundaCrownGeo.dispose();
      resources.rotundaPlinthGeo.dispose();
      resources.rotundaMetalMat.dispose();
      resources.rotundaRibGeo.dispose();
      resources.widokMainGeo.dispose();
      resources.widokStepGeo.dispose();
      resources.widokMat.dispose();
      resources.widokCapGeo.dispose();
      resources.pkinTierGeos.forEach((g) => g.dispose());
      resources.pkinCorniceGeos.forEach((g) => g.dispose());
      resources.pkinWingXGeo.dispose();
      resources.pkinWingZGeo.dispose();
      resources.pkinTurretGeo.dispose();
      resources.pkinLanternGeo.dispose();
      resources.pkinSpireGeo.dispose();
      resources.pkinClockGeo.dispose();
      resources.pkinClockMat.dispose();
      resources.pkinSpireMat.dispose();
      resources.pkinLimestoneMat.dispose();
      resources.pkinWingMat.dispose();
      resources.pkinCorniceMat.dispose();
      resources.pkinBeaconMat.dispose();
      resources.varsoBeaconMat.dispose();
      resources.zlotaGeo.dispose();
      resources.zlotaMat.dispose();
      resources.varsoLowerGeo.dispose();
      resources.varsoMidGeo.dispose();
      resources.varsoTopGeo.dispose();
      resources.varsoSpireGeo.dispose();
      resources.varsoMat.dispose();
      resources.varsoObsGlowGeo.dispose();
      resources.varsoObsGlowMat.dispose();
      resources.cityBlockGeo.dispose();
      resources.cityBlockMat.dispose();
      resources.lightStreakGeo.dispose();
      resources.headlightMat.dispose();
      resources.taillightMat.dispose();
      resources.aviationBeaconGeo.dispose();
    };
  }, [
    citySpeckTex,
    varsoTextures,
    zlotaTextures,
    widokTextures,
    pkinTextures,
    clockFaceTex,
    roadTex,
    resources,
  ]);

  // Animate traffic light trails, beacons, and dusk-to-night emissive intensities
  useFrame((state, delta) => {
    const res = resourcesRef.current;
    if (!res) return;

    const dt = Math.min(delta, 0.1);
    const t = state.clock.elapsedTime;
    const targetNight = selectNightFactor(useHotelStore.getState().timeOfDay);
    const night = THREE.MathUtils.damp(smoothNightRef.current, targetNight, 6, dt);
    smoothNightRef.current = night;

    // Scale urban & landmark interior emissive glow with timeOfDay
    res.cityBlockMat.emissiveIntensity = THREE.MathUtils.lerp(0.12, 0.62, night);
    res.varsoMat.emissiveIntensity = THREE.MathUtils.lerp(0.28, 1.15, night);
    res.zlotaMat.emissiveIntensity = THREE.MathUtils.lerp(0.32, 1.2, night);
    res.widokMat.emissiveIntensity = THREE.MathUtils.lerp(0.25, 1.05, night);

    res.rotundaCoreMat.emissiveIntensity = THREE.MathUtils.lerp(0.65, 2.1, night);
    res.pkinLimestoneMat.emissiveIntensity = THREE.MathUtils.lerp(0.16, 0.78, night);
    res.pkinWingMat.emissiveIntensity = THREE.MathUtils.lerp(0.12, 0.56, night);

    // Pulsing aviation beacons on PKiN & Varso Tower
    const p1 = 0.45 + 0.55 * Math.sin(t * 2.4);
    res.pkinBeaconMat.color.setRGB(1.6 + p1 * 2.1, 0.22, 0.16);
    const p2 = 0.45 + 0.55 * Math.sin(t * 2.1 + 1.4);
    res.varsoBeaconMat.color.setRGB(1.6 + p2 * 2.1, 0.22, 0.16);

    // Update animated car light trails along Aleje Jerozolimskie, Marszałkowska & Rondo Dmowskiego
    const heads = headlightsRef.current;
    const tails = taillightsRef.current;
    const agents = trafficAgentsRef.current;
    const dummyObj = dummyObjRef.current;
    if (heads && tails && agents) {
      const rondoX = RONDO_DMOWSKIEGO.center[0];
      const rondoZ = RONDO_DMOWSKIEGO.center[2];
      const rondoAvoidR = RONDO_DMOWSKIEGO.radius + 0.75;

      for (let i = 0; i < agents.length; i++) {
        const a = agents[i];
        let x = 0;
        let z = 0;
        let yaw = 0;

        if (a.mode === 'aleje') {
          a.position += a.direction * a.speed * dt;
          if (a.position > 62) a.position = -72;
          if (a.position < -72) a.position = 62;

          x = a.position;
          z = WARSAW_AXES.alejeJerozolimskie.z + a.laneOffset;
          yaw = a.direction === 1 ? 0 : Math.PI;

          // Smoothly deflect around Rondo Dmowskiego island
          const dx = x - rondoX;
          if (Math.abs(dx) < rondoAvoidR) {
            const bulge = Math.sqrt(Math.max(0, rondoAvoidR * rondoAvoidR - dx * dx));
            const sideSign = a.laneOffset >= 0 ? 1 : -1;
            const deflectedZ = rondoZ + sideSign * Math.max(Math.abs(a.laneOffset), bulge);
            z = deflectedZ;
          }
        } else if (a.mode === 'marszalkowska') {
          a.position += a.direction * a.speed * dt;
          if (a.position > 56) a.position = -66;
          if (a.position < -66) a.position = 56;

          z = a.position;
          x = WARSAW_AXES.marszalkowska.x + a.laneOffset;
          yaw = a.direction === 1 ? -Math.PI / 2 : Math.PI / 2;

          // Smoothly deflect around Rondo Dmowskiego island
          const dz = z - rondoZ;
          if (Math.abs(dz) < rondoAvoidR) {
            const bulge = Math.sqrt(Math.max(0, rondoAvoidR * rondoAvoidR - dz * dz));
            const sideSign = a.laneOffset >= 0 ? 1 : -1;
            x = rondoX + sideSign * Math.max(Math.abs(a.laneOffset), bulge);
          }
        } else {
          a.position = (a.position + a.speed * dt) % (Math.PI * 2);
          x = rondoX + Math.cos(a.position) * a.laneOffset;
          z = rondoZ + Math.sin(a.position) * a.laneOffset;
          yaw = -a.position - Math.PI / 2;
        }

        const dirX = Math.cos(yaw);
        const dirZ = -Math.sin(yaw);

        // Headlight streak leading ahead
        dummyObj.position.set(x + dirX * 0.24, 0.08, z + dirZ * 0.24);
        dummyObj.rotation.set(0, yaw, 0);
        dummyObj.scale.set(a.streakLength * 0.55, 1, 1);
        dummyObj.updateMatrix();
        heads.setMatrixAt(i, dummyObj.matrix);

        // Crimson taillight streak trailing behind
        dummyObj.position.set(x - dirX * 0.34, 0.08, z - dirZ * 0.34);
        dummyObj.rotation.set(0, yaw, 0);
        dummyObj.scale.set(a.streakLength, 1, 1);
        dummyObj.updateMatrix();
        tails.setMatrixAt(i, dummyObj.matrix);
      }

      heads.instanceMatrix.needsUpdate = true;
      tails.instanceMatrix.needsUpdate = true;
    }

    // Project 3D landmark beacon anchors into screen-space DOM overlay
    const proj = projectScratchRef.current;
    const width = state.size.width;
    const height = state.size.height;
    for (let i = 0; i < BEACON_LANDMARKS.length; i++) {
      const { spec, position } = BEACON_LANDMARKS[i];
      const el = beaconDomElements.get(spec.id);
      if (!el) continue;

      proj.set(position[0], position[1], position[2]).project(state.camera);
      const inView =
        proj.z >= -1 &&
        proj.z <= 1 &&
        proj.x >= -1.08 &&
        proj.x <= 1.08 &&
        proj.y >= -1.08 &&
        proj.y <= 1.08;

      if (!inView) {
        if (el.style.visibility !== 'hidden') {
          el.style.visibility = 'hidden';
        }
        continue;
      }

      const sx = (proj.x * 0.5 + 0.5) * width;
      const sy = (-proj.y * 0.5 + 0.5) * height;
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
      if (el.style.visibility !== 'visible') {
        el.style.visibility = 'visible';
      }
    }
  });

  const pkinClockY = PKIN.clockTowerY + 2.25;
  const pkinHalfClock = PKIN.tiers[3].width / 2 + 0.03;

  return (
    <group name="warsaw-skyline">
      {/* Matte Obsidian Architectural Ground Plane */}
      <mesh
        geometry={resources.groundGeo}
        material={resources.groundMat}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[-12, -0.02, -8]}
        receiveShadow
      />

      {/* Aleje Jerozolimskie (X-Axis Reflective Asphalt Avenue) */}
      <mesh
        geometry={resources.alejeRoadGeo}
        material={resources.roadMat}
        rotation={[-Math.PI / 2, 0, -Math.PI / 2]}
        position={[-6, 0.01, WARSAW_AXES.alejeJerozolimskie.z]}
        receiveShadow
      />

      {/* Marszałkowska (Z-Axis Reflective Asphalt Avenue) */}
      <mesh
        geometry={resources.marszalkowskaRoadGeo}
        material={resources.roadMat}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[WARSAW_AXES.marszalkowska.x, 0.015, -6]}
        receiveShadow
      />

      {/* Rondo Dmowskiego Roundabout [-6.5, 0, -2.0] */}
      <group
        name="rondo-dmowskiego"
        position={[
          RONDO_DMOWSKIEGO.center[0],
          RONDO_DMOWSKIEGO.center[1],
          RONDO_DMOWSKIEGO.center[2],
        ]}
      >
        <mesh
          geometry={resources.rondoApronGeo}
          material={resources.rondoApronMat}
          position={[0, 0.02, 0]}
          receiveShadow
        />
        <mesh
          geometry={resources.rondoIslandGeo}
          material={resources.rondoIslandMat}
          position={[0, RONDO_DMOWSKIEGO.height / 2, 0]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={resources.rondoRingGeo}
          material={resources.rondoRingMat}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, RONDO_DMOWSKIEGO.height + 0.015, 0]}
        />
      </group>

      {/* PKO Rotunda [-9.8, 0, 2.2] — Ribbed Circular Modernist Drum (48 Ribs) */}
      <group
        name="pko-rotunda"
        position={[PKO_ROTUNDA.center[0], PKO_ROTUNDA.center[1], PKO_ROTUNDA.center[2]]}
      >
        <mesh
          geometry={resources.rotundaPlinthGeo}
          material={resources.rotundaMetalMat}
          position={[0, 0.1, 0]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={resources.rotundaGlassGeo}
          material={resources.rotundaGlassMat}
          position={[0, PKO_ROTUNDA.height / 2, 0]}
          castShadow
        />
        <mesh
          geometry={resources.rotundaCoreGeo}
          material={resources.rotundaCoreMat}
          position={[0, PKO_ROTUNDA.height / 2 - 0.04, 0]}
        />
        <instancedMesh
          ref={rotundaRibsRef}
          args={[resources.rotundaRibGeo, resources.rotundaMetalMat, PKO_ROTUNDA.ribs]}
          castShadow
        />
        <mesh
          geometry={resources.rotundaCrownGeo}
          material={resources.rotundaMetalMat}
          position={[0, PKO_ROTUNDA.height - 0.05, 0]}
          castShadow
          receiveShadow
        />
      </group>

      {/* Widok Towers [-11.5, 0, -3.5] — Contemporary Curtain-Wall High-Rise */}
      <group
        name="widok-towers"
        position={[
          WIDOK_TOWERS.center[0],
          WIDOK_TOWERS.center[1],
          WIDOK_TOWERS.center[2],
        ]}
      >
        <mesh
          geometry={resources.widokMainGeo}
          material={resources.widokMat}
          position={[0, WIDOK_TOWERS.height / 2, 0]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={resources.widokStepGeo}
          material={resources.widokMat}
          position={[-0.95, (WIDOK_TOWERS.height * 0.72) / 2, -0.58]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={resources.widokCapGeo}
          material={resources.rotundaMetalMat}
          position={[0, WIDOK_TOWERS.height + 0.06, 0]}
        />
      </group>

      {/* Palace of Culture & Science (PKiN) [-20.0, 0, -14.0] */}
      <group
        name="pkin"
        position={[PKIN.center[0], PKIN.center[1], PKIN.center[2]]}
      >
        {/* Monumental Stepped Limestone Tiers & Carved Setback Cornices */}
        {PKIN.tiers.map((tier, idx) => (
          <group key={tier.yOffset}>
            <mesh
              geometry={resources.pkinTierGeos[idx]}
              material={resources.pkinLimestoneMat}
              position={[0, tier.yOffset + tier.height / 2, 0]}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={resources.pkinCorniceGeos[idx]}
              material={resources.pkinCorniceMat}
              position={[0, tier.yOffset + tier.height - 0.1, 0]}
              castShadow
              receiveShadow
            />
          </group>
        ))}

        {/* Symmetrical Lower Colonnade Wings & Corner Turrets */}
        <mesh
          geometry={resources.pkinWingXGeo}
          material={resources.pkinWingMat}
          position={[0, 1.9, 0]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={resources.pkinWingZGeo}
          material={resources.pkinWingMat}
          position={[0, 1.9, 0]}
          castShadow
          receiveShadow
        />

        {[
          [-3.1, -3.1],
          [3.1, -3.1],
          [-3.1, 3.1],
          [3.1, 3.1],
        ].map(([tx, tz]) => (
          <mesh
            key={`${tx}_${tz}`}
            geometry={resources.pkinTurretGeo}
            material={resources.pkinLimestoneMat}
            position={[tx, 4.8, tz]}
            castShadow
            receiveShadow
          />
        ))}

        {/* 4 Illuminated Clock Tower Faces (y = 24.75) */}
        <mesh
          geometry={resources.pkinClockGeo}
          material={resources.pkinClockMat}
          position={[0, pkinClockY, pkinHalfClock]}
        />
        <mesh
          geometry={resources.pkinClockGeo}
          material={resources.pkinClockMat}
          position={[0, pkinClockY, -pkinHalfClock]}
          rotation={[0, Math.PI, 0]}
        />
        <mesh
          geometry={resources.pkinClockGeo}
          material={resources.pkinClockMat}
          position={[pkinHalfClock, pkinClockY, 0]}
          rotation={[0, Math.PI / 2, 0]}
        />
        <mesh
          geometry={resources.pkinClockGeo}
          material={resources.pkinClockMat}
          position={[-pkinHalfClock, pkinClockY, 0]}
          rotation={[0, -Math.PI / 2, 0]}
        />

        {/* Lantern & Tapered Architectural Spire (y = 27.0 -> 34.0) */}
        <mesh
          geometry={resources.pkinLanternGeo}
          material={resources.pkinSpireMat}
          position={[0, PKIN.spireBaseY + 0.9, 0]}
          castShadow
        />
        <mesh
          geometry={resources.pkinSpireGeo}
          material={resources.pkinSpireMat}
          position={[0, PKIN.spireBaseY + 1.2 + (PKIN.spireHeight - 1.2) / 2, 0]}
        />
        <mesh
          geometry={resources.aviationBeaconGeo}
          material={resources.pkinBeaconMat}
          position={[0, PKIN.totalHeight, 0]}
        />
      </group>

      {/* Złota 44 [-26.0, 0, -22.0] — Angled Sculptural Glass Sail */}
      <group
        name="zlota-44"
        position={[ZLOTA_44.center[0], ZLOTA_44.center[1], ZLOTA_44.center[2]]}
        rotation={[0, 0.32, 0]}
      >
        <mesh
          geometry={resources.zlotaGeo}
          material={resources.zlotaMat}
          castShadow
          receiveShadow
        />
      </group>

      {/* Varso Tower [-34.0, 0, -19.0] — Tallest EU Stepped Glass Pinnacle + Spire */}
      <group
        name="varso-tower"
        position={[
          VARSO_TOWER.center[0],
          VARSO_TOWER.center[1],
          VARSO_TOWER.center[2],
        ]}
      >
        <mesh
          geometry={resources.varsoLowerGeo}
          material={resources.varsoMat}
          position={[0, (VARSO_TOWER.crownHeight * 0.48) / 2, 0]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={resources.varsoMidGeo}
          material={resources.varsoMat}
          position={[-0.25, (VARSO_TOWER.crownHeight * 0.78) / 2, -0.15]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={resources.varsoTopGeo}
          material={resources.varsoMat}
          position={[-0.45, VARSO_TOWER.crownHeight / 2, -0.25]}
          castShadow
          receiveShadow
        />
        {/* High-altitude observation deck subtle amber band */}
        <mesh
          geometry={resources.varsoObsGlowGeo}
          material={resources.varsoObsGlowMat}
          position={[-0.45, VARSO_TOWER.crownHeight - 1.35, -0.25]}
        />
        {/* Tapered Supertall Spire (y = 32.5 -> 42.0) */}
        <mesh
          geometry={resources.varsoSpireGeo}
          material={resources.pkinSpireMat}
          position={[-0.45, VARSO_TOWER.crownHeight + VARSO_TOWER.spireHeight / 2, -0.25]}
        />
        <mesh
          geometry={resources.aviationBeaconGeo}
          material={resources.varsoBeaconMat}
          position={[-0.45, VARSO_TOWER.height, -0.25]}
        />
      </group>

      {/* Surrounding Matte Obsidian/Slate Warsaw Architectural-Maquette City Blocks */}
      <instancedMesh
        ref={cityBlocksRef}
        args={[resources.cityBlockGeo, resources.cityBlockMat, cityBlocks.length]}
        castShadow
        receiveShadow
      />

      {/* Animated Glowing Traffic Light Trails (Headlights + Crimson Taillights) */}
      <instancedMesh
        ref={headlightsRef}
        args={[resources.lightStreakGeo, resources.headlightMat, TRAFFIC_COUNT]}
      />
      <instancedMesh
        ref={taillightsRef}
        args={[resources.lightStreakGeo, resources.taillightMat, TRAFFIC_COUNT]}
      />
    </group>
  );
}

export default WarsawSkyline;
