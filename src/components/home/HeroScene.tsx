/*
  Home hero 3D scene (React Three Fiber + custom GLSL). Three glowing "website layers" float in depth:
  structure (wireframe), content (text bars, image, a signal button) and motion (signal streaks, the period).
  A shader lights each layer: a soft rim glow that brightens with the viewing angle (fresnel) and drifts with noise.
  The pointer tilts the group on desktop; on touch it sways gently instead. Scrolling the hero pushes the camera
  forward through the layers. No text is drawn in the canvas: every word on the hero is HTML.
*/
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AdditiveBlending, Color, type Group, type ShaderMaterial, BufferGeometry, Float32BufferAttribute } from 'three';

export interface HeroSceneProps {
  progress: () => number;
  pointer: { x: number; y: number };
  touch: boolean;
  onReady: () => void;
  subscribeActive: (fn: (active: boolean) => void) => () => void;
}

const vert = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vN = normalize(mat3(modelMatrix) * normal);
    vView = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const frag = /* glsl */ `
  uniform float uTime;
  uniform float uKind;
  uniform float uFade;
  uniform vec2 uSize;
  uniform vec3 uOff;
  uniform vec3 uSig;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vView;

  float sdRound(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  // filled box and outlined box in uv space, softly anti-aliased
  float box(vec2 u, vec2 c, vec2 h) {
    vec2 d = abs(u - c) - h;
    return 1.0 - smoothstep(0.0, 0.004, max(d.x, d.y));
  }
  float outline(vec2 u, vec2 c, vec2 h) {
    vec2 d = abs(u - c) - h;
    return 1.0 - smoothstep(0.0015, 0.0045, abs(max(d.x, d.y)));
  }

  void main() {
    vec2 p = (vUv - 0.5) * uSize;
    float d = sdRound(p, uSize * 0.5 - 0.02, 0.09);
    float inside = 1.0 - smoothstep(-0.004, 0.004, d);
    float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vView))), 1.6);
    float n = noise(p * 5.0 + uTime * 0.18);
    vec2 u = vUv;

    float ui = 0.0;
    float sig = 0.0;
    if (uKind < 0.5) {
      // structure: the wireframe of a page
      ui += outline(u, vec2(0.5, 0.9), vec2(0.44, 0.04));
      ui += outline(u, vec2(0.31, 0.6), vec2(0.25, 0.19));
      ui += outline(u, vec2(0.78, 0.6), vec2(0.16, 0.19));
      ui += outline(u, vec2(0.2, 0.2), vec2(0.14, 0.12)) + outline(u, vec2(0.5, 0.2), vec2(0.14, 0.12)) + outline(u, vec2(0.8, 0.2), vec2(0.14, 0.12));
      vec2 g = fract(u * vec2(36.0, 22.0)) - 0.5;
      ui += (1.0 - smoothstep(0.04, 0.09, length(g))) * 0.22;
    } else if (uKind < 1.5) {
      // content: headline and text bars, an image block, one signal button
      ui += box(u, vec2(0.33, 0.82), vec2(0.25, 0.035)) * 1.2;
      for (int i = 0; i < 4; i++) {
        float y = 0.68 - float(i) * 0.075;
        float w = 0.26 - mod(float(i), 3.0) * 0.05;
        ui += box(u, vec2(0.08 + w, y), vec2(w, 0.012)) * 0.6;
      }
      ui += box(u, vec2(0.75, 0.56), vec2(0.19, 0.3)) * (0.15 + 0.55 * smoothstep(0.25, 0.9, u.y) * (0.7 + 0.3 * n));
      sig += box(u, vec2(0.19, 0.22), vec2(0.11, 0.045));
    } else {
      // motion: streaks running through hairline gaps, and the period
      for (int i = 0; i < 5; i++) {
        float y = 0.2 + float(i) * 0.14;
        float x = fract(uTime * (0.07 + float(i) * 0.019) + float(i) * 0.37) * 1.4 - 0.2;
        float s = smoothstep(x - 0.3, x, u.x) * (1.0 - step(x, u.x));
        s *= 1.0 - smoothstep(0.0015, 0.006, abs(u.y - y));
        sig += s;
        ui += (1.0 - smoothstep(0.0008, 0.003, abs(u.y - y))) * 0.25;
      }
      vec2 q = (u - vec2(0.86, 0.2)) * vec2(uSize.x / uSize.y, 1.0);
      sig += 1.0 - smoothstep(0.034, 0.04, length(q));
    }
    ui *= inside;
    sig *= inside;

    vec3 col = uOff * 0.03 * inside;
    col += uOff * ui * 0.5;
    col += uSig * sig * 1.1;
    float rim = exp(-abs(d) * 26.0) * (0.3 + fres * 1.8) * (0.75 + 0.35 * n);
    col += mix(uOff, uSig, 0.25 + 0.25 * sin(uTime * 0.5 + uKind * 2.0)) * rim;
    gl_FragColor = vec4(col * uFade, 1.0);
  }
`;

