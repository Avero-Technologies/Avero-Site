/* Avero hero: "The Perimeter". Three.js r170 dot globe, Islamabad node,
   glacier arcs, geodesic fresnel shell, threat particles that flash the shell.
   Inlined into index.html as a module (file:// safe: no local fetches). */
const host = document.getElementById('hero');
const canvas = host && host.querySelector('.hero__canvas');
const S = (window.AVERO_HERO = window.AVERO_HERO || { p: 0 });
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = innerWidth < 768;
let started = false, failed = false;

function fallback(reason) {
  if (started || failed) return; failed = true;
  document.documentElement.classList.add('hero-fallback');
  host.classList.add('is-live');
  const fb = host.querySelector('.hero__fallback');
  if (fb && window.AveroGlobe2D) {
    const desk = innerWidth >= 768;
    window.AveroGlobe2D(fb, { samples: desk ? 26000 : 12000, cx: desk ? 0.7 : 0.5, cy: desk ? 0.78 : 0.55, r: desk ? 0.62 : 0.46, dot: desk ? 1.6 : 1.3, speed: 0.04, fps: 30 });
  }
  if (window.AVERO_LOG) window.AVERO_LOG('hero fallback: ' + reason);
}
function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}
const seg = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const DEG = Math.PI / 180;

const NOGL = /[?&]nogl/.test(location.search); // measurement switch: skip the hero scene entirely
if (!host || !canvas || NOGL) { /* not on this page, or disabled for profiling */ }
else if (!hasWebGL()) fallback('no webgl');
else {
  const guard = setTimeout(() => fallback('timeout'), 12000);
  start().then(() => clearTimeout(guard)).catch((e) => { clearTimeout(guard); fallback(e && e.message || e); });
}

