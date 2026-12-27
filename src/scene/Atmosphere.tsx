import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import * as THREE from 'three';
import { selectNightFactor, useHotelStore } from '../store/useHotelStore';

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uTimeOfDay;
  varying vec3 vWorldDir;

  float hash31(vec3 p) {
    p = fract(p * vec3(443.8975, 397.2973, 491.1871));
    p += dot(p, p.yxz + 19.19);
    return fract((p.x + p.y) * p.z);
  }

  float starLayer(vec3 dir, float scale, float threshold, float time) {
    vec3 grid = dir * scale;
    vec3 cell = floor(grid);
    vec3 local = fract(grid) - 0.5;
    float rnd = hash31(cell);
    if (rnd < threshold) return 0.0;

    vec3 offset = vec3(
      hash31(cell + 13.7),
      hash31(cell + 29.3),
      hash31(cell + 47.1)
    ) - 0.5;
    float d = length(local - offset * 0.55);
    float core = smoothstep(0.18, 0.015, d);
    float twinkle = 0.65 + 0.35 * sin(time * (1.4 + rnd * 3.2) + rnd * 62.83);
    return core * twinkle * smoothstep(threshold, 1.0, rnd);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float elev = clamp(dir.y, -0.2, 1.0);
    float h = clamp(dir.y, 0.0, 1.0);

    // Split continuous timeOfDay [0..1] into two smooth stages:
    // Stage 1: 0.0 (Warsaw Sunset) -> 0.5 (Blue Hour)
    // Stage 2: 0.5 (Blue Hour) -> 1.0 (Obsidian Midnight)
    float s1 = smoothstep(0.0, 0.5, uTimeOfDay);
    float s2 = smoothstep(0.5, 1.0, uTimeOfDay);

    // Sunset palette (warm amber horizon, dusty violet mid, deep indigo zenith)
    vec3 sunsetZenith = vec3(0.075, 0.095, 0.175);
    vec3 sunsetMid    = vec3(0.235, 0.165, 0.275);
    vec3 sunsetHoriz  = vec3(0.840, 0.430, 0.215);

    // Blue Hour palette (deep obsidian zenith, Novotel teal mid, cool dusk horizon)
    vec3 blueZenith   = vec3(0.032, 0.052, 0.105);
    vec3 blueMid      = vec3(0.055, 0.215, 0.285);
    vec3 blueHoriz    = vec3(0.115, 0.285, 0.345);

    // Midnight palette (deep obsidian #090D16 with subtle urban horizon glow)
    vec3 nightZenith  = vec3(0.020, 0.030, 0.058);
    vec3 nightMid     = vec3(0.035, 0.051, 0.086);
    vec3 nightHoriz   = vec3(0.068, 0.105, 0.155);

    vec3 zenithCol = mix(mix(sunsetZenith, blueZenith, s1), nightZenith, s2);
    vec3 midCol    = mix(mix(sunsetMid, blueMid, s1), nightMid, s2);
    vec3 horizCol  = mix(mix(sunsetHoriz, blueHoriz, s1), nightHoriz, s2);

    // Vertical atmospheric gradient
    vec3 sky = mix(horizCol, midCol, smoothstep(0.0, 0.26, h));
    sky = mix(sky, zenithCol, smoothstep(0.22, 0.82, h));

    // Western solar afterglow anchored behind PKiN / Varso Tower (-X, -Z)
    vec3 sunDir = normalize(vec3(-0.84, mix(0.14, -0.08, s1), -0.42));
    float sunAlign = max(dot(dir, sunDir), 0.0);
    float sunsetStrength = (1.0 - s1 * 0.78) * (1.0 - s2);
    float sunHalo = pow(sunAlign, 6.0) * 0.65 + pow(sunAlign, 42.0) * 0.85;
    float horizonBand = exp(-abs(elev) * 8.0);
    sky += vec3(0.910, 0.478, 0.243) * sunHalo * sunsetStrength * 0.62;
    sky += vec3(0.910, 0.420, 0.210) * horizonBand * pow(sunAlign, 2.2) * sunsetStrength * 0.35;

    // Subtle Novotel Teal urban horizon bounce at Blue Hour & Midnight
    float cityGlow = exp(-max(elev, 0.0) * 11.0);
    sky += vec3(0.055, 0.302, 0.361) * cityGlow * mix(0.06, 0.16, s1) * (1.0 - s2 * 0.35);

    // Crisp procedural starfield emerging from Blue Hour through Midnight
    float starVis = smoothstep(0.32, 0.92, uTimeOfDay) * smoothstep(0.06, 0.28, dir.y);
    if (starVis > 0.001) {
      float starsA = starLayer(dir, 95.0, 0.972, uTime);
      float starsB = starLayer(dir, 175.0, 0.985, uTime * 1.35 + 7.2);
      vec3 starCol = mix(vec3(0.84, 0.91, 1.0), vec3(1.0, 0.92, 0.82), hash31(floor(dir * 95.0)));
      sky += starCol * (starsA * 0.95 + starsB * 0.65) * starVis;
    }

    // Darken below horizon smoothly into obsidian plinth tone
    float belowMask = smoothstep(-0.01, -0.14, elev);
    vec3 groundVoid = vec3(0.035, 0.051, 0.086);
    sky = mix(sky, groundVoid, belowMask);

    gl_FragColor = vec4(sky, 1.0);
  }
