// Run entrance effects only as a section approaches the viewport. Static HTML stays readable.
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const elements = [...document.querySelectorAll<HTMLElement>(
  'main .feature-copy, main .feature-layout img, main .section-head, main .cards li, main .visit-steps li, main .visit-guide article, main .demo-panel, main .questions',
)];
const observer = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting || !motion.matches) continue;
    observer.unobserve(target);
    target.classList.add('example-entered');
  }
}, { rootMargin: '0px 0px -8% 0px', threshold: .15 });
const sync = () => {
  observer.disconnect();
  if (motion.matches) {
    for (const element of elements) {
      if (!element.classList.contains('example-entered')) observer.observe(element);
    }
  }
};
motion.addEventListener('change', sync);
sync();
