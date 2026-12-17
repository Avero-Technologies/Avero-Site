// Build-time geography helpers: decode world-atlas TopoJSON and rasterize land
// to an equirectangular bit mask (lon -180..180, lat 90..-90).
import fs from 'node:fs';

function decodeArcs(topo) {
  const t = topo.transform;
  return topo.arcs.map((arc) => {
    let x = 0, y = 0;
    return arc.map((p) => {
      if (t) { x += p[0]; y += p[1]; return [x * t.scale[0] + t.translate[0], y * t.scale[1] + t.translate[1]]; }
      return p;
    });
  });
}

function ringsOf(topo) {
  const arcs = decodeArcs(topo);
  const arcPts = (i) => (i >= 0 ? arcs[i] : arcs[~i].slice().reverse());
  const ring = (idxs) => { const out = []; idxs.forEach((i, k) => { const pts = arcPts(i); out.push(...(k ? pts.slice(1) : pts)); }); return out; };
  const rings = [];
  const walk = (g) => {
    if (g.type === 'GeometryCollection') g.geometries.forEach(walk);
    else if (g.type === 'Polygon') g.arcs.forEach((r) => rings.push(ring(r)));
    else if (g.type === 'MultiPolygon') g.arcs.forEach((p) => p.forEach((r) => rings.push(ring(r))));
  };
  Object.values(topo.objects).forEach(walk);
  return rings;
}

// Even-odd scanline fill. Rings that wrap the antimeridian (Antarctica) are
// closed along the south edge by the source data, so planar fill works.
export function landMask(file, W = 720, H = 360) {
  const topo = JSON.parse(fs.readFileSync(file, 'utf8'));
  const rings = ringsOf(topo);
  const bits = new Uint8Array(W * H);
  const edges = [];
  for (const r of rings) {
    for (let i = 0; i < r.length - 1; i++) {
      const [x1, y1] = r[i], [x2, y2] = r[i + 1];
      if (Math.abs(x2 - x1) > 180) continue; // skip antimeridian jumps
      edges.push([(x1 + 180) / 360 * W, (90 - y1) / 180 * H, (x2 + 180) / 360 * W, (90 - y2) / 180 * H]);
    }
  }
  for (let row = 0; row < H; row++) {
    const y = row + 0.5; const xs = [];
    for (const [ax, ay, bx, by] of edges) {
      if ((ay <= y && by > y) || (by <= y && ay > y)) xs.push(ax + (y - ay) / (by - ay) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const a = Math.max(0, Math.ceil(xs[k] - 0.5)), b = Math.min(W - 1, Math.floor(xs[k + 1] - 0.5));
      for (let c = a; c <= b; c++) bits[row * W + c] = 1;
    }
  }
  // Antarctica: fill everything south of the first land row near the pole if the ring was open.
  for (let row = H - 1; row > H * 0.93; row--) for (let c = 0; c < W; c++) bits[row * W + c] = 1;
  return { W, H, bits };
}

export function packMask({ W, H, bits }) {
  const bytes = new Uint8Array(Math.ceil(W * H / 8));
  for (let i = 0; i < W * H; i++) if (bits[i]) bytes[i >> 3] |= 1 << (i & 7);
  return { w: W, h: H, b: Buffer.from(bytes).toString('base64') };
}

export const isLand = ({ W, H, bits }, lat, lon) => {
  const c = Math.min(W - 1, Math.max(0, Math.floor((lon + 180) / 360 * W)));
  const r = Math.min(H - 1, Math.max(0, Math.floor((90 - lat) / 180 * H)));
  return bits[r * W + c] === 1;
};