`;

// Reusable scratch colors to avoid per-frame allocations
const SUNSET_FOG = new THREE.Color('#1B1825');
const BLUE_HOUR_FOG = new THREE.Color('#0C1624');
const MIDNIGHT_FOG = new THREE.Color('#090D16');

const SUNSET_SUN = new THREE.Color('#F59D62');
const BLUE_HOUR_SUN = new THREE.Color('#6BA3BE');
const MIDNIGHT_MOON = new THREE.Color('#7FA2C9');

const SUNSET_HEMI_SKY = new THREE.Color('#5A466A');
const BLUE_HOUR_HEMI_SKY = new THREE.Color('#174E61');
const MIDNIGHT_HEMI_SKY = new THREE.Color('#182842');

const OBSIDIAN_GROUND = new THREE.Color('#090D16');
const RIM_SUNSET_COLOR = new THREE.Color('#206275');
const RIM_NIGHT_COLOR = new THREE.Color('#165A6D');

const SUNSET_POS = new THREE.Vector3(-48, 15, -24);
const BLUE_HOUR_POS = new THREE.Vector3(-28, 25, -10);
const MIDNIGHT_POS = new THREE.Vector3(24, 42, 22);

export function Atmosphere() {
  const qualityTier = useHotelStore((s) => s.qualityTier);
  const { scene } = useThree();

  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const fogRef = useRef<THREE.Fog | null>(null);

  const smoothTimeRef = useRef<number>(useHotelStore.getState().timeOfDay);
  const scratchRef = useRef({
    colorA: new THREE.Color(),
    colorB: new THREE.Color(),
    pos: new THREE.Vector3(),
  });

  const skyGeo = useMemo(() => new THREE.SphereGeometry(195, 48, 32), []);

  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX_SHADER,
        fragmentShader: SKY_FRAGMENT_SHADER,
        uniforms: {
          uTime: { value: 0 },
          uTimeOfDay: { value: useHotelStore.getState().timeOfDay },
        },
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    [],
  );

  const skyMatRef = useRef<THREE.ShaderMaterial | null>(null);

  useEffect(() => {
    skyMatRef.current = skyMat;
    return () => {
      skyMatRef.current = null;
      skyGeo.dispose();
      skyMat.dispose();
    };
  }, [skyGeo, skyMat]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    const targetTime = useHotelStore.getState().timeOfDay;
    const smoothT = THREE.MathUtils.damp(smoothTimeRef.current, targetTime, 6, dt);
    smoothTimeRef.current = smoothT;

    const mat = skyMatRef.current;
    if (mat) {
      mat.uniforms.uTime.value = state.clock.elapsedTime;
      mat.uniforms.uTimeOfDay.value = smoothT;
    }

    const s1 = THREE.MathUtils.smoothstep(smoothT, 0.0, 0.5);
    const s2 = THREE.MathUtils.smoothstep(smoothT, 0.5, 1.0);
    const nightFactor = selectNightFactor(smoothT);
    const { colorA, colorB, pos } = scratchRef.current;

    // Atmospheric fog & canvas background color
    colorA.copy(SUNSET_FOG).lerp(BLUE_HOUR_FOG, s1).lerp(MIDNIGHT_FOG, s2);
    if (fogRef.current) {
      fogRef.current.color.copy(colorA);
      fogRef.current.near = THREE.MathUtils.lerp(28, 22, nightFactor);
      fogRef.current.far = THREE.MathUtils.lerp(132, 112, nightFactor);
    }
    if (scene.background instanceof THREE.Color) {
      scene.background.copy(colorA);
    }

    // Dynamic Sun -> Blue Hour -> Moon key directional light
    if (keyLightRef.current) {
      pos.copy(SUNSET_POS).lerp(BLUE_HOUR_POS, s1).lerp(MIDNIGHT_POS, s2);
      keyLightRef.current.position.copy(pos);

      colorB.copy(SUNSET_SUN).lerp(BLUE_HOUR_SUN, s1).lerp(MIDNIGHT_MOON, s2);
      keyLightRef.current.color.copy(colorB);
      keyLightRef.current.intensity = THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(2.25, 1.05, s1),
        0.72,
        s2,
      );
    }

    // Cool Novotel Teal rim/fill light on opposite facade
    if (rimLightRef.current) {
      rimLightRef.current.color.copy(RIM_SUNSET_COLOR).lerp(RIM_NIGHT_COLOR, nightFactor);
      rimLightRef.current.intensity = THREE.MathUtils.lerp(0.62, 0.42, nightFactor);
    }

    // Hemisphere sky/ground balance
    if (hemiLightRef.current) {
      colorB
        .copy(SUNSET_HEMI_SKY)
        .lerp(BLUE_HOUR_HEMI_SKY, s1)
        .lerp(MIDNIGHT_HEMI_SKY, s2);
      hemiLightRef.current.color.copy(colorB);
      hemiLightRef.current.groundColor.copy(OBSIDIAN_GROUND);
      hemiLightRef.current.intensity = THREE.MathUtils.lerp(0.58, 0.34, nightFactor);
    }

    if (ambientLightRef.current) {
      ambientLightRef.current.intensity = THREE.MathUtils.lerp(0.24, 0.16, nightFactor);
    }
  });

  const multisampling = qualityTier === 'low' ? 0 : 4;

  return (
    <>
      <color attach="background" args={['#090D16']} />
      <fog ref={fogRef} attach="fog" args={['#090D16', 24, 118]} />

      {/* Custom GLSL Sky Dome */}
      <mesh geometry={skyGeo} material={skyMat} frustumCulled={false} renderOrder={-10} />

      {/* Dynamic Sun / Moon Shadow Directional Light */}
      <directionalLight
        ref={keyLightRef}
        castShadow
        position={[24, 42, 22]}
        intensity={0.85}
        color="#7FA2C9"
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-38}
        shadow-camera-right={38}
        shadow-camera-top={48}
        shadow-camera-bottom={-38}
        shadow-camera-near={1}
        shadow-camera-far={150}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />

      {/* Secondary Teal Architectural Rim Light */}
      <directionalLight
        ref={rimLightRef}
        position={[28, 18, 26]}
        intensity={0.48}
        color="#165A6D"
      />

      <hemisphereLight
        ref={hemiLightRef}
        args={['#182842', '#090D16', 0.38]}
      />

      <ambientLight ref={ambientLightRef} intensity={0.18} color="#8BA4C2" />

      {/* Procedural Architectural Reflection Environment */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={1.6}
          color="#9DC2DA"
          scale={[32, 10, 1]}
          position={[0, 22, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#E87A3E"
          scale={[28, 6, 1]}
          position={[-30, 8, -16]}
          rotation={[0, Math.PI / 2.6, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.9}
          color="#166B7F"
          scale={[26, 8, 1]}
          position={[28, 10, 18]}
          rotation={[0, -Math.PI / 1.4, 0]}
        />
        <Lightformer
          form="ring"
          intensity={0.9}
          color="#3A6B8C"
          scale={22}
          position={[0, 12, -28]}
          rotation={[0, 0, 0]}
        />
      </Environment>

      {/* HDR Selective Bloom Post-Processing */}
      <EffectComposer multisampling={multisampling}>
        <Bloom mipmapBlur luminanceThreshold={1.05} intensity={0.65} />
      </EffectComposer>
    </>
  );
}

export default Atmosphere;
