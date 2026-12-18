/* Avero Technologies v3: interaction + motion layer. Classic script (file:// safe). */
(function () {
  'use strict';
  var d = document, w = window, html = d.documentElement;
  var $ = function (s, r) { return (r || d).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
  var q = new URLSearchParams(location.search);
  var SHOT = q.get('shot');
  w.AVERO_MAIN = 1;
  var late = !html.classList.contains('js'); // loaded after the head failsafe already showed everything
  var reduced = w.matchMedia('(prefers-reduced-motion: reduce)').matches || q.get('rm') === '1' || late;
  var touch = w.matchMedia('(hover: none), (pointer: coarse)').matches;
  var G = w.gsap, ST = w.ScrollTrigger, SPLIT = w.SplitText;
  var hasGsap = !!(G && ST);
  var desktop = function () { return w.innerWidth > 900; };
  if (reduced) html.classList.add('reduce');
  if (!hasGsap) html.classList.add('no-gsap');
  if (SHOT) { html.classList.add('shot'); w.AVERO_SHOT = true; }
  var log = w.AVERO_LOG || function () {};

  if (hasGsap) { G.registerPlugin(ST); if (SPLIT) G.registerPlugin(SPLIT); ST.config({ ignoreMobileResize: true, limitCallbacks: true }); }

  /* ---------------- smooth scroll ---------------- */
  var lenis = null;
  if (hasGsap && w.Lenis && !reduced && !touch && !SHOT && d.body.classList.contains('home')) {
    try {
      lenis = new w.Lenis({ lerp: 0.09, smoothWheel: true, syncTouch: false, wheelMultiplier: 1, autoRaf: false });
      lenis.on('scroll', ST.update);
      G.ticker.add(function (t) { lenis.raf(t * 1000); });
      G.ticker.lagSmoothing(0);
    } catch (e) { lenis = null; log('lenis ' + e.message); }
  }
  w.AVERO_LENIS = lenis;

  /* ---------------- nav ---------------- */
  var nav = $('.nav');
  var lastY = w.scrollY, menuOpen = false;
  var navSolid = null, navHidden = false;
  function onScroll() {
    var y = w.scrollY;
    if (nav) {
      var solid = y > 80;
      if (solid !== navSolid) { navSolid = solid; nav.classList.toggle('is-solid', solid); }
      var hide = navHidden;
      if (!menuOpen && !nav.classList.contains('is-open-mega') && y > 240 && y > lastY + 2) hide = true;
      if (y < lastY - 2 || y <= 240) hide = false;
      if (hide !== navHidden) { navHidden = hide; nav.classList.toggle('is-hidden', hide); }
    }
    lastY = y;
  }
  w.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  if (nav) nav.addEventListener('focusin', function () { if (navHidden) { navHidden = false; nav.classList.remove('is-hidden'); } });

  // mega menus
  var megaBtns = $$('[data-mega]');
  var openMega = null, closeT = 0, hoverAt = 0;
  function setMega(id) {
    megaBtns.forEach(function (b) { b.setAttribute('aria-expanded', String(b.getAttribute('data-mega') === id)); });
    $$('.mega').forEach(function (m) { m.classList.toggle('is-open', m.id === id); });
    if (nav) nav.classList.toggle('is-open-mega', !!id);
    openMega = id;
  }
  megaBtns.forEach(function (b) {
    var id = b.getAttribute('data-mega');
    b.addEventListener('click', function (e) {
      e.stopPropagation(); clearTimeout(closeT);
      // a click right after hover-open keeps it open; otherwise click toggles
      if (openMega === id && Date.now() - hoverAt > 450) setMega(null); else setMega(id);
    });
    b.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setMega(id); var f = d.querySelector('#' + id + ' a'); if (f) f.focus(); }
      if (e.key === 'Tab' && openMega === id) {
        if (e.shiftKey) setMega(null);
        else { var first = d.querySelector('#' + id + ' a'); if (first) { e.preventDefault(); first.focus(); } }
      }
    });
    if (!touch) {
      b.addEventListener('mouseenter', function () { clearTimeout(closeT); if (openMega !== id) hoverAt = Date.now(); setMega(id); });
      b.addEventListener('mouseleave', function () { closeT = setTimeout(function () { setMega(null); }, 220); });
    }
  });
  $$('.mega').forEach(function (m) {
    m.addEventListener('mouseenter', function () { clearTimeout(closeT); });
    m.addEventListener('mouseleave', function () { closeT = setTimeout(function () { setMega(null); }, 220); });
  });
  d.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (openMega) { var btn = d.querySelector('[data-mega="' + openMega + '"]'); setMega(null); if (btn) btn.focus(); }
      if (menuOpen) toggleMenu(false, true);
    }
  });
  $$('.mega').forEach(function (m) {
    m.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var links = $$('a', m), btn = d.querySelector('[data-mega="' + m.id + '"]');
      if (!btn || !links.length) return;
      if (e.shiftKey && d.activeElement === links[0]) { e.preventDefault(); btn.focus(); }
      else if (!e.shiftKey && d.activeElement === links[links.length - 1]) {
        var li = btn.closest('li'), nx = li && li.nextElementSibling, nxt = nx ? nx.querySelector('a, button') : $('.nav__cta a');
        e.preventDefault(); setMega(null); if (nxt) nxt.focus();
      }
    });
  });
  $$('.mega').forEach(function (m) { m.addEventListener('focusout', function (e) { if (!m.contains(e.relatedTarget) && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('[data-mega]'))) setMega(null); }); });
  d.addEventListener('click', function (e) { if (openMega && !e.target.closest('.nav')) setMega(null); });

  // mobile menu
  var burger = $('.burger'), mnav = $('#mnav');
  function toggleMenu(on, refocus) {
    var was = menuOpen;
    menuOpen = on == null ? !menuOpen : on;
    html.classList.toggle('menu-open', menuOpen);
    if (burger) { burger.setAttribute('aria-expanded', String(menuOpen)); burger.setAttribute('aria-label', menuOpen ? 'Close menu' : 'Menu'); }
    if (was && !menuOpen && refocus && burger) burger.focus();
    if (lenis) { menuOpen ? lenis.stop() : lenis.start(); }
  }
  if (burger) burger.addEventListener('click', function () { toggleMenu(); });
  if (mnav) mnav.addEventListener('click', function (e) { if (e.target.closest('a')) toggleMenu(false); });
  d.addEventListener('keydown', function (e) {
    if (!menuOpen || e.key !== 'Tab' || !burger || !mnav) return;
    var items = [burger].concat($$('a, summary', mnav).filter(function (x) { return x.getClientRects().length; }));
    var i = items.indexOf(d.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); items[items.length - 1].focus(); }
    else if (!e.shiftKey && (i === -1 || i === items.length - 1)) { e.preventDefault(); items[0].focus(); }
  });
  w.addEventListener('resize', function () { if (menuOpen && w.innerWidth > 1100) toggleMenu(false); });

  /* ---------------- page transitions ---------------- */
  var wipeOut = $('.wipe-out');
  if (wipeOut && !reduced && !SHOT) {
    d.addEventListener('click', function (e) {
      var a = e.target.closest('a');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      var href = a.getAttribute('href') || '';
      if (a.target === '_blank' || /^(mailto:|tel:|https?:|#)/.test(href) || a.hasAttribute('download')) return;
      if (href.split('#')[0] === '') return;
      var u = new URL(a.href, location.href);
      if (u.origin !== location.origin || !/(\.html|\/)$/.test(u.pathname)) return;
      if (u.pathname === location.pathname && u.search === location.search) { setMega(null); if (menuOpen) toggleMenu(false); return; }
      e.preventDefault();
      wipeOut.classList.add('on');
      setTimeout(function () { location.href = a.href; }, 480);
    });
    w.addEventListener('pageshow', function (e) { if (e.persisted) wipeOut.classList.remove('on'); });
  }
  // warm the cache for the page a visitor is about to open (same origin, html only, once per URL)
  var pf = {};
  if (!touch && 'relList' in d.createElement('link')) d.addEventListener('mouseover', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    var u = a.href.split('#')[0]; if (pf[u] || a.origin !== location.origin || !/\.html$/.test(a.pathname) || u === location.href.split('#')[0]) return;
    pf[u] = 1; var l = d.createElement('link'); l.rel = 'prefetch'; l.href = u; d.head.appendChild(l);
  }, { passive: true });

  /* ---------------- reveal on enter ---------------- */
  var revealEls = $$('[data-reveal], .glyph.draw, .fact, .foot__word');
  if (SHOT || !('IntersectionObserver' in w)) revealEls.forEach(function (el) { el.classList.add('is-in'); });
  var io = null;
  if (!(SHOT || !('IntersectionObserver' in w))) {
    io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); if (en.target.hasAttribute('data-count')) count(en.target); $$('[data-count]', en.target).forEach(count); } });
    }, { rootMargin: '0px 0px 12% 0px', threshold: 0 });
    revealEls.forEach(function (el) { io.observe(el); });
    // keyboard focus never lands on something still faded out: reveal it at once
    d.addEventListener('focusin', function (e) {
      var r = e.target.closest && e.target.closest('[data-reveal]:not(.is-in)');
      if (r) { r.classList.add('is-in'); io.unobserve(r); $$('[data-count]', r).forEach(count); }
    });
  }
  function count(el) {
    if (el.__c) return; el.__c = 1;
    var target = parseFloat(el.getAttribute('data-count')); if (isNaN(target) || reduced || target >= 1900 || el.hasAttribute('data-static')) return;
    var t0 = performance.now(), dur = 1200;
    (function step(now) {
      var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(2, -10 * k);
      el.textContent = String(Math.round(target * (k >= 1 ? 1 : e)));
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }

  // Safety net for late observers: one batched read pass, then one write pass; stops once everything is revealed.
  var sweepT = 0;
  var sweep = function (margin) {
    sweepT = 0;
    var todo = revealEls.filter(function (el) { return !el.classList.contains('is-in'); });
    if (!todo.length) { w.removeEventListener('scroll', sweepOn); return; }
    var vh = w.innerHeight, hit = todo.filter(function (el) { var r = el.getBoundingClientRect(); return r.top < vh * (margin || 1) && r.bottom > 0; });
    hit.forEach(function (el) { el.classList.add('is-in'); if (io) io.unobserve(el); $$('[data-count]', el).forEach(count); });
  };
  var sweepOn = function () { if (!sweepT) sweepT = setTimeout(sweep, 250); };
  w.addEventListener('load', function () { setTimeout(function () { sweep(1.1); }, 200); });
  w.addEventListener('scroll', sweepOn, { passive: true });

  /* ---------------- split headlines ---------------- */
  var splits = $$('[data-split]');
  if (hasGsap && SPLIT && !reduced && !SHOT) {
    var doSplit = function () {
      splits.forEach(function (el) {
        try {
          SPLIT.create(el, {
            type: 'lines', mask: 'lines', linesClass: 'split-line', autoSplit: true,
            onSplit: function (self) {
              el.classList.add('is-split');
              return G.from(self.lines, { yPercent: 110, duration: 0.8, stagger: 0.07, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 94%', once: true } });
            }
          });
        } catch (e) { el.classList.add('is-split'); log('split ' + e.message); }
      });
    };
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(doSplit); else doSplit();
    setTimeout(function () { splits.forEach(function (el) { el.classList.add('is-split'); }); }, 3500);
  } else splits.forEach(function (el) { el.classList.add('is-split'); });

  /* ---------------- accordions ---------------- */
  var accs = $$('details').filter(function (dt) { return dt.querySelector(':scope > .acc'); });
  if (accs.length) {
    html.classList.add('acc-anim');
    accs.forEach(function (dt) {
      var sum = $('summary', dt), acc = dt.querySelector(':scope > .acc'), tm = 0;
      if (dt.open) dt.classList.add('is-open');
      // opening is native (click, keyboard, find-in-page); the class then lets the height ease open
      dt.addEventListener('toggle', function () {
        if (dt.open && !dt.classList.contains('is-open')) { void acc.offsetHeight; requestAnimationFrame(function () { dt.classList.add('is-open'); }); }
        if (!dt.open) dt.classList.remove('is-open');
      });
      sum.addEventListener('click', function (e) {
        if (!dt.open) return;
        e.preventDefault(); clearTimeout(tm);
        if (!dt.classList.contains('is-open')) { dt.classList.add('is-open'); return; } // clicked again while closing
        dt.classList.remove('is-open');
        if (reduced) { dt.open = false; return; }
        tm = setTimeout(function () { if (!dt.classList.contains('is-open')) dt.open = false; }, 460);
      });
    });
  }

  /* ---------------- clocks ---------------- */
  var tzFmt = {};
  function tzParts(zone, date) {
    var f = tzFmt[zone] || (tzFmt[zone] = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit' }));
    var o = {}; f.formatToParts(date).forEach(function (p) { o[p.type] = p.value; }); return o;
  }
  function tzOffsetH(zone, date) {
    var p = tzParts(zone, date);
    var asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
    return (asUTC - Math.floor(date.getTime() / 1000) * 1000) / 3600000;
  }
  function hhmm(zone, date, sec) { var p = tzParts(zone, date); return p.hour + ':' + p.minute + (sec ? ':' + p.second : ''); }
  var clocks = $$('[data-clock]');
  var zonesEl = $('[data-zones]');
  function tick() {
    var now = new Date();
    clocks.forEach(function (c) { c.textContent = hhmm('Asia/Karachi', now, c.getAttribute('data-clock') === 'sec'); });
    if (zonesEl) {
      var isbOff = tzOffsetH('Asia/Karachi', now);
      var isbP = tzParts('Asia/Karachi', now), nowH = +isbP.hour + +isbP.minute / 60;
      $$('li[data-tz]', zonesEl).forEach(function (li) {
        var z = li.getAttribute('data-tz'), off = tzOffsetH(z, now) - isbOff;
        var s = ((9 - off) % 24 + 24) % 24, e = s + 8;
        var bar = $('.bar', li);
        if (!bar.__built) {
          bar.innerHTML = '<u style="left:' + (9 / 24 * 100) + '%;width:' + (9 / 24 * 100) + '%"></u>' +
            (e <= 24 ? '<i style="left:' + (s / 24 * 100) + '%;width:' + (8 / 24 * 100) + '%"></i>'
              : '<i style="left:' + (s / 24 * 100) + '%;width:' + ((24 - s) / 24 * 100) + '%"></i><i style="left:0;width:' + ((e - 24) / 24 * 100) + '%"></i>') + '<b></b>';
          bar.__built = 1;
        }
        $('b', bar).style.left = (nowH / 24 * 100) + '%';
        $('.t', li).textContent = hhmm(z, now);
      });
    }
  }
  if (clocks.length || zonesEl) { tick(); setInterval(tick, 1000); }

  /* ---------------- HERO ---------------- */
  var hero = $('#hero');
  var HS = (w.AVERO_HERO = w.AVERO_HERO || { p: 0 });
  if (hero) {
    var steps = $$('.hero__s', hero), soft = hasGsap && !reduced && desktop();
    var cur = 0;
    if (soft) {
      // GSAP owns step visibility: alt steps start hidden and offset; s0 visible
      steps.forEach(function (el) {
        var alt = el.classList.contains('hero__alt');
        G.set(el, alt ? { yPercent: -50, y: 18, autoAlpha: 0, filter: 'blur(6px)' } : { autoAlpha: 1 });
      });
    }
    var show = function (s) {
      if (s === cur) return; cur = s;
      hero.setAttribute('data-state', String(s));
      if (!soft) return;
      steps.forEach(function (el) {
        var k = +el.getAttribute('data-s');
        G.killTweensOf(el);
        if (k === s) {
          // incoming waits until the outgoing step is nearly gone, then a long soft rise and unblur
          G.fromTo(el, { autoAlpha: 0, y: 18, filter: 'blur(6px)' }, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.85, delay: 0.34, ease: 'expo.out', overwrite: true });
        } else if (parseFloat(G.getProperty(el, 'opacity')) > 0) {
          // outgoing: quick soft lift away (power2.out is about 98% gone when the incoming starts)
          G.to(el, { autoAlpha: 0, y: -14, filter: 'blur(6px)', duration: 0.4, ease: 'power2.out', overwrite: true });
        }
      });
    };
    var setState = function (p) { show(p < 0.3 ? 0 : p < 0.62 ? 1 : 2); };
    var statesEl = $('.hero__states', hero), par = { px: 0, py: 0, hp: 0 }, parLast = '';
    var parApply = function () {
      if (!statesEl || reduced || !desktop()) return;
      var t = 'translate3d(' + (par.px * -10).toFixed(1) + 'px,' + (par.py * -8 + par.hp * -28).toFixed(1) + 'px,0)';
      if (t !== parLast) { parLast = t; statesEl.style.transform = t; }
    };
    hero.setAttribute('data-state', '0');
    var heroIn = function () { hero.classList.add('is-in'); };
    if (SHOT) heroIn(); else if (d.fonts && d.fonts.ready) { d.fonts.ready.then(function () { setTimeout(heroIn, 80); }); setTimeout(heroIn, 1400); } else heroIn();
    if (hasGsap && desktop() && !reduced) {
      G.to(HS, { p: 1, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: '+=200%', pin: true, scrub: 0.8, anticipatePin: 1, onUpdate: function (self) { setState(self.progress); par.hp = self.progress; parApply(); } } });
    }
    // pointer parallax: copy drifts gently against the globe
    if (!reduced && !touch && desktop()) {
      var pr = 0;
      hero.addEventListener('pointermove', function (e) {
        if (pr) return; pr = requestAnimationFrame(function () { pr = 0;
          var r = hero.getBoundingClientRect();
          par.px = (e.clientX - r.left) / r.width * 2 - 1; par.py = (e.clientY - r.top) / r.height * 2 - 1; parApply();
        });
      });
      hero.addEventListener('pointerleave', function () { par.px = 0; par.py = 0; parApply(); });
    }
    // ambient glow only runs while the hero is on screen
    if ('IntersectionObserver' in w) new IntersectionObserver(function (es) { hero.classList.toggle('is-onscreen', es[0].isIntersecting); }).observe(hero);
  }

  /* ---------------- manifesto scrub ---------------- */
  var man = $('.manifesto__text');
  if (man && hasGsap && !reduced && !SHOT) {
    G.to($$('.w', man), { opacity: 1, stagger: 0.12, ease: 'none', scrollTrigger: { trigger: man, start: 'top 80%', end: 'bottom 40%', scrub: true } });
  } else if (man) $$('.w', man).forEach(function (x) { x.style.opacity = 1; });

  /* ---------------- strata (practices) ---------------- */
  var strata = $('.strata');
  if (strata) {
    var slabs = $$('.slab', strata), items = $$('.strata__list li', strata), dets = $$('.strata__d', strata);
    var n = slabs.length, H0 = +strata.getAttribute('data-h') || 0;
    var compact = 30, exploded = 84;
    var lastGap = -1, lastLbl = -1;
    var layout = function (gap, lbl) {
      gap = Math.round(gap * 10) / 10; lbl = Math.round(lbl * 100) / 100;
      if (gap === lastGap && lbl === lastLbl) return;
      lastGap = gap; lastLbl = lbl;
      slabs.forEach(function (s) {
        var i = +s.getAttribute('data-i');
        var y = H0 + (i - (n - 1) / 2) * gap;
        s.setAttribute('transform', 'translate(0 ' + y.toFixed(1) + ')');
        s.style.setProperty('--lbl', lbl.toFixed(2));
      });
    };
    var setActive = function (k) {
      slabs.forEach(function (s) { s.classList.toggle('on', +s.getAttribute('data-i') === k); });
      items.forEach(function (li, i) { li.classList.toggle('on', i === k); });
      dets.forEach(function (x, i) { x.classList.toggle('on', i === k); });
    };
    var sm = function (a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    var lastK = -2;
    var sp = function (p) {
      // softer separation: smoothstep in and out, no hard snaps
      var ee = sm(0, 0.14, p), cc = sm(0.86, 0.97, p);
      layout(compact + (exploded - compact) * ee * (1 - cc), ee * (1 - cc));
      var k = Math.min(n - 1, Math.floor(Math.max(0, (p - 0.12) / 0.74) * n));
      var kk = p >= 0.12 && p < 0.86 ? k : (p >= 0.86 ? -1 : 0);
      if (kk !== lastK) { setActive(kk); lastK = kk; }
      // dark to light: a bone gradient layer crossfades in (scrubbed); content dips out,
      // flips colour while invisible, then fades back in, so text never sits on mid grey
      strata.style.setProperty('--dawn', sm(0.84, 0.95, p).toFixed(3));
      var out = sm(0.84, 0.89, p), back = sm(0.91, 0.97, p);
      strata.style.setProperty('--cf', (p < 0.9 ? 1 - out : back).toFixed(3));
      strata.classList.toggle('is-dawn', p >= 0.9);
    };
    if (hasGsap && desktop() && !reduced && w.innerHeight >= 600) {
      var proxy = { p: 0 };
      G.to(proxy, { p: 1, ease: 'none', onUpdate: function () { sp(proxy.p); }, scrollTrigger: { trigger: $('.strata__pin', strata), start: 'top top', end: '+=240%', pin: true, scrub: 1, anticipatePin: 1 } });
      sp(0);
    } else { layout(exploded * 0.8, 1); setActive(0); }
  }

  /* ---------------- practices: stacking cards (sticky; card below eases back as the next covers it) ----------------
     Geometry is measured once (and on resize/refresh) with sticky switched off, so the per-frame update
     only reads scrollY and writes transform/opacity: no layout reads, no custom-property cascade into the SVG art. */
  var cards = $$('.pcard');
  // A sticky card taller than the space below its sticky top would be covered by the next card before its
  // lower part was ever on screen (small phones, short laptop windows). Such cards get a negative top so they
  // scroll fully into view and then hold by their bottom edge. Layout is read here only (load, resize, fonts).
  var fitCards = function () {
    cards.forEach(function (c) { c.style.top = ''; });
    var vh = w.innerHeight, tops = cards.map(function (c) { return parseFloat(getComputedStyle(c).top) || 0; }), hs = cards.map(function (c) { return c.offsetHeight; });
    cards.forEach(function (c, i) { if (hs[i] > vh - tops[i] - 12) c.style.top = Math.round(vh - hs[i] - 16) + 'px'; });
  };
  var onCardsResize = fitCards; // the stack below swaps in its full remeasure
  if (cards.length) {
    fitCards();
    w.addEventListener('resize', function () { clearTimeout(w.__fitRs); w.__fitRs = setTimeout(fitCards, 120); });
    w.addEventListener('load', fitCards);
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(fitCards);
    // late web fonts or wrapping can change card heights after load: refit when a card actually resizes
    if (w.ResizeObserver) {
      var fitT = 0, fitH = cards.map(function () { return -1; });
      var fitRO = new ResizeObserver(function (es) {
        var changed = false;
        es.forEach(function (e) { var i = cards.indexOf(e.target), hh = Math.round(e.contentRect.height); if (fitH[i] !== hh) { fitH[i] = hh; changed = true; } });
        if (changed && !fitT) fitT = requestAnimationFrame(function () { fitT = 0; onCardsResize(); });
      });
      cards.forEach(function (c) { fitRO.observe(c); });
    }
  }
  if (cards.length && !reduced) {
    var shades = cards.map(function (c) { return c.querySelector('.pcard__shade'); });
    var geo = [], lastP = cards.map(function () { return -1; }), cTick = 0;
    // offsets are cached relative to the stack container; its live top is the only per-frame read
    // (cheap: the loop writes only transform/opacity, so layout is never dirty when it reads)
    var stackEl = cards[0].parentNode;
    var measure = function () {
      fitCards();
      cards.forEach(function (c) { c.style.position = 'static'; }); // static: sticky top must not offset the measurement
      var base = stackEl.getBoundingClientRect().top;
      geo = cards.map(function (c) { var r = c.getBoundingClientRect(); return { off: r.top - base, h: c.offsetHeight, stick: parseFloat(getComputedStyle(c).top) || 0 }; });
      cards.forEach(function (c) { c.style.position = ''; });
    };
    var stackUpd = function () {
      cTick = 0;
      var base = stackEl.getBoundingClientRect().top;
      for (var i = 0; i < cards.length - 1; i++) {
        var a = geo[i], b = geo[i + 1];
        var aTop = Math.max(base + a.off, a.stick), bTop = Math.max(base + b.off, b.stick);
        var p = Math.min(1, Math.max(0, 1 - (bTop - aTop) / Math.max(1, a.h)));
        p = Math.round(p * 500) / 500;
        if (p === lastP[i]) continue;
        lastP[i] = p;
        cards[i].style.transform = p ? 'scale(' + (1 - p * 0.045).toFixed(4) + ')' : '';
        if (shades[i]) shades[i].style.opacity = (p * 0.5).toFixed(3);
      }
    };
    var stackOn = function () { if (!cTick) cTick = requestAnimationFrame(stackUpd); };
    var remeasure = function () { measure(); lastP = lastP.map(function () { return -1; }); stackUpd(); };
    onCardsResize = remeasure;
    remeasure();
    w.addEventListener('scroll', stackOn, { passive: true });
    w.addEventListener('resize', function () { clearTimeout(w.__stackRs); w.__stackRs = setTimeout(remeasure, 150); });
    w.addEventListener('load', remeasure);
    if (hasGsap) ST.addEventListener('refresh', remeasure);
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(remeasure);
  }

  /* ---------------- how we work: horizontal ---------------- */
  var how = $('.how');
  if (how && hasGsap && desktop() && !reduced) {
    var track = $('.how__track', how), barI = $('.how__bar i', how), panels = $$('.how__panel', how);
    var dist = function () { return Math.max(0, track.scrollWidth - w.innerWidth + 64); };
    // panels that start off screen wait, then fade and lift in as they slide into view
    var pLeft = [], waiting = 0;
    var cacheP = function () { var tl = track.getBoundingClientRect().left - (G.getProperty(track, 'x') || 0); pLeft = panels.map(function (pn) { return pn.getBoundingClientRect().left - tl; }); };
    cacheP();
    panels.forEach(function (pn, i) { if (pLeft[i] > w.innerWidth * 0.82) { pn.classList.add('is-wait'); waiting++; } });
    var updPanels = function () {
      if (!waiting) return;
      var x = G.getProperty(track, 'x') || 0, lim = w.innerWidth * 0.86;
      panels.forEach(function (pn, i) { if (pn.classList.contains('is-wait') && pLeft[i] + x < lim) { pn.classList.remove('is-wait'); waiting--; } });
    };
    ST.addEventListener('refreshInit', function () { G.set(track, { x: 0 }); });
    ST.addEventListener('refresh', cacheP);
    G.to(track, { x: function () { return -dist(); }, ease: 'none', scrollTrigger: { trigger: $('.how__pin', how), start: 'top top', end: function () { return '+=' + Math.round(dist() * 0.95); }, pin: true, scrub: 1, anticipatePin: 1, invalidateOnRefresh: true, onUpdate: function (self) { if (barI) barI.style.transform = 'scaleX(' + self.progress.toFixed(4) + ')'; updPanels(); } } });
  }

  /* ---------------- outcomes: from findings to proof (pinned ledger) ----------------
     One scrubbed progress value drives class toggles (state-guarded) and one transform per frame.
     No layout reads in the update; CSS transitions do the easing (transform/opacity only). */
  var oseq = $('.oseq');
  if (oseq) {
    var lrows = $$('.lrow', oseq), osts = $$('.oseq__st', oseq), odots = $$('.oseq__dots i', oseq);
    var ledger = $('.ledger', oseq), lprog = $('.ledger__prog i', oseq), nOpen = $('.ledger__open', oseq), nDone = $('.ledger__done', oseq);
    var oLive = hasGsap && desktop() && !reduced && w.innerHeight >= 600;
    if (oLive) {
      var lastFix = -1, lastSt = -1, lastLp = '';
      var setFix = function (k) {
        if (k === lastFix) return; lastFix = k;
        lrows.forEach(function (r, i) { var f = i < k; if (r.classList.contains('is-fixed') !== f) r.classList.toggle('is-fixed', f); });
        nOpen.textContent = String(lrows.length - k); nDone.textContent = String(k);
        ledger.classList.toggle('is-done', k === lrows.length);
      };
      var setSt = function (k) {
        if (k === lastSt) return; lastSt = k;
        osts.forEach(function (s, i) { s.classList.toggle('on', i === k); });
        odots.forEach(function (dd, i) { dd.classList.toggle('on', i === k); });
      };
      var nSt = osts.length; // 4 statements + the closing line
      var oUpd = function (p) {
        // rows close one by one between 8% and 74% of the pin; statements step evenly, closing line last
        var k = 0; for (var i = 0; i < lrows.length; i++) if (p >= 0.08 + i * 0.132) k = i + 1;
        setFix(k);
        setSt(Math.min(nSt - 1, Math.floor(p * nSt * 0.999)));
        var lp = Math.min(1, Math.max(0, (p - 0.04) / 0.74)).toFixed(3);
        if (lp !== lastLp) { lastLp = lp; lprog.style.setProperty('--lp', lp); }
      };
      oseq.classList.add('is-live', 'is-init');
      oUpd(0);
      requestAnimationFrame(function () { requestAnimationFrame(function () { oseq.classList.remove('is-init'); }); });
      ST.create({ trigger: $('.oseq__pin', oseq), start: 'top top', end: '+=230%', pin: true, scrub: true, anticipatePin: 1, onUpdate: function (self) { oUpd(self.progress); } });
    }
  }

  /* ---------------- magnetic primary buttons ---------------- */
  if (!reduced && !touch) {
    $$('.btn').forEach(function (b) {
      if (b.closest('form') || b.closest('.mnav')) return;
      var raf2 = 0;
      b.addEventListener('pointermove', function (e) {
        if (raf2) return; raf2 = requestAnimationFrame(function () { raf2 = 0;
          var r = b.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
          b.classList.add('is-mag');
          b.style.setProperty('--mx', Math.max(-8, Math.min(8, dx * 0.18)).toFixed(1) + 'px');
          b.style.setProperty('--my', Math.max(-6, Math.min(6, dy * 0.3)).toFixed(1) + 'px');
        });
      });
      b.addEventListener('pointerleave', function () { b.classList.remove('is-mag'); b.style.setProperty('--mx', '0px'); b.style.setProperty('--my', '0px'); });
    });
  }

  /* ---------------- timeline draw ---------------- */
  $$('.tl').forEach(function (tl) {
    var line = $('.tl__line', tl); if (!line) return;
    if (hasGsap && !reduced && !SHOT) ST.create({ trigger: tl, start: 'top 75%', end: 'bottom 60%', scrub: true, onUpdate: function (s) { line.style.setProperty('--p', s.progress); } });
    else line.style.setProperty('--p', 1);
  });

  /* ---------------- dot-matrix world map ---------------- */
  var mapC = $('[data-dotmap]');
  if (mapC && w.AveroLand) {
    var mctx = mapC.getContext('2d');
    var ISB = [33.68, 73.04];
    var REG = JSON.parse(mapC.getAttribute('data-regions') || '[]');
    var dots = [], MW = 0, MH = 0, dpr = 1, proj, t0m = 0, visible = false, rafm = 0;
    var build = function () {
      var r = mapC.getBoundingClientRect(); MW = r.width; MH = r.height; dpr = Math.min(w.devicePixelRatio || 1, 2);
      mapC.width = Math.round(MW * dpr); mapC.height = Math.round(MH * dpr);
      var small = MW < 700;
      var lonMin = -170, lonMax = 190, latC = 11;
      var sc = Math.min(MW / (lonMax - lonMin), MH / 140);
      var x0 = (MW - (lonMax - lonMin) * sc) / 2;
      proj = function (lat, lon) { if (lon < lonMin) lon += 360; return [x0 + (lon - lonMin) * sc, MH / 2 - (lat - latC) * sc]; };
      var step = small ? 5 : 7.5; dots = [];
      for (var y = step / 2, row = 0; y < MH; y += step * 0.866, row++) {
        for (var x = (row % 2 ? step / 2 : 0); x < MW; x += step) {
          var lon = (x - x0) / sc + lonMin, lat = latC - (y - MH / 2) / sc;
          if (lat > 80 || lat < -58 || lon < lonMin || lon > lonMax) continue;
          var L = lon > 180 ? lon - 360 : lon;
          if (w.AveroLand.isLand(lat, L)) {
            var p = proj(ISB[0], ISB[1]);
            dots.push([x, y, Math.hypot(x - p[0], y - p[1])]);
          }
        }
      }
      stat = null; var maxD = 0; dots.forEach(function (dd) { if (dd[2] > maxD) maxD = dd[2]; }); tDone = Math.max(maxD / 520 + 0.3, 2.9);
      if (!rafm) drawMap(performance.now());
    };
    var fillCache = {};
    var fillOf = function (hot, a) { var k = (hot ? 1000 : 0) + Math.round(a * 200); return fillCache[k] || (fillCache[k] = hot ? 'rgba(255,140,90,' + (a * 0.9).toFixed(3) + ')' : 'rgba(233,229,220,' + a.toFixed(3) + ')'); };
    var drawScene = function (ctx, t) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, MW, MH);
      var R = t * 520, dot = MW < 700 ? 1.6 : 2;
      for (var i = 0; i < dots.length; i++) {
        var dd = dots[i], k = dd[2] < R ? 1 : 0, edge = Math.max(0, 1 - Math.abs(dd[2] - R) / 60);
        var a = 0.16 + 0.22 * k + 0.5 * edge;
        ctx.fillStyle = fillOf(edge > 0.2, a);
        ctx.fillRect(dd[0] - dot / 2, dd[1] - dot / 2, dot, dot);
      }
      var p0 = proj(ISB[0], ISB[1]);
      REG.forEach(function (rg, j) {
        var p1 = proj(rg.lat, rg.lon), prog = Math.max(0, Math.min(1, (t - 0.6 - j * 0.25) / 1.4));
        if (prog <= 0) return;
        var mx = (p0[0] + p1[0]) / 2, my = Math.min(p0[1], p1[1]) - Math.abs(p1[0] - p0[0]) * 0.22;
        ctx.strokeStyle = 'rgba(169,196,207,.65)'; ctx.lineWidth = 1.2; ctx.beginPath();
        var N = 48, lim = Math.floor(N * prog);
        for (var s = 0; s <= lim; s++) { var u = s / N, x = (1 - u) * (1 - u) * p0[0] + 2 * (1 - u) * u * mx + u * u * p1[0], y = (1 - u) * (1 - u) * p0[1] + 2 * (1 - u) * u * my + u * u * p1[1]; s ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.stroke();
        if (prog >= 1) {
          ctx.fillStyle = '#cfe0e6'; ctx.beginPath(); ctx.arc(p1[0], p1[1], 3, 0, 6.283); ctx.fill();
          ctx.font = '500 11px "JetBrains Mono", monospace'; ctx.fillStyle = 'rgba(242,239,232,.85)';
          ctx.fillText(rg.n.toUpperCase(), p1[0] + 10, p1[1] + 4);
        }
      });
    };
    var drawPulse = function (ctx, now) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var p0 = proj(ISB[0], ISB[1]);
      var pulse = (now / 1600) % 1;
      ctx.fillStyle = '#FF5A1F'; ctx.beginPath(); ctx.arc(p0[0], p0[1], 4.5, 0, 6.283); ctx.fill();
      ctx.strokeStyle = 'rgba(255,90,31,' + (1 - pulse).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(p0[0], p0[1], 4.5 + pulse * 22, 0, 6.283); ctx.stroke();
      ctx.font = '500 11px "JetBrains Mono", monospace'; ctx.fillStyle = '#FF5A1F'; ctx.fillText('ISLAMABAD', p0[0] + 12, p0[1] - 10);
    };
    var stat = null, tDone = 3, lastPulse = 0;
    var drawMap = function (now) {
      rafm = 0;
      var t = SHOT ? 99 : (t0m ? (now - t0m) / 1000 : 0);
      if (t >= tDone || reduced) {
        if (now - lastPulse < 32 && stat) { if (visible && !reduced && !SHOT) rafm = requestAnimationFrame(drawMap); return; }
        lastPulse = now;
        if (!stat) { stat = d.createElement('canvas'); stat.width = mapC.width; stat.height = mapC.height; drawScene(stat.getContext('2d'), 99); }
        mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.clearRect(0, 0, mapC.width, mapC.height); mctx.drawImage(stat, 0, 0);
      } else drawScene(mctx, t);
      drawPulse(mctx, now);
      if (visible && !reduced && !SHOT) rafm = requestAnimationFrame(drawMap);
    };
    build();
    w.addEventListener('resize', function () { build(); });
    if ('IntersectionObserver' in w) new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible && !t0m) t0m = performance.now();
      if (visible && !rafm) rafm = requestAnimationFrame(drawMap);
    }, { threshold: 0.15 }).observe(mapC);
    if (reduced) { t0m = performance.now() - 99000; drawMap(performance.now()); }
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { if (!rafm) drawMap(performance.now()); });
  }

  /* ---------------- small globes ---------------- */
  if (w.AveroGlobe2D) {
    $$('canvas[data-globe]').forEach(function (c) {
      var big = c.getAttribute('data-globe') === 'big';
      w.AveroGlobe2D(c, big ? { samples: 22000, dot: 1.5, speed: 0.06, fps: 30, r: 0.47 } : { samples: 9000, dot: 1.1, speed: 0.1, fps: 20, r: 0.46 });
    });
  }

  /* ---------------- insights filter + search ---------------- */
  var list = $('[data-posts]');
  if (list) {
    var rows = $$('.prow2', list), pills = $$('.pill'), sInput = $('#q'), empty = $('.ins__empty'), cat = 'all', refT = 0;
    var apply = function () {
      var term = (sInput && sInput.value || '').trim().toLowerCase(), shown = 0;
      rows.forEach(function (r) {
        var ok = (cat === 'all' || r.getAttribute('data-cat') === cat) && (!term || r.getAttribute('data-search').indexOf(term) > -1);
        r.hidden = !ok; if (ok) shown++;
      });
      if (empty) empty.classList.toggle('on', !shown);
      var cnt = $('[data-count-out]'); if (cnt) cnt.textContent = String(shown);
      if (hasGsap && !refT) refT = requestAnimationFrame(function () { refT = 0; ST.refresh(); });
    };
    pills.forEach(function (p) { p.addEventListener('click', function () { cat = p.getAttribute('data-filter'); pills.forEach(function (x) { x.setAttribute('aria-pressed', String(x === p)); }); apply(); }); });
    if (sInput) { sInput.addEventListener('input', apply); sInput.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sInput.value) { sInput.value = ''; apply(); } }); if (sInput.value) apply(); }
  }

  /* ---------------- article: progress + toc ---------------- */
  var prog = $('.progress'), prose = $('.prose');
  if (prog && prose) {
    var tocLinks = $$('.toc a'), heads = tocLinks.map(function (a) { return d.getElementById(a.getAttribute('href').slice(1)); }).filter(Boolean);
    var pg = { top: 0, h: 1, heads: [], marks: [] }, lastScale = '', lastCur = -2, pT = 0, tmark = $('.toc__mark');
    if (tmark) html.classList.add('toc-mark');
    var setMark = function (i) { if (!tmark) return; tmark.classList.toggle('on', i >= 0); var m = pg.marks[Math.max(0, i)]; if (m) tmark.style.transform = 'translate3d(0,' + m[0] + 'px,0) scaleY(' + m[1] + ')'; };
    var cacheA = function () {
      var sy = w.scrollY, r = prose.getBoundingClientRect();
      pg.top = r.top + sy; pg.h = r.height; pg.heads = heads.map(function (h) { return h.getBoundingClientRect().top + sy; });
      pg.marks = tocLinks.map(function (a) { return [a.offsetTop, a.offsetHeight]; }); lastCur = -2;
    };
    var upd = function () {
      pT = 0;
      var y = w.scrollY, total = pg.h - w.innerHeight * 0.6;
      var sc = 'scaleX(' + Math.min(1, Math.max(0, (y - pg.top) / Math.max(1, total))).toFixed(4) + ')';
      if (sc !== lastScale) { lastScale = sc; prog.style.transform = sc; }
      var cur = -1; for (var i = 0; i < pg.heads.length; i++) if (pg.heads[i] - y < 140) cur = i;
      if (cur !== lastCur) { lastCur = cur; tocLinks.forEach(function (a, i) { a.classList.toggle('on', i === cur); if (i === cur) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); }); setMark(cur); }
    };
    cacheA();
    w.addEventListener('scroll', function () { if (!pT) pT = requestAnimationFrame(upd); }, { passive: true }); upd();
    w.addEventListener('resize', function () { cacheA(); upd(); }); w.addEventListener('load', function () { cacheA(); upd(); });
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { cacheA(); upd(); });
    tocLinks.forEach(function (a) { a.addEventListener('click', function (e) {
      var t = d.getElementById(a.getAttribute('href').slice(1)); if (!t) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(t, { offset: -100 }); else t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      if (history.replaceState) history.replaceState(null, '', '#' + t.id);
      t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true });
    }); });
  }

  /* ---------------- code copy ---------------- */
  $$('[data-copy]').forEach(function (b) {
    b.setAttribute('aria-live', 'polite');
    b.addEventListener('click', function () {
      var code = b.closest('.codeblock').querySelector('code').textContent;
      var reset = function () { clearTimeout(b.__t); b.__t = setTimeout(function () { b.textContent = 'Copy'; b.removeAttribute('data-state'); }, 1800); };
      var done = function () { b.textContent = 'Copied'; b.setAttribute('data-state', 'ok'); reset(); };
      var fail = function () { try { var rg = d.createRange(); rg.selectNodeContents(b.closest('.codeblock').querySelector('code')); var sel = w.getSelection(); sel.removeAllRanges(); sel.addRange(rg); } catch (e) {} b.textContent = 'Selected, press Ctrl+C'; reset(); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done, fail); else fail();
    });
  });

  /* ---------------- forms: POST to /api/enquiry, email fallback on failure ---------------- */
  var EMAIL = 'contact@averotechnologies.com';
  // bring a form message into view (it sits below the form) and move focus to it for screen readers
  var reveal = function (el) {
    el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true });
    var r = el.getBoundingClientRect();
    if (r.bottom > w.innerHeight - 24 || r.top < 80) { if (lenis) lenis.scrollTo(el, { offset: -Math.max(100, (w.innerHeight - r.height) / 2) }); else el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' }); }
  };
  var emailOk = function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); };
  // one message per minute (the server enforces it too); remembered across reloads
  var COOL_KEY = 'avero-enquiry-until';
  var coolUntil = function () { try { return +localStorage.getItem(COOL_KEY) || 0; } catch (e) { return 0; } };
  var setCool = function (sec) { try { localStorage.setItem(COOL_KEY, String(Date.now() + sec * 1000)); } catch (e) {} };
  var coolForms = [];
  var coolTick = function () {
    var left = Math.ceil((coolUntil() - Date.now()) / 1000);
    coolForms.forEach(function (f) {
      var b = f.__btn, note = f.__cool; if (!b) return;
      if (left > 0) {
        b.disabled = true; b.setAttribute('aria-disabled', 'true'); b.classList.add('is-cooling');
        b.textContent = 'Wait 0:' + String(Math.min(59, left)).padStart(2, '0');
        if (note) { note.hidden = false; note.textContent = 'Message sent. You can send another in ' + left + ' second' + (left === 1 ? '' : 's') + '.'; }
      } else if (b.classList.contains('is-cooling')) {
        b.disabled = false; b.removeAttribute('aria-disabled'); b.classList.remove('is-cooling'); b.innerHTML = f.__label;
        if (note) { note.hidden = true; note.textContent = ''; }
      }
    });
    if (left > 0) setTimeout(coolTick, 1000 - (Date.now() % 1000) + 5);
  };
  $$('form[data-form]').forEach(function (f) {
    var msg = f.parentNode.querySelector('.formfail');
    f.setAttribute('novalidate', '');
    f.__btn = $('button[type="submit"]', f) || $('button', f); f.__label = f.__btn ? f.__btn.innerHTML : '';
    if (f.__btn) { var cn = d.createElement('p'); cn.className = 'cool-note mono'; cn.setAttribute('role', 'status'); cn.setAttribute('aria-live', 'polite'); cn.hidden = true; f.__btn.insertAdjacentElement('afterend', cn); f.__cool = cn; }
    coolForms.push(f);
    // once a field is flagged, clear the message as soon as its value becomes valid
    f.addEventListener('input', function (e) {
      var el = e.target, box = el.closest && el.closest('.f.bad'); if (!box) return;
      var v = (el.value || '').trim();
      var okNow = (!el.required || v) && (el.type !== 'email' || emailOk(v)) && !(el.minLength > 0 && v.length < el.minLength);
      if (okNow) { box.classList.remove('bad'); var er = $('.err', box); if (er) er.textContent = ''; el.removeAttribute('aria-invalid'); }
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = 0, data = {};
      $$('[name]', f).forEach(function (el) {
        var v = (el.value || '').trim(), box = el.closest('.f'), err = box && $('.err', box), m = '';
        data[el.name] = v;
        if (el.name === 'website') return;
        if (el.required && !v) m = 'Please fill this in.';
        else if (el.type === 'email' && v && !emailOk(v)) m = 'Please use a valid email address.';
        else if (el.minLength > 0 && v && v.length < el.minLength) m = 'A little more detail helps us reply usefully (at least ' + el.minLength + ' characters).';
        if (box) box.classList.toggle('bad', !!m);
        if (err) err.textContent = m;
        if (m) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
        if (m) { if (!bad) el.focus(); bad++; }
      });
      if (bad || f.__busy) return;
      if (coolUntil() > Date.now()) { coolTick(); return; }
      var ok = f.parentNode.querySelector('.formok');
      if (msg) msg.classList.remove('on');
      var okm = f.parentNode.querySelector('.formok'); if (okm) okm.classList.remove('on');
      var btn = $('button[type="submit"]', f) || $('button', f), label = btn ? btn.innerHTML : '';
      var busy = function (on) { f.__busy = on; f.setAttribute('aria-busy', String(on)); if (!btn) return; btn.disabled = on; if (on) btn.textContent = 'Sending...'; else btn.innerHTML = label; };
      var fallback = function (reason) {
        var lines = [];
        Object.keys(data).forEach(function (k) { if (k !== 'website' && k !== 'source' && data[k]) lines.push(k.charAt(0).toUpperCase() + k.slice(1) + ': ' + data[k]); });
        var subject = 'Project enquiry' + (data.company ? ' from ' + data.company : data.name ? ' from ' + data.name : '');
        var body = lines.join('\n');
        var href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
        if (!msg) return;
        var r = $('[data-reason]', msg); if (r) r.textContent = reason;
        msg.classList.add('on');
        var a = $('[data-mailto]', msg); if (a) a.setAttribute('href', href);
        var c = $('[data-copymsg]', msg);
        if (c) c.onclick = function () { var t = 'To: ' + EMAIL + '\nSubject: ' + subject + '\n\n' + body; if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { c.textContent = 'Copied'; }, function () { c.textContent = 'Copy failed, use the email button'; }); };
        reveal(msg);
      };
      data.source = f.classList.contains('qform') ? 'home' : 'contact';
      busy(true);
      fetch('/api/enquiry', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
        .then(function (r) { return r.json().catch(function () { return {}; }); })
        .then(function (j) {
          busy(false);
          if (j && j.ok) {
            f.reset(); $$('[aria-invalid]', f).forEach(function (x) { x.removeAttribute('aria-invalid'); });
            if (ok) { ok.classList.add('on'); reveal(ok); }
            setCool(60); coolTick();
            return;
          }
          if (j && j.cooldown) { setCool(+j.cooldown || 60); coolTick(); return; }
          var fe = (j && j.fieldErrors) || {}, shown = 0;
          Object.keys(fe).forEach(function (k) {
            var el = $('[name="' + k + '"]', f), box = el && el.closest('.f'), err = box && $('.err', box);
            if (!box) return;
            box.classList.add('bad'); if (err) err.textContent = [].concat(fe[k])[0]; el.setAttribute('aria-invalid', 'true');
            if (!shown++) el.focus();
          });
          if (!shown) fallback((j && j.error) || 'We could not send that right now.');
        })
        .catch(function () { busy(false); fallback('We could not reach our server.'); });
    });
  });

  if (coolUntil() > Date.now()) coolTick();

  /* ---------------- refresh + shot mode ---------------- */
  if (hasGsap) { w.addEventListener('load', function () { ST.refresh(); }); if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { ST.refresh(); }); }
  if (SHOT) {
    var go = function () {
      if (hasGsap) ST.refresh();
      var p = parseFloat(q.get('p')) || 0;
      var y = 0;
      if (SHOT !== 'top') {
        var el = d.getElementById(SHOT);
        if (el) {
          var st = hasGsap && ST.getAll().filter(function (s) { return s.trigger === el || (s.trigger && el.contains(s.trigger) && s.pin); })[0];
          if (st && st.pin) y = st.start + (st.end - st.start) * p;
          else y = el.getBoundingClientRect().top + w.scrollY - (q.get('off') ? +q.get('off') : 0);
        }
      }
      w.scrollTo(0, y); html.setAttribute('data-shot', 'y=' + Math.round(y) + ' sy=' + Math.round(w.scrollY) + ' h=' + d.documentElement.scrollHeight);
      if (hasGsap) ST.update();
      if (nav) nav.classList.remove('is-hidden');
      $$('[data-reveal], .glyph.draw, .fact').forEach(function (el) { el.classList.add('is-in'); });
    };
    w.addEventListener('load', function () { setTimeout(go, 300); setTimeout(go, 1500); });
  }
})();