async function start() {
  const THREE = await import('three');
  let Post = null;
  if (!mobile && !reduced) {
    try {
      const [a, b, c, d] = await Promise.all([
        import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'),
        import('three/addons/postprocessing/UnrealBloomPass.js'), import('three/addons/postprocessing/OutputPass.js')]);
      Post = { EffectComposer: a.EffectComposer, RenderPass: b.RenderPass, UnrealBloomPass: c.UnrealBloomPass, OutputPass: d.OutputPass };
    } catch (e) { Post = null; }
  }
  if (failed) return;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
  const DPR = Math.min(devicePixelRatio || 1, mobile ? 2 : 1.5);
  renderer.setPixelRatio(DPR);
  renderer.setClearColor(0x000000, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  const world = new THREE.Group(); scene.add(world);
  const globe = new THREE.Group(); world.add(globe);

  const v3 = (lat, lon, r = 1) => {
    const phi = (90 - lat) * DEG, th = (lon + 180) * DEG;
    return new THREE.Vector3(-Math.sin(phi) * Math.cos(th) * r, Math.cos(phi) * r, Math.sin(phi) * Math.sin(th) * r);
  };

  // ---------- land dots (Fibonacci sphere, land only)
  const isLand = window.AveroLand.isLand;
  const N = mobile ? 30000 : 78000;
  const pos = [], phase = [], lats = [];
  const gold = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i + 0.5) / N * 2, r = Math.sqrt(1 - y * y), t = gold * i;
    const x = Math.cos(t) * r, z = Math.sin(t) * r;
    const lat = Math.asin(y) / DEG; let lon = Math.atan2(z, -x) / DEG - 180; if (lon < -180) lon += 360;
    if (!isLand(lat, lon)) continue;
    pos.push(x, y, z); phase.push(Math.random() * 6.283); lats.push(Math.abs(lat) / 90);
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  dg.setAttribute('aPhase', new THREE.Float32BufferAttribute(phase, 1));
  dg.setAttribute('aLat', new THREE.Float32BufferAttribute(lats, 1));
  const dotMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uIntro: { value: 0 }, uSize: { value: (mobile ? 9 : 10.5) * DPR }, uGain: { value: 0.78 } },
    vertexShader: `attribute float aPhase; attribute float aLat; uniform float uTime, uIntro, uSize; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vec3 n = normalize(normalMatrix * position);
        float facing = dot(n, normalize(-mv.xyz));
        float intro = smoothstep(aLat, aLat + 0.25, uIntro * 1.3);
        float tw = 0.82 + 0.18 * sin(uTime * 1.3 + aPhase);
        vA = smoothstep(-0.05, 0.55, facing) * intro * tw;
        gl_PointSize = uSize / -mv.z * (0.55 + 0.45 * max(facing, 0.0));
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uGain; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.18, d) * vA; if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.89,0.86,0.81) * uGain, a);
#include <colorspace_fragment>
 }`,
  });
  globe.add(new THREE.Points(dg, dotMat));

  // body + rim
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.992, 64, 48), new THREE.ShaderMaterial({
    uniforms: { uIntro: { value: 0 } },
    vertexShader: `varying float vF; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vec3 n = normalize(normalMatrix*normal); vF = 1.0 - abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uIntro; varying float vF; void main(){ vec3 c = mix(vec3(0.0034,0.0034,0.0042), vec3(0.03,0.028,0.026), pow(vF, 3.0) * uIntro); gl_FragColor = vec4(c, 1.0);
#include <colorspace_fragment>
 }`,
  }));
  body.renderOrder = -1; globe.add(body);

  // ---------- Islamabad node + pulse
  const ISB = { lat: 33.68, lon: 73.04 };
  const isbV = v3(ISB.lat, ISB.lon, 1.004);
  const sig = new THREE.Color(0xff5a1f);
  const nodeMat = new THREE.MeshBasicMaterial({ color: sig.clone().multiplyScalar(3.2), toneMapped: false });
  const node = new THREE.Mesh(new THREE.SphereGeometry(0.014, 16, 12), nodeMat); node.position.copy(isbV); globe.add(node);
  const rings = [];
  for (let k = 0; k < 2; k++) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color: sig.clone().multiplyScalar(2), transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
    m.position.copy(isbV); m.lookAt(isbV.clone().multiplyScalar(2)); m.userData.off = k * 0.5; globe.add(m); rings.push(m);
  }

  // ---------- arcs to regions
  const dests = [
    { n: 'North America', lat: 40.71, lon: -74.0 }, { n: 'North America', lat: 43.65, lon: -79.38 },
    { n: 'Europe', lat: 51.5, lon: -0.12 }, { n: 'Europe', lat: 50.11, lon: 8.68 }, { n: 'Europe', lat: 59.33, lon: 18.07 },
    { n: 'Middle East', lat: 25.2, lon: 55.27 }, { n: 'Middle East', lat: 24.71, lon: 46.67 },
    { n: 'Asia', lat: 1.35, lon: 103.82 }, { n: 'Asia', lat: 35.68, lon: 139.69 },
  ];
  const arcs = [], ends = [];
  const RADIAL = 6, TUBE = 64;
  dests.forEach((d, i) => {
    const a = v3(ISB.lat, ISB.lon), b = v3(d.lat, d.lon);
    const ang = a.angleTo(b), lift = 1.06 + ang * 0.2;
    const c1 = a.clone().lerp(b, 0.28).normalize().multiplyScalar(lift), c2 = a.clone().lerp(b, 0.72).normalize().multiplyScalar(lift);
    const curve = new THREE.CubicBezierCurve3(a.clone().multiplyScalar(1.003), c1, c2, b.clone().multiplyScalar(1.003));
    const g = new THREE.TubeGeometry(curve, TUBE, mobile ? 0.004 : 0.0032, RADIAL, false);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xa9c4cf, transparent: true, opacity: 0.62, depthWrite: false }));
    g.setDrawRange(0, 0); m.userData = { total: g.index.count, delay: 0.25 + i * 0.22 }; globe.add(m); arcs.push(m);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), new THREE.MeshBasicMaterial({ color: 0xcfe0e6, transparent: true, opacity: 0 }));
    e.position.copy(b.clone().multiplyScalar(1.004)); e.userData.name = d.n; globe.add(e); ends.push(e);
  });

  // ---------- geodesic shell
  const SH_R = 1.18;
  const shellGeo = new THREE.IcosahedronGeometry(1, 3);
  const faceCount = shellGeo.attributes.position.count / 3;
  const flash = new Float32Array(shellGeo.attributes.position.count);
  shellGeo.setAttribute('aFlash', new THREE.BufferAttribute(flash, 1));
  const centers = [];
  { const p = shellGeo.attributes.position; for (let f = 0; f < faceCount; f++) { const c = new THREE.Vector3(); for (let k = 0; k < 3; k++) c.add(new THREE.Vector3().fromBufferAttribute(p, f * 3 + k)); centers.push(c.normalize()); } }
  const shellMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uFres: { value: 0.08 }, uIntro: { value: 0 } },
    vertexShader: `attribute float aFlash; varying float vF; varying float vFl; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vec3 n = normalize(normalMatrix*normal); vF = pow(1.0 - abs(dot(n, normalize(-mv.xyz))), 2.6); vFl = aFlash; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uFres, uIntro; varying float vF; varying float vFl; void main(){ vec3 c = vec3(0.913,0.898,0.862) * vF * uFres * uIntro + vec3(1.0,0.353,0.121) * vFl * (0.04 + 0.3 * vF); gl_FragColor = vec4(c, 1.0);
#include <colorspace_fragment>
 }`,
  });
  const shell = new THREE.Group(); world.add(shell);
  const shellFaces = new THREE.Mesh(shellGeo, shellMat); shell.add(shellFaces);
  const edgeMat = new THREE.LineBasicMaterial({ color: 0xe9e5dc, transparent: true, opacity: 0, depthWrite: false });
  shell.add(new THREE.LineSegments(new THREE.EdgesGeometry(shellGeo), edgeMat));
  shell.scale.setScalar(SH_R);

  // ---------- threat particles
  const POOL = 200;
  const tp = new Float32Array(POOL * 3), tv = new Float32Array(POOL * 3), talive = new Uint8Array(POOL), tdef = new Uint8Array(POOL), ta = new Float32Array(POOL);
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tg.setAttribute('aA', new THREE.BufferAttribute(ta, 1));
  const tMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uSize: { value: 30 * DPR } },
    vertexShader: `attribute float aA; varying float vA; uniform float uSize; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vA = aA; gl_PointSize = uSize / -mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.0,d) * vA; if(a<0.01) discard; gl_FragColor = vec4(vec3(1.0,0.36,0.13)*2.2*a, a);
#include <colorspace_fragment>
 }`,
  });
  world.add(new THREE.Points(tg, tMat));
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  function spawn() {
    for (let i = 0; i < POOL; i++) {
      if (talive[i]) continue;
      // threats only arrive from the right, away from the text column
      tmp.set(3.6 + Math.random() * 2.4, (Math.random() - 0.4) * 3.2, (Math.random() - 0.3) * 2.4);
      tmp2.set(0.2 + Math.random() * 0.6, (Math.random() - 0.5) * 1.0, (Math.random() - 0.1) * 0.8);
      const dir = tmp2.sub(tmp).normalize().multiplyScalar(1.2 + Math.random() * 0.8);
      tp[i * 3] = tmp.x; tp[i * 3 + 1] = tmp.y; tp[i * 3 + 2] = tmp.z; tv[i * 3] = dir.x; tv[i * 3 + 1] = dir.y; tv[i * 3 + 2] = dir.z;
      talive[i] = 1; tdef[i] = 0; ta[i] = 0; return;
    }
  }
  const invShell = new THREE.Matrix4();
  function hit(i) {
    tmp.set(tp[i * 3], tp[i * 3 + 1], tp[i * 3 + 2]);
    invShell.copy(shell.matrixWorld).invert(); tmp.applyMatrix4(invShell).normalize();
    let best = 0, bd = -2; for (let f = 0; f < faceCount; f++) { const d = centers[f].dot(tmp); if (d > bd) { bd = d; best = f; } }
    flash[best * 3] = flash[best * 3 + 1] = flash[best * 3 + 2] = 0.65;
    if (Math.random() < 0.55) { // deflect
      tmp.set(tp[i * 3], tp[i * 3 + 1], tp[i * 3 + 2]).normalize(); tmp2.set(tv[i * 3], tv[i * 3 + 1], tv[i * 3 + 2]);
      tmp2.reflect(tmp).multiplyScalar(0.6); if (tmp2.x < 0.1) { talive[i] = 2; return; } tv[i * 3] = tmp2.x; tv[i * 3 + 1] = tmp2.y; tv[i * 3 + 2] = tmp2.z; tdef[i] = 1;
    } else { talive[i] = 2; } // dissolve
  }

  // ---------- post
  let composer = null, bloom = null;
  if (Post) {
    composer = new Post.EffectComposer(renderer);
    composer.addPass(new Post.RenderPass(scene, camera));
    bloom = new Post.UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.4, 0.82);
    // bloom only lights the Islamabad node and flashes: render its blur chain at 60% resolution (visually identical, far cheaper)
    const bloomSize = bloom.setSize.bind(bloom);
    bloom.setSize = (bw, bh) => bloomSize(Math.max(1, Math.round(bw * 0.6)), Math.max(1, Math.round(bh * 0.6)));
    composer.addPass(bloom); composer.addPass(new Post.OutputPass());
  }

  // ---------- layout
  let W = 1, H = 1;
  function resize() {
    const r = canvas.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
    renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
    if (composer) { composer.setPixelRatio(DPR); composer.setSize(W, H); }
  }
  resize(); addEventListener('resize', resize);

  // pointer
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, px: -1, py: -1 };
  const ring = document.querySelector('.ring'), label = host.querySelector('.hero__label');
  const rp = { x: 0, y: 0 };
  host.addEventListener('pointermove', (e) => {
    const r = host.getBoundingClientRect();
    ptr.tx = (e.clientX - r.left) / r.width * 2 - 1; ptr.ty = (e.clientY - r.top) / r.height * 2 - 1;
    ptr.px = e.clientX - r.left; ptr.py = e.clientY - r.top; ptr.cx = e.clientX; ptr.cy = e.clientY;
    if (ring && e.pointerType === 'mouse') ring.classList.toggle('on', ptr.tx > -0.05);
  });
  host.addEventListener('pointerleave', () => { ptr.tx = ptr.ty = 0; ptr.px = -1; if (ring) ring.classList.remove('on'); if (label) label.classList.remove('on'); });

  // visibility
  let onscreen = true, tabVisible = !document.hidden, raf = 0;
  // one animation loop for the page: ride gsap.ticker (which also drives Lenis and ScrollTrigger) when present
  const ticker = window.gsap && window.gsap.ticker; let ticking = false;
  function stopLoop() { if (ticking) { ticker.remove(tickFn); ticking = false; } }
  function tickFn() { if (!onscreen || !tabVisible) { stopLoop(); return; } const now = performance.now(); const dt = Math.min(0.05, (now - last) / 1000); last = now; render(now, dt); }
  new IntersectionObserver((e) => { onscreen = e[0].isIntersecting; if (!onscreen) stopLoop(); kick(); }, { threshold: 0 }).observe(host);
  document.addEventListener('visibilitychange', () => { tabVisible = !document.hidden; if (!tabVisible) stopLoop(); kick(); });
  function kick() {
    if (reduced || !onscreen || !tabVisible) return;
    if (ticker) { if (!ticking) { ticking = true; last = performance.now(); ticker.add(tickFn); } }
    else if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  // ---------- frame
  const isbAz = Math.atan2(isbV.x, isbV.z);
  let rotY = -isbAz - 1.15, autoT = 0, last = performance.now(), t0 = last, spawnAcc = 0;
  const shot = window.AVERO_SHOT;
  const markEl = host.querySelector('.hero__mark'); let markLast = '', flashWas = true, labelOn = false;
  function render(now, dt) {
    const t = (now - t0) / 1000;
    const p = mobile ? 0.12 : Math.min(1, Math.max(0, S.p || 0));
    const intro = shot ? 1 : Math.min(1, t / 1.4);
    // scroll segments
    const s1 = ease(seg(p, 0, 0.3)), s2 = seg(p, 0.3, 0.6), s3 = ease(seg(p, 0.6, 0.95));
    // camera + framing
    const zBase = mobile ? 3.25 : 3.35;
    camera.position.set(0, 0, lerp(lerp(zBase, zBase * 0.86, s1), 5.0, s3));
    const cx = mobile ? 0.5 : lerp(0.7, 0.69, s3), cy = mobile ? 0.56 : lerp(0.78, 0.5, s3);
    camera.setViewOffset(W, H, W * (0.5 - cx), H * (0.5 - cy), W, H);
    // rotation
    autoT += dt * 0.04;
    ptr.x += (ptr.tx - ptr.x) * 0.06; ptr.y += (ptr.ty - ptr.y) * 0.06;
    const targetY = -isbAz; let free = rotY + autoT;
    const dy = ((targetY - free) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    globe.rotation.y = free + dy * s3;
    globe.rotation.x = lerp(0.38, ISB.lat * DEG * 0.85, s3);
    world.rotation.x = ptr.y * 8 * DEG * 0.5; world.rotation.y = ptr.x * 8 * DEG;
    // shell
    const sScale = lerp(SH_R, 1.1, s3);
    shell.scale.setScalar(sScale); shell.rotation.y = globe.rotation.y * 0.35 + t * 0.01; shell.rotation.x = 0.2;
    edgeMat.opacity = intro * lerp(0.085, 0.4, s3) * (1 - seg(p, 0.92, 1) * 0.6);
    shellMat.uniforms.uFres.value = lerp(0.035, 0.1, s3); shellMat.uniforms.uIntro.value = intro;
    dotMat.uniforms.uTime.value = t; dotMat.uniforms.uIntro.value = intro; body.material.uniforms.uIntro.value = intro;
    // arcs
    arcs.forEach((m) => {
      const ta2 = shot ? 1 : seg(t, m.userData.delay + 0.6, m.userData.delay + 3.1);
      const k = Math.max(ta2, s1 > 0.01 ? Math.min(1, s1 * 1.6) : 0);
      const unit = RADIAL * 6; m.geometry.setDrawRange(0, Math.floor(m.userData.total * ease(k) / unit) * unit);
    });
    ends.forEach((e, i) => { e.material.opacity = Math.min(1, arcs[i].geometry.drawRange.count / arcs[i].userData.total) * 0.9; });
    // pulse
    rings.forEach((m) => { const q = ((t * 0.55 + m.userData.off) % 1); m.scale.setScalar(0.01 + q * 0.07); m.material.opacity = (1 - q) * 0.9 * intro; });
    // threats
    const rate = (mobile ? 6 : (p < 0.3 ? 3 : p < 0.62 ? 28 : 8));
    spawnAcc += rate * dt; while (spawnAcc > 1) { spawn(); spawnAcc -= 1; }
    world.updateMatrixWorld(true);
    const lim = SH_R * sScale / SH_R;
    for (let i = 0; i < POOL; i++) {
      if (!talive[i]) { ta[i] = 0; tp[i * 3 + 2] = -50; continue; }
      if (talive[i] === 2) { ta[i] -= dt * 4; if (ta[i] <= 0) talive[i] = 0; continue; }
      tp[i * 3] += tv[i * 3] * dt; tp[i * 3 + 1] += tv[i * 3 + 1] * dt; tp[i * 3 + 2] += tv[i * 3 + 2] * dt;
      if (tdef[i]) { ta[i] -= dt * 2.2; if (ta[i] <= 0) { talive[i] = 0; continue; } } else ta[i] = Math.min(0.9, ta[i] + dt * 3);
      const d = Math.hypot(tp[i * 3], tp[i * 3 + 1], tp[i * 3 + 2]);
      if (!tdef[i] && d < lim) hit(i);
      if (tdef[i] && d > 7) talive[i] = 0;
    }
    tg.attributes.position.needsUpdate = true; tg.attributes.aA.needsUpdate = true;
    const decay = Math.exp(-dt / 0.18); let any = false;
    for (let i = 0; i < flash.length; i++) { if (flash[i] > 0.002) { flash[i] *= decay; any = true; } else flash[i] = 0; }
    if (any || flashWas) shellGeo.attributes.aFlash.needsUpdate = true; // upload only while something is fading
    flashWas = any;
    // mark overlay
    if (markEl) { const mo = (seg(p, 0.86, 1) * 0.9).toFixed(3); if (mo !== markLast) { markLast = mo; markEl.style.opacity = mo; } }
    if (composer) composer.render(); else renderer.render(scene, camera);
    // hover labels
    if (label && ptr.px >= 0) {
      let hitName = null, hx = 0, hy = 0;
      for (const e of ends) {
        e.getWorldPosition(tmp); const facing = tmp.clone().normalize().dot(camera.position.clone().sub(tmp).normalize());
        if (facing < 0.05 || e.material.opacity < 0.5) continue;
        tmp.project(camera); const sx = (tmp.x + 1) / 2 * W, sy = (1 - tmp.y) / 2 * H;
        if (Math.hypot(sx - ptr.px, sy - ptr.py) < 26) { hitName = e.userData.name; hx = sx; hy = sy; break; }
      }
      if (hitName) { if (label.textContent !== hitName) label.textContent = hitName; label.style.left = hx + 'px'; label.style.top = hy + 'px'; if (!labelOn) { labelOn = true; label.classList.add('on'); } } else if (labelOn) { labelOn = false; label.classList.remove('on'); }
    }
    if (ring && ptr.cx != null && (Math.abs(ptr.cx - rp.x) > 0.2 || Math.abs(ptr.cy - rp.y) > 0.2)) { rp.x += (ptr.cx - rp.x) * 0.15; rp.y += (ptr.cy - rp.y) * 0.15; ring.style.transform = `translate3d(${rp.x.toFixed(1)}px,${rp.y.toFixed(1)}px,0)`; }
  }
  function frame(now) {
    raf = 0; if (!onscreen || !tabVisible) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    render(now, dt); raf = requestAnimationFrame(frame);
  }
  started = true; host.classList.add('is-live');
  if (reduced) { t0 = performance.now() - 6000; render(performance.now(), 0); addEventListener('resize', () => render(performance.now(), 0)); }
  else kick();
  window.AVERO_HERO_READY = true;
}
