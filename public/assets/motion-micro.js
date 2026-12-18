/* Avero Technologies: micro-interaction layer. Classic script, loaded after main.js (defer).
   Rules: one shared rAF loop that sleeps when nothing is moving; per-frame work writes transform/opacity only;
   layout is read on enter/focus/resize, never per frame. Hover-only effects need a fine pointer; reduced motion
   turns the moving parts off. If this file fails to load, the site keeps every existing behaviour. */
(function () {
  'use strict';
  var d = document, w = window, html = d.documentElement;
  if (!d.querySelector || !w.requestAnimationFrame || !w.matchMedia) return;
  var mq = function (q) { try { return w.matchMedia(q).matches; } catch (e) { return false; } };
  var $ = function (s, r) { return (r || d).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
  var log = w.AVERO_LOG || function () {};
  var reduced = mq('(prefers-reduced-motion: reduce)') || html.classList.contains('reduce');
  var fine = mq('(hover: hover) and (pointer: fine)');
  var shot = html.classList.contains('shot');
  var hasIndividual = 'translate' in html.style && 'rotate' in html.style;
  html.classList.add('mm');
  if (fine) html.classList.add('mm-fine');
  if (reduced) html.classList.add('mm-rm');
  var safe = function (name, fn) { try { fn(); } catch (e) { log('motion-micro ' + name + ': ' + e.message); } };

  /* ---------- one shared ticker: jobs return true while they still need frames ---------- */
  var jobs = [], tickRaf = 0, lastT = 0;
  function tick(now) {
    tickRaf = 0;
    var dt = lastT ? Math.min(64, now - lastT) : 16.667; lastT = now;
    var keep = [];
    for (var i = 0; i < jobs.length; i++) { var j = jobs[i]; if (j(dt)) keep.push(j); }
    jobs = keep;
    if (jobs.length) tickRaf = requestAnimationFrame(tick); else lastT = 0;
  }
  function run(job) { if (jobs.indexOf(job) < 0) jobs.push(job); if (!tickRaf) tickRaf = requestAnimationFrame(tick); }
  var ease = function (base, dt) { return 1 - Math.pow(1 - base, dt / 16.667); };
  w.AVERO_MM = { jobs: function () { return jobs.length; } };

  /* ======================================================================
     1. Cursor: the existing .ring, eased toward the pointer, with states
     ====================================================================== */
  safe('cursor', function () {
    var ring = $('.ring');
    if (!ring || !fine || reduced || shot || !hasIndividual) return;
    ring.innerHTML = '<span class="mm-c"><i class="mm-c__dot"></i><i class="mm-c__ring"></i><i class="mm-c__disc"><b class="mm-c__lbl"></b></i></span>';
    var lbl = $('.mm-c__lbl', ring);
    html.classList.add('mm-cur');
    var tx = 0, ty = 0, x = 0, y = 0, seen = false, state = '', label = '', vis = false, selecting = false, overHide = false;
    var write = function () { ring.style.translate = x.toFixed(1) + 'px ' + y.toFixed(1) + 'px'; };
    var job = function (dt) {
      var k = ease(0.2, dt);
      x += (tx - x) * k; y += (ty - y) * k;
      if (Math.abs(tx - x) < 0.1 && Math.abs(ty - y) < 0.1) { x = tx; y = ty; write(); return false; }
      write(); return true;
    };
    var setVis = function () {
      var v = seen && !selecting && !overHide;
      if (v !== vis) { vis = v; ring.classList.toggle('mm-vis', v); }
    };
    var classify = function (t) {
      if (!t || !t.closest) return ['', ''];
      var c = t.closest('[data-cursor]');
      if (c) { var v = c.getAttribute('data-cursor'); return v === 'none' ? ['hide', ''] : ['card', v]; }
      if (t.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]')) return ['hide', ''];
      if (t.closest('.srow, .solrow, .irow')) return ['card', 'View'];
      if (t.closest('.prow2, .fn__item, .ins__feat')) return ['card', 'Read'];
      if (t.closest('.mega__feature, a[target="_blank"]')) return ['card', 'Open'];
      if (t.closest('a[href], button, summary, label[for], [role="button"], .pill')) return ['link', ''];
      if (t.closest('.pcard')) return ['soft', ''];
      return ['', ''];
    };
    var setState = function (s, l) {
      overHide = s === 'hide'; setVis();
      if (s === 'hide') s = '';
      if (s !== state) { state = s; if (s) ring.setAttribute('data-mm', s); else ring.removeAttribute('data-mm'); }
      if (l !== label) { label = l; if (l) lbl.textContent = l; }
    };
    d.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      tx = e.clientX; ty = e.clientY;
      if (!seen) { seen = true; x = tx; y = ty; write(); setVis(); }
      run(job);
    }, { passive: true });
    d.addEventListener('pointerover', function (e) { if (e.pointerType === 'mouse') { var c = classify(e.target); setState(c[0], c[1]); } }, { passive: true });
    d.addEventListener('pointerout', function (e) { if (!e.relatedTarget) { seen = false; setVis(); } }, { passive: true });
    w.addEventListener('blur', function () { seen = false; setVis(); });
    d.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') ring.classList.add('mm-press'); }, { passive: true });
    var up = function () { ring.classList.remove('mm-press'); };
    d.addEventListener('pointerup', up, { passive: true }); d.addEventListener('pointercancel', up, { passive: true });
    d.addEventListener('selectionchange', function () {
      var s = w.getSelection && w.getSelection(), on = !!(s && !s.isCollapsed && String(s).trim());
      if (on !== selecting) { selecting = on; setVis(); }
    });
  });

  /* ======================================================================
     2. Cards and rows: soft tilt (max 3deg) + a light spot, eased in one loop
     ====================================================================== */
  safe('tilt', function () {
    if (!fine || reduced || shot || !hasIndividual) return;
    var SEL = '.pcard, .srow, .solrow, .irow, .prow2, .fn__item, .ins__feat';
    var D = 520, rad = Math.PI / 180, active = [];
    var mk = function (el) {
      if (el.__mm) return el.__mm;
      var t = el.classList.contains('ins__feat') ? ($('.art', el) || el) : el; // featured post: tilt its art panel
      var over = t.classList.contains('pcard') || t !== el;                // spot sits above the surface, under content
      var spot = d.createElement('span'); spot.className = 'mm-spot' + (over ? ' mm-spot--over' : ''); spot.setAttribute('aria-hidden', 'true');
      spot.innerHTML = '<i></i>';
      if (getComputedStyle(t).position === 'static') t.style.position = 'relative';
      t.classList.add('mm-tilt' + (over ? '-o' : ''));
      t.appendChild(spot);
      var s = { el: el, t: t, spot: spot, disc: spot.firstChild, sticky: t.classList.contains('pcard'),
        r: null, mx: 3, my: 3, ax: 0, ay: 0, tax: 0, tay: 0, sx: 0, sy: 0, tsx: 0, tsy: 0, so: 0, tso: 0, px: 0, py: 0, dirty: true, hover: false, sw: '', rw: '' };
      el.__mm = s; return s;
    };
    var measure = function (s) {
      var r = s.t.getBoundingClientRect(), p = s.t.parentNode, pr = p.getBoundingClientRect();
      s.r = r; s.dirty = false;
      // perspective lives on the parent; its origin sits on this card so the tilt reads the same anywhere on the page
      p.style.perspective = '1400px';
      p.style.perspectiveOrigin = (r.left - pr.left + r.width / 2).toFixed(0) + 'px ' + (r.top - pr.top + r.height / 2).toFixed(0) + 'px';
      // wide rows tilt less: edges never travel more than about 9px in depth
      s.my = Math.min(3, Math.atan(9 / Math.max(1, r.width / 2)) / rad);
      s.mx = Math.min(3, Math.atan(9 / Math.max(1, r.height / 2)) / rad);
      var c = getComputedStyle(s.t).color.match(/\d+(\.\d+)?/g) || [0, 0, 0];
      s.spot.classList.toggle('mm-spot--dk', (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255 > 0.5);
    };
    var settle = function (s) { return !(s.sticky && s.t.style.transform); }; // stacking card being covered: no tilt
    var job = function (dt) {
      var any = false, k = ease(0.085, dt), ks = ease(0.16, dt), ko = ease(0.12, dt);
      for (var i = active.length - 1; i >= 0; i--) {
        var s = active[i];
        if (s.hover && s.dirty && !scrolling) measure(s);
        var on = s.hover && !s.dirty && !scrolling && settle(s);
        if (s.hover && s.r) {
          var nx = Math.max(-1, Math.min(1, (s.px - s.r.left) / s.r.width * 2 - 1)), ny = Math.max(-1, Math.min(1, (s.py - s.r.top) / s.r.height * 2 - 1));
          s.tax = on ? -ny * s.mx : 0; s.tay = on ? nx * s.my : 0;
          s.tsx = s.px - s.r.left - D / 2; s.tsy = s.py - s.r.top - D / 2;
          // the spot starts where the pointer is, so it never slides in from a corner
          if (s.first && !s.dirty) { s.first = false; s.sx = s.tsx; s.sy = s.tsy; }
        } else { s.tax = 0; s.tay = 0; }
        s.tso = on ? 1 : 0;
        s.ax += (s.tax - s.ax) * k; s.ay += (s.tay - s.ay) * k;
        s.sx += (s.tsx - s.sx) * ks; s.sy += (s.tsy - s.sy) * ks; s.so += (s.tso - s.so) * ko;
        var moving = Math.abs(s.tax - s.ax) > 0.002 || Math.abs(s.tay - s.ay) > 0.002 || Math.abs(s.tsx - s.sx) > 0.3 || Math.abs(s.tsy - s.sy) > 0.3 || Math.abs(s.tso - s.so) > 0.004;
        if (!moving) { s.ax = s.tax; s.ay = s.tay; s.sx = s.tsx; s.sy = s.tsy; s.so = s.tso; }
        var ang = Math.sqrt(s.ax * s.ax + s.ay * s.ay);
        var rw = ang < 0.004 ? '' : s.ax.toFixed(4) + ' ' + s.ay.toFixed(4) + ' 0 ' + ang.toFixed(3) + 'deg';
        if (rw !== s.rw) { s.rw = rw; s.t.style.rotate = rw; }
        var sw = 'translate3d(' + s.sx.toFixed(1) + 'px,' + s.sy.toFixed(1) + 'px,0)';
        if (sw !== s.sw) { s.sw = sw; s.disc.style.transform = sw; }
        s.spot.style.opacity = s.so < 0.004 ? '0' : s.so.toFixed(3);
        if (moving || s.hover) any = any || moving;
        if (!moving && !s.hover) active.splice(i, 1);
      }
      return any;
    };
    var cur = null, scrollT = 0, scrolling = false;
    $$(SEL).forEach(function (el) {
      el.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse') return;
        var s = mk(el); s.hover = true; s.dirty = true; s.px = e.clientX; s.py = e.clientY; cur = s;
        if (active.indexOf(s) < 0) { active.push(s); s.so = 0; }
        s.first = true; run(job);
      });
      el.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse' || !el.__mm) return;
        var s = el.__mm; s.px = e.clientX; s.py = e.clientY;
        run(job);
      }, { passive: true });
      el.addEventListener('pointerleave', function () { var s = el.__mm; if (!s) return; s.hover = false; if (cur === s) cur = null; run(job); });
    });
    // scrolling moves the card under a still pointer: flatten while it moves, re-measure once it rests
    w.addEventListener('scroll', function () {
      if (!active.length) return;
      active.forEach(function (s) { s.dirty = true; });
      if (!scrolling) { scrolling = true; run(job); }
      clearTimeout(scrollT); scrollT = setTimeout(function () { scrolling = false; if (cur) cur.first = true; run(job); }, 160);
    }, { passive: true });
    w.addEventListener('resize', function () { active.forEach(function (s) { s.dirty = true; }); });
  });

  /* ======================================================================
     5. Navigation: sliding hover indicator, mega stagger, mobile cascade
     ====================================================================== */
  safe('nav', function () {
    var ul = $('.nav__links');
    if (ul) {
      var ind = d.createElement('li'); ind.className = 'mm-navind'; ind.setAttribute('aria-hidden', 'true'); ind.setAttribute('role', 'presentation');
      ul.appendChild(ind);
      var items = $$('.nav__links > li > a, .nav__links > li > button');
      var shown = false, inside = false, leaveT = 0;
      var expanded = function () { return $('.nav__links [data-mega][aria-expanded="true"]') || $('.nav__links a[aria-current="page"]'); };
      var moveTo = function (it) {
        if (!it || !it.offsetWidth) { if (shown) { shown = false; ind.classList.remove('is-on'); } return; }
        var ur = ul.getBoundingClientRect(), r = it.getBoundingClientRect();
        var wd = Math.max(8, r.width - 28), tf = 'translate3d(' + (r.left - ur.left + 14).toFixed(1) + 'px,' + (r.bottom - ur.top - 7).toFixed(1) + 'px,0) scaleX(' + (wd / 100).toFixed(4) + ')';
        if (!shown || reduced) {
          ind.classList.add('mm-snap'); ind.style.transform = tf;
          requestAnimationFrame(function () { requestAnimationFrame(function () { ind.classList.remove('mm-snap'); }); });
          shown = true; ind.classList.add('is-on');
        } else ind.style.transform = tf;
      };
      items.forEach(function (it) {
        it.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { inside = true; clearTimeout(leaveT); moveTo(it); } });
        it.addEventListener('focus', function () { if (it.matches(':focus-visible')) moveTo(it); });
        it.addEventListener('blur', function () { if (!inside) setTimeout(function () { if (!ul.contains(d.activeElement) && !inside) moveTo(expanded()); }, 0); });
      });
      ul.addEventListener('pointerleave', function () { inside = false; clearTimeout(leaveT); leaveT = setTimeout(function () { if (!inside) moveTo(expanded()); }, 80); });
      if ('MutationObserver' in w) {
        var mo = new MutationObserver(function () { if (!inside && !ul.contains(d.activeElement)) moveTo(expanded()); });
        $$('[data-mega]', ul).forEach(function (b) { mo.observe(b, { attributes: true, attributeFilter: ['aria-expanded'] }); });
      }
      if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { if (shown) moveTo(expanded()); });
      w.addEventListener('resize', function () { if (shown) moveTo(expanded()); });
    }
    // stagger indices are written once; CSS does the timing
    $$('.mega').forEach(function (m) { $$('.mega__item, .mega__feature, .mega__side', m).forEach(function (el, i) { el.style.setProperty('--mm-i', Math.min(i, 12)); }); });
    $$('.mnav > ul > li, .mnav__foot').forEach(function (el, i) { el.style.setProperty('--mm-i', Math.min(i, 10)); });
    $$('.mnav details').forEach(function (dt) { $$('ul > li', dt).forEach(function (li, i) { li.style.setProperty('--mm-j', Math.min(i, 12)); }); });
  });

  /* ======================================================================
     4. Forms: focus line, label lift, shake on invalid, success check
     ====================================================================== */
  safe('forms', function () {
    var shake = function (el) {
      if (!el || reduced || el.classList.contains('mm-shake')) return;
      el.classList.add('mm-shake');
      var done = function () { el.classList.remove('mm-shake'); el.removeEventListener('animationend', done); };
      el.addEventListener('animationend', done); setTimeout(done, 700);
    };
    $$('form[data-form]').forEach(function (f) {
      $$('.f', f).forEach(function (box) {
        var ctl = $('input, select, textarea', box); if (!ctl) return;
        var line = d.createElement('span'); line.className = 'mm-fl'; line.setAttribute('aria-hidden', 'true');
        box.appendChild(line);
        var place = function () {
          // geometry read on focus only; the draw itself is a scaleX transition
          if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
          line.style.left = ctl.offsetLeft + 'px'; line.style.width = ctl.offsetWidth + 'px';
          line.style.top = (ctl.offsetTop + ctl.offsetHeight - 2) + 'px';
        };
        ctl.addEventListener('focus', place);
        if ('MutationObserver' in w) new MutationObserver(function () { if (box.classList.contains('bad')) shake(ctl); }).observe(box, { attributes: true, attributeFilter: ['class'] });
      });
      // a repeat submit with the same errors shakes again (main.js validated synchronously before this runs)
      f.addEventListener('submit', function () { $$('.f.bad', f).forEach(function (b) { shake($('input, select, textarea', b)); }); });
      var ok = f.parentNode && $('.formok', f.parentNode);
      if (ok && 'MutationObserver' in w) {
        var wasOn = ok.classList.contains('on');
        new MutationObserver(function () {
          var on = ok.classList.contains('on');
          if (on && !wasOn) {
            var chk = $('.mm-ok', ok);
            if (!chk) {
              chk = d.createElementNS('http://www.w3.org/2000/svg', 'svg');
              chk.setAttribute('class', 'mm-ok'); chk.setAttribute('viewBox', '0 0 40 40'); chk.setAttribute('aria-hidden', 'true');
              chk.innerHTML = '<circle cx="20" cy="20" r="17" pathLength="1"/><path d="M12.5 20.5l5 5 10-11" pathLength="1"/>';
              ok.insertBefore(chk, ok.firstChild);
            }
            if (ok.classList.contains('mm-ok-play')) ok.classList.remove('mm-ok-play');
            requestAnimationFrame(function () { requestAnimationFrame(function () { ok.classList.add('mm-ok-play'); }); });
          }
          if (!on && ok.classList.contains('mm-ok-play')) ok.classList.remove('mm-ok-play');
          wasOn = on;
        }).observe(ok, { attributes: true, attributeFilter: ['class'] });
      }
    });
  });

  /* ======================================================================
     7. Code blocks: animated "Copied" check (main.js swaps the label text)
     ====================================================================== */
  safe('copy', function () {
    if (!('MutationObserver' in w)) return;
    $$('[data-copy]').forEach(function (b) {
      var t = 0;
      new MutationObserver(function () {
        var on = /copied/i.test(b.textContent || '');
        if (on === b.classList.contains('mm-copied')) return;
        b.classList.toggle('mm-copied', on);
        clearTimeout(t); if (on) t = setTimeout(function () { b.classList.remove('mm-copied'); }, 2400);
      }).observe(b, { childList: true, characterData: true, subtree: true });
    });
  });

  /* ======================================================================
     6. Back to top: progress ring button, appears past the hero
     ====================================================================== */
  safe('top', function () {
    if (shot || !d.body) return;
    var btn = d.createElement('button');
    btn.type = 'button'; btn.className = 'mm-top'; btn.setAttribute('aria-label', 'Back to top');
    btn.innerHTML = '<svg viewBox="0 0 44 44" aria-hidden="true" focusable="false"><circle class="mm-top__trk" cx="22" cy="22" r="20"/><circle class="mm-top__bar" cx="22" cy="22" r="20" pathLength="100"/><path class="mm-top__arr" d="M22 29V15.5M16.5 21 22 15.5 27.5 21"/></svg>';
    d.body.appendChild(btn);
    var bar = $('.mm-top__bar', btn);
    var limit = 600, max = 1, on = false, lastOff = '', raf = 0;
    var measure = function () {
      var hero = $('#hero') || $('.phero') || $('.art-hero') || $('main > section');
      var y = w.innerHeight * 0.9;
      if (hero) {
        var host = hero.parentNode && hero.parentNode.classList && hero.parentNode.classList.contains('pin-spacer') ? hero.parentNode : hero;
        var r = host.getBoundingClientRect(); y = Math.max(y, r.bottom + w.scrollY - 80);
      }
      limit = y; max = Math.max(1, html.scrollHeight - w.innerHeight);
      upd();
    };
    var upd = function () {
      raf = 0;
      var y = w.scrollY, show = y > limit && !html.classList.contains('menu-open');
      if (show !== on) { on = show; btn.classList.toggle('is-on', show); }
      var off = (100 - Math.min(1, Math.max(0, y / max)) * 100).toFixed(1);
      if (off !== lastOff) { lastOff = off; bar.style.strokeDashoffset = off; }
    };
    w.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true });
    var mT = 0, remeasure = function () { clearTimeout(mT); mT = setTimeout(measure, 120); };
    w.addEventListener('resize', remeasure); w.addEventListener('load', function () { setTimeout(measure, 400); });
    if ('ResizeObserver' in w) new ResizeObserver(remeasure).observe(d.body);
    if (w.ScrollTrigger && w.ScrollTrigger.addEventListener) w.ScrollTrigger.addEventListener('refresh', remeasure);
    measure();
    btn.addEventListener('click', function (e) {
      var kb = e.detail === 0, lenis = w.AVERO_LENIS || w.lenis;
      var land = function () { if (kb) { var t = $('.skip') || $('.logo'); if (t) t.focus({ preventScroll: true }); } };
      if (lenis && typeof lenis.scrollTo === 'function') {
        lenis.scrollTo(0, { duration: reduced ? 0 : 1.3, easing: function (t) { return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); }, onComplete: land, immediate: reduced });
      } else {
        try { w.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); } catch (er) { w.scrollTo(0, 0); }
        land();
      }
    });
  });
})();
