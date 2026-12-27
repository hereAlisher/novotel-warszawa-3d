import { Suspense, useCallback, useEffect, useRef, type ReactNode } from 'react';
import { Canvas, type RootState } from '@react-three/fiber';
import * as THREE from 'three';
import { CHAPTER_CAMERAS } from '../data/sceneCoords';
import { useHotelStore } from '../store/useHotelStore';
import { Atmosphere } from './Atmosphere';
import { NovotelTower } from './NovotelTower';
import { LandmarkBeaconsOverlay, WarsawSkyline } from './WarsawSkyline';

export function SceneCanvas({ children }: { children?: ReactNode }) {
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);

  const handleContextLost = useCallback((event: Event) => {
    event.preventDefault();
    useHotelStore
      .getState()
      .setWebglError('WebGL rendering context was lost. Please reload to restore the 3D scene.');
  }, []);

  const handleCreated = useCallback(
    ({ gl }: RootState) => {
      canvasElRef.current = gl.domElement;
      gl.domElement.addEventListener('webglcontextlost', handleContextLost, false);
      useHotelStore.getState().setSceneReady(true);
    },
    [handleContextLost],
  );

  useEffect(() => {
    return () => {
      if (canvasElRef.current) {
        canvasElRef.current.removeEventListener('webglcontextlost', handleContextLost, false);
        canvasElRef.current = null;
      }
    };
  }, [handleContextLost]);

  const initialCamera = CHAPTER_CAMERAS[0];

  return (
    <div className="relative h-full w-full bg-[#090D16]">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{
          position: [
            initialCamera.position[0],
            initialCamera.position[1],
            initialCamera.position[2],
          ],
          fov: initialCamera.fov ?? 42,
          near: 0.1,
          far: 300,
        }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
          powerPreference: 'high-performance',
        }}
        onCreated={handleCreated}
      >
        <Suspense fallback={null}>
          <Atmosphere />
          <NovotelTower />
          <WarsawSkyline />
          {children}
        </Suspense>
      </Canvas>
      <LandmarkBeaconsOverlay />
    </div>
  );
}

export default SceneCanvas;
