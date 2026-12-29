"use strict";

document.addEventListener("DOMContentLoaded", () => {
  new AccordeonControl(".accordeon");
  new Scroller(".js-scroller-hero");
  new Scroller(".js-scroller-prizes");
  let lang = document.querySelector(".hero").classList.contains("kz");
  new DataFiller(lang);
  new FormHandler(lang);
});

// ==== ОБЩИЕ НАСТРОЙКИ АКЦИИ (mc-4) ====

const MARATHON_GAMES = [
  "Лото 5/36",
  "6/49",
  "4/20",
  "777",
  "Кено",
  "Кено2",
  "TeleBingo",
];
const MARATHON_DATE_FROM = "2026-11-02";
const MARATHON_DATE_THRU = "2026-11-30";
const MARATHON_TOP = 10;

// value animations

class Animator {
  constructor(countMin = 0, countMax = 0) {
    this.countStart = countMin;
    this.countCurrent = countMax;
  }

  linear(timeFraction) {
    return timeFraction;
  }

  animate({ timing, draw, duration }) {
    let start = performance.now();

    requestAnimationFrame(function animate(time) {
      let timeFraction = (time - start) / duration;
      if (timeFraction > 1) timeFraction = 1;

      let progress = timing(timeFraction);

      draw(progress);

      if (timeFraction < 1) {
        requestAnimationFrame(animate);
      }
    });
  }

  animateCount(selector, min = 0, add = 0) {
    if (add == 0) return;
    const field = document.querySelector(selector);

    this.animate({
      timing: this.linear,
      draw: (progress) => {
        field.textContent = Math.floor(min + add * progress).toLocaleString(
          "ru-RU",
        );
      },
      duration: 1000,
    });
  }
}

// rating

class DataFiller {
  constructor(lang) {
    this.charityBase = 1000000;
    this.charityPercent = 0.005;

    this.totalCharitySelector = ".js-charity-value";

    this.API_ROOT = "demo-api";

    this.RATING_CONFIG = {
      game: MARATHON_GAMES,
      dateFrom: MARATHON_DATE_FROM,
      dateThru: MARATHON_DATE_THRU,
      top: String(MARATHON_TOP),
    };

    this.init(lang);
  }

  findElements() {
    this.itemTemplate = document.querySelector("#rating-item");
    this.parent = document.querySelector("#rating-list");
    this.charityEl = document.querySelector(this.totalCharitySelector);
  }

  init(lang) {
    this.findElements();

    this.messages = lang
      ? { fail: "Ақпарат алынбады" }
      : { fail: "Не удалось получить данные" };

    if (this.charityEl) {
      this.charityEl.textContent = this.charityBase.toLocaleString("ru-RU");
    }

    this.getData().catch(() => {
      this.onError(this.messages.fail);
    });
  }

  // рендер рейтинга из API (ТОП-10, по 10 на слайд)
  createRating(rows) {
    if (!this.itemTemplate || !this.parent) return;

    const wrapper = document.querySelector("#rating-swiper-wrapper");
    const swiperRoot = document.querySelector("#rating-swiper");
    if (!wrapper || !swiperRoot) {
      return;
    }

    const data = (rows || []).slice(0, MARATHON_TOP);
    const chunkSize = 10;

    wrapper.innerHTML = "";

    for (let i = 0; i < data.length; i += chunkSize) {
      const chunk = data.slice(i, i + chunkSize);

      const slide = document.createElement("div");
      slide.className = "swiper-slide";

      const slideList = document.createElement("div");
      slideList.className = "rating-slide-list";

      chunk.forEach((item, index) => {
        const place = item?.position ?? (i + index + 1);
        const id = item?.id ?? "";
        const phone = item?.maskedPhone ?? "";
        const score = item?.totalAmount ?? "";

        const clone = this.itemTemplate.content.cloneNode(true);

        clone.querySelector(".js-place").textContent = place;
        clone.querySelector(".js-id").textContent = id;
        clone.querySelector(".js-phone").textContent = phone;

        const cleanScore = parseInt(String(score ?? "").replace(/[^\d]/g, ""), 10);
        clone.querySelector(".js-score").textContent =
          Number.isFinite(cleanScore) ? cleanScore.toLocaleString("ru-RU") : "—";

        slideList.appendChild(clone);
      });

      slide.appendChild(slideList);
      wrapper.appendChild(slide);
    }

    this.parent.classList.replace("loading", "filled");

    if (window.ratingSwiper && typeof window.ratingSwiper.destroy === "function") {
      window.ratingSwiper.destroy(true, true);
      window.ratingSwiper = null;
    }

    window.ratingSwiper = new Swiper("#rating-swiper", {
      slidesPerView: 1,
      spaceBetween: 16,
      loop: false,
      pagination: {
        el: ".rating-pagination",
        clickable: true,
      },
      navigation: {
        nextEl: ".rating-next",
        prevEl: ".rating-prev",
      },
    });
  }

