// Тексты, которые в макетах mobile (360) и desktop/tablet (720, 1440) разные.
// В HTML — мобильный вариант, в data-d — вариант для ≥720px. В DOM всегда только один.
(() => {
  const mq = window.matchMedia('(min-width: 720px)');
  const page = document.querySelector('.lp-page');
  if (!page) return;
  const items = [...page.querySelectorAll('[data-d]')];
  items.forEach((el) => { el.dataset.m = el.innerHTML; });
  const apply = () => items.forEach((el) => { el.innerHTML = mq.matches ? el.dataset.d : el.dataset.m; });
  apply();
  mq.addEventListener('change', apply);
})();

(() => {
  const el = document.querySelector('.lp-page .sz-ach-swiper');
  if (!el || typeof window.Swiper === 'undefined') return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // eslint-disable-next-line no-new
  new window.Swiper(el, {
    effect: 'creative',
    creativeEffect: {
      limitProgress: 2,
      prev: { translate: ['-55%', 20, -250], rotate: [0, 0, -9], scale: 0.85, opacity: 0 },
      next: { translate: ['55%', 20, -250], rotate: [0, 0, 9], scale: 0.85, opacity: 0 },
    },
    speed: reduce ? 0 : 650,
    grabCursor: true,
    loop: false,
    rewind: true,
    keyboard: { enabled: true, onlyInViewport: true },
    autoplay: reduce ? false : { delay: 5000, disableOnInteraction: true, pauseOnMouseEnter: true },
    pagination: {
      el: '.sz-ach-pagination',
      clickable: true,
      bulletClass: 'sz-dots__item',
      bulletActiveClass: 'sz-dots__item--active',
    },
    a11y: {
      prevSlideMessage: 'Предыдущее достижение',
      nextSlideMessage: 'Следующее достижение',
      paginationBulletMessage: 'Показать достижение {{index}}',
      slideLabelMessage: 'Достижение {{index}} из {{slidesLength}}',
    },
  });
})();

// Слайдер «Категории клуба» (Swiper): карточки лентой, шапки с параллаксом при листании.
// mobile — точки, ≥720 — полоса прокрутки (тянется мышью). Колесо/тачпад листают по горизонтали.
(() => {
  const el = document.querySelector('.lp-page .sz-cats-swiper');
  if (!el || typeof window.Swiper === 'undefined') return;
  const root = el.closest('.sz-cats');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Покачивание шапок: наклон по скорости ленты, после остановки — пружинный возврат (CSS transition)
  let last = 0;
  let rest;
  const sway = (s) => {
    if (reduce) return;
    const v = s.translate - last;
    last = s.translate;
    const deg = Math.max(-12, Math.min(12, -v * 0.35));
    root.style.setProperty('--sway', `${deg.toFixed(2)}deg`);
    clearTimeout(rest);
    rest = setTimeout(() => root.style.setProperty('--sway', '0deg'), 90);
  };

  const wide = window.matchMedia('(min-width: 720px)');
  const dragSize = () => (wide.matches ? 165 : 82);

  // eslint-disable-next-line no-new
  new window.Swiper(el, {
    slidesPerView: 'auto',
    spaceBetween: 8,
    speed: reduce ? 0 : 700,
    grabCursor: true,
    watchSlidesProgress: true,
    resistanceRatio: 0.6,
    // Плавная лента: мягкая инерция, в конце — доводка ровно до ближайшей категории (sticky)
    freeMode: { enabled: true, sticky: true, momentum: !reduce, momentumRatio: 0.7, momentumVelocityRatio: 0.7, momentumBounce: false },
    keyboard: { enabled: true, onlyInViewport: true },
    mousewheel: { forceToAxis: true, releaseOnEdges: true, sensitivity: 0.9 },
    breakpoints: { 720: { spaceBetween: 16 } },
    scrollbar: {
      el: root.querySelector('.sz-cats-scrollbar'),
      dragClass: 'sz-cats-scrollbar__drag',
      dragSize: dragSize(),
      draggable: true,
      snapOnRelease: true,
    },
    on: {
      init(s) { last = s.translate; },
      // ползунок: 165px на ≥720 (макет), 82px на mobile
      breakpoint(s) {
        s.params.scrollbar.dragSize = dragSize();
        requestAnimationFrame(() => { s.scrollbar.updateSize(); s.scrollbar.setTranslate(); });
      },
      setTranslate: sway,
      scrollbarDragStart(s) { s.scrollbar.el.classList.add('is-dragging'); },
      scrollbarDragEnd(s) { s.scrollbar.el.classList.remove('is-dragging'); },
    },
    a11y: {
      prevSlideMessage: 'Предыдущая категория',
      nextSlideMessage: 'Следующая категория',
      slideLabelMessage: 'Категория {{index}} из {{slidesLength}}',
    },
  });
})();

// Анимации (появление, FAQ, параллакс) — в js/animations.js
