(() => {
  "use strict";

  const C = window.RELAY_CONFIG;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const asset = (p) => (!p ? "" : /^https?:\/\//.test(p) ? p : C.assets + p);
  const cssUrl = (p) => (p ? `url("${asset(p)}")` : "none");
    // Ставит 5 картинок декора выбранного набора в CSS-переменные --decor-top, --decor-bottom и т.д.
  const setDecor = (el, s) => {
    const set = (C.decorSets && C.decorSets[s.decor]) || {};
    ['top', 'bottom', 'check', 'card', 'note'].forEach((k) => {
      el.style.setProperty(`--decor-${k}`, cssUrl(set[k]));
    });
    el.dataset.decor = s.decor || ''; // для CSS-анимации: leaves / snow
  };
  const num = (n) =>
    typeof n === "number"
      ? n.toLocaleString("ru-RU").replace(/\s/g, "\u00A0")
      : (n ?? "");

  /* ---------------- Время ---------------- */
  const toDate = (day, time) => new Date(`${day}T${time}${C.timezone}`);

  // ?date=2026-11-20 или ?date=2026-11-20T09:30 — для проверки любых состояний
  const now = (() => {
    const q = new URLSearchParams(location.search).get("date");
    if (!q) return new Date();
    const d = new Date(
      q.length === 10 ? `${q}T12:00:00${C.timezone}` : `${q}${C.timezone}`,
    );
    return isNaN(d) ? new Date() : d;
  })();

  /* ---------------- Этапы ---------------- */
  // state: soon — ещё не начался, active — идёт, finished — закончился
  const stages = C.stages.map((s, i) => {
    const start = toDate(s.from, C.startTime);
    const end = toDate(s.to, C.endTime);
    return {
      ...s,
      i,
      num: i + 1,
      state: now < start ? "soon" : now > end ? "finished" : "active",
    };
  });
  const N = stages.length;
  const current = Math.max(
    0,
    stages.filter((s) => s.state !== "soon").length - 1,
  ); // текущий или последний начавшийся
  const promoOver = stages[N - 1].state === "finished";

  /* ---------------- Состояния в разметке ----------------
     Слайды и блоки призов помечены data-stage="0…3".
     Внутри них:
       .stage__logo  — получает класс stage__logo--soon / --active / --finished (замок, галочка)
       [data-cta]    — кнопка «Участвовать»: затемняется, если этап не идёт
       [data-list]   — «Список участников»: скрыт, пока этап не начался
       [data-winners]— «Победители»: скрыт, пока href пустой
  */
    $$('[data-stage]').forEach((box) => {
    const s = stages[Number(box.dataset.stage)];
    if (!s) return;

    box.dataset.state = s.state;
    setDecor(box, s);
    $('.stage__logo', box)?.classList.add(`stage__logo--${s.state}`);

    $$("[data-cta]", box).forEach((btn) => {
      if (s.state === "active") return;
      btn.classList.add("is-disabled");
      btn.removeAttribute("href");
      btn.setAttribute("aria-disabled", "true");
      // необязательно: data-text-soon="…" / data-text-finished="…" — другой текст на кнопке
      const text =
        s.state === "soon" ? btn.dataset.textSoon : btn.dataset.textFinished;
      if (text) btn.textContent = text;
    });

    $$("[data-list]", box).forEach((a) => {
      if (s.state === "soon") a.closest("li").hidden = true;
    });
    $$("[data-winners]", box).forEach((a) => {
      if (!a.getAttribute("href")) a.closest("li").hidden = true;
    });
  });

  /* ---------------- Дорога + плавный фон ---------------- */
  const root = document.documentElement;
  const roadImg = $("[data-road]"); // обёртка: картинка + даты, двигается целиком
  $(".road__img", roadImg).src = asset(
    promoOver ? C.road.finished : stages[current].road,
  );
  $("[data-road-slides]").innerHTML = '<div class="swiper-slide"></div>'.repeat(
    N,
  );

  const hexToRgb = (hex) => {
    const v = parseInt(hex.replace("#", ""), 16);
    return [v >> 16, (v >> 8) & 255, v & 255];
  };
  const palette = stages.map((s) => hexToRgb(s.color));

  // progress 0..1 от Swiper → цвет между соседними этапами и сдвиг дороги
  let roadP = 0;

  function paint(progress) {
    const p = Math.min(1, Math.max(0, progress || 0));
    let c = palette[0];
    if (N > 1) {
      const f = p * (N - 1);
      const i = Math.min(N - 2, Math.floor(f));
      const t = f - i;
      c = palette[i].map((v, k) => Math.round(v + (palette[i + 1][k] - v) * t));
    }
    root.style.setProperty("--stage-bg", `rgb(${c.join(",")})`);
    roadP = p;
    moveRoad();
  }

  // Центры отметок этапов на картинке дороги, % от ширины картинки (config.js → road.stops)
  const ROAD_STOPS = C.road.stops || [15.8, 38.7, 61.3, 84.2];
  const isDesktop = matchMedia("(min-width: 720px)");

  function moveRoad() {
    const W = roadImg.offsetWidth; // ширина картинки
    const V = roadImg.parentElement.offsetWidth; // ширина экрана (блока .road)
    if (!W) return; // картинка ещё не загрузилась
    let x;

    if (isDesktop.matches) {
      // десктоп: отметка активного этапа — по центру экрана, при свайпе плавно между этапами
      const last = ROAD_STOPS.length - 1;
      const f = roadP * last;
      const i = Math.min(last - 1, Math.floor(f));
      const stop =
        ROAD_STOPS[i] + (ROAD_STOPS[i + 1] - ROAD_STOPS[i]) * (f - i);
      x = V / 2 - (W * stop) / 100;
    } else if (W <= V) {
      x = (V - W) / 2; // картинка уже экрана — просто по центру
    } else {
      // мобилка: как было — на первом этапе слева срезано cropStart%, на последнем справа cropEnd%
      const x0 = (-W * C.road.cropStart) / 100;
      const x1 = V - W + (W * C.road.cropEnd) / 100;
      x = x0 + (x1 - x0) * roadP;
    }

    roadImg.style.transform = `translate(${x}px, -50%)`;
  }

  $(".road__img", roadImg).addEventListener("load", moveRoad);
  window.addEventListener("resize", moveRoad);

  // Длительность анимации = длительности анимации слайдера (0 во время свайпа пальцем)
  function syncDuration(ms) {
    root.style.transitionDuration = `${ms}ms`;
    roadImg.style.transitionDuration = `${ms}ms`;
  }

  /* ---------------- Активный слайд ---------------- */
  const pill = $("[data-stage-pill]");
  const numEl = $("[data-stage-num]");
  const statusEl = $("[data-stage-status]"); // тексты статусов: data-soon / data-active / data-finished
  const ratingSection = $("[data-rating]");
  const checkSection = $("[data-check]");
  const ratingList = $("#rating-list"); // тексты: data-empty / data-error
  const downloadLink = $("[data-rating-download]");
  const themeMeta = $('meta[name="theme-color"]');
  let active = -1;

  function applyStage(i) {
    if (i === active) return;
    active = i;
    const s = stages[i];

        numEl.textContent = s.num;
    statusEl.textContent = statusEl.dataset[s.state] || '';
    statusEl.dataset.state = s.state;
    setDecor(root, s);
    pill.classList.remove('is-swap');

    $$(".prizes[data-stage]").forEach(
      (b) => (b.hidden = Number(b.dataset.stage) !== i),
    );

    const started = s.state !== "soon";
    ratingSection.hidden = !started;
    checkSection.hidden = !started;
    if (started) {
      // «Скачать весь список» берёт ссылку из «Списка участников» этого слайда
      const list = $(`.swiper-slide[data-stage="${i}"] [data-list]`);
      const pdf = s.report || (list && list.href) || "";
      downloadLink.hidden = !pdf;
      if (pdf) downloadLink.href = pdf;
      loadRating(s);
    }
    resetCheck();
    if (themeMeta) themeMeta.content = s.color;
  }

  /* ---------------- API ---------------- */
  async function api(path, body, signal) {
    const res = await fetch(C.api + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  /* ---------------- Рейтинг ---------------- */
  const ratingCache = new Map();
  const tpl = $("#rating-item");
  let ratingCtrl = null;

  function renderMessage(text) {
    const p = document.createElement("p");
    p.className = "rating-msg";
    p.textContent = text;
    ratingList.replaceChildren(p);
  }

  function renderRating(rows) {
    if (!rows.length) return renderMessage(ratingList.dataset.empty);
    const frag = document.createDocumentFragment();
    rows.forEach((row) => {
      const node = tpl.content.cloneNode(true);
      $$("[data-f]", node).forEach(
        (el) => (el.textContent = num(row[el.dataset.f])),
      );
      frag.append(node);
    });
    ratingList.replaceChildren(frag);
  }

  async function loadRating(s) {
    const hit = ratingCache.get(s.i);
    if (hit && Date.now() - hit.t < C.ratingCacheMs)
      return renderRating(hit.rows);

    ratingCtrl?.abort(); // отменяем запрос предыдущего этапа при быстром листании
    const ctrl = (ratingCtrl = new AbortController());
    ratingList.setAttribute("aria-busy", "true");

    try {
      const data = await api(
        "/marathon",
        {
          game: s.api,
          dateFrom: s.from,
          dateThru: s.to,
          top: String(C.topCount),
        },
        ctrl.signal,
      );
      const rows = Array.isArray(data?.marathonTable) ? data.marathonTable : [];
      ratingCache.set(s.i, { rows, t: Date.now() });
      if (active === s.i) renderRating(rows);
    } catch (e) {
      if (e.name !== "AbortError") {
        console.error(e);
        renderMessage(ratingList.dataset.error);
      }
    } finally {
      if (ctrl === ratingCtrl) ratingList.removeAttribute("aria-busy");
    }
  }

  /* ---------------- Проверка номера ---------------- */
  const form = $("#check-form");
  const phone = $("#check-phone");
  const checkBtn = $("button", form);
  const result = $("[data-check-result]");
  const msg = $("[data-check-msg]"); // тексты: data-soon / data-checking / data-not-found / data-fail

  // принимает и 10 цифр, и вставку «+7 777 …» / «8 777 …»
  const phoneDigits = (v) => {
    let d = v.replace(/\D/g, "");
    if (d.length === 11 && /^[78]/.test(d)) d = d.slice(1);
    return d.slice(0, 10);
  };

  function resetCheck() {
    result.hidden = true;
    msg.textContent = "";
  }

  phone.addEventListener("input", () => {
    phone.value = phoneDigits(phone.value);
    checkBtn.disabled = phone.value.length !== 10;
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = phoneDigits(phone.value);
    if (d.length !== 10) return;
    const s = stages[active];
    if (s.state === "soon") return (msg.textContent = msg.dataset.soon);

    checkBtn.disabled = true;
    result.hidden = true;
    msg.textContent = msg.dataset.checking;

    try {
      const data = await api("/marathon_player", {
        game: s.api,
        phone: "7" + d,
        dateFrom: s.from,
        dateThru: s.to,
      });
      if (active !== s.i) return; // пользователь уже перелистнул этап
      if (!data?.id) return (msg.textContent = msg.dataset.notFound);
      $$("[data-r]", result).forEach(
        (el) => (el.textContent = num(data[el.dataset.r]) || "—"),
      );
      msg.textContent = "";
      result.hidden = false;
    } catch (err) {
      console.error(err);
      msg.textContent = msg.dataset.fail;
    } finally {
      checkBtn.disabled = false;
    }
  });

  /* ---------------- Слайдеры ---------------- */
  const roadSwiper = new Swiper(".road__swiper", {
    slidesPerView: 1,
    initialSlide: current,
    resistanceRatio: 0.6,
  });

  const stageSwiper = new Swiper(".stages__swiper", {
    slidesPerView: 1,
    spaceBetween: 24,
    speed: 500,
    autoHeight: true,
    initialSlide: current,
    navigation: { prevEl: ".stages__nav--prev", nextEl: ".stages__nav--next" },
    pagination: { el: ".stages__dots", clickable: true },
    a11y: {
      // подписи для экранных читалок берутся из HTML
      prevSlideMessage: $(".stages__nav--prev").getAttribute("aria-label"),
      nextSlideMessage: $(".stages__nav--next").getAttribute("aria-label"),
      paginationBulletMessage: $(".stages__dots").dataset.bullet || "{{index}}",
    },
    controller: { control: roadSwiper },
    on: {
      progress: (_, p) => paint(p),
      setTransition: (_, ms) => syncDuration(ms),
      slideChange: (sw) => applyStage(sw.activeIndex),
    },
  });
  roadSwiper.controller.control = stageSwiper; // свайп по дороге листает этапы, и наоборот

  syncDuration(0);
  paint(stageSwiper.progress);
  applyStage(stageSwiper.activeIndex);

  /* ---------------- FAQ (аккордеон без расчёта высот) ---------------- */
  const faqItems = $$(".faq__item");

  function toggleFaq(item, open) {
    item.classList.toggle("is-open", open);
    $(".faq__btn", item).setAttribute("aria-expanded", String(open));
    $(".faq__panel", item).inert = !open;
  }

  faqItems.forEach((item) => {
    $(".faq__panel", item).inert = true;
    $(".faq__btn", item).addEventListener("click", () => {
      const open = !item.classList.contains("is-open");
      if (open) faqItems.forEach((o) => o !== item && toggleFaq(o, false));
      toggleFaq(item, open);
      if (open && item.hasAttribute("data-map")) loadMap();
    });
  });

  /* ---------------- Яндекс.Карта (грузится только при открытии) ---------------- */
  let mapRequested = false;

  function loadMap() {
    if (mapRequested) return;
    mapRequested = true;
    const script = document.createElement("script");
    script.src = C.map.script;
    script.onload = () => ymaps.ready(initMap);
    script.onerror = () => console.error("Yandex Maps API не загрузился");
    document.head.append(script);
  }

  function initMap() {
    const map = new ymaps.Map("map", {
      center: C.map.center,
      zoom: C.map.zoom,
      controls: ["zoomControl", "geolocationControl"], // геолокация по кнопке, без навязчивого запроса
    });

    const om = new ymaps.ObjectManager({ clusterize: true, gridSize: 32 });
    om.objects.options.set("preset", "islands#redDotIcon");
    om.clusters.options.set("preset", "islands#yellowClusterIcons");
    map.geoObjects.add(om);

    const byColor = {
      red: { preset: "islands#lightblueDotIcon" },
      green: { preset: "islands#darkblueDotIcon" },
      blue: {
        iconLayout: "default#image",
        iconImageHref: C.map.star,
        iconImageSize: [46, 54],
        iconImageOffset: [-23, -54],
      },
    };

    fetch(C.map.points)
      .then((r) => r.json())
      .then((data) => {
        (data.features || []).forEach((f) => {
          const opt = byColor[f.properties?.color];
          if (opt) f.options = { ...f.options, ...opt };
        });
        om.add(data);
      })
      .catch((e) => console.error("Точки продаж не загрузились", e));

    ymaps.geolocation
      .get({ provider: "yandex", mapStateAutoApply: true })
      .then((res) => {
        res.geoObjects.options.set("preset", "islands#redCircleIcon");
        map.geoObjects.add(res.geoObjects);
      })
      .catch(() => {});
  }

  /* ---------------- Снег в hero ---------------- */
  (() => {
    const canvas = $(".hero__snow");
    if (!canvas || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;

    const ctx = canvas.getContext("2d");
    const DPR = Math.min(window.devicePixelRatio || 1, 2);
    const PER_360PX = 30; // снежинок на каждые 360px ширины
    const BIG_SHARE = 0.18; // доля крупных размытых

    // одна мягкая снежинка-спрайт — дальше рисуем её разного размера (быстро)
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    const sctx = sprite.getContext("2d");
    const grad = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.5, "rgba(255,255,255,.9)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 64, 64);

    const rnd = (a, b) => a + Math.random() * (b - a);
    let W = 0,
      H = 0,
      flakes = [],
      raf = 0,
      last = 0,
      onScreen = true;

    function makeFlake(anywhere) {
      const big = Math.random() < BIG_SHARE;
      const r = big ? rnd(10, 18) : rnd(3, 7); // радиус, px
      return {
        r,
        x: rnd(0, W),
        y: anywhere ? rnd(-r, H) : -r * 2,
        vy: big ? rnd(10, 20) : rnd(18, 42), // скорость падения, px/сек
        sway: rnd(6, 18), // размах покачивания, px
        phase: rnd(0, Math.PI * 2),
        freq: rnd(0.4, 1.1),
        alpha: big ? rnd(0.35, 0.6) : rnd(0.7, 1),
      };
    }

    function resize() {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (w === W && h === H) return;
      W = w;
      H = h;
      canvas.width = W * DPR;
      canvas.height = H * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const n = Math.round((Math.min(W, 1440) / 360) * PER_360PX);
      flakes = Array.from({ length: n }, () => makeFlake(true));
    }

    function frame(t) {
      const dt = Math.min((t - last) / 1000, 0.05);
      last = t;
      ctx.clearRect(0, 0, W, H);
      for (const f of flakes) {
        f.y += f.vy * dt;
        f.phase += f.freq * dt;
        if (f.y - f.r > H) Object.assign(f, makeFlake(false));
        ctx.globalAlpha = f.alpha;
        ctx.drawImage(
          sprite,
          f.x + Math.sin(f.phase) * f.sway - f.r,
          f.y - f.r,
          f.r * 2,
          f.r * 2,
        );
      }
      raf = onScreen ? requestAnimationFrame(frame) : 0;
    }

    function start() {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }

    resize();
    window.addEventListener("resize", resize);
    // когда hero ушёл с экрана — анимация на паузе, батарею не ест
    new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      if (onScreen) start();
    }).observe(canvas);
    start();
  })();

  /* ---------------- Лента в hero: плывёт волной направо + блик ---------------- */
  (() => {
    const svg = $(".hero__ribbon");
    const path = svg && svg.querySelector("path");
    if (!path || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const AMP = 3.5; // высота волны (в координатах SVG)
    const WAVE = 240; // длина волны — меньше число = больше «горбов»
    const FRAMES = 16; // кадров на цикл (плавность)
    const DURATION = 2.5; // секунд на один проход волны
    const SHINE = 3.5; // секунд на один проход блика

    const NS = "http://www.w3.org/2000/svg";
    const el = (tag, attrs) => {
      const n = document.createElementNS(NS, tag);
      for (const k in attrs) n.setAttribute(k, attrs[k]);
      return n;
    };

    // Кадры волны: каждую точку (x, y) сдвигаем по y синусом от x.
    // Фаза уменьшается от кадра к кадру — поэтому гребни бегут слева направо.
    const d = path.getAttribute("d");
    const frame = (phase) => {
      let i = 0,
        x = 0;
      return d.replace(/-?\d*\.?\d+(?:e-?\d+)?/gi, (n) => {
        const v = parseFloat(n);
        if (i++ % 2 === 0) {
          x = v;
          return n;
        }
        return (v + AMP * Math.sin((2 * Math.PI * x) / WAVE + phase)).toFixed(
          2,
        );
      });
    };
    const values = Array.from({ length: FRAMES + 1 }, (_, k) =>
      frame((-2 * Math.PI * k) / FRAMES),
    ).join(";");
    const wave = () =>
      el("animate", {
        attributeName: "d",
        dur: `${DURATION}s`,
        repeatCount: "indefinite",
        values,
      });

    // Блик: светлая полоса едет по ленте слева направо
    const grad = el("linearGradient", {
      id: "ribbon-shine",
      x1: 0,
      y1: 0,
      x2: 130,
      y2: 0,
      gradientUnits: "userSpaceOnUse",
    });
    grad.append(
      el("stop", { offset: 0, "stop-color": "#fff", "stop-opacity": 0 }),
      el("stop", { offset: 0.5, "stop-color": "#fff", "stop-opacity": 0.6 }),
      el("stop", { offset: 1, "stop-color": "#fff", "stop-opacity": 0 }),
      el("animateTransform", {
        attributeName: "gradientTransform",
        type: "translate",
        values: "-200 0;560 0",
        dur: `${SHINE}s`,
        repeatCount: "indefinite",
      }),
    );
    svg.querySelector("defs").append(grad);

    const shine = el("path", { d, fill: "url(#ribbon-shine)" });
    path.append(wave());
    shine.append(wave());
    path.after(shine);
  })();
})();
