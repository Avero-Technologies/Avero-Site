// Generative "strata" art: topographic contour lines from seeded fBm noise,
// traced with marching squares and chained into polylines. Pure, deterministic.

export function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function makeNoise(seed) {
  const r = rng(seed); const P = new Uint8Array(512); const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  const G = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const dot = (h, x, y) => { const g = G[h & 7]; return g[0] * x + g[1] * y; };
  return (x, y) => {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255; x -= Math.floor(x); y -= Math.floor(y);
    const u = fade(x), v = fade(y);
    const a = P[X] + Y, b = P[X + 1] + Y;
    const l1 = dot(P[a], x, y) + u * (dot(P[b], x - 1, y) - dot(P[a], x, y));
    const l2 = dot(P[a + 1], x, y - 1) + u * (dot(P[b + 1], x - 1, y - 1) - dot(P[a + 1], x, y - 1));
    return l1 + v * (l2 - l1);
  };
}

function field(seed, cols, rows, opt) {
  const n = makeNoise(seed); const n2 = makeNoise(seed ^ 0x9e3779b9); const r = rng(seed ^ 0x1234);
  const ox = r() * 100, oy = r() * 100;
  const f = new Float32Array((cols + 1) * (rows + 1));
  const sc = opt.scale;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    let x = i / cols * sc * (cols / rows) + ox, y = j / rows * sc + oy;
    const wx = n2(x * 0.5, y * 0.5) * opt.warp, wy = n2(x * 0.5 + 7.1, y * 0.5 + 3.3) * opt.warp;
    x += wx; y += wy;
    let v = 0, amp = 1, fr = 1;
    for (let o = 0; o < 3; o++) { v += n(x * fr, y * fr) * amp; amp *= 0.32; fr *= 2.1; }
    v += opt.tilt * (j / rows - 0.5) * (opt.tiltSign);
    f[j * (cols + 1) + i] = v;
  }
  return f;
}

function contour(f, cols, rows, level) {
  const segs = [];
  const at = (i, j) => f[j * (cols + 1) + i];
  const lerp = (a, b) => (level - a) / (b - a || 1e-9);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
    const idx = (a > level ? 8 : 0) | (b > level ? 4 : 0) | (c > level ? 2 : 0) | (d > level ? 1 : 0);
    if (idx === 0 || idx === 15) continue;
    const T = [i + lerp(a, b), j], R = [i + 1, j + lerp(b, c)], B = [i + lerp(d, c), j + 1], L = [i, j + lerp(a, d)];
    const add = (p, q) => segs.push([p, q]);
    switch (idx) {
      case 1: case 14: add(L, B); break;
      case 2: case 13: add(B, R); break;
      case 3: case 12: add(L, R); break;
      case 4: case 11: add(T, R); break;
      case 5: add(L, T); add(B, R); break;
      case 6: case 9: add(T, B); break;
      case 7: case 8: add(L, T); break;
      case 10: add(T, R); add(L, B); break;
    }
  }
  // chain segments
  const key = (p) => `${Math.round(p[0] * 1000)},${Math.round(p[1] * 1000)}`;
  const map = new Map();
  segs.forEach((s, k) => { for (const e of [0, 1]) { const kk = key(s[e]); if (!map.has(kk)) map.set(kk, []); map.get(kk).push(k); } });
  const used = new Uint8Array(segs.length); const lines = [];
  for (let k = 0; k < segs.length; k++) {
    if (used[k]) continue; used[k] = 1;
    const line = [segs[k][0], segs[k][1]];
    for (const dir of [1, 0]) {
      let guard = 0;
      while (guard++ < 100000) {
        const end = dir ? line[line.length - 1] : line[0];
        const cand = (map.get(key(end)) || []).find((x) => !used[x]);
        if (cand === undefined) break;
        used[cand] = 1; const s = segs[cand];
        const nxt = key(s[0]) === key(end) ? s[1] : s[0];
        if (dir) line.push(nxt); else line.unshift(nxt);
      }
    }
    lines.push(line);
  }
  return lines;
}

const r1 = (v) => Math.round(v * 10) / 10;
function pathOf(lines, sx, sy, minLen) {
  let d = '';
  for (const l of lines) {
    if (l.length < minLen) continue;
    let prev = null;
    l.forEach((p, k) => {
      const x = r1(p[0] * sx), y = r1(p[1] * sy);
      if (k && prev && Math.abs(prev[0] - x) < 0.6 && Math.abs(prev[1] - y) < 0.6 && k < l.length - 1) return;
      d += (k ? 'L' : 'M') + x + ' ' + y; prev = [x, y];
    });
  }
  return d;
}

/**
 * strataSVG(seedString, options) -> SVG markup string
 * tone: 'dark' (bone lines on transparent) | 'light' (ink lines)
 */
export function strataSVG(seedStr, o = {}) {
  const seed = hashSeed(seedStr);
  const r = rng(seed);
  const W = o.w || 1600, H = o.h || 900;
  const cols = o.cols || 110, rows = Math.round(cols * H / W);
  const levels = o.levels || 34;
  const f = field(seed, cols, rows, { scale: o.scale || (0.9 + r() * 0.8), warp: o.warp ?? (0.5 + r() * 0.7), tilt: o.tilt ?? 1.1, tiltSign: r() > 0.5 ? 1 : -1 });
  let mn = Infinity, mx = -Infinity; for (const v of f) { if (v < mn) mn = v; if (v > mx) mx = v; }
  const sx = W / cols, sy = H / rows;
  const accent = o.accent === false ? -1 : Math.floor(levels * (0.35 + r() * 0.4));
  const stroke = o.tone === 'light' ? '#111111' : '#E9E5DC';
  let paths = '';
  for (let k = 1; k < levels; k++) {
    const lv = mn + (mx - mn) * (k / levels);
    const d = pathOf(contour(f, cols, rows, lv), sx, sy, 4);
    if (!d) continue;
    const isAcc = k === accent;
    const op = isAcc ? (o.tone === 'light' ? 0.9 : 0.85) : (0.14 + 0.36 * Math.pow(k / levels, 1.2)) * (o.intensity || 1);
    paths += `<path d="${d}" stroke="${isAcc ? (o.tone === 'light' ? '#C2410C' : '#FF5A1F') : stroke}" stroke-opacity="${op.toFixed(2)}"${isAcc ? ' class="strata-accent"' : ''}/>`;
  }
  if (o.raw) return paths;
  const cls = o.cls ? ` class="${o.cls}"` : '';
  return `<svg${cls} viewBox="0 0 ${W} ${H}" preserveAspectRatio="${o.par || 'xMidYMid slice'}" fill="none" stroke-width="${o.sw || 1}" vector-effect="non-scaling-stroke" aria-hidden="true" focusable="false">${paths}</svg>`;
}
