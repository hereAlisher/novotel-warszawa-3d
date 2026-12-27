import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { NOVOTEL, getFloorBandYRange } from '../data/sceneCoords';
import type { FloorBandId } from '../data/hotelData';
import { selectNightFactor, useHotelStore } from '../store/useHotelStore';

const TOWER_FLOORS = NOVOTEL.totalFloors - NOVOTEL.podiumFloors; // 30 floors (4..33)

interface BandVisualConfig {
  id: FloorBandId;
  yRange: readonly [number, number];
  baseHex: string;
  hdrHex: string;
  hdrMultiplier: number;
}

const FLOOR_BAND_CONFIGS: readonly BandVisualConfig[] = [
  {
    id: 'standard',
    yRange: getFloorBandYRange(4, 16),
    baseHex: '#0E4D5C',
    hdrHex: '#18A8C9',
    hdrMultiplier: 2.55,
  },
  {
    id: 'superior',
    yRange: getFloorBandYRange(17, 27),
    baseHex: '#E87A3E',
    hdrHex: '#FF9252',
    hdrMultiplier: 2.45,
  },
  {
    id: 'upper-skyline',
    yRange: getFloorBandYRange(28, 30),
    baseHex: '#166B7F',
    hdrHex: '#25BBD9',
    hdrMultiplier: 2.5,
  },
  {
    id: 'wellness',
    yRange: getFloorBandYRange(31, 31),
    baseHex: '#E87A3E',
    hdrHex: '#FFB36B',
    hdrMultiplier: 2.7,
  },
] as const;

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

