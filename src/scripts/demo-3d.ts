/*
  Boots one demo's three.js scene (the same rules as the home hero, hero-boot.ts):
  - the poster image paints first (it is the LCP); the scene is fetched after load, when the main thread is idle;
  - phones and touch screens: on the first scroll, touch or tap;
  - reduced motion, Data Saver or no WebGL2: never. The poster stays.
  A scene module default-exports mount(host, ctx) and returns { setActive, dispose }.
*/

export interface DemoCtx {
  /** 0 → 1 while the [data-demo-scroll] element scrolls past (pinned hero + first chapter). */
  progress: () => number;
  /** Smoothed pointer, -1 → 1 on both axes (stays 0 on touch). */
  pointer: { x: number; y: number };
  touch: boolean;
  /** Call once the first frame has rendered; fades the canvas in over the poster. */
  ready: () => void;
}

export interface SceneHandle {
  setActive: (active: boolean) => void;
  dispose?: () => void;
}

export type SceneModule = { default: (host: HTMLElement, ctx: DemoCtx) => SceneHandle };

export function bootDemoScene(root: HTMLElement, load: () => Promise<SceneModule>): void {
  const host = root.querySelector<HTMLElement>('[data-demo-canvas]');
  if (!host) return;
  const span = root.closest<HTMLElement>('[data-demo-scroll]') ?? root;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
  if (reduce || saveData) return;

  const touch = !matchMedia('(hover: hover) and (pointer: fine)').matches;
  const pointer = { x: 0, y: 0 };
  const progress = () => {
    const r = span.getBoundingClientRect();
    return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
  };
  let started = false;

  const start = async () => {
    if (started) return;
    started = true;
    try {
      if (!document.createElement('canvas').getContext('webgl2')) return;
      const mod = await load();
      if (!touch) {
        addEventListener(
          'pointermove',
          (e) => {
            pointer.x = (e.clientX / innerWidth) * 2 - 1;
            pointer.y = (e.clientY / innerHeight) * 2 - 1;
          },
          { passive: true },
        );
      }
      const handle = mod.default(host, { progress, pointer, touch, ready: () => (host.dataset.ready = 'true') });
      new IntersectionObserver(([e]) => handle.setActive(e.isIntersecting)).observe(span);
    } catch (err) {
      console.warn('demo scene failed, poster kept', err);
    }
  };

  if (touch) {
    const once = () => {
      removeEventListener('scroll', once);
      removeEventListener('pointerdown', once);
      start();
    };
    addEventListener('scroll', once, { passive: true });
    addEventListener('pointerdown', once, { passive: true });
  } else {
    const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(() => start(), { timeout: 2500 }) : setTimeout(start, 600));
    if (document.readyState === 'complete') idle();
    else addEventListener('load', idle, { once: true });
  }
}
