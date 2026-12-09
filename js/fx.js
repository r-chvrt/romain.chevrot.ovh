/* Animations : fonds qui réagissent à la souris (accueil, IA, domaines) et apparitions de texte.
   Rien ne s'active si l'utilisateur demande moins d'animations. */
(function () {
  'use strict';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.documentElement.classList.add('fx');

  var LIME = '198,243,107';
  var GREY = '146,151,141';
  var GLYPHS = 'abcdefghijklmnopqrstuvwxyz0123456789.-/:';

  /* ---------- Texte ---------- */

  // Lettres du titre d'accueil qui montent une à une
  var h1 = document.querySelector('.s-intro h1');
  var words = h1.innerHTML.split('<br>');
  h1.setAttribute('aria-label', words.map(function (w) { return w.trim(); }).join(' '));
  var letter = 0;
  h1.innerHTML = words.map(function (word) {
    return '<span class="word" aria-hidden="true">' + word.trim().split('').map(function (c) {
      return '<span class="ch" style="--i:' + letter++ + '">' + c + '</span>';
    }).join('') + '</span>';
  }).join('<br>');

  // Texte qui se décode, les points et espaces restent en place
  function scramble(el, ms) {
    var target = el.dataset.text || (el.dataset.text = el.textContent);
    var start = performance.now();
    cancelAnimationFrame(el.fxRaf);
    (function step(now) {
      var p = Math.min((now - start) / ms, 1);
      var fixed = Math.floor(p * target.length);
      var out = '';
      for (var i = 0; i < target.length; i++) {
        var c = target[i];
        out += i < fixed || c === '.' || c === ' ' ? c : GLYPHS[Math.random() * 26 | 0];
      }
      el.textContent = out;
      if (p < 1) el.fxRaf = requestAnimationFrame(step);
    })(start);
  }

  // Grands chiffres qui comptent jusqu'à leur valeur
  function countUp(el) {
    var target = +el.dataset.n;
    var start = performance.now();
    (function step(now) {
      var p = Math.min((now - start) / 1100, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    })(start);
  }

  document.querySelectorAll('.screen .big:not(.word)').forEach(function (el) {
    el.dataset.n = el.textContent;
    el.style.minWidth = el.textContent.length + 'ch'; // pas de saut de mise en page pendant le comptage
    el.textContent = '0';
  });
  var headline = document.querySelector('.headline');
  headline.setAttribute('aria-label', headline.textContent.replace(/\s+/g, ' ').trim());
  headline.querySelector('.word').setAttribute('data-scramble', '');
  document.querySelectorAll('.domains .url').forEach(function (a) {
    a.setAttribute('aria-label', a.textContent);
    a.setAttribute('data-scramble', '');
    a.addEventListener('mouseenter', function () { scramble(a, 450); });
  });

  // Apparition progressive des textes à l'arrivée sur chaque écran
  var REVEAL = '.s-intro > p, .index a, .label, .strip-group, .facts li, .servers li, .security li, .aside, .domains li, .bye';
  document.querySelectorAll('.screen').forEach(function (screen) {
    screen.querySelectorAll(REVEAL).forEach(function (el, i) {
      el.classList.add('reveal');
      el.style.setProperty('--d', i);
    });
  });
  var enter = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      enter.unobserve(entry.target);
      entry.target.classList.add('in');
      entry.target.querySelectorAll('.big[data-n]').forEach(countUp);
      entry.target.querySelectorAll('[data-scramble]').forEach(function (el, i) {
        setTimeout(function () { scramble(el, 650); }, 250 + i * 110);
      });
    });
  }, { threshold: 0.3 });
  document.querySelectorAll('.screen').forEach(function (screen) { enter.observe(screen); });

  /* ---------- Fonds réactifs ---------- */

  // Canvas derrière le contenu d'un écran. Le curseur est lissé ; sans souris, un curseur fantôme se promène.
  function field(section, draw, init) {
    var canvas = document.createElement('canvas');
    canvas.className = 'fx-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    section.prepend(canvas);
    var ctx = canvas.getContext('2d');
    var s = { section: section, w: 0, h: 0, x: 0, y: 0, tx: 0, ty: 0, pointer: false };
    var visible = false, running = false;

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      s.w = section.clientWidth;
      s.h = section.clientHeight;
      canvas.width = s.w * dpr;
      canvas.height = s.h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (init) init(s);
    }
    section.addEventListener('pointermove', function (e) {
      var r = section.getBoundingClientRect();
      s.tx = e.clientX - r.left;
      s.ty = e.clientY - r.top;
      s.pointer = true;
    });
    section.addEventListener('pointerleave', function () { s.pointer = false; });

    function frame(t) {
      if (!s.pointer) {
        s.tx = s.w * (0.5 + 0.38 * Math.sin(t * 0.00031));
        s.ty = s.h * (0.5 + 0.32 * Math.sin(t * 0.00047 + 1));
      }
      s.dt = Math.min(t - (s.t || t), 100) / 16.7; // en images à 60 i/s, pour rester fluide à toute cadence
      s.t = t;
      var ease = 1 - Math.pow(0.9, s.dt);
      s.x += (s.tx - s.x) * ease;
      s.y += (s.ty - s.y) * ease;
      ctx.clearRect(0, 0, s.w, s.h);
      draw(ctx, s);
      if (visible) requestAnimationFrame(frame); else running = false;
    }
    new ResizeObserver(resize).observe(section);
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible && !running) { running = true; requestAnimationFrame(frame); }
    }).observe(section);
  }

  // Accueil : grille de points écartés et allumés autour du curseur, titre en léger parallaxe
  field(document.querySelector('.s-intro'), function (ctx, s) {
    var gap = 30, R = 170, lit = [];
    ctx.fillStyle = 'rgba(' + GREY + ',.2)';
    ctx.beginPath();
    for (var y = gap / 2; y < s.h; y += gap) {
      for (var x = gap / 2; x < s.w; x += gap) {
        var dx = x - s.x, dy = y - s.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d < R) { lit.push(x, y, dx, dy, d); continue; }
        ctx.moveTo(x + 1.1, y);
        ctx.arc(x, y, 1.1, 0, 6.2832);
      }
    }
    ctx.fill();
    for (var i = 0; i < lit.length; i += 5) {
      var k = 1 - lit[i + 4] / R, push = k * k * 26 / (lit[i + 4] || 1);
      ctx.fillStyle = 'rgba(' + LIME + ',' + (0.2 + 0.8 * k) + ')';
      ctx.beginPath();
      ctx.arc(lit[i] + lit[i + 2] * push, lit[i + 1] + lit[i + 3] * push, 1.1 + 1.6 * k, 0, 6.2832);
      ctx.fill();
    }
    h1.style.translate = ((s.x / s.w - 0.5) * -14).toFixed(1) + 'px ' + ((s.y / s.h - 0.5) * -10).toFixed(1) + 'px';
  });

  // IA : 34 agents reliés entre eux, attirés par le curseur ; les 3 agents techniques en vert
  field(document.querySelector('.s-ia'), function (ctx, s) {
    var R = 240, link = Math.max(130, Math.min(s.w, s.h) * 0.3), pts = [];
    s.nodes.forEach(function (n) {
      n.x += n.vx * s.dt; n.y += n.vy * s.dt;
      if (n.x < 0 || n.x > 1) n.vx *= -1;
      if (n.y < 0 || n.y > 1) n.vy *= -1;
      var x = n.x * s.w, y = n.y * s.h, dx = s.x - x, dy = s.y - y, d = Math.sqrt(dx * dx + dy * dy);
      var k = d < R ? 1 - d / R : 0;
      pts.push({ x: x + dx * k * 0.25, y: y + dy * k * 0.25, k: k, tech: n.tech });
    });
    ctx.lineWidth = 1;
    for (var i = 0; i < pts.length; i++) {
      for (var j = i + 1; j < pts.length; j++) {
        var dx = pts[i].x - pts[j].x, dy = pts[i].y - pts[j].y, d = Math.sqrt(dx * dx + dy * dy);
        if (d > link) continue;
        var glow = Math.max(pts[i].k, pts[j].k);
        ctx.strokeStyle = 'rgba(' + (glow > 0 ? LIME : GREY) + ',' + ((1 - d / link) * (0.2 + 0.6 * glow)) + ')';
        ctx.beginPath(); ctx.moveTo(pts[i].x, pts[i].y); ctx.lineTo(pts[j].x, pts[j].y); ctx.stroke();
      }
    }
    pts.forEach(function (p) {
      if (p.k > 0) {
        ctx.strokeStyle = 'rgba(' + LIME + ',' + (0.15 + 0.6 * p.k) + ')';
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(s.x, s.y); ctx.stroke();
      }
      ctx.fillStyle = p.tech ? 'rgba(' + LIME + ',.9)' : 'rgba(' + GREY + ',' + (0.5 + 0.5 * p.k) + ')';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.tech ? 4 : 2.6 + 1.4 * p.k, 0, 6.2832); ctx.fill();
    });
  }, function (s) {
    if (s.nodes) return; // positions relatives : elles survivent au redimensionnement
    s.nodes = [];
    for (var i = 0; i < 34; i++) {
      s.nodes.push({ x: Math.random(), y: Math.random(), vx: (Math.random() - 0.5) * 0.0006, vy: (Math.random() - 0.5) * 0.0006, tech: i < 3 });
    }
  });

  // Domaines : un champ de caractères révélé et brouillé autour du curseur
  field(document.querySelector('.s-dns'), function (ctx, s) {
    var R = 190, cw = s.cw, ch = s.ch;
    ctx.font = '500 14px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var c0 = Math.max(0, Math.floor((s.x - R) / cw)), c1 = Math.min(s.cols - 1, Math.ceil((s.x + R) / cw));
    var r0 = Math.max(0, Math.floor((s.y - R) / ch)), r1 = Math.min(s.rows - 1, Math.ceil((s.y + R) / ch));
    for (var r = r0; r <= r1; r++) {
      for (var c = c0; c <= c1; c++) {
        var x = c * cw + cw / 2, y = r * ch + ch / 2, dx = x - s.x, dy = y - s.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d > R) continue;
        var k = 1 - d / R, idx = r * s.cols + c;
        if (Math.random() < 0.004 + 0.05 * k) s.chars[idx] = Math.random() * GLYPHS.length | 0;
        ctx.fillStyle = 'rgba(' + LIME + ',' + (k * k * 0.5).toFixed(3) + ')';
        ctx.fillText(GLYPHS[s.chars[idx]], x, y);
      }
    }
  }, function (s) {
    s.cw = 15; s.ch = 24;
    s.cols = Math.ceil(s.w / s.cw); s.rows = Math.ceil(s.h / s.ch);
    s.chars = [];
    for (var i = 0; i < s.cols * s.rows; i++) s.chars.push(Math.random() * GLYPHS.length | 0);
  });
})();
