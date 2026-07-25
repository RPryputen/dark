/* =========================================================
   scene.js — изометрическая сцена hero на canvas.

   Слои снизу вверх:
     1. созвездие (фоновая сеть узлов)
     2. платформы-гексагоны под кристаллами
     3. потоки данных: кристалл -> AI-ядро, с бегущими импульсами
     4. кристаллы (гранёные шестигранные призмы с остриём)
     5. AI-ядро: стопка изометрических плит + нейросеть на верхней грани

   Наружу отдаёт:
     window.heroStory(p) -> { explode, out }  — раскадровка для CSS
     window.initScene(canvas, labels) -> { render, resize }
   ========================================================= */
(function () {
  'use strict';

  var TAU = Math.PI * 2;

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function easeInOut(t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

  /* ---------- Раскадровка сцены ----------
     explode — кристаллы разлетаются, ядро раскрывается
     out     — общее растворение к концу прокрутки          */
  window.heroStory = function (p) {
    return {
      explode: easeInOut(clamp01((p - 0.08) / 0.52)),
      out:     easeOut(clamp01((p - 0.70) / 0.30))
    };
  };

  /* Узлы сцены. ax/ay — доля от ширины/высоты hero,
     dir — куда узел улетает при прокрутке. */
  var NODES = [
    { key: 'data', ax: .250, ay: .310, size: 1.00, color: [172, 108, 255], dir: [-1, -1.0], rot: 0.35 },
    { key: 'crm',  ax: .760, ay: .300, size: 0.94, color: [ 58, 226, 226], dir: [ 1, -1.0], rot: 0.10 },
    { key: 'web',  ax: .205, ay: .690, size: 1.06, color: [ 72, 150, 255], dir: [-1,  0.9], rot: 0.62 },
    { key: 'bots', ax: .800, ay: .705, size: 0.98, color: [255, 108, 122], dir: [ 1,  0.9], rot: 0.22 }
  ];
  var CORE_A = { ax: .500, ay: .440 };

  window.initScene = function (canvas, labels) {
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;

    var W = 0, H = 0, DPR = 1, S = 1;   // S — общий масштаб сцены
    var stars = [];
    var pulses = [];                    // импульсы, бегущие по потокам

    /* ---------- Размер и перестройка фона ---------- */
    function resize() {
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      var r = canvas.getBoundingClientRect();
      W = Math.max(1, r.width);
      H = Math.max(1, r.height);
      canvas.width  = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

      S = Math.max(0.42, Math.min(W / 1440, H / 900));
      buildStars();
    }

    function buildStars() {
      stars = [];
      var count = Math.round((W * H) / 26000);
      count = Math.max(40, Math.min(150, count));
      for (var i = 0; i < count; i++) {
        stars.push({
          x: Math.random() * W,
          y: Math.random() * H,
          z: 0.35 + Math.random() * 0.65,        // глубина -> параллакс и размер
          a: Math.random() * TAU,
          sp: 0.15 + Math.random() * 0.35
        });
      }
    }

    /* ---------- Импульсы на потоках ---------- */
    for (var n = 0; n < NODES.length; n++) {
      for (var k = 0; k < 4; k++) {
        pulses.push({ node: n, u: k / 4 + Math.random() * 0.12, sp: 0.09 + Math.random() * 0.07 });
      }
    }

    /* ---------- Позиции узлов с учётом прокрутки и курсора ---------- */
    function nodePos(cfg, ex, mx, my, depth) {
      var push = ex * 0.19;
      return {
        x: W * cfg.ax + cfg.dir[0] * W * push + mx * 34 * depth,
        y: H * cfg.ay + cfg.dir[1] * H * push * 0.85 + my * 22 * depth
      };
    }

    function corePos(ex, mx, my) {
      return {
        x: W * CORE_A.ax + mx * 16,
        y: H * CORE_A.ay - ex * H * 0.05 + my * 12
      };
    }

    /* ---------- Фоновое созвездие ---------- */
    function drawStars(t, ex, mx, my) {
      var link = 132 * S;
      ctx.save();
      ctx.translate(mx * 18, my * 12);

      // связи
      ctx.lineWidth = 1;
      for (var i = 0; i < stars.length; i++) {
        var a = stars[i];
        for (var j = i + 1; j < stars.length; j++) {
          var b = stars[j];
          var dx = a.x - b.x, dy = a.y - b.y;
          var d2 = dx * dx + dy * dy;
          if (d2 > link * link) continue;
          var f = 1 - Math.sqrt(d2) / link;
          ctx.strokeStyle = 'rgba(120,160,255,' + (f * 0.16 * (1 - ex * 0.5)).toFixed(3) + ')';
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      // сами узлы: мерцают и медленно дышат
      for (var s = 0; s < stars.length; s++) {
        var st = stars[s];
        var tw = 0.45 + 0.55 * Math.sin(t * st.sp + st.a);
        var rr = (1 + st.z * 1.7) * S;
        ctx.fillStyle = 'rgba(160,195,255,' + (0.20 + tw * 0.45) * (1 - ex * 0.35) + ')';
        ctx.beginPath();
        ctx.arc(st.x, st.y, rr, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    /* ---------- Платформа-гексагон под кристаллом ---------- */
    function drawPlatform(x, y, r, col, alpha, t) {
      var sq = 0.42;                       // сплющивание по вертикали = изометрия
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (var ring = 0; ring < 2; ring++) {
        var rr = r * (1.55 + ring * 0.55);
        ctx.beginPath();
        for (var i = 0; i <= 6; i++) {
          var a = i * Math.PI / 3 + 0.52;
          var px = x + Math.cos(a) * rr;
          var py = y + Math.sin(a) * rr * sq;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.lineWidth = ring ? 1 : 1.6;
        ctx.strokeStyle = rgba(col, alpha * (ring ? 0.16 : 0.4));
        ctx.stroke();
      }

      // кубики-пикеты по вершинам внешнего кольца
      var out = r * 2.1;
      for (var v = 0; v < 6; v++) {
        var ang = v * Math.PI / 3 + 0.52;
        var cx = x + Math.cos(ang) * out;
        var cy = y + Math.sin(ang) * out * sq;
        var s = r * 0.13 * (0.8 + 0.2 * Math.sin(t * 1.4 + v));
        ctx.beginPath();
        ctx.moveTo(cx, cy - s);
        ctx.lineTo(cx + s, cy);
        ctx.lineTo(cx, cy + s);
        ctx.lineTo(cx - s, cy);
        ctx.closePath();
        ctx.fillStyle = rgba(col, alpha * 0.35);
        ctx.fill();
      }
      ctx.restore();
    }

    /* ---------- Кристалл: шестигранная призма с остриём ---------- */
    function drawCrystal(x, y, size, col, rot, t, energy, alpha) {
      var sq = 0.42;
      var bodyH = size * 1.30;
      var capH  = size * 1.25;
      var botH  = size * 0.62;
      var breathe = 1 + Math.sin(t * 0.9 + rot * 4) * 0.02;

      var base = [], top = [];
      for (var i = 0; i < 6; i++) {
        var a = rot + i * Math.PI / 3;
        var dx = Math.cos(a) * size * breathe;
        var dy = Math.sin(a) * size * sq * breathe;
        base.push([x + dx, y + dy]);
        top.push([x + dx * 0.80, y + dy * 0.80 - bodyH]);
      }
      var apex = [x, y - bodyH - capH];
      var tip  = [x, y + botH];

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // ореол
      var glow = ctx.createRadialGradient(x, y - bodyH * 0.4, size * 0.2, x, y - bodyH * 0.4, size * 3.1);
      glow.addColorStop(0, rgba(col, 0.34 * alpha * (0.75 + energy * 0.5)));
      glow.addColorStop(0.45, rgba(col, 0.10 * alpha));
      glow.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y - bodyH * 0.4, size * 3.1, 0, TAU);
      ctx.fill();

      // грани: боковая стенка + верхний скос + нижний скос
      for (var f = 0; f < 6; f++) {
        var b1 = base[f], b2 = base[(f + 1) % 6];
        var t1 = top[f],  t2 = top[(f + 1) % 6];
        var ang = rot + (f + 0.5) * Math.PI / 3;
        var lit = 0.30 + 0.70 * Math.max(0, Math.cos(ang - 2.5));   // свет слева-сверху

        ctx.beginPath();
        ctx.moveTo(b1[0], b1[1]); ctx.lineTo(b2[0], b2[1]);
        ctx.lineTo(t2[0], t2[1]); ctx.lineTo(t1[0], t1[1]);
        ctx.closePath();
        ctx.fillStyle = rgba(col, (0.10 + lit * 0.22) * alpha);
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(t1[0], t1[1]); ctx.lineTo(t2[0], t2[1]); ctx.lineTo(apex[0], apex[1]);
        ctx.closePath();
        ctx.fillStyle = rgba(col, (0.14 + lit * 0.30) * alpha);
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(b1[0], b1[1]); ctx.lineTo(b2[0], b2[1]); ctx.lineTo(tip[0], tip[1]);
        ctx.closePath();
        ctx.fillStyle = rgba(col, (0.06 + lit * 0.14) * alpha);
        ctx.fill();
      }

      // рёбра
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = rgba(col, 0.75 * alpha);
      ctx.beginPath();
      for (var e = 0; e < 6; e++) {
        var bb = base[e], tt = top[e];
        ctx.moveTo(bb[0], bb[1]); ctx.lineTo(tt[0], tt[1]);
        ctx.lineTo(apex[0], apex[1]);
        ctx.moveTo(bb[0], bb[1]); ctx.lineTo(tip[0], tip[1]);
        ctx.moveTo(tt[0], tt[1]); ctx.lineTo(top[(e + 1) % 6][0], top[(e + 1) % 6][1]);
        ctx.moveTo(bb[0], bb[1]); ctx.lineTo(base[(e + 1) % 6][0], base[(e + 1) % 6][1]);
      }
      ctx.stroke();

      // внутреннее ядро кристалла
      ctx.beginPath();
      ctx.moveTo(x, y - bodyH - capH * 0.55);
      ctx.lineTo(x + size * 0.34, y - bodyH * 0.55);
      ctx.lineTo(x, y + botH * 0.5);
      ctx.lineTo(x - size * 0.34, y - bodyH * 0.55);
      ctx.closePath();
      ctx.fillStyle = rgba([255, 255, 255], (0.10 + energy * 0.16) * alpha);
      ctx.fill();

      // искры внутри
      for (var sp = 0; sp < 7; sp++) {
        var ph = t * 0.6 + sp * 1.7;
        var sx = x + Math.sin(ph) * size * 0.5;
        var sy = y - bodyH * 0.5 + Math.cos(ph * 0.8) * size * 0.9;
        ctx.fillStyle = rgba([255, 255, 255], (0.25 + 0.35 * Math.sin(ph * 2)) * alpha);
        ctx.beginPath();
        ctx.arc(sx, sy, 1.3 * S, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    /* ---------- Поток данных: кубическая кривая кристалл -> ядро ---------- */
    function bez(p0, p1, p2, p3, u) {
      var m = 1 - u;
      var a = m * m * m, b = 3 * m * m * u, c = 3 * m * u * u, d = u * u * u;
      return {
        x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
        y: a * p0.y + b * p1.y + c * p2.y + d * p3.y
      };
    }

    function streamPath(from, to, bend) {
      return {
        p0: from,
        p1: { x: lerp(from.x, to.x, 0.36), y: from.y + bend },
        p2: { x: lerp(from.x, to.x, 0.68), y: to.y - bend * 0.55 },
        p3: to
      };
    }

    function drawStream(path, col, alpha, energy) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      var passes = [
        [7.5 * S, 0.07],
        [3.2 * S, 0.16],
        [1.2 * S, 0.55]
      ];
      for (var i = 0; i < passes.length; i++) {
        ctx.lineWidth = passes[i][0];
        ctx.strokeStyle = rgba(col, passes[i][1] * alpha * (0.6 + energy * 0.7));
        ctx.beginPath();
        ctx.moveTo(path.p0.x, path.p0.y);
        ctx.bezierCurveTo(path.p1.x, path.p1.y, path.p2.x, path.p2.y, path.p3.x, path.p3.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawPulse(path, u, col, alpha) {
      var p = bez(path.p0, path.p1, path.p2, path.p3, u);
      var tail = bez(path.p0, path.p1, path.p2, path.p3, Math.max(0, u - 0.07));

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      var g = ctx.createLinearGradient(tail.x, tail.y, p.x, p.y);
      g.addColorStop(0, rgba(col, 0));
      g.addColorStop(1, rgba(col, 0.85 * alpha));
      ctx.strokeStyle = g;
      ctx.lineWidth = 2.6 * S;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      ctx.fillStyle = rgba([255, 255, 255], 0.9 * alpha);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.2 * S, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    /* ---------- AI-ядро ---------- */
    /* Плита в изометрии: верхний ромб + две боковые грани. */
    function slab(x, y, w, thick, col, alpha, litTop) {
      var h = w * 0.5;
      ctx.save();

      // левая грань
      ctx.beginPath();
      ctx.moveTo(x - w, y); ctx.lineTo(x, y + h);
      ctx.lineTo(x, y + h + thick); ctx.lineTo(x - w, y + thick);
      ctx.closePath();
      ctx.fillStyle = rgba(col, 0.26 * alpha);
      ctx.fill();

      // правая грань
      ctx.beginPath();
      ctx.moveTo(x + w, y); ctx.lineTo(x, y + h);
      ctx.lineTo(x, y + h + thick); ctx.lineTo(x + w, y + thick);
      ctx.closePath();
      ctx.fillStyle = rgba(col, 0.16 * alpha);
      ctx.fill();

      // верхняя грань
      ctx.beginPath();
      ctx.moveTo(x, y - h); ctx.lineTo(x + w, y);
      ctx.lineTo(x, y + h); ctx.lineTo(x - w, y);
      ctx.closePath();
      var g = ctx.createLinearGradient(x - w, y - h, x + w, y + h);
      g.addColorStop(0, rgba([190, 210, 255], 0.34 * alpha * litTop));
      g.addColorStop(1, rgba(col, 0.20 * alpha * litTop));
      ctx.fillStyle = g;
      ctx.fill();

      ctx.lineWidth = 1.1;
      ctx.strokeStyle = rgba([190, 215, 255], 0.55 * alpha);
      ctx.stroke();
      ctx.restore();
    }

    /* Точка на верхней грани плиты по локальным координатам u,v ∈ [-1..1] */
    function plane(x, y, w, u, v) {
      var h = w * 0.5;
      return { x: x + (u - v) * w * 0.5, y: y + (u + v) * h * 0.5 };
    }

    function drawCore(x, y, size, open, t, alpha) {
      var w = size * 1.15;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // пульсирующие кольца вокруг ядра
      for (var r = 0; r < 3; r++) {
        var u = ((t * 0.33 + r / 3) % 1);
        var rr = size * (0.9 + u * 2.6);
        ctx.beginPath();
        ctx.ellipse(x, y + size * 0.28, rr, rr * 0.5, 0, 0, TAU);
        ctx.strokeStyle = rgba([90, 140, 255], (1 - u) * 0.30 * alpha);
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // основание и корпус
      slab(x, y + size * 0.42, w * 1.16, size * 0.14, [60, 90, 190], alpha, 0.7);
      slab(x, y + size * 0.10, w,        size * 0.20, [120, 150, 235], alpha, 1);

      // «ножки» чипа по нижнему периметру
      ctx.lineWidth = 2;
      for (var i = 0; i < 9; i++) {
        var f = (i + 0.5) / 9;
        var wave = 0.45 + 0.55 * Math.sin(t * 3 + i * 0.7);
        var pl = plane(x, y + size * 0.10, w, -1 + f * 2, 1);
        var pr = plane(x, y + size * 0.10, w, 1, -1 + f * 2);
        ctx.strokeStyle = rgba([255, 170, 90], 0.55 * wave * alpha);
        ctx.beginPath();
        ctx.moveTo(pl.x, pl.y); ctx.lineTo(pl.x - size * 0.10, pl.y + size * 0.14);
        ctx.stroke();
        ctx.strokeStyle = rgba([90, 220, 255], 0.55 * (1 - wave) * alpha);
        ctx.beginPath();
        ctx.moveTo(pr.x, pr.y); ctx.lineTo(pr.x + size * 0.10, pr.y + size * 0.14);
        ctx.stroke();
      }

      // верхняя пластина: при раскрытии приподнимается
      var lift = size * (0.30 + open * 0.75);
      var topY = y + size * 0.10 - lift;
      slab(x, topY, w * 0.80, size * 0.11, [150, 190, 255], alpha, 1);

      // нейросеть на верхней грани
      var cols = [-0.62, 0, 0.62];
      var pts = [];
      for (var c = 0; c < cols.length; c++) {
        var count = c === 1 ? 3 : 2;
        var col = [];
        for (var k = 0; k < count; k++) {
          var v = (count === 1) ? 0 : -0.55 + (k / (count - 1)) * 1.1;
          var pp = plane(x, topY, w * 0.80, cols[c], v);
          pp.y -= open * size * 0.22 * (c === 1 ? 1.4 : 1);   // разлетаются вверх
          col.push(pp);
        }
        pts.push(col);
      }

      ctx.lineWidth = 1.2;
      for (var a = 0; a < pts.length - 1; a++) {
        for (var m = 0; m < pts[a].length; m++) {
          for (var q = 0; q < pts[a + 1].length; q++) {
            var flow = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.6 + m + q + a));
            ctx.strokeStyle = rgba([190, 220, 255], 0.5 * flow * alpha);
            ctx.beginPath();
            ctx.moveTo(pts[a][m].x, pts[a][m].y);
            ctx.lineTo(pts[a + 1][q].x, pts[a + 1][q].y);
            ctx.stroke();
          }
        }
      }
      for (var g1 = 0; g1 < pts.length; g1++) {
        for (var g2 = 0; g2 < pts[g1].length; g2++) {
          var p = pts[g1][g2];
          ctx.fillStyle = rgba([255, 255, 255], 0.92 * alpha);
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3.1 * S, 0, TAU);
          ctx.fill();
          ctx.fillStyle = rgba([120, 180, 255], 0.35 * alpha);
          ctx.beginPath();
          ctx.arc(p.x, p.y, 8 * S, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    /* ---------- Подписи узлов (DOM) ---------- */
    function placeLabel(el, x, y, alpha, scale) {
      if (!el) return;
      el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)' +
                           ' translate(-50%,-50%) scale(' + scale.toFixed(3) + ')';
      el.style.opacity = alpha.toFixed(3);
    }

    /* ---------- Кадр ---------- */
    function render(p, story, mx, my, time) {
      var t = time * 0.001;
      var ex = story.explode;
      var alpha = 1 - story.out * 0.92;

      ctx.clearRect(0, 0, W, H);
      if (alpha <= 0.01) return;

      drawStars(t, ex, mx, my);

      var core = corePos(ex, mx, my);
      var coreSize = 92 * S * (1 + ex * 0.18);
      var positions = [];

      for (var i = 0; i < NODES.length; i++) {
        var cfg = NODES[i];
        var depth = 0.6 + i * 0.12;
        positions.push(nodePos(cfg, ex, mx, my, depth));
      }

      // платформы под кристаллами (тают при разлёте)
      for (var pi = 0; pi < NODES.length; pi++) {
        drawPlatform(positions[pi].x, positions[pi].y + NODES[pi].size * 78 * S * 0.55,
                     NODES[pi].size * 78 * S, NODES[pi].color,
                     alpha * (1 - ex * 0.75), t);
      }

      // потоки данных к ядру
      var paths = [];
      for (var si = 0; si < NODES.length; si++) {
        var from = positions[si];
        var bend = (si % 2 ? 1 : -1) * (60 + si * 26) * S;
        var path = streamPath(from, { x: core.x, y: core.y + coreSize * 0.1 }, bend);
        paths.push(path);
        drawStream(path, NODES[si].color, alpha, ex);
      }

      // импульсы по потокам
      for (var pu = 0; pu < pulses.length; pu++) {
        var ps = pulses[pu];
        ps.u = (ps.u + ps.sp * (0.016 + ex * 0.012)) % 1;
        drawPulse(paths[ps.node], ps.u, NODES[ps.node].color, alpha);
      }

      // кристаллы
      for (var ci = 0; ci < NODES.length; ci++) {
        var c = NODES[ci];
        drawCrystal(positions[ci].x, positions[ci].y, c.size * 78 * S,
                    c.color, c.rot, t, ex, alpha * (1 - ex * 0.25));
      }

      drawCore(core.x, core.y, coreSize, ex, t, alpha);

      // подписи держатся за свои объекты
      for (var li = 0; li < NODES.length; li++) {
        placeLabel(labels && labels[NODES[li].key],
                   positions[li].x, positions[li].y - NODES[li].size * 24 * S,
                   alpha * (1 - ex * 0.55), 1 + ex * 0.1);
      }
      placeLabel(labels && labels.core,
                 core.x, core.y - coreSize * (1.05 + ex * 0.75),
                 alpha * (1 - ex * 0.3), 1 + ex * 0.15);
    }

    resize();
    window.addEventListener('resize', resize, { passive: true });

    return { render: render, resize: resize };
  };
})();
