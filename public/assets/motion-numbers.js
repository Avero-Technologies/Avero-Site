/* Avero Technologies: number + data motion (rolling digits). Classic script, loads after main.js.
   Progressive enhancement only:
   - Builds nothing when JS fails, when IntersectionObserver is missing, in reduced motion or ?shot mode,
     or when motion-numbers.css did not load. In all those cases the original text stays as it is.
   - The real number stays in the DOM as text (transparent fill), so width, copy/paste, find-in-page and
     screen readers all keep the true value. Rolling digits are an aria-hidden overlay on top of it.
   - Motion is CSS transitions on transform only (compositor), no per-frame JS, no layout reads.
   - Every effect runs once per element. The ledger counter follows main.js through a MutationObserver. */
(function () {
  'use strict';
  var d = document, w = window, html = d.documentElement;
  if (w.AVERO_MN || !d.querySelector || !('classList' in html)) return;
  w.AVERO_MN = 1;

  var q = null; try { q = new URLSearchParams(location.search); } catch (e) {}
  var reduced = (w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches) || (q && q.get('rm') === '1');
  if (reduced || (q && q.get('shot')) || w.AVERO_SHOT || !('IntersectionObserver' in w)) return;
  // CSS guard: one style read at start-up (no layout). Without the stylesheet the overlay would show in flow.
  try { if (getComputedStyle(html).getPropertyValue('--mn-ok').trim() !== '1') return; } catch (e) { return; }

  var $$ = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
  var NB = ' ';
  var raf = w.requestAnimationFrame ? function (f) { w.requestAnimationFrame(f); } : function (f) { setTimeout(f, 16); };

  /* ---------- builders ---------- */
  function el(tag, cls, txt) { var e = d.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

  // A column: invisible sizer digit (gives exact width/height/baseline) + absolutely positioned strip of cells.
  function column(finalDigit, cells) {
    var k = el('span', 'mn-k');
    k.appendChild(el('span', 'mn-z', finalDigit));
    var s = el('span', 'mn-s');
    for (var i = 0; i < cells.length; i++) s.appendChild(el('span', null, cells[i]));
    k.appendChild(s);
    s.__n = cells.length;
    return { k: k, s: s };
  }
  function pos(s, idx) { return 'translate3d(0,' + (-(idx * 100) / s.__n).toFixed(4) + '%,0)'; }

  // cells for a one-shot roll-in: blank, then 0..digit (years and multi-digit numbers never pass through
  // other plausible values per column); the units column of a short number spins one extra loop.
  function rollCells(digit, extraLoop) {
    var c = [NB], v = +digit, i;
    if (extraLoop) for (i = 0; i < 10; i++) c.push(String(i));
    for (i = 0; i <= v; i++) c.push(String(i));
    return c;
  }

  // Wrap a number string into: <span.mn>REAL<span.mn-o aria-hidden>cols</span></span>
  function makeRoll(str, opts) {
    var host = el('span', 'mn' + (opts.cls ? ' ' + opts.cls : ''));
    host.appendChild(d.createTextNode(str));
    var o = el('span', 'mn-o'); o.setAttribute('aria-hidden', 'true');
    var strips = [];
    for (var i = 0; i < str.length; i++) {
      var extra = opts.loop && i === str.length - 1;
      var col = column(str[i], rollCells(str[i], extra));
      col.s.style.transform = pos(col.s, 0);
      o.appendChild(col.k); strips.push(col.s);
    }
    host.appendChild(o);
    host.__strips = strips;
    return host;
  }

  function play(host, delay, colStagger) {
    if (!host || host.__played) return; host.__played = 1;
    var strips = host.__strips || [];
    raf(function () {
      strips.forEach(function (s, i) {
        s.style.transitionDelay = Math.round(delay + i * colStagger) + 'ms';
        s.classList.add('mn-run');
        s.addEventListener('transitionend', function done(e) { if (e.target !== s) return; s.removeEventListener('transitionend', done); s.classList.remove('mn-run'); s.style.transitionDelay = ''; });
        s.style.transform = pos(s, s.__n - 1);
      });
      if (host.__rule) host.__rule.classList.add('is-on');
    });
  }

  // one IntersectionObserver for every one-shot element; entries in the same batch get a small stagger

  var io = new IntersectionObserver(function (es) {
    var batch = 0;
    es.forEach(function (en) {
      var t = en.target, list = t.__mnHosts || [];
      if (!en.isIntersecting) {
        // already scrolled past (reload mid-page, anchor jump): settle instantly so nothing is left blank above
        if (en.boundingClientRect.bottom <= 0 && en.boundingClientRect.height > 0) {
          io.unobserve(t);
          list.forEach(function (h) { (h.__strips || []).forEach(function (s) { s.classList.add('mn-now'); }); if (h.__rule) h.__rule.classList.add('mn-now'); play(h, 0, 0); });
        }
        return;
      }
      io.unobserve(t);
      var base = batch * (t.__mnBatch || 110); batch++;
      list.forEach(function (h, j) { play(h, base + j * (t.__mnEach || 90), t.__mnCol || 60); });

    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0 });
  function watch(target, hosts, o) {
    if (!hosts.length) return;
    target.__mnHosts = hosts; o = o || {};
    target.__mnBatch = o.batch; target.__mnEach = o.each; target.__mnCol = o.col;
    io.observe(target);
  }

  /* ---------- 1. facts strip: odometer ---------- */
  $$('#facts .fact__v, .facts .fact__v').forEach(function (v) {
    if (v.__mnDone) return; v.__mnDone = 1;
    if (v.__c) return;           // main.js count-up already started: leave it alone
    v.__c = 1;                   // claim it so main.js count() never rewrites the text
    v.setAttribute('data-static', '');
    var txt = (v.textContent || '').trim();
    var val = v.getAttribute('data-count') || txt;
    if (!/^\d{1,6}$/.test(val) || txt !== val) return;
    var isYear = +val >= 1900 && val.length === 4;
    var host = makeRoll(val, { cls: 'mn--fact', loop: !isYear && val.length < 3 });
    v.textContent = '';
    v.appendChild(host);
    var rule = el('span', 'mn-u'); rule.setAttribute('aria-hidden', 'true');
    host.appendChild(rule); host.__rule = rule;
    watch(v, [host], { batch: 120, col: 70 });
  });

  /* ---------- 2. findings ledger: live rolling counter ---------- */
  var oseq = d.querySelector('.oseq');
  if (oseq && oseq.classList.contains('is-live')) {
    $$('.ledger__count .ledger__open, .ledger__count .ledger__done', oseq).forEach(function (b) {
      if (b.__mn) return; b.__mn = 1;
      var wrap = el('span', 'mn mn--ledger');
      b.parentNode.insertBefore(wrap, b); wrap.appendChild(b);
      var o = el('b', 'mn-o'); o.setAttribute('aria-hidden', 'true'); wrap.appendChild(o);
      var strips = [], cur = '';
      var digits = []; for (var i = 0; i < 10; i++) digits.push(String(i));
      var render = function (val, animate) {
        if (val === cur) return;
        if (!/^\d{1,4}$/.test(val)) { wrap.classList.add('mn-off'); cur = val; return; }
        wrap.classList.remove('mn-off');
        if (val.length !== strips.length) {
          o.textContent = ''; strips = [];
          for (var j = 0; j < val.length; j++) { var c = column(val[j], digits); c.s.classList.add('mn-now'); c.s.style.transform = pos(c.s, +val[j]); o.appendChild(c.k); strips.push(c.s); }
          raf(function () { raf(function () { strips.forEach(function (s) { s.classList.remove('mn-now'); }); }); });
          cur = val; return;
        }
        strips.forEach(function (s, j) {
          var z = s.parentNode.firstChild; if (z.textContent !== val[j]) z.textContent = val[j];
          if (animate) { s.classList.add('mn-run'); clearTimeout(s.__t); s.__t = setTimeout(function () { s.classList.remove('mn-run'); }, 900); }
          s.style.transform = pos(s, +val[j]);
        });
        cur = val;
      };
      render((b.textContent || '').trim(), false);
      if ('MutationObserver' in w) new MutationObserver(function () { render((b.textContent || '').trim(), true); }).observe(b, { childList: true, characterData: true, subtree: true });
    });
  }

  /* ---------- 3 + 4. numbers inside text: practice counts, durations, service counts ---------- */
  // only numbers that are followed by a unit (or "N to M unit"), so labels like "01 /", years in titles
  // or standards like 27001:2022 are never touched.
  var RX = /\b\d{1,3}(?= (?:to \d{1,3} )?(?:weeks?|services|practices|phases|frameworks|engineers|clouds|days|months)\b)/g;
  function wrapText(root, re, opts) {
    var hosts = [];
    var tw = d.createTreeWalker(root, 4 /* SHOW_TEXT */, null), nodes = [], n;
    while ((n = tw.nextNode())) nodes.push(n);
    nodes.forEach(function (t) {
      var s = t.nodeValue; if (!s || !/\d/.test(s)) return;
      if (t.parentNode.closest && t.parentNode.closest('.mn, [data-split], svg, script, style')) return;
      re.lastIndex = 0;
      var m, last = 0, frag = null;
      while ((m = re.exec(s))) {
        if (!frag) frag = el('span', 'mn-t');
        if (m.index > last) frag.appendChild(d.createTextNode(s.slice(last, m.index)));
        var h = makeRoll(m[0], opts || {}); frag.appendChild(h); hosts.push(h);
        last = m.index + m[0].length;
      }
      if (!frag) return;
      if (last < s.length) frag.appendChild(d.createTextNode(s.slice(last)));
      // one inline span replaces the one text node: flex containers keep the same item count
      t.parentNode.replaceChild(frag, t);
    });
    return hosts;
  }

  // 4. strata practice counts (pure numbers, rendered in <i>)
  var slist = d.querySelector('.strata__list');
  if (slist) {
    var sh = [];
    $$('li > i', slist).forEach(function (i) { if (/^\s*\d{1,3}\s*$/.test(i.textContent)) sh = sh.concat(wrapText(i, /\d{1,3}/g, { cls: 'mn--count', loop: true })); });
    watch(slist, sh, { each: 85, col: 50 });
  }

  // 3. inner pages + home practice cards
  var main = d.querySelector('main') || d.body;
  var SEL = '.phero__meta b, .dur, .hub-cat__head .right, .mono.right, small.mono, p.eyebrow, .pcard__count';
  $$(SEL, main).forEach(function (e) {
    if (e.__mnDone || e.closest('.nav, .mnav, .mega, header, footer, [data-split]')) return;
    e.__mnDone = 1;
    var hs = wrapText(e, RX, { cls: 'mn--inline' });
    watch(e, hs, { batch: 70, each: 110, col: 45 });
  });
})();
