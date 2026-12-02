/*
  Decides whether and when the home hero's 3D scene runs, then mounts it. The headline is HTML and paints
  first; the 3D (React Three Fiber, ~250 KB gzipped) is fetched only after that:
  - desktop with a fine pointer: once the page has loaded and the main thread is idle;
  - phones and touch screens: on the first scroll, touch or tap (no cost to a visitor who only reads);
  - reduced motion, Data Saver or no WebGL2: never. The still frame of the scene shows instead.
*/

export function bootHero(hero: HTMLElement): void {
  const mount = hero.querySelector<HTMLElement>('[data-hero-canvas]');
  const still = hero.querySelector<HTMLImageElement>('[data-hero-still]');
  if (!mount) return;

  const progress = () => {
    const r = hero.getBoundingClientRect();
    const span = Math.max(1, r.height - innerHeight);
    return Math.min(1, Math.max(0, -r.top / span));
  };
  (window as unknown as { __heroProgress: () => number }).__heroProgress = progress;

  const showStill = () => {
    hero.dataset.still = 'true';
    if (still) {
      still.loading = 'eager';
      still.hidden = false;
    }
  };

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
  if (reduce || saveData) return showStill();

  const touch = !matchMedia('(hover: hover) and (pointer: fine)').matches;
  const pointer = { x: 0, y: 0 };
  let started = false;

  const start = async () => {
    if (started) return;
    started = true;
    let gl2 = false;
    try {
      gl2 = !!document.createElement('canvas').getContext('webgl2');
    } catch {
      gl2 = false;
    }
    if (!gl2) return showStill();
    try {
      const [{ createRoot }, { createElement }, { default: HeroScene }] = await Promise.all([
        import('react-dom/client'),
        import('react'),
        import('../components/home/HeroScene'),
      ]);
      const listeners = new Set<(a: boolean) => void>();
      new IntersectionObserver(([e]) => listeners.forEach((fn) => fn(e.isIntersecting))).observe(hero);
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
      createRoot(mount).render(
        createElement(HeroScene, {
          progress,
          pointer,
          touch,
          onReady: () => (mount.dataset.ready = 'true'),
          subscribeActive: (fn: (a: boolean) => void) => {
            listeners.add(fn);
            return () => listeners.delete(fn);
          },
        }),
      );
    } catch {
      showStill();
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