  onError(error) {
    if (!this.parent) return;
    this.parent.classList.replace("loading", "filled");
    this.parent.innerHTML = `<p class="rating__filler">${error}</p>`;
  }

  async getData() {
    if (!this.parent) return;

    if (!this.parent.classList.contains("loading")) {
      this.parent.classList.add("loading");
    }

    const res = await fetch(`${this.API_ROOT}/marathon`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        game: this.RATING_CONFIG.game,
        dateFrom: this.RATING_CONFIG.dateFrom,
        dateThru: this.RATING_CONFIG.dateThru,
        top: this.RATING_CONFIG.top,
      }),
    });

    if (!res.ok) throw new Error("bad_response");

    const data = await res.json();

    const table = Array.isArray(data?.marathonTable) ? data.marathonTable : [];

    const rawSumAll = data?.sum_all ?? data?.sumAll ?? "";
    const parsedSumAll = parseInt(String(rawSumAll).replace(/[^\d]/g, ""), 10);
    const sumAll = Number.isFinite(parsedSumAll) ? parsedSumAll : 0;

    const add = sumAll * this.charityPercent;

    const total = this.charityBase + Math.floor(add);

    if (this.charityEl) {
      this.charityEl.textContent = total.toLocaleString("ru-RU");
    }

    this.createRating(table);
  }
}

// scroller

class Scroller {
  constructor(selector) {
    this.scroller = document.querySelector(selector);
    this.scroller.addEventListener("click", this.onClick.bind(this));
    this.anchor = this.scroller.dataset.target;
  }

  onClick() {
    document
      .querySelector(`#${this.anchor}`)
      .scrollIntoView({ block: "start", behavior: "smooth" });
  }
}

// form

class FormHandler {
  constructor(lang) {
    this.init(lang);
  }

  findElements() {
    this.form = document.querySelector("#check-form");
    if (!this.form) return;

    this.input = this.form.querySelector("#phone");
    this.inputWrapper = this.form.querySelector(".input-wrapper");
    this.submit = this.form.querySelector("#check-submit");

    this.result = document.querySelector("#result");
    this.positioveOutputTemplate = document.querySelector("#positive-output");
    this.negativeOutputTemplate = document.querySelector("#negative-output");
  }

  init(lang) {
    this.findElements();
    if (!this.form || !this.input || !this.submit) return;

    this.submit.setAttribute("disabled", "true");

    // сообщения
    if (lang) {
      this.messages = {
        fail: "Жүйеге қосыла алмады. Байланысты тексеріңіз немесе кейінірек қайталаңыз",
        error: "Қателік болды. Өтінеміз, кейінірек қайталаңыз",
        negative: "Бұл нөмірге тіркелген пайдаланушы анықталмады",
        tooMany: "Сұраныстар саны артып кетті. Ертең қайталап көріңіз",
        badPhone: "Нөмір қате енгізілді",
        checking: "Тексеріп жатырмыз...",
      };
    } else {
      this.messages = {
        fail: "Не удалось подключиться к серверу. Проверьте соединение или попробуйте позже.",
        error: "Произошла ошибка. Пожалуйста, попробуйте позже.",
        negative: "Пользователь с таким номером не найден.",
        tooMany: "Запросов слишком много. Попробуйте завтра",
        badPhone: "Не корректный номер",
        checking: "Проверяем...",
      };
    }

    this.bindEvents();
  }

  stateClasses = {
    active: "active",
    invalid: "invalid",
    valid: "valid",
    loading: "loading",
    filled: "filled",
    mistake: "vibrate",
  };

  // ==== НАСТРОЙКИ ДЛЯ API ====
  constants = {
    phone_length: 13,
    country_code: "+7",
    operator_code: 700,
    API_ROOT: "demo-api",

    game: MARATHON_GAMES,
    dateFrom: MARATHON_DATE_FROM,
    dateThru: MARATHON_DATE_THRU,
  };

