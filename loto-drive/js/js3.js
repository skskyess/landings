(function () {
  "use strict";

  // ==== НАСТРОЙКИ АКЦИИ ====
  const API_ROOT = "demo-api";

  const RATING_CONFIG = {
    game: [
      "4/20",
      "6/49",
      "777",
      "EIG", // все игры «Фастплей»
      "IG", // все моментальные лотереи из точек продаж
      "TeleBingo",
      "Кено",
      "Кено2",
      "Лото 5/36"
    ],
    dateFrom: "2027-01-05",
    dateThru: "2027-01-31",
    top: "10",
    downloadPdf: "#"
  };

  const YMAPS_SRC = "https://api-maps.yandex.ru/2.1/?lang=ru_RU";

  // Тексты сообщений. Казахская страница помечена data-ld-lang="kk" (kz.html)
  const TEXT = document.querySelector('[data-ld-lang="kk"]')
    ? {
      ratingError: "Рейтингті жүктеу мүмкін болмады. Кейінірек қайталап көріңіз.",
      phoneError: "Телефон нөмірінің 10 санын +7-сіз енгізіңіз, мысалы 7771234567",
      checking: "Тексерілуде...",
      notFound: "Қатысушы табылмады",
      checkError: "Телефон нөмірі бойынша деректер табылмады. Кейінірек қайталап көріңіз.",
      geoIp: "IP бойынша менің орналасқан жерім",
      geoBrowser: "Браузер арқылы менің орналасқан жерім",
      finished: "НАУҚАН АЯҚТАЛДЫ"
    }
    : {
      ratingError: "Не удалось загрузить рейтинг. Попробуйте позже.",
      phoneError: "Введите 10 цифр номера телефона без +7, например 7771234567",
      checking: "Проверяем...",
      notFound: "Участник не найден",
      checkError: "Данные по номеру телефона не найдены. Попробуйте позже.",
      geoIp: "Мое местоположение по IP",
      geoBrowser: "Мое местоположение через браузер",
      finished: "АКЦИЯ ЗАВЕРШЕНА"
    };

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function formatScore(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return String(v ?? "");
    return n.toLocaleString("ru-RU");
  }

  // =====================================================================
  // Появление при скролле
  // .reveal — fade-up, .reveal--zoom — увеличение, .reveal--fade — только прозрачность.
  // Группы (step) появляются по очереди: задержка считается по порядку
  // элементов, вошедших в экран одновременно.
  // =====================================================================
  const REVEAL = [
    { sel: ".stage-section .link-two, .stage-slide__content > p, .stage-links .link-one, .lotteries__title", type: "" },
    { sel: ".rating-header, .prizes-header, .faq-header", type: "zoom" },
    { sel: ".check-card, .download-list, .rating__note, .prizes-note", type: "" },
    { sel: ".lotteries__item", type: "", step: 40 },
    { sel: ".rating-item", type: "", step: 70 },
    { sel: ".prize-item", type: "", step: 60 },
    { sel: ".faq-item", type: "", step: 80 },
    {
      sel: ".rating__stripes-bottom, .check__stripes-bottom, .prizes__stripes-bottom, .faq__stripes-bottom",
      type: "fade"
    }
  ];

  let observer = null;

  function markDone(el, delay) {
    setTimeout(() => el.classList.add("is-done"), delay + 750);
  }

  function getObserver() {
    if (observer) return observer;

    observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .map((e) => e.target)
          .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));

        const counters = new Map();

        visible.forEach((el) => {
          const step = Number(el.dataset.revealStep) || 0;
          const n = counters.get(step) || 0;
          counters.set(step, n + 1);

          const delay = Math.min(n * step, 600);
          el.style.setProperty("--reveal-delay", delay + "ms");
          el.classList.add("is-visible");
          markDone(el, delay);
          observer.unobserve(el);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );

    return observer;
  }

  function observeReveals(root) {
    if (reduceMotion || !("IntersectionObserver" in window)) return;
    const obs = getObserver();

    REVEAL.forEach(({ sel, type, step }) => {
      root.querySelectorAll(sel).forEach((el) => {
        if (el.classList.contains("reveal")) return;
        el.classList.add("reveal");
        if (type) el.classList.add("reveal--" + type);
        if (step) el.dataset.revealStep = String(step);
        obs.observe(el);
      });
    });
  }

  // =====================================================================
  // Рейтинг ТОП-10
  // =====================================================================
  function initRating() {
    const listEl = document.querySelector("#rating-list");
    const tpl = document.querySelector("#rating-item");
    const downloadLink = document.querySelector(".download-list a");

    if (downloadLink && RATING_CONFIG.downloadPdf) {
      downloadLink.href = RATING_CONFIG.downloadPdf;
    }

    if (!listEl || !tpl) return;

    function setLoading(isLoading) {
      listEl.classList.toggle("loading", isLoading);
      listEl.classList.toggle("filled", !isLoading);
    }

    function renderError(msg) {
      const p = document.createElement("p");
      p.style.cssText = "margin:16px 0; text-align:center; opacity:.9;";
      p.textContent = msg;
      listEl.replaceChildren(p);
    }

    function renderRating(rows) {
      const fragment = document.createDocumentFragment();

      (rows || []).slice(0, 10).forEach((item, index) => {
        const place = item?.position ?? index + 1;
        const clone = tpl.content.cloneNode(true);

        const set = (sel, val) => {
          const el = clone.querySelector(sel);
          if (el) el.textContent = val;
        };

        set(".js-place", place);
        set(".js-id", item?.id ?? "");
        set(".js-phone", item?.maskedPhone ?? "");
        set(".js-score", formatScore(item?.totalAmount ?? ""));

        const rootItem = clone.querySelector(".rating-item");
        if (rootItem) rootItem.classList.add(`place-${place}`);

        fragment.appendChild(clone);
      });

      listEl.replaceChildren(fragment);
      observeReveals(listEl);
    }

    setLoading(true);

    fetch(`${API_ROOT}/marathon`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        game: RATING_CONFIG.game,
        dateFrom: RATING_CONFIG.dateFrom,
        dateThru: RATING_CONFIG.dateThru,
        top: RATING_CONFIG.top
      })
    })
      .then((res) => {
        if (!res.ok) throw new Error("bad_response");
        return res.json();
      })
      .then((data) => renderRating(Array.isArray(data?.marathonTable) ? data.marathonTable : []))
      .catch((e) => {
        console.error(e);
        renderError(TEXT.ratingError);
      })
      .finally(() => setLoading(false));
  }

  // =====================================================================
  // Проверка места по номеру телефона
  // =====================================================================
  function initCheck() {
    const form = document.getElementById("checkForm");
    const phone = document.getElementById("checkPhone");
    const btn = document.getElementById("checkBtn");
    if (!form || !phone) return;

    const result = document.querySelector(".js-check-result");
    const idEl = document.querySelector(".js-check-id");
    const placeEl = document.querySelector(".js-check-place");
    const pointsEl = document.querySelector(".js-check-points");
    const message = document.querySelector(".js-check-message");

    const say = (text) => {
      if (message) message.textContent = text;
    };

    // вводим 10 цифр (без +7), в API отправляем 11 цифр "7XXXXXXXXXX"
    phone.addEventListener("input", () => {
      phone.value = phone.value.replace(/\D/g, "").slice(0, 10);
      phone.removeAttribute("aria-invalid");
      if (phone.value.length === 10) say("");
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      const digits = phone.value.replace(/\D/g, "");
      if (digits.length !== 10) {
        phone.setAttribute("aria-invalid", "true");
        say(TEXT.phoneError);
        phone.focus();
        return;
      }

      if (btn) btn.disabled = true;
      say(TEXT.checking);
      if (result) result.classList.remove("is-visible");

      try {
        const res = await fetch(`${API_ROOT}/marathon_player`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            game: RATING_CONFIG.game,
            phone: "7" + digits,
            dateFrom: RATING_CONFIG.dateFrom,
            dateThru: RATING_CONFIG.dateThru
          })
        });

        if (!res.ok) throw new Error("server");

        const data = await res.json();

        if (!data || !data.id) {
          say(TEXT.notFound);
          return;
        }

        if (idEl) idEl.textContent = data.id;
        if (placeEl) placeEl.textContent = data.position ?? "—";
        if (pointsEl) pointsEl.textContent = formatScore(data.totalAmount ?? "—");

        say("");
        if (result) result.classList.add("is-visible");
      } catch (err) {
        console.error(err);
        say(TEXT.checkError);
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }

  // =====================================================================
  // Яндекс.Карта — скрипт грузится только при первом открытии вопроса с картой
  // =====================================================================
  let mapState = "idle"; // idle → loading → ready

  function loadYmaps() {
    return new Promise((resolve, reject) => {
      if (window.ymaps) return resolve(window.ymaps);
      const s = document.createElement("script");
      s.src = YMAPS_SRC;
      s.async = true;
      s.onload = () => resolve(window.ymaps);
      s.onerror = () => reject(new Error("Yandex Maps API не загружен"));
      document.head.appendChild(s);
    });
  }

  function initMap() {
    if (mapState !== "idle") return;
    mapState = "loading";

    loadYmaps()
      .then((ymaps) =>
        ymaps.ready(() => {
          mapState = "ready";
          const geolocation = ymaps.geolocation;

          const myMap = new ymaps.Map(
            "map",
            { center: [48.200217, 66.716842], zoom: 5 },
            { searchControlProvider: "yandex#search" }
          );

          const objectManager = new ymaps.ObjectManager({ clusterize: true, gridSize: 32 });

          objectManager.objects.options.set({
            iconLayout: "default#image",
            iconImageHref: "img/star6.png",
            iconImageSize: [46, 54],
            iconImageOffset: [-14, -54]
          });
          objectManager.objects.options.set("preset", "islands#redDotIcon");
          objectManager.clusters.options.set("preset", "islands#yellowClusterIcons");

          objectManager.objects.events.add("add", (e) => {
            const obj = e.get("child");
            if (!obj || !obj.properties) return;
            const presets = {
              red: "islands#lightblueDotIcon",
              green: "islands#darkblueDotIcon",
              blue: "default#image"
            };
            const preset = presets[obj.properties.color];
            if (preset) {
              obj.options = obj.options || {};
              obj.options.preset = preset;
            }
          });

          myMap.geoObjects.add(objectManager);

          [
            ["yandex", "islands#redCircleIcon", TEXT.geoIp],
            ["browser", "islands#blueCircleIcon", TEXT.geoBrowser]
          ].forEach(([provider, preset, text]) => {
            geolocation
              .get({ provider, mapStateAutoApply: true })
              .then((result) => {
                result.geoObjects.options.set("preset", preset);
                result.geoObjects.get(0).properties.set({ balloonContentBody: text });
                myMap.geoObjects.add(result.geoObjects);
              })
              .catch(console.error);
          });

          fetch("demo-api/points")
            .then((response) => response.json())
            .then((data) => objectManager.add(data))
            .catch((error) => console.error("Error fetching data:", error));
        })
      )
      .catch((err) => {
        mapState = "idle";
        console.error(err);
      });
  }

  // =====================================================================
  // FAQ — открыт только один вопрос; плавно открывается (с задержкой) и закрывается
  // =====================================================================
  const FAQ_OPEN_DELAY = 100; // мс

  function initFaq() {
    const items = document.querySelectorAll(".faq-item");

    function closeItem(item) {
      const btn = item.querySelector(".faq-btn");
      const panel = item.querySelector(".faq-panel");
      item.classList.remove("is-open");
      if (btn) btn.setAttribute("aria-expanded", "false");
      if (!panel) return;

      // фиксируем текущую высоту → в следующем кадре плавно схлопываем
      panel.style.maxHeight = panel.scrollHeight + "px";
      requestAnimationFrame(() => {
        panel.style.maxHeight = "0px";
      });
    }

    function openItem(item) {
      const btn = item.querySelector(".faq-btn");
      const panel = item.querySelector(".faq-panel");
      const content = item.querySelector(".faq-panel__content");
      item.classList.add("is-open");
      if (btn) btn.setAttribute("aria-expanded", "true");
      if (!panel || !content) return;

      panel.style.maxHeight = "0px";
      setTimeout(() => {
        if (item.classList.contains("is-open")) {
          panel.style.maxHeight = content.scrollHeight + "px";
        }
      }, FAQ_OPEN_DELAY);
    }

    function updateOpenPanelsHeight() {
      document.querySelectorAll(".faq-item.is-open").forEach((item) => {
        const panel = item.querySelector(".faq-panel");
        const content = item.querySelector(".faq-panel__content");
        if (panel && content) panel.style.maxHeight = content.scrollHeight + "px";
      });
    }

    items.forEach((item) => {
      const btn = item.querySelector(".faq-btn");
      if (!btn) return;

      btn.addEventListener("click", () => {
        const isOpen = item.classList.contains("is-open");

        items.forEach((it) => {
          if (it !== item && it.classList.contains("is-open")) closeItem(it);
        });

        if (isOpen) {
          closeItem(item);
          return;
        }

        openItem(item);

        if (item.querySelector("#map")) {
          // ждём, пока панель начнёт раскрываться и контейнер карты получит высоту
          setTimeout(initMap, FAQ_OPEN_DELAY + 50);
        }
      });
    });

    window.addEventListener("resize", updateOpenPanelsHeight);
    window.addEventListener("load", updateOpenPanelsHeight);
  }

  // =====================================================================
  // Эффект нажатия кнопки «Узнать» (.check-btn.is-pressed в CSS) — для тача и мыши
  // =====================================================================
  function initPress() {
    const btn = document.querySelector(".check-btn");
    if (!btn) return;

    const press = () => btn.classList.add("is-pressed");
    const release = () => btn.classList.remove("is-pressed");

    btn.addEventListener("touchstart", press, { passive: true });
    btn.addEventListener("touchend", release);
    btn.addEventListener("touchcancel", release);
    btn.addEventListener("mousedown", press);
    btn.addEventListener("mouseup", release);
    btn.addEventListener("mouseleave", release);
  }

  // =====================================================================
  // Таймер «До финиша»
  // =====================================================================
  function initTimer() {
    const btn = document.querySelector(".hero__btn--timer");
    if (!btn) return;

    const deadline = new Date(btn.dataset.deadline || "").getTime();
    if (!Number.isFinite(deadline)) return;

    const titleEl = btn.querySelector(".hero__btn-part--right .hero__btn-title");
    const timerEl = btn.querySelector(".hero__btn-timer");
    const daysEl = btn.querySelector(".t-days");
    const hoursEl = btn.querySelector(".t-hours");
    const minutesEl = btn.querySelector(".t-minutes");
    let intervalId = 0;

    function finishState() {
      if (titleEl) {
        titleEl.textContent = TEXT.finished;
        const isMobile = window.matchMedia("(max-width: 1024px)").matches;
        Object.assign(titleEl.style, {
          color: "#FFF",
          fontFamily: '"Montserrat", sans-serif',
          fontStyle: "italic",
          fontWeight: "700",
          lineHeight: "120%",
          fontSize: isMobile ? "7px" : "14px"
        });
      }

      if (timerEl) {
        timerEl.style.visibility = "hidden";
        timerEl.style.pointerEvents = "none";
      }

      btn.classList.add("is-finished");
    }

    function update() {
      const diff = deadline - Date.now();

      if (diff <= 0) {
        finishState();
        clearInterval(intervalId);
        return;
      }

      const totalMinutes = Math.floor(diff / 60000);
      if (daysEl) daysEl.textContent = String(Math.floor(totalMinutes / 1440));
      if (hoursEl) hoursEl.textContent = String(Math.floor((totalMinutes % 1440) / 60));
      if (minutesEl) minutesEl.textContent = String(totalMinutes % 60);
    }

    update();
    intervalId = setInterval(update, 60000);
  }

  function init() {
    observeReveals(document);
    initRating();
    initCheck();
    initFaq();
    initPress();
    initTimer();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
