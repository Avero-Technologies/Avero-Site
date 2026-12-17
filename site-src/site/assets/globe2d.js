/* Avero: lightweight canvas2D dot globe + land lookup. Used for the footer,
   the 404 page, the dot-matrix map, and as the hero fallback when WebGL fails. */
(function () {
  'use strict';
  var L = window.AVERO_LAND, bytes = null;
  function decode() {
    if (bytes || !L) return;
    var bin = atob(L.b); bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  }
  function isLand(lat, lon) {
    decode(); if (!bytes) return false;
    var c = Math.min(L.w - 1, Math.max(0, Math.floor((lon + 180) / 360 * L.w)));
    var r = Math.min(L.h - 1, Math.max(0, Math.floor((90 - lat) / 180 * L.h)));
    var i = r * L.w + c; return (bytes[i >> 3] >> (i & 7)) & 1;
  }
  function fib(n) {
    var pts = [], g = Math.PI * (3 - Math.sqrt(5));
    for (var i = 0; i < n; i++) {
      var y = 1 - (i + 0.5) / n * 2, r = Math.sqrt(1 - y * y), t = g * i;
      var x = Math.cos(t) * r, z = Math.sin(t) * r;
      var lat = Math.asin(y) * 180 / Math.PI, lon = Math.atan2(z, -x) * 180 / Math.PI - 180;
      if (lon < -180) lon += 360;
      if (isLand(lat, lon)) pts.push([lat * Math.PI / 180, lon * Math.PI / 180]);
    }
    return pts;
  }
  var ISB = [33.68 * Math.PI / 180, 73.04 * Math.PI / 180];

  function Globe(canvas, o) {
    o = o || {};
    var ctx = canvas.getContext('2d'); if (!ctx) return null;
    var pts = fib(o.samples || 14000);
    // precomputed trig per dot; per-frame work is two multiplies and a rect into one of 8 alpha buckets
    var N = pts.length, CL = new Float32Array(N), SL = new Float32Array(N), LO = new Float32Array(N);
    for (var q = 0; q < N; q++) { CL[q] = Math.cos(pts[q][0]); SL[q] = Math.sin(pts[q][0]); LO[q] = pts[q][1]; }
    var NB = 8, bx = [], by = [], bn = new Int32Array(NB), fills = [];
    for (var bb = 0; bb < NB; bb++) { bx.push(new Float32Array(N)); by.push(new Float32Array(N)); }
    var rot = o.start != null ? o.start : -1.9, tilt = o.tilt != null ? o.tilt : 0.42;
    var running = false, visible = true, last = 0, raf = 0, W = 0, H = 0, dpr = 1;
    var interval = 1000 / (o.fps || 30);
    var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      var r = canvas.getBoundingClientRect(); W = r.width; H = r.height;
      canvas.width = Math.max(1, Math.round(W * dpr)); canvas.height = Math.max(1, Math.round(H * dpr));
    }
    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      var cx = W * (o.cx != null ? o.cx : 0.5), cy = H * (o.cy != null ? o.cy : 0.5), R = Math.min(W, H) * (o.r || 0.46);
      var ct = Math.cos(tilt), st = Math.sin(tilt), dot = o.dot || 1.1;
      if (o.body !== false) {
        var g = ctx.createRadialGradient(cx - R * .3, cy - R * .3, R * .1, cx, cy, R);
        g.addColorStop(0, 'rgba(30,31,34,.55)'); g.addColorStop(1, 'rgba(14,14,16,.9)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.2832); ctx.fill();
        ctx.strokeStyle = 'rgba(233,229,220,.10)'; ctx.lineWidth = 1; ctx.stroke();
      }
      var col = o.color || '242,239,232';
      if (!fills.length) for (var fb = 0; fb < NB; fb++) fills.push('rgba(' + col + ',' + ((0.25 + 0.75 * (fb + 0.5) / NB) * (o.alpha || 0.9)).toFixed(3) + ')');
      bn.fill(0);
      var h = dot / 2;
      for (var i = 0; i < N; i++) {
        var lo = LO[i] + rot + Math.PI, cl = CL[i];
        var x = -cl * Math.cos(lo), z = cl * Math.sin(lo), y = SL[i];
        var z2 = y * st + z * ct; if (z2 < 0) continue;
        var k = Math.min(NB - 1, (z2 * NB) | 0), n = bn[k]++;
        bx[k][n] = cx + x * R - h; by[k][n] = cy - (y * ct - z * st) * R - h;
      }
      for (var b2 = 0; b2 < NB; b2++) {
        if (!bn[b2]) continue;
        ctx.fillStyle = fills[b2]; ctx.beginPath();
        for (var j = 0, X = bx[b2], Y = by[b2], m = bn[b2]; j < m; j++) ctx.rect(X[j], Y[j], dot, dot);
        ctx.fill();
      }
      if (o.node !== false) {
        var la2 = ISB[0], lo2 = ISB[1] + rot;
        var nx = -Math.cos(la2) * Math.cos(lo2 + Math.PI), nz = Math.cos(la2) * Math.sin(lo2 + Math.PI), ny = Math.sin(la2);
        var ny2 = ny * ct - nz * st, nz2 = ny * st + nz * ct;
        if (nz2 > 0) {
          var px = cx + nx * R, py = cy - ny2 * R, t = (performance.now() / 1600) % 1;
          ctx.fillStyle = '#FF5A1F'; ctx.beginPath(); ctx.arc(px, py, Math.max(2, R * 0.018), 0, 6.2832); ctx.fill();
          ctx.strokeStyle = 'rgba(255,90,31,' + (1 - t).toFixed(3) + ')'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(px, py, Math.max(2, R * 0.018) + t * R * 0.1, 0, 6.2832); ctx.stroke();
        }
      }
    }
    function loop(ts) {
      raf = 0; if (!running || !visible) return;
      raf = requestAnimationFrame(loop);
      if (ts - last < interval) return;
      var dt = Math.min(0.1, (ts - last) / 1000); last = ts;
      rot += (o.speed || 0.12) * dt; draw();
    }
    function start() { if (reduced || o.still) { draw(); return; } if (!running) { running = true; if (!raf) raf = requestAnimationFrame(loop); } }
    size(); draw();
    window.addEventListener('resize', function () { size(); draw(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) { visible = e[0].isIntersecting; if (visible) { start(); if (!raf && running) raf = requestAnimationFrame(loop); } }, { rootMargin: '100px' }).observe(canvas);
    }
    document.addEventListener('visibilitychange', function () { visible = !document.hidden; if (visible && running && !raf) raf = requestAnimationFrame(loop); });
    start();
    return { draw: draw, set: function (k, v) { if (k === 'rot') rot = v; if (k === 'tilt') tilt = v; } };
  }
  window.AveroLand = { isLand: isLand, fib: fib };
  window.AveroGlobe2D = Globe;
})();