  switchState(remove = null, add = null, element = null) {
    if (!element) return;

    let arr = Array.isArray(remove) ? remove : [remove];
    arr.filter(Boolean).forEach((item) => {
      element.classList.remove(this.stateClasses[item]);
    });

    if (add) element.classList.add(add);
  }

  initInput() {
    if (this.input.value.length < 3) {
      this.input.value = this.constants.country_code + " ";
    }
  }

  onInputFocus() {
    this.switchState(["invalid", "valid"], "active", this.inputWrapper);

    this.initInput();

    this.input.selectionStart = this.constants.country_code.length + 1;
    this.input.selectionEnd = this.input.value.length;

    this.submit.removeAttribute("disabled");

    if (this.tip) {
      this.tip.remove();
      this.tip = null;
    }
  }

  onInputBlur() {
    if (!this.validate()) {
      this.switchState(["active", "valid"], "invalid", this.inputWrapper);
      this.makeTip(this.messages.badPhone);
    } else {
      this.switchState(["invalid", "active"], "valid", this.inputWrapper);
    }
  }

  makeTip(text) {
    this.tip = document.createElement("span");
    this.tip.classList.add("tip");
    this.tip.textContent = text;
    this.form.append(this.tip);
  }

  validate() {
    const value = this.input.value;

    return (
      value.length === this.constants.phone_length &&
      parseInt(value.slice(3, 6), 10) >= this.constants.operator_code &&
      parseInt(value.slice(3, 6), 10) < this.constants.operator_code + 100
    );
  }

  onInputKeyDown(evt) {
    const key = evt.key;
    if (!key) return;

    if (
      !key.match(/[\d\.]|escape|enter|tab|arrow.+|delete|backspace/gi) ||
      key === "Dead"
    ) {
      evt.preventDefault();
    }
  }

  makeResult(payload, positive) {
    if (positive) {
      const clone = this.positioveOutputTemplate.content.cloneNode(true);
      clone.querySelector(".js-id").textContent = payload.player_id ?? "—";
      clone.querySelector(".js-place").textContent = payload.place ?? "—";

      const rawAmount = String(payload.amount ?? "").replace(/[^\d]/g, "");
      const cleanAmount = parseInt(rawAmount, 10);
      clone.querySelector(".js-amount").textContent = Number.isFinite(cleanAmount)
        ? cleanAmount.toLocaleString("ru-RU")
        : "—";

      return clone;
    }

    const clone = this.negativeOutputTemplate.content.cloneNode(true);
    const errEl = clone.querySelector(".error-message") || clone;
    errEl.textContent = String(payload ?? "");
    return clone;
  }

  async onFormSubmit(evt) {
    evt.preventDefault();

    if (!this.validate()) {
      this.inputWrapper.classList.add(this.stateClasses.mistake);
      this.inputWrapper.addEventListener(
        "animationend",
        () => this.inputWrapper.classList.remove("vibrate"),
        { once: true },
      );
      return;
    }

    const digitsOnly = (this.input.value || "").replace(/\D/g, "");
    const phone11 = digitsOnly;

    this.form.classList.add(this.stateClasses.loading);
    this.result && (this.result.innerHTML = "");

    try {
      const res = await fetch(`${this.constants.API_ROOT}/marathon_player`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          game: this.constants.game,
          dateFrom: this.constants.dateFrom,
          dateThru: this.constants.dateThru,
          phone: phone11,
        }),
      });

      if (!res.ok) {
        if (res.status === 404) throw new Error(this.messages.negative);
        if (res.status === 429) throw new Error(this.messages.tooMany);
        throw new Error(this.messages.error);
      }

      const json = await res.json();

      const normalized = {
        player_id: json?.id ?? "",
        place: json?.position ?? "—",
        amount: json?.totalAmount ?? 0,
      };

      this.form.classList.remove(this.stateClasses.loading);
      this.result.innerHTML = "";
      this.result.append(this.makeResult(normalized, true));
      this.result.classList.add(this.stateClasses.filled);
    } catch (error) {
      console.error(error);

      let msg = this.messages.fail;
      if (error && error.message && error.message !== "Failed to fetch") {
        msg = error.message;
      }

      this.form.classList.remove(this.stateClasses.loading);
      this.result.innerHTML = "";
      this.result.append(this.makeResult(msg, false));
      this.result.classList.add(this.stateClasses.filled);
    } finally {
      this.form.classList.remove(this.stateClasses.loading);
      this.submit && this.submit.removeAttribute("disabled");
    }
  }

  bindEvents() {
    if (!this.input || !this.form) return;

    this.input.addEventListener("focus", this.onInputFocus.bind(this));
    this.input.addEventListener("click", this.onInputFocus.bind(this));
    this.input.addEventListener("keydown", this.onInputKeyDown.bind(this));
    this.input.addEventListener("input", this.initInput.bind(this));
    this.input.addEventListener("blur", this.onInputBlur.bind(this));
    this.form.addEventListener("submit", this.onFormSubmit.bind(this));
  }
}

