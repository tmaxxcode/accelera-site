/*
  The cinematic grammar every page shares (WEBSITE-INSPIRATION §10). Small and dependency-free:
  - [data-split]: wraps each word in a mask so it can cut-reveal; <em class="key"> keeps its blur-in.
  - [data-reveal], [data-split], [data-wipe]: get .is-in once they enter the screen.
  - [data-scrub]: gets --p (0 → 1) while it crosses the screen, for depth moves and progress lines.
  - header: .is-scrolled after the first few pixels.
  With reduced motion, html.motion is never set (see the layouts' head script), so CSS shows final states,
  and this file only sets --p to 1 so scrubbed pieces sit at their end frame.
*/

const motion = document.documentElement.classList.contains('motion');

function splitWords(el: HTMLElement): void {
  if (el.dataset.splitDone) return;
  el.dataset.splitDone = '1';
  let i = 0;
  const walk = (node: Node): void => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) {
        const parts = (child.textContent ?? '').split(/(\s+)/);
        const frag = document.createDocumentFragment();
        for (const part of parts) {
          if (!part) continue;
          if (/^\s+$/.test(part)) {
            frag.append(document.createTextNode(part));
            continue;
          }
          const mask = document.createElement('span');
          mask.className = 'split-w';
          const inner = document.createElement('span');
          inner.style.setProperty('--i', String(i++));
          inner.textContent = part;
          mask.append(inner);
          frag.append(mask);
        }
        child.replaceWith(frag);
      } else if (child instanceof HTMLElement && !child.classList.contains('key')) {
        walk(child);
      } else if (child instanceof HTMLElement) {
        child.style.setProperty('--i', String(i++));
      }
    }
  };
  walk(el);
}

export function startCinema(root: ParentNode = document): void {
  const reveal = [...root.querySelectorAll<HTMLElement>('[data-reveal], [data-split], [data-wipe]')];
  if (motion) {
    root.querySelectorAll<HTMLElement>('[data-split]').forEach(splitWords);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.12 },
    );
    reveal.forEach((el) => io.observe(el));
  } else {
    reveal.forEach((el) => el.classList.add('is-in'));
  }

  const scrubbed = [...root.querySelectorAll<HTMLElement>('[data-scrub]')];
  if (!motion) {
    scrubbed.forEach((el) => el.style.setProperty('--p', '1'));
  } else if (scrubbed.length) {
    let queued = false;
    const update = () => {
      queued = false;
      const vh = window.innerHeight;
      for (const el of scrubbed) {
        const r = el.getBoundingClientRect();
        // 0 when the top enters the bottom of the screen, 1 when the bottom leaves the top (or the custom span).
        // A pinned section only pins where it is taller than the screen (CSS decides); otherwise it scrubs normally.
        // data-scrub="top": 0 at the top of the page, 1 once the element has scrolled out (heroes).
        const mode = el.dataset.scrub;
        const pin = mode === 'pin' && r.height > vh * 1.3;
        const span = mode === 'top' ? r.height : pin ? r.height - vh : r.height + vh * 0.4;
        const start = mode === 'top' || pin ? -r.top : vh * 0.85 - r.top;
        el.style.setProperty('--p', Math.min(1, Math.max(0, start / span)).toFixed(4));
      }
    };
    const queue = () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(update);
      }
    };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    update();
  }

  const header = document.querySelector<HTMLElement>('[data-header]');
  if (header) {
    const set = () => header.classList.toggle('is-scrolled', scrollY > 8);
    addEventListener('scroll', set, { passive: true });
    set();
  }
}
