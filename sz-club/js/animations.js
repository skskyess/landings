
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pages = [...document.querySelectorAll('.lp-page')];
  if (!pages.length) return;
  pages.forEach((p) => p.classList.add('lp-anim-ready'));
  const all = (sel) => pages.flatMap((p) => [...p.querySelectorAll(sel)]);

  all('[data-anim-stagger]').forEach((group) => {
    const step = Number(group.dataset.animStagger) || 100;
    group.querySelectorAll('[data-anim]').forEach((el, i) => {
      if (!el.dataset.animDelay) el.dataset.animDelay = String(i * step);
    });
  });

  const animItems = all('[data-anim]');
  animItems.forEach((el) => {
    if (el.dataset.animDelay) el.style.setProperty('--anim-delay', el.dataset.animDelay + 'ms');
    if (el.dataset.animDuration) el.style.setProperty('--anim-duration', el.dataset.animDuration + 'ms');
  });

  if (reduce.matches || !('IntersectionObserver' in window)) {
    animItems.forEach((el) => el.classList.add('is-in'));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const el = entry.target;
        if (entry.isIntersecting) {
          el.classList.add('is-in');
          if (!el.hasAttribute('data-anim-repeat')) io.unobserve(el);
        } else if (el.hasAttribute('data-anim-repeat') && entry.boundingClientRect.top > 0) {
          el.classList.remove('is-in');
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
    animItems.forEach((el) => io.observe(el));
  }

  const parallax = all('[data-parallax]');
  if (parallax.length && !reduce.matches) {
    let ticking = false;
    const update = () => {
      const vh = window.innerHeight;
      parallax.forEach((el) => {
        const r = (el.parentElement || el).getBoundingClientRect();
        if (r.bottom < -100 || r.top > vh + 100) return;
        const speed = Number(el.dataset.parallax) || 0.15;
        const offset = (r.top + r.height / 2 - vh / 2) * -speed;
        el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
      });
      ticking = false;
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
  }

  const duration = (btn) => (reduce.matches ? 0
    : parseFloat(getComputedStyle(btn.closest('[data-accordion]')).getPropertyValue('--faq-duration')) || 350);
  const easing = 'cubic-bezier(.4, 0, .2, 1)';

  function setPanel(btn, open, animate = true) {
    const panel = document.getElementById(btn.getAttribute('aria-controls'));
    if (!panel || (btn.getAttribute('aria-expanded') === 'true') === open) return;
    btn.setAttribute('aria-expanded', String(open));
    panel.getAnimations().forEach((a) => a.cancel());

    if (open) {
      panel.hidden = false;
      const h = panel.scrollHeight;
      requestAnimationFrame(() => panel.classList.add('is-open'));
      if (animate && duration(btn)) {
        panel.animate([{ height: '0px', opacity: 0 }, { height: h + 'px', opacity: 1 }], { duration: duration(btn), easing });
      }
    } else {
      panel.classList.remove('is-open');
      if (animate && duration(btn)) {
        const anim = panel.animate([{ height: panel.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: duration(btn) * 0.85, easing, fill: 'forwards' });
        anim.onfinish = () => {
          if (btn.getAttribute('aria-expanded') === 'false') panel.hidden = true;
          anim.cancel();
        };
      } else {
        panel.hidden = true;
      }
    }
  }

  all('[data-accordion]').forEach((acc) => {
    const single = acc.dataset.accordion === 'single';
    const buttons = [...acc.querySelectorAll('.lp-faq__btn')].filter((b) => b.closest('[data-accordion]') === acc);
    buttons.forEach((btn) => {
      const panel = document.getElementById(btn.getAttribute('aria-controls'));
      if (panel && btn.getAttribute('aria-expanded') === 'true') { panel.hidden = false; panel.classList.add('is-open'); }
      btn.addEventListener('click', () => {
        const open = btn.getAttribute('aria-expanded') !== 'true';
        if (open && single) buttons.forEach((b) => b !== btn && setPanel(b, false));
        setPanel(btn, open);
      });
    });
  });
})();
