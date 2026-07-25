/* =========================================================
   main.js
   1) Прогресс прокрутки sticky-сцены -> CSS-переменные --p / --e / --out
      со сглаживанием (lerp), чтобы движение было плавным и «тяжёлым».
   2) Отрисовка canvas-сцены (js/scene.js) в том же кадре.
   3) Параллакс от курсора -> --mx / --my.
   4) Появление секций по прокрутке (IntersectionObserver).
   Один requestAnimationFrame на всё.
   ========================================================= */
(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var sceneEl = document.getElementById('heroScene');
  var hero    = document.getElementById('hero');
  var nav     = document.getElementById('nav');
  var bar     = document.querySelector('.progress__bar');
  var canvas  = document.getElementById('scene');

  /* Подписи узлов: scene.js двигает их вместе с кристаллами */
  var labels = {};
  Array.prototype.forEach.call(document.querySelectorAll('.node'), function (el) {
    labels[el.dataset.key] = el;
  });

  var scene = (canvas && window.initScene) ? window.initScene(canvas, labels) : null;

  /* ---------- 1. Прогресс прокрутки ---------- */
  var target = 0, current = 0;    // прогресс сцены: цель и сглаженное значение
  var pageP = 0, pageCurrent = 0; // прогресс всей страницы для верхней полоски

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  function measure() {
    if (sceneEl && hero) {
      var distance = sceneEl.offsetHeight - hero.offsetHeight;
      var passed = -sceneEl.getBoundingClientRect().top;
      target = distance > 0 ? clamp01(passed / distance) : 0;
    }
    var docH = document.documentElement.scrollHeight - window.innerHeight;
    pageP = docH > 0 ? clamp01(window.scrollY / docH) : 0;

    if (nav) nav.classList.toggle('is-stuck', window.scrollY > 40);
  }

  /* ---------- 2. Параллакс от курсора ---------- */
  var mxT = 0, myT = 0, mx = 0, my = 0;

  if (!reduced && window.matchMedia('(hover: hover)').matches) {
    window.addEventListener('mousemove', function (e) {
      mxT = (e.clientX / window.innerWidth - 0.5) * 2;    // -1 … 1
      myT = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
  }

  /* ---------- Единый кадр отрисовки ---------- */
  var EASE = 0.11;   // инерция: меньше — тяжелее и плавнее

  function frame(time) {
    measure();

    if (reduced) {
      current = target;
      pageCurrent = pageP;
      mx = mxT; my = myT;
    } else {
      current     += (target - current) * EASE;
      pageCurrent += (pageP - pageCurrent) * 0.18;
      mx += (mxT - mx) * 0.06;
      my += (myT - my) * 0.06;
    }

    var story = window.heroStory ? window.heroStory(current) : { explode: 0, out: 0 };

    if (hero) {
      hero.style.setProperty('--p',   current.toFixed(4));
      hero.style.setProperty('--e',   story.explode.toFixed(4));
      hero.style.setProperty('--out', story.out.toFixed(4));
      hero.style.setProperty('--mx',  mx.toFixed(3));
      hero.style.setProperty('--my',  my.toFixed(3));
    }
    if (bar) bar.style.setProperty('--sp', pageCurrent.toFixed(4));

    if (scene) scene.render(current, story, mx, my, time || 0);

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* Пересчёт размеров canvas после загрузки шрифтов/картинок */
  window.addEventListener('load', function () { if (scene) scene.resize(); });

  /* ---------- 3. Появление секций ---------- */
  var items = document.querySelectorAll('.reveal');

  if ('IntersectionObserver' in window && !reduced) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);      // анимируем один раз
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });

    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('is-visible'); });
  }
})();
