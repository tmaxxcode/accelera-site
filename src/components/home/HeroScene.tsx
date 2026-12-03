/*
  Home hero 3D scene (React Three Fiber + custom GLSL). Three glowing "website layers" float in depth:
  structure (wireframe), content (text bars, image, a signal button) and motion (signal streaks, the period).
  A shader lights each layer: a soft rim glow that brightens with the viewing angle (fresnel) and drifts with noise.
  The pointer tilts the group on desktop; on touch it sways gently instead. Scrolling brings each layer forward in sequence, keeping the next layer in view. No text is drawn in the canvas: every word on the hero is HTML.
*/
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Color, type Group, type Mesh, type ShaderMaterial, BufferGeometry, Float32BufferAttribute, MathUtils } from 'three';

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
  uniform float uFocus;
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
    // Shared browser chrome makes the three stages read as parts of the same website.
    ui += box(u, vec2(0.5, 0.94), vec2(0.46, 0.023)) * 0.15 * uFocus;
    for (int i = 0; i < 3; i++) {
      vec2 dotOffset = (u - vec2(0.065 + float(i) * 0.023, 0.94)) * vec2(uSize.x / uSize.y, 1.0);
      ui += (1.0 - smoothstep(0.005, 0.008, length(dotOffset))) * uFocus;
    }
    ui *= inside;
    sig *= inside;

    vec3 col = uOff * 0.03 * inside;
    col += uOff * ui * 0.5;
    col += uSig * sig * 1.1;
    float rim = exp(-abs(d) * 26.0) * (0.3 + fres * 1.8) * (0.75 + 0.35 * n);
    col += mix(uOff, uSig, 0.25 + 0.25 * sin(uTime * 0.5 + uKind * 2.0)) * rim;
    float surface = inside * mix(0.38, 0.96, uFocus);
    float alpha = max(surface, clamp(max(max(col.r, col.g), col.b), 0.0, 1.0));
    gl_FragColor = vec4(col / max(alpha, 0.001), alpha * uFade);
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

const STOPS = [0.26, 0.55, 0.86];
const CAMERA_Z = 6.5;
const FOV = 38;

function Layer({ kind, pos, rot, journey, pointer, touch }: (typeof LAYERS)[number] &
  Pick<HeroSceneProps, 'pointer' | 'touch'> & { journey: { current: number } }) {
  const mesh = useRef<Mesh>(null);
  const mat = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 }, uKind: { value: kind }, uFade: { value: 1 },
      uFocus: { value: 0 }, uSize: { value: [W, H] }, uOff: { value: OFF }, uSig: { value: SIG },
    }),
    [kind],
  );

  useFrame(({ clock, size }) => {
    const page = mesh.current;
    const material = mat.current;
    if (!page || !material) return;

    const p = journey.current;
    const aspect = size.width / Math.max(1, size.height);
    const portrait = aspect < 0.9;
    const viewHeight = 2 * (CAMERA_Z - 1) * Math.tan(MathUtils.degToRad(FOV / 2));
    const viewWidth = viewHeight * aspect;
    const fullScale = Math.min(viewWidth * (portrait ? 0.91 : 0.73) / W, viewHeight * 0.77 / H);
    const restScale = portrait ? Math.min(0.5, fullScale * 0.7) : 1;
    const restX = (portrait ? 0.2 : Math.min(1.9, viewWidth * 0.27)) + pos[0] * restScale;
    const restY = (portrait ? Math.min(1.45, viewHeight * 0.34) : 0.15) + pos[1] * restScale;
    const previous = kind === 0 ? 0 : STOPS[kind - 1];
    const next = STOPS[kind + 1];
    const preview = MathUtils.smoothstep(p, 0, previous || STOPS[0]);
    const approach = MathUtils.smoothstep(p, previous, STOPS[kind]);
    const leave = next === undefined ? 0 : MathUtils.smoothstep(p, STOPS[kind] + 0.035, next);
    const idle = 1 - MathUtils.smoothstep(p, 0, STOPS[0]);
    const t = clock.elapsedTime;
    const peekX = kind === 0 ? restX : viewWidth * 0.46;
    const peekY = kind === 0 ? restY : -viewHeight * 0.08;
    const x = MathUtils.lerp(MathUtils.lerp(restX, peekX, preview), 0, approach);
    const y = MathUtils.lerp(MathUtils.lerp(restY, peekY, preview), viewHeight * 0.025, approach);
    const z = MathUtils.lerp(MathUtils.lerp(pos[2], -1.3, preview), 1, approach);
    const scale = MathUtils.lerp(MathUtils.lerp(restScale, fullScale * 0.78, preview), fullScale, approach);

    page.position.set(
      MathUtils.lerp(x, -viewWidth * 0.7, leave),
      y + leave * viewHeight * 0.44 + Math.sin(t * 0.6) * 0.05 * idle,
      z + leave * 0.45,
    );
    page.scale.setScalar(scale);
    page.rotation.set(
      (touch ? Math.sin(t * 0.27) * 0.05 : -pointer.y * 0.12) * idle + leave * 0.1,
      MathUtils.lerp(rot + preview * 0.15, 0, approach)
        + (touch ? Math.sin(t * 0.35) * 0.1 : pointer.x * 0.2) * idle - leave * 0.42,
      leave * 0.1,
    );
    material.uniforms.uTime.value = t;
    material.uniforms.uFocus.value = approach;
    material.uniforms.uFade.value = 1 - MathUtils.smoothstep(leave, 0.45, 1);
    page.visible = leave < 1;
  });

  return (
    <mesh ref={mesh}>
      <planeGeometry args={[W, H, 1, 1]} />
      <shaderMaterial ref={mat} vertexShader={vert} fragmentShader={frag} uniforms={uniforms} transparent depthWrite={false} />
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
  const journey = useRef(progress());
  useFrame((_, dt) => {
    journey.current = MathUtils.damp(journey.current, progress(), 18, dt);
  });
  return LAYERS.map((layer) => (
    <Layer key={layer.kind} {...layer} journey={journey} pointer={pointer} touch={touch} />
  ));
}

export default function HeroScene({ progress, pointer, touch, onReady, subscribeActive }: HeroSceneProps) {
  const [active, setActive] = useState(true);
  useEffect(() => subscribeActive(setActive), [subscribeActive]);
  return (
    <Canvas
      aria-hidden="true"
      dpr={[1, 1.5]}
      frameloop={active ? 'always' : 'never'}
      camera={{ position: [0, 0, CAMERA_Z], fov: FOV, near: 0.1, far: 60 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onCreated={() => requestAnimationFrame(() => requestAnimationFrame(onReady))}
    >
      <Dust />
      <Rig progress={progress} pointer={pointer} touch={touch} />
    </Canvas>
  );
}
