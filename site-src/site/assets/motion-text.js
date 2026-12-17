/* Avero Technologies: soft text + section-transition motion layer.
   Loads after main.js. Additive only: anything main.js already animates ([data-reveal], [data-split],
   .fact, .foot__word, pinned sections, .pcard stack) is left alone.
   Rules: transform / opacity / clip-path only; geometry comes from ScrollTrigger's cached start/end
   (no per-frame layout reads); only content the visitor has not seen yet is hidden; nothing is hidden
   unless this script runs (hidden states live under html.mtx). */
(function () {
  'use strict';
  var d = document, w = window, html = d.documentElement;
  var G = w.gsap, ST = w.ScrollTrigger, SPLIT = w.SplitText;
  var q = new URLSearchParams(location.search);
  var reduced = w.matchMedia('(prefers-reduced-motion: reduce)').matches || q.get('rm') === '1';
  if (!G || !ST || reduced || q.get('shot') || q.get('mt') === '0') return;
  G.registerPlugin(ST); if (SPLIT) G.registerPlugin(SPLIT);
  html.classList.add('mtx');

  var $$ = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
  var log = w.AVERO_LOG || function () {};
  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var outCubic = function (t) { t = 1 - t; return 1 - t * t * t; };
  var inOutSine = function (t) { return 0.5 - Math.cos(Math.PI * t) / 2; };
  var small = w.innerWidth <= 767;
  var vh = w.innerHeight;

  // Pinned scenes and the sticky card stack own their own motion: never touch them.
  var PINNED = '#hero, #practices, .strata, #how, .how, #outcomes, .oseq, #index, .pstack, .pcard';
  var OWNED = '[data-reveal], [data-split], .fact, .foot__word';
  var isPinned = function (el) { return !!el.closest(PINNED); };
  var isOwned = function (el) { return !!el.closest(OWNED); };

  /* ---------- one read pass: which candidates start below the fold ---------- */
  var HEAD_SEL = '.h1:not([data-split]), .h2:not([data-split]), .display:not([data-split]), .hub-cat__head h2, .prose h2, .blk__label > h2, .incident h2';
  var main = d.getElementById('main') || d.querySelector('main');
  if (!main) return;
  var heads = $$(HEAD_SEL, main).filter(function (el) { return !isPinned(el) && !isOwned(el) && !el.closest('.phero, .art-hero, .solrow, .ins__feat'); });
  var brows = $$('.eyebrow', main).filter(function (el) { return !el.closest('#hero, .phero, .art-hero') && !isOwned(el) && !el.querySelector('canvas, img'); });
  var rows = $$('.srow, .solrow, .prow2, .irow', main).filter(function (el) { return !isOwned(el) && !isPinned(el); });
  // offscreen below the fold and actually rendered (display:none content is never hidden by us)
  var below = function (list) { return list.filter(function (el) { var r = el.getBoundingClientRect(); return r.top > vh * 0.98 && (r.width > 0 || r.height > 0); }); };
  heads = below(heads); brows = below(brows);
  var rowsLater = below(rows.filter(function (el) { return !el.hidden; }));

  /* ---------- 1. section headings: soft line-mask rise ---------- */
  if (SPLIT && heads.length) {
    heads.forEach(function (el) { el.classList.add('mt-pre'); });
    var release = function (el) { el.classList.add('mt-split'); };
    var doHeads = function () {
      heads.forEach(function (el) {
        try {
          SPLIT.create(el, {
            type: 'lines', mask: 'lines', linesClass: 'split-line', autoSplit: true,
            onSplit: function (self) {
              release(el);
              return G.from(self.lines, { yPercent: 100, opacity: 0, duration: 0.9, stagger: 0.07, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
            }
          });
        } catch (e) { release(el); log('mt split ' + e.message); }
      });
    };
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(doHeads); else doHeads();
    setTimeout(function () { heads.forEach(release); }, 3500);
  }

  /* ---------- 2. mission paragraph: scrubbed word brightening (only if main.js has none) ---------- */
  var man = d.querySelector('#who .manifesto__text') || d.querySelector('#who p.lede, #who .h4');
  if (man && !man.querySelector('.w') && !isOwned(man)) {
    var mw = [];
    $$('*', man).concat([man]).forEach(function (n) {
      Array.prototype.slice.call(n.childNodes).forEach(function (t) {
        if (t.nodeType !== 3 || !t.nodeValue.trim()) return;
        var frag = d.createDocumentFragment();
        t.nodeValue.split(/(\s+)/).forEach(function (tok) {
          if (!tok) return;
          if (/^\s+$/.test(tok)) { frag.appendChild(d.createTextNode(tok)); return; }
          var s = d.createElement('span'); s.className = 'mt-word'; s.textContent = tok; frag.appendChild(s); mw.push(s);
        });
        n.replaceChild(frag, t);
      });
    });
    G.fromTo(mw, { opacity: 0.25 }, { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: man, start: 'top 80%', end: 'bottom 45%', scrub: true } });
  }

  /* ---------- 5. eyebrows: characters fade in while their spacing settles (transform only) ---------- */
  var splitChars = function (el) {
    var chars = [], walk = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (t) {
        if (t.nodeType === 1) { if (!t.classList.contains('dotsig')) walk(t); return; }
        if (t.nodeType !== 3 || !t.nodeValue.trim()) return;
        // one inline run per text node, so a flex parent still sees a single item
        var run = d.createElement('span'); run.className = 'mt-run';
        t.nodeValue.split(/(\s+)/).forEach(function (tok) {
          if (!tok) return;
          if (/^\s+$/.test(tok)) { run.appendChild(d.createTextNode(tok)); return; }
          var wd = d.createElement('span'); wd.className = 'mt-wd';
          for (var i = 0; i < tok.length; i++) { var c = d.createElement('span'); c.className = 'mt-c'; c.textContent = tok[i]; wd.appendChild(c); chars.push(c); }
          run.appendChild(wd);
        });
        node.replaceChild(run, t);
      });
    };
    walk(el);
    return chars;
  };
  brows.forEach(function (el) {
    var orig = el.innerHTML, chars = splitChars(el);
    if (!chars.length) { el.innerHTML = orig; return; }
    el.__mt = { orig: orig, chars: chars };
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    G.set(chars, { opacity: 0, x: function (i) { return Math.min(i, 28) * (small ? 1.1 : 1.6); } });
  });
  var playBrow = function (el) {
    var m = el.__mt; if (!m || m.done) return; m.done = 1;
    G.to(m.chars, {
      opacity: 1, x: 0, duration: 0.6, ease: 'expo.out', stagger: { amount: Math.min(0.24, m.chars.length * 0.012) },
      onComplete: function () { el.innerHTML = m.orig; el.removeAttribute('aria-label'); el.__mt = null; }
    });
  };
  if (brows.length) ST.batch(brows, { start: 'top 88%', once: true, onEnter: function (b) { b.forEach(playBrow); } });

  /* ---------- 6. long lists: batched soft rise (CSS transitions; hover transforms restored after) ---------- */
  if (rowsLater.length) {
    rowsLater.forEach(function (el) { el.classList.add('mt-row'); });
    ST.batch(rowsLater, {
      start: 'top 94%', once: true, interval: 0.08, batchMax: 12,
      onEnter: function (b) {
        b.forEach(function (el, i) { el.style.setProperty('--mt-d', Math.min(i * 60, 360) + 'ms'); el.classList.add('mt-in'); });
        setTimeout(function () { b.forEach(function (el) { el.classList.remove('mt-row', 'mt-in'); el.style.removeProperty('--mt-d'); }); }, 1500);
      }
    });
  }

  /* ---------- 4. inner hero art: gentle parallax (entrance is pure CSS, so it starts with first paint) ---------- */
  var pArt = d.querySelector('.phero > .phero__art');
  if (pArt) {
    var lastA = '';
    ST.create({ trigger: pArt.parentNode, start: 'top top', end: 'bottom top', onUpdate: function (s) {
      var h = s.end - s.start, v = (s.progress * h * 0.06).toFixed(1);
      if (v !== lastA) { lastA = v; pArt.style.translate = '0 ' + v + 'px'; }
    } });
  }
  var bImg = d.querySelector('.art-banner > .art-img');
  if (bImg) {
    // drift starts from wherever the banner sits at load, so it never jumps when this script arrives
    var bTop = Math.max(0, Math.min(vh, bImg.parentNode.getBoundingClientRect().top)), lastB = '';
    ST.create({ trigger: bImg.parentNode, start: 'top ' + Math.round(bTop) + 'px', end: 'bottom top', onUpdate: function (s) {
      var v = (s.progress * (s.end - s.start - bTop) * 0.055).toFixed(1);
      if (v !== lastB) { lastB = v; bImg.style.translate = '0 ' + v + 'px'; }
    } });
  }

  /* ---------- 3. section to section: depth drift + light/dark edge wipe ----------
     Drift: the section's .wrap content rises in as the section enters and lags slightly as it leaves.
     Wipe: a light section next to a dark one opens from a rounded, inset card. The rounded "hole" is a
     composited layer with a dark box-shadow that is only scaled (transform), never re-clipped, so the
     wipe costs no repaint per frame; it lives in a viewport-tall strip at the section's top or bottom. */
  var blocks = Array.prototype.slice.call(main.children).filter(function (el) { return el.tagName === 'SECTION' || el.classList.contains('art-banner'); });
  var foot = d.querySelector('body > footer'); if (foot) blocks.push(foot);
  var info = blocks.map(function (el) {
    var cs = getComputedStyle(el), m = cs.backgroundColor.match(/[\d.]+/g), r = el.getBoundingClientRect();
    var L = !m || (m.length > 3 && +m[3] < 0.5) ? -1 : (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255;
    return { el: el, bg: cs.backgroundColor, theme: L < 0 ? '' : L > 0.5 ? 'light' : 'dark', pos: cs.position, pb: parseFloat(cs.paddingBottom) || 0, seen: r.top < vh && r.bottom > 0,
      off: el.tagName === 'FOOTER' || el.classList.contains('art-banner') || el.matches(PINNED) || !!el.querySelector('.pcard, .toc, .side-cta, .strata__pin, .how__pin, .oseq__pin') };
  });
  var A_IN = small ? 26 : 52, EDGE = small ? 10 : Math.min(44, Math.round(w.innerWidth * 0.028)), RAD = small ? 16 : 28;
  var makeEdge = function (sec, where, color) {
    var box = d.createElement('div'); box.className = 'mt-wipe mt-wipe--' + where; box.setAttribute('aria-hidden', 'true');
    var hole = d.createElement('i');
    hole.style.cssText = 'left:' + -RAD + 'px;right:' + -RAD + 'px;border-radius:' + (where === 'top' ? RAD + 'px ' + RAD + 'px 0 0' : '0 0 ' + RAD + 'px ' + RAD + 'px') + ';box-shadow:0 0 0 ' + (EDGE + RAD + 4) + 'px ' + color;
    box.appendChild(hole); sec.insertBefore(box, sec.firstChild);
    return { box: box, hole: hole, last: '' };
  };
  var setEdge = function (e, x, W) {
    // x = visible side inset in px; the hole spans W + 2R, so scale it until its edge sits x px inside
    var s = x <= 0.1 ? 1 : 1 - 2 * (x + RAD) / (W + 2 * RAD), t = s >= 1 ? 'hide' : 'scaleX(' + s.toFixed(4) + ')';
    if (t === e.last) return;
    if (t === 'hide') e.box.style.visibility = 'hidden';
    else { if (e.last === 'hide' || !e.last || e.last === '__') e.box.style.visibility = ''; e.hole.style.transform = t; }
    e.last = t;
  };
  var live = [];
  info.forEach(function (b, i) {
    if (b.off) return;
    var prev = info[i - 1], next = info[i + 1];
    var wraps = $$(':scope > .wrap', b.el);
    var drift = wraps.length > 0;
    var aOut = Math.min(small ? 22 : 44, b.pb * 0.5);
    var eIn = null, eOut = null;
    if (b.theme === 'light' && prev && prev.theme === 'dark') eIn = makeEdge(b.el, 'top', prev.bg);
    if (b.theme === 'light' && next && next.theme === 'dark') eOut = makeEdge(b.el, 'bot', next.bg);
    if ((eIn || eOut) && b.pos === 'static') b.el.style.position = 'relative';
    if (!drift && !eIn && !eOut) return;
    var W = b.el.clientWidth;
    var armedIn = !b.seen; // content already on screen at load never jumps
    var lastT = '';
    var apply = function (s) {
      var h = s.end - s.start - vh, local = Math.max(0, Math.min(s.end - s.start, s.scroll() - s.start));
      var topY = vh - local, botY = topY + h;
      if (!armedIn && topY > vh) armedIn = true;
      if (drift) {
        var y = (armedIn ? A_IN * (1 - outCubic(clamp((vh - topY) / (vh * 0.75)))) : 0) + aOut * inOutSine(clamp((vh - botY) / vh));
        var t = y < 0.05 ? '' : 'translate3d(0,' + y.toFixed(1) + 'px,0)';
        if (t !== lastT) { lastT = t; for (var j = 0; j < wraps.length; j++) wraps[j].style.transform = t; }
      }
      if (eIn) setEdge(eIn, EDGE * (1 - outCubic(clamp((vh - topY) / (vh * 0.65)))), W);
      if (eOut) setEdge(eOut, EDGE * inOutSine(clamp((vh - botY) / (vh * 0.65))), W);
    };
    var st = ST.create({
      trigger: b.el, start: 'top bottom', end: 'bottom top',
      onUpdate: apply,
      onToggle: function (s) { for (var j = 0; j < wraps.length; j++) wraps[j].classList.toggle('mt-live', s.isActive); }
    });
    live.push({ wraps: wraps, st: st, apply: apply, measure: function () { W = b.el.clientWidth; if (eIn) eIn.last = '__'; if (eOut) eOut.last = '__'; }, reset: function () { lastT = '__'; } });
    apply(st);
  });
  // other triggers measure while every drift is at rest, so their start/end never include our offsets
  ST.addEventListener('refreshInit', function () {
    live.forEach(function (o) { o.wraps.forEach(function (x) { x.style.transform = ''; }); o.reset(); });
  });
  ST.addEventListener('refresh', function () { live.forEach(function (o) { o.measure(); o.apply(o.st); }); });

  if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { ST.refresh(); });
})();