class AccordeonControl {
  constructor(selector) {
    this.accordeon = document.querySelector(selector);
    this.active = null;
    this.accordeon.addEventListener("click", this.onAccordeonClick.bind(this));
    this.accordeon.addEventListener("keydown", this.onSpace.bind(this));
  }

  onAccordeonClick(evt) {
    let target = evt.target;
    if (!(target.tagName == "SUMMARY")) return;
    if (target == this.active) return;
    if (this.active) {
      this.active.closest("details").removeAttribute("open");
    }
    this.active = target;
  }

  onSpace(evt) {
    if (evt.code != "Space") return;
    if (evt.target != this.active) return;
    this.active.removeAttribute("open");
    this.active = null;
  }
}

// ================================================= hearts

const heartsTemplate = document.querySelector("#hearts").content;

document.addEventListener("pointerdown", (evt) => {
  let left = evt.clientX;
  let top = evt.clientY;

  let hearts = heartsTemplate.cloneNode(true).querySelector(".hearts-wrapper");
  document.body.append(hearts);
  hearts.style.setProperty("--left", `${left}px`);
  hearts.style.setProperty("--top", `${top}px`);
  let secondHeart = hearts.querySelector(".heart-2");
  secondHeart.addEventListener("animationend", () => hearts.remove());
});

// ================================================= ambient hearts in hero
(function() {
  const heartsTemplate = document.querySelector("#hearts").content;
  const hero = document.querySelector(".m-section.hero");
  if (!hero) return;

  hero.style.position = "relative";
  hero.style.overflow = "hidden";

  function isMobile() {
    return window.innerWidth < 720;
  }

  function spawnAmbientHeart() {
    const rect = hero.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) return;

    const hearts = heartsTemplate.cloneNode(true).querySelector(".hearts-wrapper");

    const w = hero.offsetWidth;
    const h = hero.offsetHeight;

    const wrapperW = Math.min(200, w * 0.3);
    const x = wrapperW / 2 + Math.random() * (w - wrapperW);

    const startY = h + 20;
    const endY = Math.random() < 0.3 ? -80 : -(h * (0.4 + Math.random() * 0.4));
    const scale = isMobile()
      ? 0.4 + Math.random() * 0.7   // на мобилке мельче
      : 0.8 + Math.random() * 1.2;
    const dur = 7000 + Math.random() * 5000;

    hearts.style.position = "absolute";
    hearts.style.left = x + "px";
    hearts.style.top = startY + "px";
    hearts.style.translate = "none";
    hearts.style.transform = `scale(${scale}) translateX(-50%)`;
    hearts.style.opacity = "0";
    hearts.style.zIndex = "10";

    hearts.querySelectorAll(".heart").forEach(h => {
      h.style.animation = "none";
      h.style.opacity = "1";
      h.style.scale = "1";
      h.style.translate = "none";
    });

    hero.append(hearts);

    const start = performance.now();
    function frame(now) {
      const p = Math.min((now - start) / dur, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      const cy = startY + (endY - startY) * ease;
      const opacity = p < 0.1 ? p / 0.1 : p > 0.85 ? 1 - (p - 0.85) / 0.15 : 1;
      hearts.style.top = cy + "px";
      hearts.style.opacity = opacity;
      if (p < 1) requestAnimationFrame(frame);
      else hearts.remove();
    }
    requestAnimationFrame(frame);
  }

  function spawnBurst() {
    const count = isMobile()
      ? 1 + Math.floor(Math.random() * 2)   // мобилка: 1–2
      : 2 + Math.floor(Math.random() * 2);  // десктоп: 2–3
    for (let i = 0; i < count; i++) {
      setTimeout(spawnAmbientHeart, i * 400);
    }
  }

  function scheduleNext() {
    const delay = isMobile()
      ? 1200 + Math.random() * 1500   // мобилка: реже
      : 800 + Math.random() * 1000;   // десктоп: чаще
    setTimeout(() => {
      spawnBurst();
      scheduleNext();
    }, delay);
  }

  setTimeout(scheduleNext, 300);
})();
