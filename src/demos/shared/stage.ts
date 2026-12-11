/*
  The render setup every demo scene shares, so procedural objects read as product renders:
  ACES tone mapping, sRGB output, a studio environment map (RoomEnvironment through PMREM) for physical
  materials, DPR capped at 1.5, resize handling, a frame loop that pauses off screen, and a smoothed pointer.
*/
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { DemoCtx, SceneHandle } from '../../scripts/demo-3d';

export interface StageOptions {
  fov?: number;
  exposure?: number;
  /** Scene background; leave undefined for a transparent canvas over the page's own background. */
  background?: THREE.ColorRepresentation;
  envIntensity?: number;
}

export interface Stage {
  THREE: typeof THREE;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** Pointer eased toward ctx.pointer each frame (-1 → 1). */
  look: { x: number; y: number };
  /** Called every frame with elapsed seconds, frame delta and scroll progress (0 → 1, eased). */
  onFrame: (fn: (t: number, dt: number, p: number) => void) => void;
  handle: SceneHandle;
}

export function createStage(host: HTMLElement, ctx: DemoCtx, o: StageOptions = {}): Stage {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: o.background === undefined, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = o.exposure ?? 1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  if (o.background !== undefined) scene.background = new THREE.Color(o.background);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = o.envIntensity ?? 1;

  const camera = new THREE.PerspectiveCamera(o.fov ?? 35, 1, 0.1, 200);
  const resize = () => {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(host);
  resize();

  const look = { x: 0, y: 0 };
  const frames: ((t: number, dt: number, p: number) => void)[] = [];
  let last = performance.now();
  let t = 0;
  let active = true;
  let raf = 0;
  let p = ctx.progress();
  let first = true;

  const tick = () => {
    raf = requestAnimationFrame(tick);
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 1 / 20);
    last = now;
    t += dt;
    const k = 1 - Math.exp(-dt * 5);
    look.x += (ctx.pointer.x - look.x) * k;
    look.y += (ctx.pointer.y - look.y) * k;
    p += (ctx.progress() - p) * (1 - Math.exp(-dt * 8));
    for (const fn of frames) fn(t, dt, p);
    renderer.render(scene, camera);
    if (first) {
      first = false;
      ctx.ready();
    }
  };
  raf = requestAnimationFrame(tick);

  return {
    THREE,
    renderer,
    scene,
    camera,
    look,
    onFrame: (fn) => frames.push(fn),
    handle: {
      setActive(a) {
        if (a === active) return;
        active = a;
        if (a) {
          last = performance.now();
          raf = requestAnimationFrame(tick);
        } else cancelAnimationFrame(raf);
      },
      dispose() {
        cancelAnimationFrame(raf);
        renderer.dispose();
        pmrem.dispose();
      },
    },
  };
}

/** Smoothstep window: 0 before a, 1 after b. For staging a scroll sequence. */
export const span = (p: number, a: number, b: number) => {
  const x = Math.min(1, Math.max(0, (p - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