const OFF = new Color('#F4F1EA');
const SIG = new Color('#FF5A1F');
const LAYERS = [
  { kind: 0, pos: [-0.7, 0.35, 0] as const, rot: 0.32 },
  { kind: 1, pos: [0.25, -0.05, -1.9] as const, rot: 0.2 },
  { kind: 2, pos: [1.05, 0.3, -3.8] as const, rot: 0.08 },
];
const W = 3.2;
const H = 2.0;

function Layer({ kind, pos, rot, progressZ }: { kind: number; pos: readonly [number, number, number]; rot: number; progressZ: { current: number } }) {
  const mat = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uKind: { value: kind }, uFade: { value: 1 }, uSize: { value: [W, H] }, uOff: { value: OFF }, uSig: { value: SIG } }),
    [kind],
  );
  useFrame((state) => {
    if (!mat.current) return;
    mat.current.uniforms.uTime.value = state.clock.elapsedTime;
    // fade a layer out as the camera reaches it, so the push goes through it
    const gap = progressZ.current - pos[2];
    mat.current.uniforms.uFade.value = Math.min(1, Math.max(0, (gap - 0.25) / 1.2));
  });
  return (
    <mesh position={pos as unknown as [number, number, number]} rotation={[0, rot, 0]}>
      <planeGeometry args={[W, H, 1, 1]} />
      <shaderMaterial ref={mat} vertexShader={vert} fragmentShader={frag} uniforms={uniforms} transparent depthWrite={false} blending={AdditiveBlending} />
    </mesh>
  );
}

function Dust() {
  const geo = useMemo(() => {
    const g = new BufferGeometry();
    const n = 420;
    const a = new Float32Array(n * 3);
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      a[i * 3] = (rnd() - 0.5) * 14;
      a[i * 3 + 1] = (rnd() - 0.5) * 9;
      a[i * 3 + 2] = -rnd() * 14 + 4;
    }
    g.setAttribute('position', new Float32BufferAttribute(a, 3));
    return g;
  }, []);
  const ref = useRef<Group>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.z += dt * 0.01;
  });
  return (
    <group ref={ref}>
      <points geometry={geo}>
        <pointsMaterial color="#B9B4A9" size={0.018} sizeAttenuation transparent opacity={0.55} depthWrite={false} />
      </points>
    </group>
  );
}

function Rig({ progress, pointer, touch }: Pick<HeroSceneProps, 'progress' | 'pointer' | 'touch'>) {
  const group = useRef<Group>(null);
  const camZ = useRef(6.5);
  const { camera, size } = useThree();
  const portrait = size.width / size.height < 0.9;
  useFrame((state) => {
    const p = progress();
    const t = state.clock.elapsedTime;
    // the push: from 6.5 in front of the layers to past the last one
    const targetZ = 6.5 - p * 11.5;
    camZ.current += (targetZ - camZ.current) * 0.12;
    camera.position.z = camZ.current;
    camera.rotation.z = p * 0.08;
    if (group.current) {
      const tx = touch ? Math.sin(t * 0.35) * 0.1 : pointer.x * 0.32;
      const ty = touch ? Math.sin(t * 0.27) * 0.05 : -pointer.y * 0.2;
      group.current.rotation.y += (tx - group.current.rotation.y) * 0.06;
      group.current.rotation.x += (ty - group.current.rotation.x) * 0.06;
      group.current.position.y = (portrait ? 1.45 : 0.15) + Math.sin(t * 0.6) * 0.05;
    }
  });
  return (
    <group ref={group} scale={portrait ? 0.5 : 1} position={[portrait ? 0.2 : 1.9, portrait ? 1.45 : 0.15, 0]}>
      {LAYERS.map((l) => (
        <Layer key={l.kind} {...l} progressZ={camZ} />
      ))}
    </group>
  );
}

export default function HeroScene({ progress, pointer, touch, onReady, subscribeActive }: HeroSceneProps) {
  const [active, setActive] = useState(true);
  useEffect(() => subscribeActive(setActive), [subscribeActive]);
  return (
    <Canvas
      aria-hidden="true"
      dpr={[1, 1.5]}
      frameloop={active ? 'always' : 'never'}
      camera={{ position: [0, 0, 6.5], fov: 38, near: 0.1, far: 60 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onCreated={() => requestAnimationFrame(() => requestAnimationFrame(onReady))}
    >
      <Dust />
      <Rig progress={progress} pointer={pointer} touch={touch} />
    </Canvas>
  );
}
