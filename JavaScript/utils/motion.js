// Lightweight, accessible motion & interaction utilities for ScholarGuide AI
// Honors prefers-reduced-motion and requires zero external libraries.

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Observe elements with .reveal and toggle .is-visible smoothly as they enter viewport.
 */
export function initScrollReveal(root = document) {
  const targets = [...root.querySelectorAll('.reveal')];
  if (!targets.length) return;

  if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
    targets.forEach(el => el.classList.add('is-visible'));
    return;
  }

  const io = new IntersectionObserver(
    entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.1, rootMargin: '0px 0px -32px 0px' }
  );

  targets.forEach(el => io.observe(el));

  // Failsafe so no element ever stays invisible if scrolled past quickly
  setTimeout(() => {
    targets.forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * 1.15) {
        el.classList.add('is-visible');
        io.unobserve(el);
      }
    });
  }, 900);
}

/**
 * Smoothly animate integer/currency KPI numbers inside [data-count] elements.
 */
export function animateCounters(root = document) {
  if (prefersReducedMotion()) return;
  const nodes = root.querySelectorAll('.stat-card strong');
  nodes.forEach(node => {
    if (node.dataset.counted === '1') return;
    const raw = (node.textContent || '').trim();
    // Match optional prefix (₹), number with commas, optional suffix (%)
    const m = raw.match(/^([^\d]*)(\d[\d,]*)([^\d]*)$/);
    if (!m) return;
    const [, prefix, numStr, suffix] = m;
    const target = Number(numStr.replace(/,/g, ''));
    if (!Number.isFinite(target) || target === 0 || target > 100000000) return;

    node.dataset.counted = '1';
    const isInr = prefix.includes('₹');
    const duration = target > 500 ? 680 : 480;
    const start = performance.now();

    const step = now => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(target * eased);
      const formatted = isInr ? current.toLocaleString('en-IN') : String(current);
      node.textContent = `${prefix}${formatted}${suffix}`;
      if (t < 1) requestAnimationFrame(step);
      else node.textContent = raw;
    };
    requestAnimationFrame(step);
  });
}

/**
 * Animate topbar elevation when page scrolls.
 */
export function initTopbarScroll() {
  const bar = document.querySelector('.topbar, .landing-nav');
  if (!bar) return;
  let ticking = false;
  const update = () => {
    bar.classList.toggle('is-scrolled', window.scrollY > 10);
    ticking = false;
  };
  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        requestAnimationFrame(update);
        ticking = true;
      }
    },
    { passive: true }
  );
  update();
}

/**
 * Optional ultra-thin reading progress indicator at top of landing page.
 */
export function initScrollProgress() {
  const bar = document.getElementById('scroll-progress');
  if (!bar) return;
  let ticking = false;
  const update = () => {
    const doc = document.documentElement;
    const max = doc.scrollHeight - doc.clientHeight;
    const pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
    bar.style.transform = `scaleX(${pct / 100})`;
    ticking = false;
  };
  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        requestAnimationFrame(update);
        ticking = true;
      }
    },
    { passive: true }
  );
  update();
}

/**
 * Floating scroll-to-top button for long pages (respects mobile bottom nav).
 */
export function initScrollTopButton() {
  if (document.getElementById('scroll-top-btn')) return;
  const btn = document.createElement('button');
  btn.id = 'scroll-top-btn';
  btn.type = 'button';
  btn.className = 'scroll-top-btn no-print';
  btn.title = 'Back to top';
  btn.setAttribute('aria-label', 'Back to top');
  btn.innerHTML =
    '<svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>';
  btn.onclick = () => window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  document.body.appendChild(btn);

  let ticking = false;
  const update = () => {
    btn.classList.toggle('is-visible', window.scrollY > 360);
    ticking = false;
  };
  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        requestAnimationFrame(update);
        ticking = true;
      }
    },
    { passive: true }
  );
  update();
}