interface FacadeTextureBundle {
  colorMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

/**
 * Generates high-resolution modernist concrete & recessed window bay textures
 * aligned 1:1 with the 30 tower floors (Floors 4–33).
 */
function createFacadeTextures(
  cols: number,
  canvasWidth: number,
  canvasHeight: number,
  seed: number,
): FacadeTextureBundle {
  const rng = mulberry32(seed);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = canvasWidth;
  colorCanvas.height = canvasHeight;
  const cCtx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = canvasWidth;
  roughCanvas.height = canvasHeight;
  const rCtx = roughCanvas.getContext('2d');

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = canvasWidth;
  emissiveCanvas.height = canvasHeight;
  const eCtx = emissiveCanvas.getContext('2d');

  if (cCtx && rCtx && eCtx) {
    // Base pale architectural concrete & matte roughness
    cCtx.fillStyle = '#BDC4CE';
    cCtx.fillRect(0, 0, canvasWidth, canvasHeight);

    rCtx.fillStyle = '#D8D8D8'; // ~0.85 roughness for matte concrete
    rCtx.fillRect(0, 0, canvasWidth, canvasHeight);

    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, canvasWidth, canvasHeight);

    const floorPx = canvasHeight / TOWER_FLOORS;
    const marginX = Math.round(canvasWidth * 0.03);
    const usableW = canvasWidth - marginX * 2;
    const colW = usableW / cols;

    for (let floorIdx = 0; floorIdx < TOWER_FLOORS; floorIdx++) {
      // floorIdx = 0 -> Floor 4 (bottom of texture), floorIdx = 29 -> Floor 33 (top)
      const floorNumber = NOVOTEL.guestFloorMin + floorIdx;
      const yTop = canvasHeight - (floorIdx + 1) * floorPx;

      // Subtle architectural concrete tonal variation per spandrel band
      const concreteTone = Math.round(186 + (rng() - 0.5) * 10);
      cCtx.fillStyle = `rgb(${concreteTone}, ${concreteTone + 5}, ${concreteTone + 13})`;
      cCtx.fillRect(0, yTop, canvasWidth, floorPx);

      // Crisp spandrel bevel shadow & top highlight
      cCtx.fillStyle = 'rgba(20, 28, 42, 0.24)';
      cCtx.fillRect(0, yTop + floorPx - 3, canvasWidth, 3);
      cCtx.fillStyle = 'rgba(248, 250, 252, 0.14)';
      cCtx.fillRect(0, yTop, canvasWidth, 2);

      // Recessed window strip occupying middle 56% of each floor height
      const winTop = yTop + floorPx * 0.21;
      const winH = floorPx * 0.56;

      // Continuous dark bronze recessed glazing trough
      cCtx.fillStyle = '#111A27';
      cCtx.fillRect(marginX, winTop - 2, usableW, winH + 4);

      const isWellness = floorNumber === NOVOTEL.wellnessFloor; // Floor 31
      const isMechanical = floorNumber >= 32; // Floors 32–33

      for (let c = 0; c < cols; c++) {
        const bayX = marginX + c * colW;
        const padX = Math.max(2, colW * 0.09);
        const paneX = bayX + padX;
        const paneW = colW - padX * 2;

        // Vertical architectural concrete pier / mullion
        cCtx.fillStyle = '#9EA7B5';
        cCtx.fillRect(bayX, winTop - 1, padX * 0.72, winH + 2);

        // Glass pane base color
        cCtx.fillStyle = isMechanical ? '#0B111C' : '#142031';
        cCtx.fillRect(paneX, winTop, paneW, winH);

        // Sleek reflective window glass roughness (~0.12)
        rCtx.fillStyle = '#202020';
        rCtx.fillRect(paneX, winTop, paneW, winH);

        // Subtle recessed reveal shadow at top of glass pane
        cCtx.fillStyle = 'rgba(6, 10, 18, 0.55)';
        cCtx.fillRect(paneX, winTop, paneW, Math.max(2, winH * 0.16));

        // Deterministic interior room illumination
        if (isMechanical) {
          if (rng() < 0.08) {
            eCtx.fillStyle = 'rgba(95, 138, 165, 0.28)';
            eCtx.fillRect(paneX + 1, winTop + 2, paneW - 2, winH - 4);
          }
          continue;
        }

        if (isWellness) {
          // Floor 31 Wellness & Sauna: signature continuous warm amber panoramic glow
          const glowGrad = eCtx.createLinearGradient(0, winTop, 0, winTop + winH);
          const alpha = 0.62 + rng() * 0.26;
          glowGrad.addColorStop(0, `rgba(255, 198, 132, ${alpha.toFixed(2)})`);
          glowGrad.addColorStop(0.55, `rgba(232, 122, 62, ${(alpha * 0.92).toFixed(2)})`);
          glowGrad.addColorStop(1, `rgba(168, 83, 36, ${(alpha * 0.65).toFixed(2)})`);
          eCtx.fillStyle = glowGrad;
          eCtx.fillRect(paneX + 1, winTop + 1, paneW - 2, winH - 2);
          continue;
        }

        // Guest rooms: realistic occupancy clusters (~44% lit across warm architectural tones)
        const roomChance = rng();
        if (roomChance < 0.44) {
          const warmthRoll = rng();
          const brightness = 0.32 + rng() * 0.68;
          let topCol: string;
          let botCol: string;

          if (warmthRoll < 0.55) {
            topCol = `rgba(255, 206, 145, ${(brightness * 0.92).toFixed(2)})`;
            botCol = `rgba(232, 132, 68, ${(brightness * 0.72).toFixed(2)})`;
          } else if (warmthRoll < 0.85) {
            topCol = `rgba(252, 232, 198, ${(brightness * 0.88).toFixed(2)})`;
            botCol = `rgba(218, 160, 108, ${(brightness * 0.62).toFixed(2)})`;
          } else {
            topCol = `rgba(166, 214, 230, ${(brightness * 0.52).toFixed(2)})`;
            botCol = `rgba(74, 138, 162, ${(brightness * 0.42).toFixed(2)})`;
          }

          const grad = eCtx.createLinearGradient(0, winTop, 0, winTop + winH);
          grad.addColorStop(0, topCol);
          grad.addColorStop(1, botCol);
          eCtx.fillStyle = grad;

          const curtainOffset = rng() < 0.25 ? paneW * 0.24 : 0;
          eCtx.fillRect(
            paneX + 1 + curtainOffset,
            winTop + 2,
            Math.max(2, paneW - 2 - curtainOffset),
            winH - 3,
          );
        } else if (roomChance < 0.56) {
          eCtx.fillStyle = 'rgba(232, 122, 62, 0.14)';
          eCtx.fillRect(paneX + 1, winTop + 2, paneW - 2, winH - 3);
        }
      }
    }
  }

  const configureTex = (canvas: HTMLCanvasElement, isSRGB: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    colorMap: configureTex(colorCanvas, true),
    roughnessMap: configureTex(roughCanvas, false),
    emissiveMap: configureTex(emissiveCanvas, true),
  };
}

/**
 * Generates crisp high-res horizontal glowing NOVOTEL neon signage texture.
 */
function createHorizontalNeonTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 144px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';

    const text = 'NOVOTEL';
    const cx = canvas.width / 2;
    const cy = canvas.height / 2 + 4;

    // Deep blue neon halo for unmistakable silhouette readability
    ctx.shadowColor = '#0A84FF';
    ctx.shadowBlur = 36;
    ctx.fillStyle = '#1EB5FF';
    ctx.fillText(text, cx, cy);

    ctx.shadowColor = '#38C8FF';
    ctx.shadowBlur = 16;
    ctx.strokeStyle = '#7CE0FF';
    ctx.lineWidth = 6;
    ctx.strokeText(text, cx, cy);

    ctx.shadowBlur = 4;
    ctx.fillStyle = '#F0FCFF';
    ctx.fillText(text, cx, cy);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates crisp high-res vertical stacked NOVOTEL neon signage texture for NW corner.
 */
function createVerticalNeonTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const letters = ['N', 'O', 'V', 'O', 'T', 'E', 'L'];
    const cx = canvas.width / 2;
    const topPad = 108;
    const step = (canvas.height - topPad * 2) / (letters.length - 1);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 108px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';

    for (let i = 0; i < letters.length; i++) {
      const cy = topPad + i * step;

      ctx.shadowColor = '#1EA8FF';
      ctx.shadowBlur = 28;
      ctx.fillStyle = '#38C8FF';
      ctx.fillText(letters[i], cx, cy);

      ctx.shadowBlur = 12;
      ctx.strokeStyle = '#7CE0FF';
      ctx.lineWidth = 3.5;
      ctx.strokeText(letters[i], cx, cy);

      ctx.shadowBlur = 4;
      ctx.fillStyle = '#E8FAFF';
      ctx.fillText(letters[i], cx, cy);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function NovotelTower() {
  const spandrelMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const podiumMullionRef = useRef<THREE.InstancedMesh | null>(null);

  const bandGroupRefs = useRef<Record<FloorBandId, THREE.Group | null>>({
    standard: null,
    superior: null,
    'upper-skyline': null,
    wellness: null,
  });
  const bandAlphaRef = useRef<Record<FloorBandId, number>>({
    standard: 0,
    superior: 0,
    'upper-skyline': 0,
    wellness: 0,
  });

  const smoothNightRef = useRef<number>(
    selectNightFactor(useHotelStore.getState().timeOfDay),
  );

  // Procedural facade & signage textures
  const broadTextures = useMemo(
    () => createFacadeTextures(18, 1024, 2048, 197401),
    [],
  );
  const sideTextures = useMemo(
    () => createFacadeTextures(7, 512, 2048, 197402),
    [],
  );
  const horizontalNeonTex = useMemo(() => createHorizontalNeonTexture(), []);
  const verticalNeonTex = useMemo(() => createVerticalNeonTexture(), []);

  // All geometries & materials centralized for guaranteed disposal on unmount
  const resources = useMemo(() => {
    const towerGeo = new THREE.BoxGeometry(
      NOVOTEL.width,
      NOVOTEL.towerHeight,
      NOVOTEL.depth,
    );

    const broadMat = new THREE.MeshStandardMaterial({
      map: broadTextures.colorMap,
      roughnessMap: broadTextures.roughnessMap,
      emissiveMap: broadTextures.emissiveMap,
      emissive: new THREE.Color('#FFD1A0'),
      emissiveIntensity: 1.2,
      roughness: 0.9,
      metalness: 0.22,
    });

    const sideMat = new THREE.MeshStandardMaterial({
      map: sideTextures.colorMap,
      roughnessMap: sideTextures.roughnessMap,
      emissiveMap: sideTextures.emissiveMap,
      emissive: new THREE.Color('#FFD1A0'),
      emissiveIntensity: 1.2,
      roughness: 0.9,
      metalness: 0.22,
    });

    const roofConcreteMat = new THREE.MeshStandardMaterial({
      color: '#465162',
      roughness: 0.88,
      metalness: 0.12,
    });

    // BoxGeometry face order: +X, -X, +Y, -Y, +Z, -Z
    const towerMaterials = [
      sideMat,
      sideMat,
      roofConcreteMat,
      roofConcreteMat,
      broadMat,
      broadMat,
    ];

    const spandrelGeo = new THREE.BoxGeometry(
      NOVOTEL.width + 0.08,
      0.11,
      NOVOTEL.depth + 0.08,
    );
    const spandrelMat = new THREE.MeshStandardMaterial({
      color: '#B8C1CE',
      roughness: 0.78,
      metalness: 0.14,
    });

    const pilasterGeo = new THREE.BoxGeometry(0.14, NOVOTEL.towerHeight + 0.08, 0.14);

    const podiumGlassGeo = new THREE.BoxGeometry(5.35, NOVOTEL.podiumHeight, 2.48);
    const podiumGlassMat = new THREE.MeshStandardMaterial({
      color: '#0D1B2A',
      roughness: 0.12,
      metalness: 0.86,
      transparent: true,
      opacity: 0.76,
    });

    const lobbyCoreGeo = new THREE.BoxGeometry(4.95, NOVOTEL.podiumHeight - 0.24, 2.08);
    const lobbyCoreMat = new THREE.MeshStandardMaterial({
      color: '#36241B',
      emissive: new THREE.Color('#E87A3E'),
      emissiveIntensity: 1.6,
      roughness: 0.7,
    });

    const podiumTrimGeo = new THREE.BoxGeometry(5.52, 0.14, 2.64);
    const podiumMullionGeo = new THREE.BoxGeometry(0.05, NOVOTEL.podiumHeight, 0.05);
    const podiumMullionMat = new THREE.MeshStandardMaterial({
      color: '#223147',
      roughness: 0.4,
      metalness: 0.75,
    });

    const canopyGeo = new THREE.BoxGeometry(1.15, 0.12, 1.85);
    const canopyMat = new THREE.MeshStandardMaterial({
      color: '#192536',
      roughness: 0.35,
      metalness: 0.72,
    });
    const canopyStripGeo = new THREE.BoxGeometry(0.92, 0.03, 1.55);
    const canopyGlowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#FFAA6B'),
      toneMapped: false,
    });

    const roofCapGeo = new THREE.BoxGeometry(3.85, 0.88, 1.34);
    const roofCapMat = new THREE.MeshStandardMaterial({
      color: '#0B1421',
      roughness: 0.16,
      metalness: 0.88,
    });

    const parapetGeo = new THREE.BoxGeometry(NOVOTEL.width + 0.1, 0.18, NOVOTEL.depth + 0.1);

    const signCabinetGeo = new THREE.BoxGeometry(4.15, 0.92, 0.18);
    const signCabinetMat = new THREE.MeshStandardMaterial({
      color: '#08101C',
      roughness: 0.45,
      metalness: 0.65,
    });
    const horizontalSignPlaneGeo = new THREE.PlaneGeometry(4.02, 0.84);
    const horizontalNeonMat = new THREE.MeshBasicMaterial({
      map: horizontalNeonTex,
      color: new THREE.Color().setRGB(0.45, 2.15, 3.65),
      transparent: true,
      toneMapped: false,
      depthWrite: false,
    });

    const westCrownCabinetGeo = new THREE.BoxGeometry(0.16, 0.56, 1.66);
    const westCrownPlaneGeo = new THREE.PlaneGeometry(1.58, 0.42);

    const verticalCabinetGeo = new THREE.BoxGeometry(0.28, 6.4, 0.28);
    const verticalSignPlaneGeo = new THREE.PlaneGeometry(0.66, 6.2);
    const verticalNeonMat = new THREE.MeshBasicMaterial({
      map: verticalNeonTex,
      color: new THREE.Color().setRGB(0.45, 2.15, 3.65),
      transparent: true,
      toneMapped: false,
      depthWrite: false,
    });

    const beaconGeo = new THREE.SphereGeometry(0.08, 10, 10);
    const roofBeaconMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#FF3B30'),
      toneMapped: false,
    });

    const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);

    // Per-band shared HDR frame & luminous veil materials (zero per-bar useFrame overhead)
    const bandFrameMats = {} as Record<FloorBandId, THREE.MeshBasicMaterial>;
    const bandVeilMats = {} as Record<FloorBandId, THREE.MeshBasicMaterial>;

    for (const cfg of FLOOR_BAND_CONFIGS) {
      bandFrameMats[cfg.id] = new THREE.MeshBasicMaterial({
        color: new THREE.Color(cfg.hdrHex),
        transparent: true,
        opacity: 0,
        toneMapped: false,
        depthWrite: false,
      });
      bandVeilMats[cfg.id] = new THREE.MeshBasicMaterial({
        color: new THREE.Color(cfg.baseHex),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
    }

    return {
      towerGeo,
      broadMat,
      sideMat,
      roofConcreteMat,
      towerMaterials,
      spandrelGeo,
      spandrelMat,
      pilasterGeo,
      podiumGlassGeo,
      podiumGlassMat,
      lobbyCoreGeo,
      lobbyCoreMat,
      podiumTrimGeo,
      podiumMullionGeo,
      podiumMullionMat,
      canopyGeo,
      canopyMat,
      canopyStripGeo,
      canopyGlowMat,
      roofCapGeo,
      roofCapMat,
      parapetGeo,
      signCabinetGeo,
      signCabinetMat,
      horizontalSignPlaneGeo,
      horizontalNeonMat,
      westCrownCabinetGeo,
      westCrownPlaneGeo,
      verticalCabinetGeo,
      verticalSignPlaneGeo,
      verticalNeonMat,
      beaconGeo,
      roofBeaconMat,
      unitBoxGeo,
      bandFrameMats,
      bandVeilMats,
    };
  }, [broadTextures, sideTextures, horizontalNeonTex, verticalNeonTex]);

  // Populate instanced horizontal concrete spandrel bands & podium mullions
  useEffect(() => {
    const dummy = new THREE.Object3D();

    if (spandrelMeshRef.current) {
      const floorStep = NOVOTEL.towerHeight / TOWER_FLOORS;
      for (let i = 0; i < TOWER_FLOORS; i++) {
        const y = NOVOTEL.podiumHeight + i * floorStep + 0.055;
        dummy.position.set(0, y, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        spandrelMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      spandrelMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    if (podiumMullionRef.current) {
      let idx = 0;
      const halfW = 5.36 / 2;
      const halfD = 2.49 / 2;
      const y = NOVOTEL.podiumHeight / 2;

      for (let i = 0; i <= 10; i++) {
        const x = -halfW + (i / 10) * (halfW * 2);
        dummy.position.set(x, y, halfD);
        dummy.updateMatrix();
        podiumMullionRef.current.setMatrixAt(idx++, dummy.matrix);

        dummy.position.set(x, y, -halfD);
        dummy.updateMatrix();
        podiumMullionRef.current.setMatrixAt(idx++, dummy.matrix);
      }

      for (let i = 1; i <= 4; i++) {
        const z = -halfD + (i / 5) * (halfD * 2);
        dummy.position.set(-halfW, y, z);
        dummy.updateMatrix();
        podiumMullionRef.current.setMatrixAt(idx++, dummy.matrix);

        dummy.position.set(halfW, y, z);
        dummy.updateMatrix();
        podiumMullionRef.current.setMatrixAt(idx++, dummy.matrix);
      }

      podiumMullionRef.current.instanceMatrix.needsUpdate = true;
    }
  }, []);

  const resourcesRef = useRef<typeof resources | null>(null);
  const hdrScratchRef = useRef(new THREE.Color());

  // Dispose every procedural texture, geometry, and material on unmount
  useEffect(() => {
    resourcesRef.current = resources;
    return () => {
      resourcesRef.current = null;
      document.body.style.cursor = 'auto';

      broadTextures.colorMap.dispose();
      broadTextures.roughnessMap.dispose();
      broadTextures.emissiveMap.dispose();
      sideTextures.colorMap.dispose();
      sideTextures.roughnessMap.dispose();
      sideTextures.emissiveMap.dispose();
      horizontalNeonTex.dispose();
      verticalNeonTex.dispose();

      resources.towerGeo.dispose();
      resources.broadMat.dispose();
      resources.sideMat.dispose();
      resources.roofConcreteMat.dispose();
      resources.spandrelGeo.dispose();
      resources.spandrelMat.dispose();
      resources.pilasterGeo.dispose();
      resources.podiumGlassGeo.dispose();
      resources.podiumGlassMat.dispose();
      resources.lobbyCoreGeo.dispose();
      resources.lobbyCoreMat.dispose();
      resources.podiumTrimGeo.dispose();
      resources.podiumMullionGeo.dispose();
      resources.podiumMullionMat.dispose();
      resources.canopyGeo.dispose();
      resources.canopyMat.dispose();
      resources.canopyStripGeo.dispose();
      resources.canopyGlowMat.dispose();
      resources.roofCapGeo.dispose();
      resources.roofCapMat.dispose();
      resources.parapetGeo.dispose();
      resources.signCabinetGeo.dispose();
      resources.signCabinetMat.dispose();
      resources.horizontalSignPlaneGeo.dispose();
      resources.horizontalNeonMat.dispose();
      resources.westCrownCabinetGeo.dispose();
      resources.westCrownPlaneGeo.dispose();
      resources.verticalCabinetGeo.dispose();
      resources.verticalSignPlaneGeo.dispose();
      resources.verticalNeonMat.dispose();
      resources.beaconGeo.dispose();
      resources.roofBeaconMat.dispose();
      resources.unitBoxGeo.dispose();

      for (const cfg of FLOOR_BAND_CONFIGS) {
        resources.bandFrameMats[cfg.id].dispose();
        resources.bandVeilMats[cfg.id].dispose();
      }
    };
  }, [broadTextures, sideTextures, horizontalNeonTex, verticalNeonTex, resources]);

  const handleTowerClick = useCallback((event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    useHotelStore.getState().setDrawerOpen(true, 'rooms');
  }, []);

  const handlePointerOver = useCallback((event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    document.body.style.cursor = 'pointer';
  }, []);

  const handlePointerOut = useCallback(() => {
    document.body.style.cursor = 'auto';
  }, []);

  useFrame((state, delta) => {
    const res = resourcesRef.current;
    if (!res) return;

    const dt = Math.min(delta, 0.1);
    const store = useHotelStore.getState();
    const targetNight = selectNightFactor(store.timeOfDay);
    const night = THREE.MathUtils.damp(smoothNightRef.current, targetNight, 6, dt);
    smoothNightRef.current = night;

    // Scale warm interior room emissives smoothly from Sunset -> Midnight
    const roomEmissive = THREE.MathUtils.lerp(0.32, 1.72, night);
    res.broadMat.emissiveIntensity = roomEmissive;
    res.sideMat.emissiveIntensity = roomEmissive;

    // Warm interior lobby core glow
    res.lobbyCoreMat.emissiveIntensity = THREE.MathUtils.lerp(0.65, 2.2, night);

    // Subtle entrance canopy warm light strip
    const canopyPower = THREE.MathUtils.lerp(0.9, 1.9, night);
    res.canopyGlowMat.color.setRGB(
      0.95 * canopyPower,
      0.58 * canopyPower,
      0.3 * canopyPower,
    );

    // Keep NOVOTEL blue neon crisp at sunset (>2.6) and radiant at midnight (>3.4)
    const neonBoost = THREE.MathUtils.lerp(2.65, 3.45, night);
    res.horizontalNeonMat.color.setRGB(
      0.14 * neonBoost,
      0.72 * neonBoost,
      1.28 * neonBoost,
    );
    res.verticalNeonMat.color.setRGB(
      0.14 * neonBoost,
      0.72 * neonBoost,
      1.28 * neonBoost,
    );

    // Rooftop aviation beacon pulse
    const pulse = 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 2.6);
    const beaconPower = 1.4 + pulse * 2.2;
    res.roofBeaconMat.color.setRGB(
      beaconPower,
      0.14 * beaconPower,
      0.1 * beaconPower,
    );

    // Live Floor-Band Sync smooth fade & HDR glow pulse
    const activeBand = store.hoveredFloorBand;
    const bandPulse = 0.92 + 0.12 * Math.sin(state.clock.elapsedTime * 3.4);
    const hdrScratch = hdrScratchRef.current;

    for (const cfg of FLOOR_BAND_CONFIGS) {
      const targetAlpha = activeBand === cfg.id ? 1 : 0;
      const nextAlpha = THREE.MathUtils.damp(
        bandAlphaRef.current[cfg.id],
        targetAlpha,
        10,
        dt,
      );
      bandAlphaRef.current[cfg.id] = nextAlpha;

      const group = bandGroupRefs.current[cfg.id];
      if (group) {
        group.visible = nextAlpha > 0.01;
      }

      const frameMat = res.bandFrameMats[cfg.id];
      hdrScratch.set(cfg.hdrHex).multiplyScalar(cfg.hdrMultiplier * bandPulse);
      frameMat.color.copy(hdrScratch);
      frameMat.opacity = nextAlpha * 0.96;

      const veilMat = res.bandVeilMats[cfg.id];
      hdrScratch.set(cfg.baseHex).multiplyScalar(1.45 * bandPulse);
      veilMat.color.copy(hdrScratch);
      veilMat.opacity = nextAlpha * 0.18;
    }
  });

  const towerCenterY = NOVOTEL.podiumHeight + NOVOTEL.towerHeight / 2;
  const roofY = NOVOTEL.totalHeight;
  const cornerX = NOVOTEL.width / 2 - 0.04;
  const cornerZ = NOVOTEL.depth / 2 - 0.04;

  // Frame wrap dimensions slightly proud of spandrel ledges, safely inside floor-preview camera x=-2.65
  const bandWrapW = NOVOTEL.width + 0.2;
  const bandWrapD = NOVOTEL.depth + 0.2;
  const barThickness = 0.055;

  return (
    <group
      name="novotel-warszawa-centrum"
      position={[NOVOTEL.center[0], NOVOTEL.center[1], NOVOTEL.center[2]]}
    >
      {/* Interactive clickable architectural body */}
      <group
        onClick={handleTowerClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        {/* Podium (Floors 1–3) — Dark Tinted Glass + Warm Lobby Core */}
        <mesh
          geometry={resources.podiumGlassGeo}
          material={resources.podiumGlassMat}
          position={[0, NOVOTEL.podiumHeight / 2, 0]}
          castShadow
          receiveShadow
        />

        <mesh
          geometry={resources.lobbyCoreGeo}
          material={resources.lobbyCoreMat}
          position={[0, NOVOTEL.podiumHeight / 2 - 0.04, 0]}
        />

        {/* Podium vertical dark mullions */}
        <instancedMesh
          ref={podiumMullionRef}
          args={[resources.podiumMullionGeo, resources.podiumMullionMat, 30]}
          castShadow
        />

        {/* Crisp Concrete Podium Cornice Trim */}
        <mesh
          geometry={resources.podiumTrimGeo}
          material={resources.spandrelMat}
          position={[0, NOVOTEL.podiumHeight, 0]}
          castShadow
          receiveShadow
        />

        {/* West-facing Marszałkowska Entrance Canopy */}
        <mesh
          geometry={resources.canopyGeo}
          material={resources.canopyMat}
          position={[-3.15, 0.98, 0]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={resources.canopyStripGeo}
          material={resources.canopyGlowMat}
          position={[-3.15, 0.91, 0]}
        />

        {/* Main 30-Floor Modernist Tower Slab (Floors 4–33) */}
        <mesh
          geometry={resources.towerGeo}
          material={resources.towerMaterials}
          position={[0, towerCenterY, 0]}
          castShadow
          receiveShadow
        />

        {/* Physical 3D Horizontal Concrete Spandrel Ledges */}
        <instancedMesh
          ref={spandrelMeshRef}
          args={[resources.spandrelGeo, resources.spandrelMat, TOWER_FLOORS]}
          castShadow
          receiveShadow
        />

        {/* 4 Architectural Corner Pilasters */}
        <mesh
          geometry={resources.pilasterGeo}
          material={resources.spandrelMat}
          position={[-cornerX, towerCenterY, -cornerZ]}
          castShadow
        />
        <mesh
          geometry={resources.pilasterGeo}
          material={resources.spandrelMat}
          position={[cornerX, towerCenterY, -cornerZ]}
          castShadow
        />
        <mesh
          geometry={resources.pilasterGeo}
          material={resources.spandrelMat}
          position={[-cornerX, towerCenterY, cornerZ]}
          castShadow
        />
        <mesh
          geometry={resources.pilasterGeo}
          material={resources.spandrelMat}
          position={[cornerX, towerCenterY, cornerZ]}
          castShadow
        />

        {/* Concrete Roof Parapet & Dark Glass Mechanical Cap */}
        <mesh
          geometry={resources.parapetGeo}
          material={resources.spandrelMat}
          position={[0, roofY + 0.08, 0]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={resources.roofCapGeo}
          material={resources.roofCapMat}
          position={[0, roofY + 0.52, 0]}
          castShadow
        />

        {/* Rooftop Glowing Blue NOVOTEL Neon Sign (Double-Sided North/South Crown) */}
        <group position={[0, roofY + 1.32, 0]}>
          <mesh
            geometry={resources.signCabinetGeo}
            material={resources.signCabinetMat}
          />
          <mesh
            geometry={resources.horizontalSignPlaneGeo}
            material={resources.horizontalNeonMat}
            position={[0, 0, 0.105]}
          />
          <mesh
            geometry={resources.horizontalSignPlaneGeo}
            material={resources.horizontalNeonMat}
            position={[0, 0, -0.105]}
            rotation={[0, Math.PI, 0]}
          />
        </group>

        {/* West & East Parapet NOVOTEL Crown Signs (readable from SE arrival & W Rondo axis) */}
        <group position={[-NOVOTEL.width / 2 - 0.04, roofY + 0.46, 0]}>
          <mesh
            geometry={resources.westCrownCabinetGeo}
            material={resources.signCabinetMat}
          />
          <mesh
            geometry={resources.westCrownPlaneGeo}
            material={resources.horizontalNeonMat}
            position={[-0.095, 0, 0]}
            rotation={[0, -Math.PI / 2, 0]}
          />
        </group>
        <group position={[NOVOTEL.width / 2 + 0.04, roofY + 0.46, 0]}>
          <mesh
            geometry={resources.westCrownCabinetGeo}
            material={resources.signCabinetMat}
          />
          <mesh
            geometry={resources.westCrownPlaneGeo}
            material={resources.horizontalNeonMat}
            position={[0.095, 0, 0]}
            rotation={[0, Math.PI / 2, 0]}
          />
        </group>

        {/* Vertical Glowing Blue NOVOTEL Neon Sign on Northwest Corner */}
        <group position={[-NOVOTEL.width / 2 - 0.12, 16.4, -NOVOTEL.depth / 2 - 0.1]}>
          <mesh
            geometry={resources.verticalCabinetGeo}
            material={resources.signCabinetMat}
          />
          <mesh
            geometry={resources.verticalSignPlaneGeo}
            material={resources.verticalNeonMat}
            position={[-0.16, 0, 0]}
            rotation={[0, -Math.PI / 2, 0]}
          />
          <mesh
            geometry={resources.verticalSignPlaneGeo}
            material={resources.verticalNeonMat}
            position={[0, 0, -0.16]}
            rotation={[0, Math.PI, 0]}
          />
        </group>

        {/* Vertical Glowing Blue NOVOTEL Accent on Southeast Corner (visible in SE Arrival hero shot) */}
        <group position={[NOVOTEL.width / 2 + 0.12, 16.4, NOVOTEL.depth / 2 + 0.1]}>
          <mesh
            geometry={resources.verticalCabinetGeo}
            material={resources.signCabinetMat}
          />
          <mesh
            geometry={resources.verticalSignPlaneGeo}
            material={resources.verticalNeonMat}
            position={[0.16, 0, 0]}
            rotation={[0, Math.PI / 2, 0]}
          />
          <mesh
            geometry={resources.verticalSignPlaneGeo}
            material={resources.verticalNeonMat}
            position={[0, 0, 0.16]}
          />
        </group>

        {/* Rooftop Aviation Warning Beacon */}
        <mesh
          geometry={resources.beaconGeo}
          material={resources.roofBeaconMat}
          position={[1.75, roofY + 1.12, -0.45]}
        />
      </group>

      {/* Live Floor-Band Sync Glowing Perimeter Selection Bands */}
      {FLOOR_BAND_CONFIGS.map((cfg) => {
        const [bottomY, topY] = cfg.yRange;
        const bandHeight = Math.max(0.45, topY - bottomY);
        const centerY = (bottomY + topY) / 2;
        const frameMat = resources.bandFrameMats[cfg.id];
        const veilMat = resources.bandVeilMats[cfg.id];

        return (
          <group
            key={cfg.id}
            ref={(el) => {
              bandGroupRefs.current[cfg.id] = el;
            }}
            visible={false}
            raycast={() => null}
          >
            {/* Translucent Luminous Architectural Veil */}
            <mesh
              geometry={resources.unitBoxGeo}
              material={veilMat}
              position={[0, centerY, 0]}
              scale={[bandWrapW - 0.02, bandHeight, bandWrapD - 0.02]}
            />

            {/* Top Perimeter Neon Rails */}
            <mesh
              geometry={resources.unitBoxGeo}
              material={frameMat}
              position={[0, topY, bandWrapD / 2]}
              scale={[bandWrapW + barThickness, barThickness, barThickness]}
            />
            <mesh
              geometry={resources.unitBoxGeo}
              material={frameMat}
              position={[0, topY, -bandWrapD / 2]}
              scale={[bandWrapW + barThickness, barThickness, barThickness]}
            />
            <mesh
              geometry={resources.unitBoxGeo}
              material={frameMat}
              position={[-bandWrapW / 2, topY, 0]}
              scale={[barThickness, barThickness, bandWrapD]}
            />
            <mesh
              geometry={resources.unitBoxGeo}
              material={frameMat}
              position={[bandWrapW / 2, topY, 0]}
              scale={[barThickness, barThickness, bandWrapD]}
            />

            {/* Bottom Perimeter Neon Rails */}
            <mesh
              geometry={resources.unitBoxGeo}
              material={frameMat}
              position={[0, bottomY, bandWrapD / 2]}
              scale={[bandWrapW + barThickness, barThickness, barThickness]}
            />
            <mesh
              geometry={resources.unitBoxGeo}
              material={frameMat}
              position={[0, bottomY, -bandWrapD / 2]}
              scale={[bandWrapW + barThickness, barThickness, barThickness]}
            />
            <mesh
              geometry={resources.unitBoxGeo}
              material={frameMat}
              position={[-bandWrapW / 2, bottomY, 0]}
              scale={[barThickness, barThickness, bandWrapD]}
            />
            <mesh
              geometry={resources.unitBoxGeo}
              material={frameMat}
              position={[bandWrapW / 2, bottomY, 0]}
              scale={[barThickness, barThickness, bandWrapD]}
            />

            {/* 4 Vertical Corner Highlight Brackets */}
            <mesh
              geometry={resources.unitBoxGeo}
              material={frameMat}
              position={[-bandWrapW / 2, centerY, -bandWrapD / 2]}
              scale={[barThickness * 0.85, bandHeight, barThickness * 0.85]}
            />
            <mesh
              geometry={resources.unitBoxGeo}
              material={frameMat}
              position={[bandWrapW / 2, centerY, -bandWrapD / 2]}
              scale={[barThickness * 0.85, bandHeight, barThickness * 0.85]}
            />
            <mesh
              geometry={resources.unitBoxGeo}
              material={frameMat}
              position={[-bandWrapW / 2, centerY, bandWrapD / 2]}
              scale={[barThickness * 0.85, bandHeight, barThickness * 0.85]}
            />
            <mesh
              geometry={resources.unitBoxGeo}
              material={frameMat}
              position={[bandWrapW / 2, centerY, bandWrapD / 2]}
              scale={[barThickness * 0.85, bandHeight, barThickness * 0.85]}
            />
          </group>
        );
      })}
    </group>
  );
}

export default NovotelTower;
