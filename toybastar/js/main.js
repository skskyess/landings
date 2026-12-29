(() => {
  const page = document.querySelector('.tb-page');
  if (!page) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (sel, root = page) => root.querySelector(sel);
  const $$ = (sel, root = page) => [...root.querySelectorAll(sel)];

  const tabs = $$('.tb-tabs__btn');
  const selectTab = (tab, focus = false) => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute('aria-controls'));
      if (!panel) return;
      if (on && panel.hidden) {
        panel.hidden = false;
        if (!reduce.matches) {
          panel.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }],
            { duration: 450, easing: 'cubic-bezier(.22,.61,.36,1)' });
        }
        $$('[data-anim]', panel).forEach((el) => el.classList.add('is-in'));
      } else if (!on) {
        panel.hidden = true;
      }
    });
    const type = tab.id.replace('tb-tab-', '');
    $$('[data-tab-only]').forEach((el) => { el.hidden = el.dataset.tabOnly !== type; });
    if (focus) tab.focus();
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', (e) => {
      const keys = { ArrowRight: 1, ArrowLeft: -1, Home: 'first', End: 'last' };
      if (!(e.key in keys)) return;
      e.preventDefault();
      const k = keys[e.key];
      const next = k === 'first' ? tabs[0] : k === 'last' ? tabs[tabs.length - 1] : tabs[(i + k + tabs.length) % tabs.length];
      selectTab(next, true);
    });
  });
  const fromHash = tabs.find((t) => location.hash && t.id === 'tb-tab-' + location.hash.slice(4));
  if (fromHash) selectTab(fromHash);
  else if (tabs[0]) selectTab(tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0]);

  $$('[data-scroll]').forEach((a) => a.addEventListener('click', (e) => {
    const target = document.querySelector(a.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' });
  }));

  const timer = $('.tb-timer');
  if (timer) {
    const deadline = Date.parse(timer.dataset.deadline);
    const units = Object.fromEntries($$('.tb-timer__cards', timer).map((el) => [el.dataset.unit, $$('.tb-timer__digit', el)]));
    const setDigit = (el, d) => {
      if (el.textContent === d) return;
      el.textContent = d;
      if (!reduce.matches) {
        el.animate([{ transform: 'rotateX(-90deg)', opacity: 0 }, { transform: 'rotateX(0)', opacity: 1 }],
          { duration: 450, easing: 'cubic-bezier(.3,1.4,.5,1)' });
      }
    };
    const tick = () => {
      let left = Math.max(0, deadline - Date.now());
      const days = Math.min(99, Math.floor(left / 864e5));
      const hours = Math.floor(left / 36e5) % 24;
      const minutes = Math.floor(left / 6e4) % 60;
      const values = { days, hours, minutes };
      Object.entries(values).forEach(([u, v]) => {
        const s = String(v).padStart(2, '0');
        (units[u] || []).forEach((el, i) => setDigit(el, s[i]));
      });
      const box = $('.tb-timer__box', timer);
      if (box) box.setAttribute('aria-label', (timer.dataset.ariaLabel || 'До розыгрыша {d} дн. {h} ч. {m} мин.').replace('{d}', days).replace('{h}', hours).replace('{m}', minutes));
      return left;
    };
    if (!Number.isNaN(deadline)) {
      tick();
      const id = setInterval(() => { if (tick() <= 0) clearInterval(id); }, 1000);
    }
  }

  if ($('[data-check]') && document.fonts?.load) document.fonts.load('500 20px "Montserrat Alternates"').catch(() => {});

  $$('[data-check]').forEach((root) => {
    const API_URL = root.dataset.api;
    const PROMO_ID = root.dataset.promoId;
    const PER_SLIDE = Number(root.dataset.perSlide) || 3;
    const TIMEOUT = 10000;
    const form = $('.tb-check__form', root);
    const input = $('.tb-check__input', root);
    const field = $('.tb-check__field', root);
    const btn = $('.tb-check__btn', root);
    const msg = $('.tb-check__msg', root);
    const result = $('.tb-check__result', root);
    const slidesBox = $('.tb-check__slides', root);
    const nav = $('.tb-check__nav', root);
    const dotsBox = $('.tb-check__dots', root);
    const prev = $('.tb-check__arrow--prev', root);
    const next = $('.tb-check__arrow--next', root);
    const tpl = $('.tb-check__tpl', root);
    if (!form || !input || !tpl) return;

    let slides = [];
    let current = 0;

    // Тексты сообщений — из data-msg-* на [data-check] (для kz.html), по умолчанию русские
    const T = {
      short: root.dataset.msgShort || 'Номер должен содержать 10 цифр после +7, например 7772777777.',
      empty: root.dataset.msgEmpty || 'Введите номер телефона: 10 цифр после +7.',
      none: root.dataset.msgNone || 'Вы не участвуете в акции.',
      fail: root.dataset.msgFail || 'Не удалось проверить номер. Попробуйте ещё раз чуть позже.',
      page: root.dataset.msgPage || 'Страница',
    };
    const showMsg = (text) => { msg.textContent = text; msg.hidden = !text; };
    const digits = () => input.value.replace(/\D/g, '').slice(0, 10);

    input.addEventListener('input', () => {
      let d = input.value.replace(/\D/g, '');
      if (d.length > 10 && /^[78]/.test(d)) d = d.slice(1);
      input.value = d.slice(0, 10);
      if (field.classList.contains('is-error') && input.value.length === 10) { field.classList.remove('is-error'); showMsg(''); }
    });

    const go = (i) => {
      if (!slides.length) return;
      const from = current;
      current = Math.max(0, Math.min(slides.length - 1, i));
      slides.forEach((s, k) => { s.hidden = k !== current; });
      $$('.tb-check__dot', dotsBox).forEach((d, k) => d.setAttribute('aria-current', String(k === current)));
      prev.disabled = current === 0;
      next.disabled = current === slides.length - 1;
      if (from !== current && !reduce.matches) {
        const dir = current > from ? 1 : -1;
        slides[current].animate([{ opacity: 0, transform: `translateX(${24 * dir}px)` }, { opacity: 1, transform: 'none' }], { duration: 350, easing: 'ease-out' });
      }
    };
    prev.addEventListener('click', () => go(current - 1));
    next.addEventListener('click', () => go(current + 1));

    let sx = null;
    slidesBox.addEventListener('pointerdown', (e) => { sx = e.clientX; });
    slidesBox.addEventListener('pointerup', (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx; sx = null;
      if (Math.abs(dx) > 40) go(current + (dx < 0 ? 1 : -1));
    });

    const render = (items) => {
      slidesBox.innerHTML = '';
      dotsBox.innerHTML = '';
      slides = [];
      for (let i = 0; i < items.length; i += PER_SLIDE) {
        const slide = document.createElement('div');
        slide.className = 'tb-check__slide';
        items.slice(i, i + PER_SLIDE).forEach((item) => {
          const node = tpl.content.firstElementChild.cloneNode(true);
          ['id', 'ticket', 'regStatus'].forEach((f) => {
            const el = node.querySelector(`[data-field="${f}"]`);
            if (el) el.textContent = item[f] ?? '';
          });
          slide.appendChild(node);
        });
        slidesBox.appendChild(slide);
        slides.push(slide);
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'tb-check__dot';
        dot.setAttribute('aria-label', `${T.page} ${slides.length}`);
        const idx = slides.length - 1;
        dot.addEventListener('click', () => go(idx));
        dotsBox.appendChild(dot);
      }
      nav.hidden = slides.length < 2;
      current = 0;
      go(0);
      result.hidden = false;
      if (!reduce.matches) {
        $$('.tb-check__reg', slides[0]).forEach((el, k) => el.animate(
          [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }],
          { duration: 400, delay: k * 90, easing: 'ease-out', fill: 'backwards' }));
      }
    };

    const fetchRegs = async (phone) => {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), TIMEOUT);
      try {
        const res = await fetch(API_URL, {
          method: 'POST',
          signal: ctrl.signal,
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ phone, promoId: PROMO_ID }),
          cache: 'no-store',
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json().catch(() => ({}));
        if (Array.isArray(data?.registrations)) return data.registrations;
        if (Array.isArray(data?.data?.registrations)) return data.data.registrations;
        return [];
      } finally {
        clearTimeout(t);
      }
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const phone = digits();
      result.hidden = true;
      if (phone.length !== 10) {
        field.classList.add('is-error');
        input.setAttribute('aria-invalid', 'true');
        showMsg(phone.length ? T.short : T.empty);
        input.focus();
        return;
      }
      field.classList.remove('is-error');
      input.removeAttribute('aria-invalid');
      showMsg('');
      btn.disabled = true;
      btn.setAttribute('aria-busy', 'true');
      try {
        const regs = await fetchRegs(phone);
        if (!regs.length) showMsg(T.none);
        else render(regs);
      } catch (err) {
        console.warn('Проверка номера:', err);
        showMsg(T.fail);
      } finally {
        btn.disabled = false;
        btn.removeAttribute('aria-busy');
      }
    });
  });

  if (!reduce.matches) {
    $$('.tb-garland').forEach((g, gi) => {
      const img = $('img', g);
      if (!img) return;
      const bands = 3;
      for (let b = 0; b < bands; b++) {
        const glow = img.cloneNode();
        glow.className = 'tb-garland__glow';
        glow.removeAttribute('fetchpriority');
        const top = (b / bands) * 100;
        const bottom = 100 - ((b + 1) / bands) * 100;
        glow.style.clipPath = `inset(${top}% 0 ${bottom}% 0)`;
        glow.style.setProperty('--glow-dur', `${2.2 + (gi % 3) * 0.35}s`);
        glow.style.setProperty('--glow-delay', `${-(b * 0.7 + gi * 0.45)}s`);
        g.appendChild(glow);
      }
    });
  }

  const canvas = $('.tb-snowfall__canvas');
  if (canvas && !reduce.matches && canvas.getContext) {
    const ctx = canvas.getContext('2d');
    const flakes = [];
    let w = 0; let h = 0; let dpr = 1; let raf = 0; let visible = true;

    const makeFlake = (anywhere) => {
      const r = Math.random();
      const big = r > 0.88;                      
      return {
        x: Math.random() * w,
        y: anywhere ? Math.random() * h : -20,
        size: big ? 6 + Math.random() * 6 : 1 + Math.random() * 2.4,
        speed: big ? 0.35 + Math.random() * 0.45 : 0.4 + Math.random() * 0.9,
        drift: Math.random() * Math.PI * 2,
        sway: 0.3 + Math.random() * 0.6,
        rot: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.03,
        alpha: big ? 0.55 + Math.random() * 0.35 : 0.35 + Math.random() * 0.5,
        big,
      };
    };
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = page.clientWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const target = Math.round(Math.min(140, Math.max(40, (w * h) / 11000)));
      while (flakes.length < target) flakes.push(makeFlake(true));
      flakes.length = target;
    };
    const drawCrystal = (f) => {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.strokeStyle = `rgba(255,255,255,${f.alpha})`;
      ctx.lineWidth = Math.max(1, f.size / 7);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.moveTo(0, 0); ctx.lineTo(0, -f.size);
        ctx.moveTo(0, -f.size * 0.55); ctx.lineTo(f.size * 0.25, -f.size * 0.8);
        ctx.moveTo(0, -f.size * 0.55); ctx.lineTo(-f.size * 0.25, -f.size * 0.8);
      }
      ctx.stroke();
      ctx.restore();
    };
    const frame = () => {
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.drift += 0.01;
        f.y += f.speed;
        f.x += Math.sin(f.drift) * f.sway;
        f.rot += f.spin;
        if (f.y > h + 20) Object.assign(f, makeFlake(false));
        if (f.x > w + 20) f.x = -20; else if (f.x < -20) f.x = w + 20;
        if (f.big) drawCrystal(f);
        else {
          ctx.beginPath();
          ctx.fillStyle = `rgba(255,255,255,${f.alpha})`;
          ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(frame);
    };
    const start = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };

    resize();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(page);
    }
    start();
  }
})();
