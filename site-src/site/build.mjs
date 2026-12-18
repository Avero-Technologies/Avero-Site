#!/usr/bin/env node
import crypto from 'node:crypto';
// Avero Technologies v3 ("BASTION"). Zero-dependency static site builder.
// Usage: node site/build.mjs   ->  writes ./dist
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { esc, slugify, arr, str, readJSON, fmtDate, initials, parseFrontMatter, markdown } from './lib/md.mjs';
import { strataSVG } from './lib/strata.mjs';
import { landMask, packMask } from './lib/geo.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const DIST = path.join(ROOT, 'dist');
const CONTENT = path.join(ROOT, 'content');
const t0 = Date.now();

/* ------------------------------------------------------------ content */
const company = readJSON(path.join(CONTENT, 'company.json'), {});
const services = arr(readJSON(path.join(CONTENT, 'services.json'), [])).map((s) => ({ ...s, slug: slugify(s.slug || s.name), engagement: s.engagement || {} }));
const solutions = arr(readJSON(path.join(CONTENT, 'solutions.json'), [])).map((s) => ({ ...s, slug: slugify(s.slug || s.name) }));
const industries = arr(readJSON(path.join(CONTENT, 'industries.json'), [])).map((s) => ({ ...s, slug: slugify(s.slug || s.name) }));
const svcBySlug = new Map(services.map((s) => [s.slug, s]));
const EMAIL = company.email || 'contact@averotechnologies.com';

const posts = [];
for (const f of fs.readdirSync(path.join(CONTENT, 'posts')).filter((f) => f.endsWith('.md'))) {
  const { data, body } = parseFrontMatter(fs.readFileSync(path.join(CONTENT, 'posts', f), 'utf8'));
  const ctx = { headings: [], ids: new Set() };
  const html = markdown(body, ctx);
  posts.push({
    slug: slugify(f.replace(/\.md$/, '')), title: str(data.title), date: str(data.date), category: str(data.category, 'Field Notes'),
    author: str(data.author, 'Avero Engineering'), excerpt: str(data.excerpt), tags: arr(data.tags).map(String),
    words: body.split(/\s+/).length, readingTime: str(data.readingTime, `${Math.max(1, Math.round(body.split(/\s+/).length / 220))} min read`), featured: data.featured === true, html, headings: ctx.headings,
  });
}
posts.sort((a, b) => b.date.localeCompare(a.date));
const postCats = [...new Set(posts.map((p) => p.category))];

const CATS = [
  { name: 'Cloud Security', glyph: 'security', label: 'Security', blurb: 'Harden identity, network, workloads and logging across AWS, Azure and Google Cloud.' },
  { name: 'DevSecOps', glyph: 'devsecops', label: 'DevSecOps', blurb: 'Security checks in every pull request, pipeline and dependency, without slowing delivery.' },
  { name: 'DevOps & Platform', glyph: 'devops', label: 'DevOps and Platform', blurb: 'Pipelines, platforms and infrastructure as code that engineers actually adopt.' },
  { name: 'Compliance & Audit', glyph: 'compliance', label: 'Compliance and Audit', blurb: 'Working controls and organized evidence for SOC 2, ISO/IEC 27001, PCI DSS and more.' },
  { name: 'Reliability & Scaling', glyph: 'reliability', label: 'Reliability and Scale', blurb: 'SLOs, observability, load tests and recovery plans for systems that must stay up.' },
  { name: 'Cloud & Infrastructure', glyph: 'cloud', label: 'Cloud', blurb: 'Landing zones, migrations and cost-aware architecture, built as code.' },
  { name: 'Data, AI & Automation', glyph: 'data', label: 'Data, AI and Automation', blurb: 'Secure data platforms, ML infrastructure and automation for repetitive operations.' },
].map((c, i) => ({ ...c, i, slug: slugify(c.name), services: services.filter((s) => s.category === c.name) }));
const catOf = (name) => CATS.find((c) => c.name === name) || CATS[0];
const POSTMAP = {
  'Cloud Security': ['Cloud Security', 'Incident Response'], DevSecOps: ['DevSecOps', 'Cloud Security'], 'DevOps & Platform': ['DevOps', 'Kubernetes'],
  'Compliance & Audit': ['Compliance'], 'Reliability & Scaling': ['Reliability', 'Architecture', 'Incident Response'],
  'Cloud & Infrastructure': ['Architecture', 'DevOps'], 'Data, AI & Automation': ['Architecture', 'DevSecOps'],
};
function relatedPosts(svc, n = 3) {
  const toks = new Set(`${svc.name} ${arr(svc.tools).join(' ')}`.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 3));
  return posts.map((p) => {
    let sc = (POSTMAP[svc.category] || []).includes(p.category) ? 3 : 0;
    `${p.title} ${p.tags.join(' ')}`.toLowerCase().split(/[^a-z0-9]+/).forEach((t) => { if (toks.has(t)) sc += 1; });
    return [sc, p];
  }).filter((x) => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, n).map((x) => x[1]);
}

/* ------------------------------------------------------------- icons */
const ARROW = '<svg class="arrow-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
const ARROW_UR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.25" aria-hidden="true"><path d="M6 18 18 6M8 6h10v10"/></svg>';
const CHEV = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="m2 4 4 4 4-4"/></svg>';
const PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M12 4v16M4 12h16"/></svg>';
const SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>';
const GLYPHS = {
  security: '<path pathLength="1" d="M8 31 24 15l16 16"/><path pathLength="1" d="M13 36l11-11 11 11"/><path pathLength="1" d="M18 41l6-6 6 6"/>',
  devsecops: '<path pathLength="1" d="M33.9 14.1A14 14 0 1 1 14.1 14.1"/><path pathLength="1" d="M19 10.5h10M24 6v9"/>',
  devops: '<path pathLength="1" d="M6 24a10 10 0 0 1 20 0 10 10 0 0 1-20 0"/><path pathLength="1" d="M22 24a10 10 0 0 1 20 0 10 10 0 0 1-20 0"/>',
  compliance: '<path pathLength="1" d="M11 8v32"/><path pathLength="1" d="M15 12h22M15 20h22M15 28h22M15 36h14"/>',
  reliability: '<path pathLength="1" d="M5 13h38M5 35h38"/><path pathLength="1" d="M5 24c4.5-9 8.5-9 12 0s7.5 9 12 0 8-9 14 0"/>',
  cloud: '<circle pathLength="1" cx="24" cy="11" r="3.5"/><circle pathLength="1" cx="11" cy="35" r="3.5"/><circle pathLength="1" cx="37" cy="35" r="3.5"/><path pathLength="1" d="M22.2 14 12.8 32M25.8 14l9.4 18M14.5 35h19"/>',
  data: '<path pathLength="1" d="M10 10h28v28H10z"/><path pathLength="1" d="M10 24h28M24 10v28"/><path pathLength="1" d="M10 38 38 10"/>',
};
const glyph = (k, cls = '') => `<svg class="glyph ${cls}" viewBox="0 0 48 48" aria-hidden="true" focusable="false">${GLYPHS[k] || GLYPHS.security}</svg>`;
const MARK = (cls = '') => `<svg class="${cls}" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M4.5 27.5 16 4.5l11.5 23" stroke="currentColor" stroke-width="2.2" stroke-linejoin="miter"/><path d="M10.4 21.2 16 16.6l5.6 4.6" stroke="#FF5A1F" stroke-width="2.2"/></svg>`;
const FAVICON = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#0A0A0B"/><path d="M6 26 16 6l10 20" fill="none" stroke="#E9E5DC" stroke-width="2.4"/><path d="M11 20.6 16 16.5l5 4.1" fill="none" stroke="#FF5A1F" stroke-width="2.4"/></svg>')}`;

/* ------------------------------------------------------------ helpers */
const pad = (n) => String(n).padStart(2, '0');
function hl(text, n = 1, tag = 'em') {
  const w = String(text).trim().split(/\s+/);
  if (w.length <= n) return `<${tag}>${esc(text)}</${tag}>`;
  return `${esc(w.slice(0, -n).join(' '))} <${tag}>${esc(w.slice(-n).join(' '))}</${tag}>`;
}
const firstSentence = (s) => (String(s).match(/^.*?[.?](\s|$)/) || [s])[0].trim();
const sizeCls = (name) => { const longest = Math.max(...name.split(/\s+/).map((x) => x.length)); return name.length > 34 || longest > 15 ? 'sz-xl' : name.length > 20 || longest > 12 ? 'sz-l' : ''; };
const mono = (t, extra = '') => `<p class="mono eyebrow"${extra}>${t}</p>`;
const crumbs = (rel, items) => `<nav class="crumbs mono" aria-label="Breadcrumb"><ol><li><a href="${rel}index.html">Avero</a></li>${items.map(([l, h], k) => `<li>${h && k < items.length - 1 ? `<a href="${h}">${esc(l)}</a>` : `<span aria-current="page">${esc(l)}</span>`}</li>`).join('')}</ol></nav>`;
const VER = crypto.createHash('sha1').update(['site.css', 'main.js', 'globe2d.js', 'motion-numbers.css', 'motion-numbers.js', 'motion-text.css', 'motion-text.js', 'motion-micro.css', 'motion-micro.js'].map((f) => fs.readFileSync(path.join(HERE, 'assets', f))).join('')).digest('hex').slice(0, 10);
const ART = new Map();
const art = (seed, o = {}) => {
  if (o.raw || o.cls || o.inline) return strataSVG(seed, o);
  const svg = strataSVG(seed, o).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  const name = crypto.createHash('sha1').update(svg).digest('hex').slice(0, 12) + '.svg';
  ART.set(name, svg);
  return `<img class="art-img" src="/assets/art/${name}" alt="" aria-hidden="true" ${o.eager ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"'} decoding="async" width="${o.w || 1600}" height="${o.h || 900}">`;
};
const cols = () => '<div class="cols" aria-hidden="true"><div><div></div></div></div>';
const faqHTML = (faqs) => `<div class="faq">${arr(faqs).map((f) => `<details><summary><span>${esc(f.q)}</span><i aria-hidden="true"></i></summary><div class="acc"><div class="a">${esc(f.a)}</div></div></details>`).join('')}</div>`;
const priceModel = (s) => (/fractional/.test(s.slug) ? 'Monthly retainer' : 'Fixed price against an agreed scope');

/* ------------------------------------------------------------- chrome */
const featuredPost = posts.find((p) => p.featured) || posts[0];
function header(rel, active) {
  const svcMega = `<div class="mega" id="mega-services" role="region" aria-label="Services"><div class="wrap">
    <div class="mega__col">${CATS.map((c) => `<a class="mega__item" href="${rel}services/index.html#${c.slug}">${glyph(c.glyph)}<div><b>${esc(c.label)}</b><span>${esc(c.blurb)}</span></div></a>`).join('')}
      <a class="mega__item" href="${rel}services/index.html"><span aria-hidden="true"></span><div><b>All ${services.length} services</b><span>The full catalogue, grouped by practice.</span></div></a></div>
    <div class="mega__side"><a class="mega__feature" href="${rel}insights/${featuredPost.slug}.html"><div class="art">${art(featuredPost.slug, { cols: 44, levels: 16, w: 600, h: 300, intensity: 1.3 })}</div><p class="mono muted">Field Notes</p><p class="mega__feature-t">${esc(featuredPost.title)}</p></a></div>
  </div></div>`;
  const solMega = `<div class="mega" id="mega-solutions" role="region" aria-label="Solutions"><div class="wrap">
    <div class="mega__col mega__col--3" style="grid-column: span 9">${solutions.map((s) => `<a class="mega__item mega__item--plain" href="${rel}solutions/${s.slug}.html"><div><b>${esc(s.name)}</b><span>${esc(s.tagline)}</span></div></a>`).join('')}</div>
    <div class="mega__side" style="grid-column: 10 / span 3"><p class="mono muted">Solutions</p><p style="color:#a8a49c;font-size:15px">Packaged programs that combine several services, each with phases and a defined timeline.</p><a class="link" href="${rel}solutions/index.html">All solutions ${ARROW}</a></div>
  </div></div>`;
  const coMega = `<div class="mega" id="mega-company" role="region" aria-label="Company"><div class="wrap">
    <div class="mega__col" style="grid-column: span 8">
      <a class="mega__item mega__item--plain" href="${rel}about.html"><div><b>About Avero</b><span>Why we exist, how we work and who does the work.</span></div></a>
      <a class="mega__item mega__item--plain" href="${rel}careers.html"><div><b>Careers</b><span>Security, platform and reliability engineers.</span></div></a>
      <a class="mega__item mega__item--plain" href="${rel}industries/index.html"><div><b>Industries</b><span>${industries.length} sectors and the regulations they answer to.</span></div></a>
      <a class="mega__item mega__item--plain" href="${rel}security.html"><div><b>Security and disclosure</b><span>How to report a vulnerability to us.</span></div></a>
      <a class="mega__item mega__item--plain" href="${rel}contact.html"><div><b>Contact</b><span>${esc(EMAIL)}</span></div></a>
      <a class="mega__item mega__item--plain" href="${rel}privacy.html"><div><b>Privacy</b><span>What this site does and does not collect.</span></div></a>
    </div>
    <div class="mega__side" style="grid-column: 10 / span 3"><p class="mono muted">Islamabad, PK</p><p style="font-size:40px;letter-spacing:-.04em;line-height:1;margin:10px 0 6px" class="tnum" data-clock>--:--</p><p style="color:#a8a49c;font-size:15px">Local time at our base. Working with clients worldwide.</p></div>
  </div></div>`;
  const cur = (k) => (active === k ? ' aria-current="page"' : '');
  return `<a class="skip" href="#main">Skip to content</a>
<div class="util"><div class="wrap"><a class="util__inc" href="${rel}contact.html#incident"><i aria-hidden="true"></i>Incident? Talk to an engineer &rarr;</a><nav aria-label="Utility"><a href="${rel}insights/index.html">Insights</a><a href="${rel}careers.html">Careers</a><a href="${rel}security.html">Security</a><a href="${rel}contact.html">Contact</a></nav></div></div>
<header class="nav"><div class="wrap">
  <a class="logo" href="${rel}index.html" aria-label="Avero Technologies home">${MARK()}<span>Avero</span><small>TECHNOLOGIES</small></a>
  <ul class="nav__links">
    <li><button type="button" data-mega="mega-services" aria-expanded="false" aria-controls="mega-services"${active === 'services' ? ' class="is-active"' : ''}>Services ${CHEV}</button></li>
    <li><button type="button" data-mega="mega-solutions" aria-expanded="false" aria-controls="mega-solutions">Solutions ${CHEV}</button></li>
    <li><a href="${rel}industries/index.html"${cur('industries')}>Industries</a></li>
    <li><a href="${rel}insights/index.html"${cur('insights')}>Insights</a></li>
    <li><button type="button" data-mega="mega-company" aria-expanded="false" aria-controls="mega-company">Company ${CHEV}</button></li>
  </ul>
  <div class="nav__cta"><a class="btn btn--sm" href="${rel}contact.html">Start a conversation ${ARROW}</a><button class="burger" type="button" aria-label="Menu" aria-expanded="false" aria-controls="mnav"><span></span><span></span></button></div>
</div>${svcMega}${solMega}${coMega}</header>
<div class="mnav" id="mnav"><ul>
  <li><details><summary>Services ${PLUS}</summary><div class="acc"><ul>${CATS.map((c) => `<li><a href="${rel}services/index.html#${c.slug}">${esc(c.label)}</a></li>`).join('')}<li><a href="${rel}services/index.html">All ${services.length} services</a></li></ul></div></details></li>
  <li><details><summary>Solutions ${PLUS}</summary><div class="acc"><ul>${solutions.map((s) => `<li><a href="${rel}solutions/${s.slug}.html">${esc(s.name)}</a></li>`).join('')}<li><a href="${rel}solutions/index.html">All solutions</a></li></ul></div></details></li>
  <li><a href="${rel}industries/index.html">Industries</a></li>
  <li><a href="${rel}insights/index.html">Insights</a></li>
  <li><a href="${rel}about.html">About</a></li>
  <li><a href="${rel}careers.html">Careers</a></li>
  <li><a href="${rel}contact.html">Contact</a></li>
</ul><div class="mnav__foot"><a class="btn" href="${rel}contact.html">Start a conversation ${ARROW}</a><a class="mono muted" href="mailto:${EMAIL}">${esc(EMAIL)}</a></div></div>`;
}

function footer(rel) {
  const col = (title, links) => `<div><h2 class="mono">${title}</h2><ul>${links.map(([l, h]) => `<li><a href="${h}">${esc(l)}</a></li>`).join('')}</ul></div>`;
  return `<footer class="foot">
  <div class="wrap foot__top g12">
    <div class="foot__brand"><a class="logo" href="${rel}index.html" aria-label="Avero Technologies home">${MARK()}<span>Avero</span><small>TECHNOLOGIES</small></a>
      <p>${esc(company.tagline)}</p><a class="em" href="mailto:${EMAIL}">${esc(EMAIL)}</a>
      <p class="mono" style="margin-top:28px">Islamabad, Pakistan<br>Local time <span class="tnum" data-clock>--:--</span> PKT</p></div>
    <nav class="foot__nav" aria-label="Footer">
      ${col('Practices', CATS.map((c) => [c.label, `${rel}services/index.html#${c.slug}`]))}
      ${col('Solutions', solutions.slice(0, 8).map((s) => [s.name, `${rel}solutions/${s.slug}.html`]).concat([['All solutions', `${rel}solutions/index.html`]]))}
      ${col('Industries', industries.map((s) => [s.name, `${rel}industries/${s.slug}.html`]))}
      ${col('Company', [['About', `${rel}about.html`], ['Careers', `${rel}careers.html`], ['Insights', `${rel}insights/index.html`], ['All services', `${rel}services/index.html`], ['Security and disclosure', `${rel}security.html`], ['Privacy', `${rel}privacy.html`], ['Contact', `${rel}contact.html`]])}
    </nav>
  </div>
  <div class="wrap foot__mid mono"><span>&copy; ${new Date().getFullYear()} Avero Technologies</span><nav aria-label="Legal"><a href="${rel}security.html">Responsible disclosure</a><a href="${rel}privacy.html">Privacy</a><a href="mailto:${EMAIL}">${esc(EMAIL)}</a></nav></div>
  <div class="foot__word" aria-hidden="true"><span>AVERO</span></div>
  <div class="foot__globe" aria-hidden="true"><canvas data-globe></canvas></div>
</footer>`;
}

const CDN = {
  gsap: 'https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js',
  st: 'https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/ScrollTrigger.min.js',
  split: 'https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/SplitText.min.js',
  lenis: 'https://cdn.jsdelivr.net/npm/lenis@1.3.4/dist/lenis.min.js',
  lenisCss: 'https://cdn.jsdelivr.net/npm/lenis@1.3.4/dist/lenis.css',
  fonts: 'https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600&family=Instrument+Serif:ital@1&family=JetBrains+Mono:wght@500&display=swap',
  three: 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js',
  threeAddons: 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/',
};
const HERO_JS = fs.readFileSync(path.join(HERE, 'assets', 'hero.js'), 'utf8');

/* ---------------------------------------------------------------- SEO */
const SITE = 'https://averotechnologies.com';
const OG_IMAGE = `${SITE}/assets/og.png`;
const LOGO = `${SITE}/assets/logo.png`;
// Search snippets: keep descriptions to about 160 characters, cut at a sentence, else at a word.
function metaDesc(s) {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  if (t.length <= 160) return t;
  // last sentence end (punctuation followed by a space and a capital) within the limit
  let end = 0;
  for (const m of t.matchAll(/[.?!](?=\s+[A-Z0-9])/g)) { if (m.index + 1 > 160) break; end = m.index + 1; }
  if (end >= 70) return t.slice(0, end);
  const cut = t.slice(0, 157); return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:]$/, '') + '...';
}
const ORG = {
  '@type': 'Organization', '@id': `${SITE}/#organization`, name: 'Avero Technologies', url: `${SITE}/`, logo: { '@type': 'ImageObject', url: LOGO, width: 512, height: 512 },
  email: EMAIL, foundingDate: String(company.founded || '2025'), description: company.positioning,
  address: { '@type': 'PostalAddress', addressLocality: 'Islamabad', addressCountry: 'PK' }, areaServed: 'Worldwide',
  contactPoint: [{ '@type': 'ContactPoint', contactType: 'sales', email: EMAIL, availableLanguage: ['English'] }],
};
const ldScript = (o) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...o }).replace(/</g, '\\u003c')}</script>`;

function page({ title, description, rel, active, body, cls = '', hero = false, ogType = 'website', ld = [], published = '' }) {
  // long page titles carry the brand in og:site_name instead of the title suffix
  const t = title ? (title.length <= 42 ? `${title} | Avero Technologies` : title) : 'Avero Technologies | Security, compliance and cloud engineering';
  const desc = metaDesc(description || company.positioning);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="__CANON__">
<meta name="theme-color" content="#0A0A0B">
<meta property="og:site_name" content="Avero Technologies">
<meta property="og:locale" content="en_US">
<meta property="og:title" content="${esc(t)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="${ogType}">
<meta property="og:url" content="__CANON__">
<meta property="og:image" content="${OG_IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Avero Technologies: security, compliance and cloud engineering">
${published ? `<meta property="article:published_time" content="${esc(published)}">\n` : ''}<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(t)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${OG_IMAGE}">
${ld.map(ldScript).join('\n')}${ld.length ? '\n' : ''}__CRUMBLD__
<link rel="icon" href="${FAVICON}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
<link rel="preload" as="style" href="${CDN.fonts}"><link rel="stylesheet" href="${CDN.fonts}" media="print" onload="this.media='all'"><noscript><link rel="stylesheet" href="${CDN.fonts}"></noscript>
<style>html.lenis,html.lenis body{height:auto}.lenis:not(.lenis-autoToggle).lenis-stopped{overflow:clip}.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}.lenis.lenis-smooth iframe{pointer-events:none}.lenis.lenis-autoToggle{transition-property:overflow;transition-duration:1ms;transition-behavior:allow-discrete}</style>
<link rel="stylesheet" href="${rel}assets/site.css?v=${VER}">
<link rel="stylesheet" href="${rel}assets/motion-text.css?v=${VER}">
<link rel="stylesheet" href="${rel}assets/motion-numbers.css?v=${VER}">
<link rel="stylesheet" href="${rel}assets/motion-micro.css?v=${VER}">
<script>document.documentElement.classList.add('js');setTimeout(function(){if(!window.AVERO_MAIN)document.documentElement.classList.remove('js')},6000);(function(){var E=window.AVERO_ERRS=[];window.AVERO_LOG=function(m){E.push(String(m));try{document.documentElement.setAttribute('data-errs',E.join(' | '))}catch(e){}};addEventListener('error',function(e){var t=e.target;AVERO_LOG('error: '+(e.message||(t&&(t.src||t.href))||'unknown'))},true);addEventListener('unhandledrejection',function(e){AVERO_LOG('rejection: '+(e.reason&&e.reason.message||e.reason))})})();</script>
${hero ? `<script type="importmap">{"imports":{"three":"${CDN.three}","three/addons/":"${CDN.threeAddons}"}}</script>` : ''}
</head>
<body class="${cls}">
<div class="wipe" aria-hidden="true"></div><div class="wipe-out" aria-hidden="true"></div>
${header(rel, active)}
<main id="main" tabindex="-1">
${body}
</main>
${footer(rel)}
<div class="ring" aria-hidden="true"></div>
<script src="${rel}assets/land.js?v=${VER}" defer></script>
<script src="${rel}assets/globe2d.js?v=${VER}" defer></script>
<script src="${CDN.gsap}" defer></script>
<script src="${CDN.st}" defer></script>
<script src="${CDN.split}" defer></script>
<script src="${CDN.lenis}" defer></script>
<script src="${rel}assets/main.js?v=${VER}" defer></script>
<script src="${rel}assets/motion-text.js?v=${VER}" defer></script>
<script src="${rel}assets/motion-numbers.js?v=${VER}" defer></script>
<script src="${rel}assets/motion-micro.js?v=${VER}" defer></script>
${hero ? `<script type="module">\n${HERO_JS}\n</script>` : ''}
</body>
</html>`;
}

// Link each form field to its error message (aria-describedby); errors are announced when focus lands on the field.
const fieldA11y = (h) => h.replace(/<(input|select|textarea) id="([a-z]-[a-z]+)"/g, '<$1 id="$2" aria-describedby="$2-err"')
  .replace(/(<(?:input|select|textarea) id="([a-z]-[a-z]+)"[\s\S]*?<span class="err")(?: role="alert")?>/g, '$1 id="$2-err">');

function ctaBand(rel, title = 'Tell us what must not <em>fail.</em>', sub = 'A first call is with an engineer who does the work. We will tell you plainly whether we are the right fit.') {
  return `<section class="cta-band dark grain">${cols()}<div class="wrap"><div class="cta-band__row"><h2 class="h1" data-split>${title}</h2><div><p>${esc(sub)}</p><a class="btn" href="${rel}contact.html">Start a conversation ${ARROW}</a></div></div></div></section>`;
}

/* --------------------------------------------------- strata stack svg */
function strataStack(cats) {
  const s = 270, hw = +(s * 0.866).toFixed(1), hh = s / 2, t = 20;
  const slab = (c) => `<g class="slab" data-i="${c.i}" transform="translate(0 ${((c.i - (cats.length - 1) / 2) * 30).toFixed(1)})">
    <path class="sideL" d="M${-hw} 0L0 ${hh}L0 ${hh + t}L${-hw} ${t}Z"/><path class="sideR" d="M0 ${hh}L${hw} 0L${hw} ${t}L0 ${hh + t}Z"/>
    <path class="top" d="M0 ${-hh}L${hw} 0L0 ${hh}L${-hw} 0Z"/>
    <g class="contours" clip-path="url(#slabclip)" transform="matrix(.866 .5 -.866 .5 0 ${-hh})">${strataSVG(c.slug + '-slab', { w: s, h: s, cols: 30, levels: 13, raw: true })}</g>
    <path class="lead" d="M${hw + 8} ${t / 2}H${hw + 58}" stroke-width="1"/><text class="lbl" x="${hw + 68}" y="${t / 2 + 4}">${pad(c.i + 1)}  ${esc(c.label.toUpperCase())}</text>
  </g>`;
  return `<svg class="strata__svg" viewBox="${-hw - 30} -430 ${2 * hw + 330} 860" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false"><defs><clipPath id="slabclip"><rect width="${s}" height="${s}"/></clipPath></defs>${cats.slice().reverse().map(slab).join('')}</svg>`;
}

/* --------------------------------------------------- service diagrams */
function diagram(cat) {
  const box = (x, y, w, h, label, sig) => `<rect class="node${sig ? ' node--sig' : ''}" x="${x}" y="${y}" width="${w}" height="${h}"/><text x="${x + w / 2}" y="${y + h / 2 + 4}" text-anchor="middle">${label}</text>`;
  const kind = { 'Cloud Security': 'rings', DevSecOps: 'pipeline', 'DevOps & Platform': 'pipeline', 'Compliance & Audit': 'evidence', 'Reliability & Scaling': 'slo', 'Cloud & Infrastructure': 'zones', 'Data, AI & Automation': 'data' }[cat] || 'pipeline';
  let svg = '';
  if (kind === 'pipeline') {
    const st = ['Commit', 'Build', 'Test', 'Scan', 'Sign', 'Deploy'];
    svg = `<path class="edge" d="M60 150H940"/><path class="flow" d="M60 150H940"/>` + st.map((l, i) => box(40 + i * 160, 125, 120, 50, l, l === 'Scan')).join('') +
      `<path class="edge" d="M580 175V250H740V175"/><rect class="node node--sig" x="606" y="232" width="108" height="36" transform="rotate(0)"/><text x="660" y="255" text-anchor="middle">Policy gate</text><text x="40" y="60">Every change passes the same checks</text><text x="40" y="320" style="fill:#8f8b83">Illustrative. Stages adapt to your stack.</text>`;
  } else if (kind === 'rings') {
    const rs = [[150, 'Perimeter'], [115, 'Network'], [80, 'Identity'], [45, 'Data']];
    svg = rs.map(([r, l], i) => `<circle class="node${i === 0 ? ' node--sig' : ''}" cx="300" cy="180" r="${r}"/><text x="300" y="${180 - r + 18}" text-anchor="middle">${l}</text>`).join('') +
      `<path class="flow" d="M900 60L470 170"/><path class="edge" d="M900 300L455 190"/><text x="620" y="70">Attack paths traced by hand</text><text x="620" y="320" style="fill:#8f8b83">Findings ranked by real exposure</text>`;
  } else if (kind === 'evidence') {
    const src = ['Cloud', 'CI/CD', 'Identity', 'Tickets'];
    svg = src.map((l, i) => box(40, 40 + i * 72, 150, 46, l)).join('') + src.map((_, i) => `<path class="edge" d="M190 ${63 + i * 72}C260 ${63 + i * 72} 260 180 330 180"/>`).join('') +
      `<path class="flow" d="M330 180H880"/>` + box(330, 155, 160, 50, 'Controls') + box(540, 155, 160, 50, 'Evidence', true) + box(750, 155, 190, 50, 'Your auditor') + `<text x="330" y="300" style="fill:#8f8b83">We prepare. Independent auditors issue reports.</text>`;
  } else if (kind === 'slo') {
    let d = 'M40 180'; for (let x = 40; x <= 960; x += 10) d += `L${x} ${180 + Math.sin(x / 38) * 46 + Math.sin(x / 13) * 9}`;
    svg = `<path class="edge" d="M40 100H960M40 260H960"/><text x="40" y="88">Target</text><text x="40" y="285">Error budget floor</text><path class="flow" d="${d}"/><circle class="node node--sig" cx="720" cy="${(180 + Math.sin(720 / 38) * 46 + Math.sin(720 / 13) * 9).toFixed(1)}" r="7"/><text x="740" y="60">Alert on burn rate, not on noise</text>`;
  } else if (kind === 'zones') {
    svg = box(400, 30, 200, 50, 'Organization', true) + `<path class="edge" d="M500 80V120M180 120H820M180 120V150M500 120V150M820 120V150"/>` + box(90, 150, 180, 50, 'Security') + box(410, 150, 180, 50, 'Shared') + box(730, 150, 180, 50, 'Workloads') +
      `<path class="edge" d="M820 200V240M730 240H910M730 240V260M910 240V260"/>` + box(660, 260, 140, 46, 'Staging') + box(840, 260, 140, 46, 'Production') + `<path class="flow" d="M180 200V300H660"/><text x="40" y="340" style="fill:#8f8b83">Guardrails applied once, inherited everywhere</text>`;
  } else {
    svg = ['Sources', 'Ingest', 'Store', 'Models'].map((l, i) => box(40 + i * 240, 130, 170, 50, l, l === 'Store')).join('') + `<path class="flow" d="M210 155H280M450 155H520M690 155H760"/><rect class="node" x="250" y="40" width="660" height="50" style="stroke-dasharray:4 6"/><text x="580" y="70" text-anchor="middle">Access control, encryption and audit logging</text><path class="edge" d="M580 90V130"/><text x="40" y="300" style="fill:#8f8b83">Illustrative data path</text>`;
  }
  return `<div class="diagram dark" data-reveal><span class="cap mono">Diagram</span><svg viewBox="0 0 1000 360" role="img" aria-label="Illustrative diagram for ${esc(cat)}">${svg}</svg></div>`;
}

// Typical outputs per practice, shown as tags on the stacking cards (descriptive, not claims).
const PRACTICE_KEYS = {
  'Cloud Security': ['CIS Benchmarks', 'Attack paths', 'Least privilege', 'Threat detection'],
  DevSecOps: ['SAST and SCA in PRs', 'Signed images', 'Secrets management', 'Threat models'],
  'DevOps & Platform': ['Terraform modules', 'GitOps delivery', 'Golden paths', 'Kubernetes'],
  'Compliance & Audit': ['SOC 2', 'ISO/IEC 27001', 'PCI DSS', 'HIPAA', 'GDPR'],
  'Reliability & Scaling': ['SLOs', 'Load tests', 'Restore drills', 'Observability'],
  'Cloud & Infrastructure': ['Landing zones', 'Migrations', 'Cost reviews', 'Well-Architected'],
  'Data, AI & Automation': ['Data platforms', 'LLM security', 'ML infrastructure', 'Automation'],
};

// Illustrative findings for the outcomes ledger (typical issues, not client data).
const LEDGER = [
  { tag: 'Storage', open: 'Public S3 bucket holding customer exports', fix: 'Bucket policy fixed, Block Public Access on' },
  { tag: 'Identity', open: 'Over-privileged IAM role used by CI', fix: 'Least-privilege role, scoped in Terraform' },
  { tag: 'Pipeline', open: 'Secrets printed in CI logs', fix: 'Secrets masked, rotated and moved to a vault' },
  { tag: 'Supply chain', open: 'Unsigned container images', fix: 'Images signed with Cosign, verified at deploy' },
  { tag: 'Recovery', open: 'Backups never restored', fix: 'Restore drill passed, runbook written' },
  { tag: 'Reliability', open: 'No SLO alerting', fix: 'SLOs defined, burn-rate alerts live' },
];

/* =============================================================== PAGES */
const out = [];
const canonOf = (p) => `${SITE}/${p === 'index.html' ? '' : p}`;
const unesc = (s) => String(s).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const emit = (p, html) => {
  const canon = canonOf(p);
  // BreadcrumbList structured data, derived from the visible breadcrumb trail
  const m = html.match(/<nav class="crumbs[^>]*><ol>([\s\S]*?)<\/ol><\/nav>/);
  let crumbLd = '';
  if (m) {
    const items = [...m[1].matchAll(/<li>(?:<a href="([^"]+)">([^<]*)<\/a>|<span aria-current="page">([^<]*)<\/span>)<\/li>/g)]
      .map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: unesc(x[2] || x[3]), item: (x[1] ? new URL(x[1], canon).href : canon).replace(`${SITE}/index.html`, `${SITE}/`) }));
    crumbLd = ldScript({ '@type': 'BreadcrumbList', itemListElement: items });
  }
  html = p === '404.html'
    ? html.replace('<link rel="canonical" href="__CANON__">', '<meta name="robots" content="noindex">').replace(/\n<meta property="og:url" content="__CANON__">/, '')
    : html.replace(/__CANON__/g, canon);
  out.push([p, html.replace('__CRUMBLD__\n', crumbLd ? crumbLd + '\n' : '')]);
};

/* ---------------- HOME ---------------- */
{
  const rel = '';
  const lines = (arrLines) => arrLines.map((l, i) => `<span class="ln"><span style="--i:${i}">${l}</span></span>`).join(' ');
  const hh = company.heroHeadline || 'Protecting and scaling the systems businesses run on.';
  // Desktop line breaks for the 9-word headline (content kept verbatim).
  const hw = hh.split(' ');
  const heroLines = hw.length >= 8 ? [esc(hw.slice(0, 2).join(' ')), esc(hw.slice(2, 5).join(' ')), `${esc(hw.slice(5, -2).join(' '))} <em>${esc(hw.slice(-2).join(' '))}</em>`] : [hl(hh, 1)];
  const pill = company.pillars || [];
  const missionWords = String(company.missionStatement).split(/\s+/).map((x) => `<span class="w">${esc(x)}</span>`).join(' ');
  const facts = arr(company.capabilityFacts);
  const outcomesPick = ['cloud-security-posture-assessment', 'secure-ci-cd-pipelines', 'soc-2-readiness', 'site-reliability-engineering', 'finops-cost-optimization', 'disaster-recovery']
    .map((sl) => svcBySlug.get(sl)).filter(Boolean).map((s) => [s.outcomes[0], s]);
  const why = arr(company.whyAvero);
  const recent = posts.filter((p) => p !== featuredPost).slice(0, 3);
  const regs = [{ n: 'North America', lat: 40.71, lon: -74 }, { n: 'Europe', lat: 50.1, lon: 8.7 }, { n: 'Middle East', lat: 25.2, lon: 55.3 }, { n: 'Asia', lat: 1.35, lon: 103.8 }];

  const body = `
<section class="hero dark" id="hero" data-state="0">
  <div class="hero__stage">
    <div class="hero__glow" aria-hidden="true"></div>
    <canvas class="hero__canvas" aria-hidden="true"></canvas>
    <canvas class="hero__fallback" aria-hidden="true"></canvas>
    <svg class="hero__mark" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M4.5 27.5 16 4.5l11.5 23" stroke="currentColor" stroke-width=".14"/><path d="M10.4 21.2 16 16.6l5.6 4.6" stroke="#FF5A1F" stroke-width=".14"/></svg>
    <div class="hero__label mono" aria-hidden="true"></div>
    <div class="hero__fade" aria-hidden="true"></div>
  </div>
  <div class="wrap hero__copy">
    <div class="hero__states">
      <div class="hero__s hero__s0" data-s="0">
        <p class="mono eyebrow"><span class="dotsig"></span>${esc(company.heroEyebrow)}</p>
        <h1 class="display hero__h">${lines(heroLines)}</h1>
        <p class="hero__sub">${esc(company.heroSub)}</p>
        <div class="hero__ctas"><a class="btn" href="contact.html">Start a conversation ${ARROW}</a><a class="link" href="services/index.html">See what we do ${ARROW}</a></div>
      </div>
      <div class="hero__s hero__alt" data-s="1" aria-hidden="true"><p class="hero__alt-h">${lines(['Every system has', 'a perimeter.', 'We make it <em>hold.</em>'])}</p><p class="hero__alt-sub">${esc(pill[0] ? pill[0].body : '')}</p></div>
      <div class="hero__s hero__alt" data-s="2" aria-hidden="true"><p class="hero__alt-h">${lines(['Secure. Comply.', 'Scale. <em>Operate.</em>'])}</p><p class="hero__alt-sub">${esc(firstSentence(company.missionStatement))}</p></div>
    </div>
  </div>
  <script>(function(){var h=document.getElementById('hero'),done=0,go=function(){if(done)return;done=1;requestAnimationFrame(function(){h.classList.add('is-in')})};setTimeout(go,350);if(document.fonts&&document.fonts.load){document.fonts.load('600 64px "Inter Tight"').then(go,go)}else{go()}})();</script>
</section>
<section class="hero-steps-m" aria-label="What we do, in short"><div class="wrap"><ol>
  ${pill.map((p, i) => `<li><span class="mono accent">${pad(i + 1)}</span><div><b>${esc(p.title)}</b><p>${esc(p.body)}</p></div></li>`).join('')}
</ol></div></section>

<section class="sec dark grain" id="who">${cols()}<div class="wrap">
  <div class="g12"><p class="mono eyebrow manifesto__label" style="grid-column:1/-1"><b>01</b> / Who we are</p>
  <p class="manifesto__text">${missionWords}</p>
  <p class="manifesto__foot" data-reveal>${esc(company.positioning)}</p></div>
</div></section>

<section class="facts dark grain" id="facts">${cols()}<div class="wrap">
  <div class="facts__head"><p class="mono eyebrow" style="margin:0"><b>02</b> / Avero, in numbers</p><p class="mono muted" style="margin:0">Avero at a glance</p></div>
  <div class="facts__row">${facts.map((f, i) => `<div class="fact" style="transition-delay:${i * 80}ms"><div class="fact__v" data-count="${esc(f.value)}">${esc(f.value)}</div><p class="fact__l">${esc(f.label)}</p></div>`).join('')}</div>
</div></section>

<section class="strata" id="practices" data-h="0">
  <div class="strata__pin"><div class="strata__dawn" aria-hidden="true"></div><div class="wrap"><div class="g12 strata__grid">
    <div class="strata__left">
      <p class="mono eyebrow"><b>03</b> / What we do</p>
      <h2 class="h3 strata__title">Seven practices. <em>One standard.</em></h2>
      <ol class="strata__list">${CATS.map((c) => `<li><span class="mono">${pad(c.i + 1)}</span><b>${esc(c.label)}</b><i class="mono" style="font-style:normal">${c.services.length}</i></li>`).join('')}</ol>
      <div class="strata__detail">${CATS.map((c) => `<div class="strata__d"><p>${esc(c.blurb)}</p><ul>${c.services.slice(0, 3).map((s) => `<li>${esc(s.name)}</li>`).join('')}</ul><a class="link" href="services/index.html#${c.slug}">Explore ${esc(c.label)} ${ARROW}</a></div>`).join('')}</div>
    </div>
    <div class="strata__right">${strataStack(CATS)}</div>
  </div></div>
  <p class="strata__end wrap mono">Every layer, engineered and handed over</p></div>
</section>

<section class="sec light pidx" id="index"><div class="wrap">
  <div class="g12 pidx__head"><h2 class="h2" data-split>Where we <em>work.</em></h2><p>${services.length} services across seven practices. Each one is delivered by senior engineers, in your repositories, and handed over in full.</p></div>
  <div class="pstack">${CATS.map((c) => `<article class="pcard" style="--i:${c.i}"><i class="pcard__shade" aria-hidden="true"></i><div class="pcard__txt"><span class="mono pcard__n">${pad(c.i + 1)} / ${pad(CATS.length)}</span><div><h3 class="pcard__name"><a href="services/index.html#${c.slug}">${esc(c.label)}</a></h3><p class="pcard__line">${esc(c.blurb)}</p></div><a class="mono pcard__count" href="services/index.html#${c.slug}">Explore ${c.services.length} services <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg></a></div><div class="pcard__panel"><div class="pcard__head">${glyph(c.glyph, 'draw pcard__glyph')}<span class="mono">Services in this practice</span></div><ol class="pcard__svcs">${c.services.map((s, k) => `<li><a href="services/${s.slug}.html"><span class="mono">${pad(k + 1)}</span>${esc(s.name)}</a></li>`).join('')}${c.services.length > 4 ? `<li class="pcard__more"><a href="services/index.html#${c.slug}">+${c.services.length - 4} more</a></li>` : ''}</ol><div class="pcard__keys"><span class="mono pcard__keys-l">Typical outputs</span><ul>${(PRACTICE_KEYS[c.name] || []).map((t) => `<li class="mono">${esc(t)}</li>`).join('')}</ul></div></div></article>`).join('')}</div>
</div></section>

<section class="how light" id="how"><div class="how__pin"><div class="how__bar"><i></i></div>
  <div class="wrap how__head"><div><p class="mono eyebrow"><b>04</b> / How we work</p><h2 class="h2">Five steps. <em>Every</em> engagement.</h2></div><p>Scope is agreed in writing, findings come with fixes, and everything we build is handed over.</p></div>
  <div class="how__track">
    ${arr(company.process).map((p) => `<div class="how__panel"><div class="how__num">${esc(p.step)}</div><div><h3 class="h3">${esc(p.title)}</h3><p>${esc(p.body)}</p><ul class="mono">${arr(p.outputs).map((o) => `<li>${esc(o)}</li>`).join('')}</ul></div></div>`).join('')}
  </div></div>
</section>

<section class="sec dark grain oseq" id="outcomes">${cols()}
  <div class="oseq__pin"><div class="wrap"><div class="g12 oseq__grid">
    <div class="oseq__left">
      <p class="mono eyebrow"><b>05</b> / What changes when we are done</p>
      <div class="oseq__sts" aria-live="off">
        ${why.map((x, i) => `<div class="oseq__st" data-k="${i}"><span class="mono oseq__n">${pad(i + 1)} / ${pad(why.length)}</span><h3 class="oseq__h">${esc(x.title)}</h3><p>${esc(x.body)}</p></div>`).join('')}
        <div class="oseq__st oseq__st--end" data-k="${why.length}"><h2 class="oseq__end">Fewer unknowns. <em>More proof.</em></h2></div>
      </div>
      <div class="oseq__dots" aria-hidden="true">${why.map(() => '<i></i>').join('')}<i></i></div>
    </div>
    <div class="oseq__right">
      <div class="ledger is-done" role="table" aria-label="Illustrative findings ledger: typical issues and the fixes that close them">
        <div class="ledger__bar"><span class="mono">Findings ledger</span><span class="mono ledger__tag">Illustrative</span><span class="ledger__count mono" aria-hidden="true"><b class="ledger__open">0</b> open <i></i> <b class="ledger__done">${LEDGER.length}</b> verified</span></div>
        <div class="ledger__prog" aria-hidden="true"><i></i></div>
        <ol class="ledger__rows" role="rowgroup">${LEDGER.map((r, i) => `<li class="lrow is-fixed" role="row"><span class="mono lrow__id" role="cell">F-${pad(i + 1)}</span><span class="mono lrow__tag" role="cell">${esc(r.tag)}</span><span class="lrow__txt" role="cell"><s class="lrow__open">${esc(r.open)}</s><span class="lrow__fix">${esc(r.fix)}</span></span><span class="lrow__st" role="cell"><svg class="lrow__chk" viewBox="0 0 16 16" aria-hidden="true"><path pathLength="1" d="M3 8.5 6.5 12 13 4.5"/></svg><span class="mono lrow__chip"><span class="lrow__chip-o">Open</span><span class="lrow__chip-v">Verified</span></span></span></li>`).join('')}</ol>
        <div class="ledger__foot mono"><span>Typical findings from cloud and pipeline reviews, not client data</span><span class="ledger__done-msg">Re-tested. Evidence filed.</span></div>
      </div>
    </div>
  </div></div></div>
  <div class="wrap">
    <div class="g12 out__list"><h3 class="h3" data-split>What our services are built to <em>leave behind.</em></h3>
      <ul class="out__rows">${outcomesPick.map(([o, s], i) => `<li data-reveal style="--d:${i}"><svg class="out__chk" viewBox="0 0 16 16" aria-hidden="true"><path pathLength="1" d="M3 8.5 6.5 12 13 4.5"/></svg><span>${esc(o)}</span><a class="mono" href="services/${s.slug}.html">${esc(s.name)}</a></li>`).join('')}</ul></div>
  </div>
</section>

<section class="sec light" id="industries"><div class="wrap">
  <div class="g12 ind__head"><h2 class="h2" data-split>Built for <em>regulated</em> work.</h2><p>Each industry answers to different rules and different buyers. We start from the regulation and the risk, then pick the work.</p></div>
  <div class="ind__list">${industries.map((ind) => `<a class="irow" href="industries/${ind.slug}.html"><span class="irow__name">${esc(ind.name)}</span><span class="mono">${arr(ind.regulations).slice(0, 3).map(esc).join(' &middot; ')}</span><span class="irow__more"><p>${esc(firstSentence(ind.summary))}</p></span></a>`).join('')}</div>
</div></section>

<section class="sec dark raised grain" id="standards">${cols()}<div class="wrap">
  <div class="g12 std__row"><div class="std__label"><p class="mono eyebrow" style="margin:0"><b>06</b> / Standards</p><h3>Frameworks we work with</h3><p>We align controls and evidence to these. Independent auditors and assessors issue the reports and certificates.</p></div>
    <div class="std__badges">${arr(company.frameworks).map((f) => `<span class="badge">${esc(f)}</span>`).join('')}</div></div>
  <div class="std__row"><div class="g12"><div class="std__label"><h3>Platforms we engineer on</h3></div></div>
    <div class="marquee" role="list" aria-label="Platforms and tools"><div class="marquee__track">${[0, 1].map((k) => ['AWS', 'Microsoft Azure', 'Google Cloud', 'Kubernetes', 'Terraform', 'GitHub Actions', 'GitLab CI', 'Argo CD', 'HashiCorp Vault', 'Prometheus', 'OpenTelemetry', 'Datadog'].map((t) => `<span${k ? ' aria-hidden="true"' : ' role="listitem"'}>${esc(t)}</span>`).join('')).join('')}</div></div></div>
</div></section>

<section class="sec light" id="field-notes"><div class="wrap">
  <div class="g12 fn__head"><div style="grid-column:1/span 8"><p class="mono eyebrow"><b>07</b> / Avero Field Notes</p><h2 class="h2" data-split>Written by the people <em>who fix it.</em></h2></div><div class="right"><a class="link" href="insights/index.html">All ${posts.length} Field Notes ${ARROW}</a></div></div>
  <div class="g12">
    <a class="fn__feat" href="insights/${featuredPost.slug}.html" data-reveal><div class="fn__cover"><div class="fn__cover-top"><span class="mono">Featured &middot; ${esc(featuredPost.category)}</span>${glyph((CATS.find((c) => (POSTMAP[c.name] || []).includes(featuredPost.category)) || CATS[0]).glyph, 'draw fn__cover-glyph')}</div><div class="fn__cover-body"><p class="mono">In this note</p><ol>${featuredPost.headings.filter((h) => h.level === 2).slice(0, 5).map((h, k) => `<li><span class="mono">${pad(k + 1)}</span>${esc(h.text)}</li>`).join('')}</ol></div><div class="fn__cover-foot mono"><span>${esc(featuredPost.readingTime)}</span><span>Avero Field Notes</span></div></div><h3>${esc(featuredPost.title)}</h3><p>${esc(featuredPost.excerpt)}</p><span class="fn__meta mono"><span>${fmtDate(featuredPost.date)}</span><span>${esc(featuredPost.readingTime)}</span></span></a>
    <div class="fn__list">${recent.map((p, i) => `<a class="fn__item" href="insights/${p.slug}.html" data-reveal style="--d:${i}"><span class="fn__meta mono"><span>${esc(p.category)}</span><span>${fmtDate(p.date)}</span></span><h4>${esc(p.title)}</h4><span class="mono muted">${esc(p.readingTime)}</span></a>`).join('')}</div>
  </div>
</div></section>

<section class="sec dark glob" id="global">
  <div class="wrap glob__inner g12">
    <div class="glob__l"><p class="mono eyebrow"><b>08</b> / Global presence</p><h2 class="h2 glob__title" data-split>${hl(company.globalPresence.title, 2)}</h2><p class="glob__body">${esc(company.globalPresence.body)}</p></div>
    <div class="glob__card" data-reveal>
      <p class="mono muted" style="margin:0">Islamabad, Pakistan &middot; PKT</p>
      <div class="glob__clock" data-clock="sec">--:--:--</div>
      <ul class="zones" data-zones>
        ${[['North America', 'America/New_York'], ['Europe', 'Europe/London'], ['Middle East', 'Asia/Dubai'], ['Asia', 'Asia/Singapore']].map(([n, z]) => `<li data-tz="${z}"><span>${n}</span><span class="bar"></span><span class="t mono">--:--</span></li>`).join('')}
      </ul>
      <div class="zones__key mono"><span>Their 9 to 5</span><span>Islamabad 9 to 6</span><span>Now</span></div>
      <p class="mono muted" style="margin:12px 0 0;font-size:10.5px">Bars show a 24 hour day in Islamabad time</p>
    </div>
  </div>
  <div class="glob__map"><canvas data-dotmap data-regions='${JSON.stringify(regs)}' aria-label="Dot map of the world with Islamabad highlighted and arcs to North America, Europe, the Middle East and Asia" role="img"></canvas></div>
</section>

<section class="sec light" id="careers"><div class="wrap g12">
  <div class="car__l"><p class="mono eyebrow"><b>09</b> / Careers</p><h2 class="display" data-split>${hl(company.careersTeaser.title + '.', 1)}</h2></div>
  <div class="car__r"><p>${esc(company.careersTeaser.body)}</p>
    <ul class="car__disc">${['Security engineers', 'Platform engineers', 'Reliability engineers'].map((t) => `<li><a href="careers.html">${t} <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg></a></li>`).join('')}</ul>
    <a class="btn btn--ink" href="careers.html">Introduce yourself ${ARROW}</a></div>
</div></section>

<section class="sec dark grain close" id="contact">${cols()}<div class="wrap">
  <p class="mono eyebrow" style="justify-content:center"><b>10</b> / Contact</p>
  <h2 class="h1" data-split>Tell us what must not <em>fail.</em></h2>
  <p class="close__sub">Three fields to start. You will hear back from an engineer who does the work, not a sales team.</p>
  <form class="qform" data-form action="contact.html" method="get">
    <div class="f"><label class="mono" for="q-name">Name</label><input id="q-name" name="name" autocomplete="name" required><span class="err" role="alert"></span></div>
    <div class="f"><label class="mono" for="q-email">Work email</label><input id="q-email" name="email" type="email" autocomplete="email" required><span class="err" role="alert"></span></div>
    <div class="f"><label class="mono" for="q-need">What you need</label><input id="q-need" name="need" required minlength="6"><span class="err" role="alert"></span></div>
    <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
    <button class="btn" type="submit">Send ${ARROW}</button>
  </form>
  <div class="formok formmsg" role="status"><p><b>Thank you. Your message has been sent.</b> An engineer will reply to you by email, usually within one business day. A copy is on its way to your inbox.</p></div>
  <div class="formmsg formfail" role="alert"><p><b><span data-reason></span> Nothing was sent.</b> Your message is ready to send by email instead.</p><div class="row"><a class="btn btn--sm" data-mailto href="mailto:${EMAIL}">Open in your email app ${ARROW}</a><button class="btn btn--sm btn--ghost" type="button" data-copymsg>Copy message</button></div></div>
  <div class="qform__note mono"><span>Prefer email? <a class="accent" href="mailto:${EMAIL}">${esc(EMAIL)}</a></span><a href="contact.html">Full contact form and 30 minute call request &rarr;</a></div>
</div></section>`;
  emit('index.html', page({ rel, body: fieldA11y(body), hero: true, cls: 'home', description: company.positioning, ld: [ORG, { '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`, name: 'Avero Technologies', publisher: { '@id': `${SITE}/#organization` } }] }));
}

/* ---------------- SERVICES HUB ---------------- */
{
  const rel = '../';
  const body = `
<section class="phero dark grain">${cols()}<div class="phero__stack" aria-hidden="true">${strataStack(CATS)}</div><div class="wrap g12">
  <div style="grid-column:1/-1">${crumbs(rel, [['Services']])}</div>
  <div class="phero__h"><p class="mono eyebrow">${services.length} services &middot; 7 practices</p><h1 class="h1" data-split>Seven practices. <em>One standard.</em></h1></div>
  <div class="phero__lede"><p class="lede">${esc(company.positioning)}</p></div>
</div></section>
<section class="blk paper"><div class="wrap">
  ${CATS.map((c) => `<div class="hub-cat" id="${c.slug}">
    <div class="hub-cat__head"><span>${glyph(c.glyph, 'draw')}</span><div><p class="mono eyebrow" style="margin-bottom:14px">${pad(c.i + 1)} / Practice</p><h2 data-split>${esc(c.label)}</h2><p>${esc(c.blurb)}</p></div><span class="mono muted right">${c.services.length} services</span></div>
    <div>${c.services.map((s, k) => `<a class="srow" href="${s.slug}.html"><span class="mono muted n">${pad(c.i + 1)}.${pad(k + 1)}</span><b>${esc(s.name)}</b><span class="tg">${esc(s.tagline)}</span><span class="mono dur">${esc(s.engagement.typicalDuration || '')}</span>${ARROW_UR}</a>`).join('')}</div>
  </div>`).join('')}
</div></section>
<section class="blk dark grain">${cols()}<div class="wrap">
  <div class="g12" style="margin-bottom:64px"><div style="grid-column:1/span 8"><p class="mono eyebrow">How engagements work</p><h2 class="h2" data-split>Four ways to <em>work together.</em></h2></div></div>
  <div class="engs">${arr(company.engagementModels).map((m, i) => `<div data-reveal style="--d:${i}"><span class="mono accent">${pad(i + 1)}</span><h3>${esc(m.name)}</h3><p>${esc(m.bestFor)}</p><ul>${arr(m.includes).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}</div>
</div></section>
${ctaBand(rel)}`;
  emit('services/index.html', page({ title: 'Services', rel, active: 'services', body, description: `${services.length} security, compliance, platform and reliability services from Avero Technologies.` }));
}

/* ---------------- SERVICE DETAIL ---------------- */
for (const s of services) {
  const rel = '../';
  const c = catOf(s.category);
  const sols = solutions.filter((x) => arr(x.services).includes(s.slug));
  const rp = relatedPosts(s);
  const siblings = c.services.filter((x) => x !== s).slice(0, 4);
  const body = `
<section class="phero dark">
  <div class="phero__art" aria-hidden="true">${art(s.slug, { eager: true, w: 1600, h: 900, cols: 120, levels: 34, intensity: 1.35 })}</div>
  <div class="wrap g12" style="position:relative;z-index:2">
    <div style="grid-column:1/-1">${crumbs(rel, [['Services', 'index.html'], [c.label, `index.html#${c.slug}`], [s.name]])}</div>
    <div class="phero__h"><p class="mono eyebrow"><span class="dotsig"></span>${esc(c.label)}</p><h1 class="h1 ${sizeCls(s.name)}" data-split>${esc(s.name)}</h1></div>
    <div class="phero__lede"><p class="lede">${esc(s.tagline)}</p></div>
    <div class="phero__meta">
      <div><span class="mono">Practice</span><b>${esc(c.label)}</b></div>
      <div><span class="mono">Typical duration</span><b>${esc(s.engagement.typicalDuration || 'Scoped per engagement')}</b></div>
      <div><span class="mono">Format</span><b>${esc(s.engagement.format || 'Implementation project')}</b></div>
      <div><span class="mono">Pricing</span><b>${/retainer|embedded/i.test(s.engagement.format || '') ? 'Fixed scope or monthly retainer' : 'Fixed price after scoping'}</b></div>
    </div>
  </div>
</section>
<section class="blk paper"><div class="wrap g12">
  <div class="blk__label"><p class="mono eyebrow">01 / The problem</p></div>
  <div class="blk__body"><p class="h4" style="margin-bottom:56px;max-width:30ch" data-reveal>${esc(s.summary)}</p>
    <p class="mono muted" style="margin-bottom:18px">Sound familiar</p>
    <ul class="problems">${arr(s.problems).map((p, i) => `<li data-reveal style="--d:${i}"><span class="mono muted">${pad(i + 1)}</span><span>${esc(p)}</span></li>`).join('')}</ul></div>
</div></section>
<section class="blk dark grain">${cols()}<div class="wrap g12">
  <div class="blk__label"><p class="mono eyebrow">02 / What you get</p><h2 class="h3" style="margin-top:18px" data-split>Deliverables</h2></div>
  <div class="blk__body"><ol class="caps">${arr(s.deliverables).map((x, i) => `<li data-reveal style="--d:${i}"><span class="mono accent">${pad(i + 1)}</span><span class="t">${esc(x)}</span></li>`).join('')}</ol></div>
</div></section>
<section class="blk light"><div class="wrap g12">
  <div class="blk__label"><p class="mono eyebrow">03 / Approach</p><h2 class="h3" style="margin-top:18px" data-split>How it runs</h2></div>
  <div class="blk__body"><ol class="tl"><span class="tl__line" aria-hidden="true"></span>${arr(s.approach).map((a, i) => `<li data-reveal><span class="mono muted">Step ${pad(i + 1)}</span><h3>${esc(a.title)}</h3><p>${esc(a.body)}</p></li>`).join('')}</ol></div>
</div></section>
<section class="blk dark">${cols()}<div class="wrap g12">
  <div class="blk__label"><p class="mono eyebrow">04 / In practice</p><h2 class="h3" style="margin-top:18px" data-split>The shape of the work</h2></div>
  <div class="blk__body">${diagram(s.category)}</div>
</div></section>
<section class="blk dark grain" style="padding-top:0">${cols()}<div class="wrap g12">
  <div class="blk__label"><p class="mono eyebrow">05 / Outcomes</p><h2 class="h3" style="margin-top:18px" data-split>What changes</h2></div>
  <div class="blk__body"><div class="outs">${arr(s.outcomes).map((o, i) => `<div data-reveal style="--d:${i}"><span class="mono accent">${pad(i + 1)}</span><b>${esc(o)}</b></div>`).join('')}</div></div>
</div></section>
<section class="blk paper"><div class="wrap g12">
  <div class="blk__label"><p class="mono eyebrow">06 / Tools and frameworks</p></div>
  <div class="blk__body"><ul class="typelist">${arr(s.tools).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    ${arr(s.frameworks).length ? `<p class="mono muted" style="margin:48px 0 16px">Aligned to</p><ul class="taglist">${arr(s.frameworks).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}</div>
</div></section>
<section class="blk light"><div class="wrap g12">
  <div class="blk__label"><p class="mono eyebrow">07 / Questions</p></div>
  <div class="blk__body">${faqHTML(s.faqs)}</div>
</div></section>
<section class="blk paper"><div class="wrap g12">
  <div class="blk__label"><p class="mono eyebrow">08 / Related</p></div>
  <div class="blk__body"><div class="two">
    <div><p class="mono muted" style="margin-bottom:16px">Field Notes</p><ul class="links">${rp.map((p) => `<li><a href="../insights/${p.slug}.html"><span>${esc(p.title)}<small>${esc(p.category)} &middot; ${esc(p.readingTime)}</small></span>${ARROW}</a></li>`).join('')}</ul></div>
    <div><p class="mono muted" style="margin-bottom:16px">${sols.length ? 'Part of these solutions' : `More in ${esc(c.label)}`}</p><ul class="links">${(sols.length ? sols.map((x) => [x.name, `../solutions/${x.slug}.html`, x.tagline]) : siblings.map((x) => [x.name, `${x.slug}.html`, x.tagline])).slice(0, 4).map(([n, h, t]) => `<li><a href="${h}"><span>${esc(n)}<small>${esc(t)}</small></span>${ARROW}</a></li>`).join('')}</ul></div>
  </div></div>
</div></section>
${ctaBand(rel)}`;
  emit(`services/${s.slug}.html`, page({ title: s.name, rel, active: 'services', body, description: s.summary, ld: [{ '@type': 'Service', name: s.name, description: metaDesc(s.summary), serviceType: c.label, url: canonOf(`services/${s.slug}.html`), areaServed: 'Worldwide', provider: { '@type': 'Organization', '@id': `${SITE}/#organization`, name: 'Avero Technologies', url: `${SITE}/` } }] }));
}

/* ---------------- SOLUTIONS ---------------- */
{
  const rel = '../';
  const body = `
<section class="phero dark grain">${cols()}<div class="wrap g12">
  <div style="grid-column:1/-1">${crumbs(rel, [['Solutions']])}</div>
  <div class="phero__h"><p class="mono eyebrow">${solutions.length} packaged programs</p><h1 class="h1" data-split>Problems we solve, <em>start to finish.</em></h1></div>
  <div class="phero__lede"><p class="lede">Each solution combines several services into one program with phases, a timeline and a clear finish line.</p></div>
</div></section>
<section class="blk paper"><div class="wrap">
  ${solutions.map((s, i) => `<a class="solrow" href="${s.slug}.html"><span class="mono muted">${pad(i + 1)}</span><h2>${esc(s.name)}</h2><p>${esc(s.tagline)}<small class="mono">${arr(s.timeline).length} phases &middot; ${arr(s.services).length} services</small></p>${ARROW_UR}</a>`).join('')}
</div></section>
${ctaBand(rel)}`;
  emit('solutions/index.html', page({ title: 'Solutions', rel, active: 'solutions', body, description: 'Packaged security, compliance and platform programs from Avero Technologies, each with phases, a defined timeline and a clear finish line.' }));
}
for (const s of solutions) {
  const rel = '../';
  const svcs = arr(s.services).map((x) => svcBySlug.get(x)).filter(Boolean);
  const tl = arr(s.timeline);
  const body = `
<section class="phero dark">
  <div class="phero__art" aria-hidden="true">${art(s.slug, { eager: true, w: 1600, h: 900, cols: 120, levels: 30, intensity: 1.3 })}</div>
  <div class="wrap g12" style="position:relative;z-index:2">
    <div style="grid-column:1/-1">${crumbs(rel, [['Solutions', 'index.html'], [s.name]])}</div>
    <div class="phero__h"><p class="mono eyebrow"><span class="dotsig"></span>${esc(s.name)}</p><h1 class="h1 ${sizeCls(s.tagline)}" data-split>${esc(s.tagline)}</h1></div>
  </div>
</section>
<section class="blk paper"><div class="wrap g12">
  <div class="blk__label"><p class="mono eyebrow">At a glance</p></div>
  <div class="blk__body"><table class="spec"><tbody>
    <tr><th class="mono">Who it is for</th><td>${esc(s.audience)}</td></tr>
    <tr><th class="mono">What you get</th><td>${arr(s.includes).length} workstreams, from ${esc(String(arr(s.includes)[0] || '').toLowerCase())} to ${esc(String(arr(s.includes).slice(-1)[0] || '').toLowerCase())}</td></tr>
    <tr><th class="mono">Timeline</th><td>${tl.map((p) => `${esc(p.phase)}: ${esc(p.duration)}`).join('<br>')}</td></tr>
    <tr><th class="mono">Price model</th><td>${priceModel(s)}</td></tr>
  </tbody></table></div>
</div></section>
<section class="blk light"><div class="wrap g12">
  <div class="blk__label"><p class="mono eyebrow">01 / The challenge</p></div>
  <div class="blk__body"><div class="two"><p class="body-l" data-reveal>${esc(s.challenge)}</p><div data-reveal style="--d:1"><p class="mono muted">Our approach</p><p class="body-l">${esc(s.approach)}</p></div></div></div>
</div></section>
<section class="blk dark grain">${cols()}<div class="wrap">
  <div class="g12" style="margin-bottom:56px"><div style="grid-column:1/span 8"><p class="mono eyebrow">02 / The plan</p><h2 class="h2" data-split>${tl.length} phases. <em>One finish line.</em></h2></div></div>
  <div class="phases" style="--n:${tl.length}">${tl.map((p, i) => `<div data-reveal style="--d:${i}"><span class="mono">Phase ${pad(i + 1)}</span><h3>${esc(p.phase)}</h3><span class="mono dur">${esc(p.duration)}</span><p style="margin-top:14px">${esc(p.body)}</p></div>`).join('')}</div>
</div></section>
<section class="blk paper"><div class="wrap g12">
  <div class="blk__label"><p class="mono eyebrow">03 / Included</p></div>
  <div class="blk__body"><ol class="caps">${arr(s.includes).map((x, i) => `<li data-reveal style="--d:${i}"><span class="mono accent">${pad(i + 1)}</span><span class="t">${esc(x)}</span></li>`).join('')}</ol></div>
</div></section>
<section class="blk light"><div class="wrap g12">
  <div class="blk__label"><p class="mono eyebrow">04 / Outcomes</p></div>
  <div class="blk__body"><div class="outs">${arr(s.outcomes).map((o, i) => `<div data-reveal style="--d:${i}"><span class="mono accent">${pad(i + 1)}</span><b>${esc(o)}</b></div>`).join('')}</div>
  <p class="mono muted" style="margin:72px 0 16px">Services involved</p><ul class="links">${svcs.map((x) => `<li><a href="../services/${x.slug}.html"><span>${esc(x.name)}<small>${esc(x.tagline)}</small></span>${ARROW}</a></li>`).join('')}</ul></div>
</div></section>
${ctaBand(rel)}`;
  emit(`solutions/${s.slug}.html`, page({ title: s.name, rel, active: 'solutions', body, description: `${s.tagline} ${s.audience}.` }));
}

/* ---------------- INDUSTRIES ---------------- */
{
  const rel = '../';
  const body = `
<section class="phero dark grain">${cols()}<div class="wrap g12">
  <div style="grid-column:1/-1">${crumbs(rel, [['Industries']])}</div>
  <div class="phero__h"><p class="mono eyebrow">${industries.length} industries</p><h1 class="h1" data-split>Different rules. <em>Same standard.</em></h1></div>
  <div class="phero__lede"><p class="lede">We start from the regulation your buyers care about and the risks that are specific to your sector.</p></div>
</div></section>
<section class="blk light"><div class="wrap">
  ${industries.map((ind, i) => `<a class="solrow" href="${ind.slug}.html"><span class="mono muted">${pad(i + 1)}</span><h2>${esc(ind.name)}</h2><p>${esc(firstSentence(ind.summary))}<small class="mono">${arr(ind.regulations).slice(0, 4).map(esc).join(' &middot; ')}</small></p>${ARROW_UR}</a>`).join('')}
</div></section>
${ctaBand(rel)}`;
  emit('industries/index.html', page({ title: 'Industries', rel, active: 'industries', body, description: 'The industries Avero Technologies works with, from fintech and healthcare to SaaS and AI, and the regulations that shape the security work.' }));
}
for (const ind of industries) {
  const rel = '../';
  const svcs = arr(ind.services).map((x) => svcBySlug.get(x)).filter(Boolean);
  const sols = solutions.filter((s) => arr(s.services).filter((x) => arr(ind.services).includes(x)).length >= 2).slice(0, 4);
  const body = `
<section class="phero dark">
  <div class="phero__art" aria-hidden="true">${art('industry-' + ind.slug, { eager: true, w: 1600, h: 900, cols: 120, levels: 30, intensity: 1.2 })}</div>
  <div class="wrap g12" style="position:relative;z-index:2">
    <div style="grid-column:1/-1">${crumbs(rel, [['Industries', 'index.html'], [ind.name]])}</div>
    <div class="phero__h"><p class="mono eyebrow"><span class="dotsig"></span>Industry</p><h1 class="h1 ${sizeCls(ind.name)}" data-split>${esc(ind.name)}</h1></div>
    <div class="phero__lede"><p class="lede">${esc(ind.summary)}</p></div>
  </div>
</section>
<section class="blk paper"><div class="wrap g12">
  <div class="blk__label"><p class="mono eyebrow">01 / Challenges</p></div>
  <div class="blk__body"><ul class="problems">${arr(ind.challenges).map((p, i) => `<li data-reveal style="--d:${i}"><span class="mono muted">${pad(i + 1)}</span><span>${esc(p)}</span></li>`).join('')}</ul></div>
</div></section>
<section class="blk dark grain">${cols()}<div class="wrap g12">
  <div class="blk__label"><p class="mono eyebrow">02 / Regulations</p><h2 class="h3" style="margin-top:18px" data-split>What you answer to</h2></div>
  <div class="blk__body"><ul class="typelist">${arr(ind.regulations).map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>
</div></section>
<section class="blk light"><div class="wrap g12">
  <div class="blk__label"><p class="mono eyebrow">03 / Where we help</p></div>
  <div class="blk__body"><ul class="links">${svcs.map((x) => `<li><a href="../services/${x.slug}.html"><span>${esc(x.name)}<small>${esc(x.tagline)}</small></span>${ARROW}</a></li>`).join('')}</ul>
  ${sols.length ? `<p class="mono muted" style="margin:64px 0 16px">Related solutions</p><ul class="links">${sols.map((x) => `<li><a href="../solutions/${x.slug}.html"><span>${esc(x.name)}<small>${esc(x.tagline)}</small></span>${ARROW}</a></li>`).join('')}</ul>` : ''}</div>
</div></section>
${ctaBand(rel)}`;
  emit(`industries/${ind.slug}.html`, page({ title: ind.name, rel, active: 'industries', body, description: ind.summary }));
}

/* ---------------- INSIGHTS ---------------- */
{
  const rel = '../';
  const rest = posts;
  const body = `
<section class="phero paper" style="padding-bottom:72px"><div class="wrap g12">
  <div style="grid-column:1/-1">${crumbs(rel, [['Insights']])}</div>
  <div class="phero__h"><p class="mono eyebrow">Avero Field Notes</p><h1 class="display" data-split>Field <em>Notes.</em></h1></div>
  <div class="phero__lede"><p class="lede">Practical writing on cloud security, compliance, platforms and reliability. Written by the engineers who do the work.</p></div>
</div></section>
<section class="paper" style="padding-bottom:var(--sec)"><div class="wrap">
  <a class="ins__feat" href="${featuredPost.slug}.html"><div class="art">${art(featuredPost.slug, { w: 1200, h: 750, cols: 90, levels: 28, intensity: 1.4 })}</div><div class="txt"><p class="mono eyebrow" style="margin:0"><span class="dotsig"></span>Featured &middot; ${esc(featuredPost.category)}</p><h2>${esc(featuredPost.title)}</h2><p>${esc(featuredPost.excerpt)}</p><span class="fn__meta mono"><span>${fmtDate(featuredPost.date)}</span><span>${esc(featuredPost.readingTime)}</span><span>${esc(featuredPost.author)}</span></span></div></a>
  <div class="ins__bar"><div class="pills" role="group" aria-label="Filter by category"><button class="pill mono" type="button" data-filter="all" aria-pressed="true">All</button>${postCats.map((c) => `<button class="pill mono" type="button" data-filter="${slugify(c)}" aria-pressed="false">${esc(c)}</button>`).join('')}</div>
    <label class="search"><span class="sr-only">Search field notes</span>${SEARCH}<input id="q" type="search" placeholder="Search field notes" autocomplete="off"></label></div>
  <p class="mono muted" style="margin:18px 0 0" aria-live="polite"><span data-count-out>${rest.length}</span> notes</p>
  <div data-posts>${rest.map((p) => `<a class="prow2" href="${p.slug}.html" data-cat="${slugify(p.category)}" data-search="${esc([p.title, p.excerpt, p.category, ...p.tags].join(' ').toLowerCase())}"><span class="mono">${fmtDate(p.date)}</span><span class="mono">${esc(p.category)}</span><div><h3>${esc(p.title)}</h3><p>${esc(p.excerpt)}</p></div><span class="mono rt">${esc(p.readingTime)}</span></a>`).join('')}</div>
  <p class="ins__empty" role="status">No Field Notes match that search. Try a broader term or another category.</p>
</div></section>
${ctaBand(rel, 'Have a problem we have not <em>written about?</em>', 'Tell us about it. If it is useful to others, it may become the next field note, with your details removed.')}`;
  emit('insights/index.html', page({ title: 'Field Notes', rel, active: 'insights', body, cls: 'paper-page', description: 'Avero Field Notes: practical writing on cloud security, compliance, platforms and reliability.' }));
}
for (const p of posts) {
  const rel = '../';
  const role = p.author === (company.founder && company.founder.name) ? company.founder.title : 'Engineering team, Avero Technologies';
  const more = posts.filter((x) => x !== p && x.category === p.category).concat(posts.filter((x) => x !== p && x.category !== p.category)).slice(0, 3);
  const toc = p.headings.filter((h) => h.level === 2);
  const body = `
<div class="progress" aria-hidden="true"></div>
<section class="art-hero paper"><div class="wrap g12">
  <div style="grid-column:1/-1">${crumbs(rel, [['Field Notes', 'index.html'], [p.category]])}</div>
  <h1 data-split>${esc(p.title)}</h1>
  <p class="lede">${esc(p.excerpt)}</p>
  <div class="art-meta mono"><div><span>Category</span><b>${esc(p.category)}</b></div><div><span>Published</span><b><time datetime="${esc(p.date)}">${fmtDate(p.date)}</time></b></div><div><span>Reading time</span><b>${esc(p.readingTime)}</b></div><div><span>Author</span><b>${esc(p.author)}</b></div></div>
</div></section>
<div class="art-banner" aria-hidden="true">${art(p.slug, { eager: true, w: 1600, h: 600, cols: 130, levels: 30, intensity: 1.35 })}</div>
<section class="art-body paper"><div class="wrap g12">
  <aside class="toc"><nav aria-label="On this page"><p class="mono muted" style="margin:0">On this page</p><span class="toc__mark" aria-hidden="true"></span><ol>${toc.map((h) => `<li><a href="#${h.id}">${esc(h.text)}</a></li>`).join('')}</ol></nav></aside>
  <article class="prose">${p.html}
    <ul class="tags mono">${p.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    <div class="author"><div class="author__av">${esc(initials(p.author))}</div><div><b>${esc(p.author)}</b><p>${esc(role)}</p><a class="btn btn--ink btn--sm" href="../contact.html">Talk to the author ${ARROW}</a></div></div>
  </article>
  <aside class="side-cta"><div><p class="mono muted" style="margin:0">Working on this?</p><p>We help teams put this into practice in their own environment.</p><a class="link" href="../contact.html">Start a conversation ${ARROW}</a></div></aside>
</div></section>
<section class="blk light"><div class="wrap g12">
  <div class="blk__label"><p class="mono eyebrow">Keep reading</p></div>
  <div class="blk__body"><ul class="links">${more.map((x) => `<li><a href="${x.slug}.html"><span>${esc(x.title)}<small>${esc(x.category)} &middot; ${esc(x.readingTime)}</small></span>${ARROW}</a></li>`).join('')}</ul></div>
</div></section>`;
  emit(`insights/${p.slug}.html`, page({ title: p.title, rel, active: 'insights', body, cls: 'paper-page', description: p.excerpt, ogType: 'article', published: p.date, ld: [{ '@type': 'BlogPosting', headline: p.title.slice(0, 110), description: metaDesc(p.excerpt), datePublished: p.date, dateModified: p.date, url: canonOf(`insights/${p.slug}.html`), mainEntityOfPage: canonOf(`insights/${p.slug}.html`), image: OG_IMAGE, articleSection: p.category, keywords: p.tags.join(', '), wordCount: p.words, inLanguage: 'en', author: { '@type': 'Organization', name: p.author, url: `${SITE}/about.html` }, publisher: { '@type': 'Organization', '@id': `${SITE}/#organization`, name: 'Avero Technologies', logo: { '@type': 'ImageObject', url: LOGO } } }] }));
}

/* ---------------- ABOUT ---------------- */
{
  const rel = '';
  const f = company.founder || {};
  const body = `
<section class="phero dark grain" style="padding-bottom:140px">${cols()}<div class="wrap g12">
  <div style="grid-column:1/-1">${crumbs(rel, [['About']])}</div>
  <div class="phero__h"><p class="mono eyebrow">About Avero</p><h1 class="display" data-split>We exist so that systems <em>hold.</em></h1></div>
  <div class="phero__lede"><p class="lede">${esc(company.missionStatement)}</p></div>
</div></section>
<section class="blk light"><div class="wrap g12">
  <div class="blk__label"><p class="mono eyebrow">01 / Position</p></div>
  <div class="blk__body"><p class="h4" style="max-width:32ch" data-reveal>${esc(company.positioning)}</p></div>
</div></section>
<section class="blk dark grain">${cols()}<div class="wrap">
  <h2 class="mono eyebrow">02 / What we do</h2>
  <div class="pillars" style="margin-top:40px">${arr(company.pillars).map((p, i) => `<div data-reveal style="--d:${i}"><span class="mono accent">${pad(i + 1)}</span><h3>${esc(p.title)}<span class="accent">.</span></h3><p>${esc(p.body)}</p></div>`).join('')}</div>
</div></section>
<section class="blk dark raised">${cols()}<div class="wrap">
  <p class="mono eyebrow">03 / Who does the work</p>
  <div class="founder" style="margin-top:40px">
    <div class="founder__card" data-reveal><div class="art">${art('founder-' + slugify(f.name || 'founder'), { w: 800, h: 1000, cols: 60, levels: 26, intensity: 1.3 })}</div><div class="ini">${esc(initials(f.name))}</div><p class="mono muted" style="margin:0">Team</p></div>
    <div class="founder__txt"><h2 class="h2" data-split>${esc(f.name)}</h2><p class="mono accent" style="margin:20px 0 32px">${esc(f.title)}</p><p data-reveal>${esc(f.bio)}</p>
      <p class="mono muted" style="margin-top:40px">Based in Islamabad, Pakistan &middot; <span class="tnum" data-clock>--:--</span> PKT</p></div>
  </div>
  <div class="statrow">${arr(company.capabilityFacts).filter((x) => +x.value < 1900).slice(0, 4).map((x) => `<div data-reveal><b class="tnum" data-count="${esc(x.value)}">${esc(x.value)}</b><p>${esc(x.label.charAt(0).toUpperCase() + x.label.slice(1))}</p></div>`).join('')}</div>
</div></section>
<section class="blk paper"><div class="wrap">
  <div class="g12" style="margin-bottom:56px"><div style="grid-column:1/span 9"><p class="mono eyebrow">04 / Principles</p><h2 class="h2" data-split>How we hold <em>ourselves</em> to account.</h2></div></div>
  <div class="princ">${arr(company.principles).map((p, i) => `<div data-reveal><span class="mono accent">${pad(i + 1)}</span><h3>${esc(p.title)}</h3><p>${esc(p.body)}</p></div>`).join('')}</div>
</div></section>
<section class="blk dark grain">${cols()}<div class="wrap g12">
  <div class="blk__label"><p class="mono eyebrow">05 / Process</p><h2 class="h3" style="margin-top:18px" data-split>Every engagement</h2></div>
  <div class="blk__body"><ol class="tl"><span class="tl__line" aria-hidden="true"></span>${arr(company.process).map((p) => `<li data-reveal><span class="mono muted">Step ${esc(p.step)}</span><h3>${esc(p.title)}</h3><p>${esc(p.body)}</p></li>`).join('')}</ol></div>
</div></section>
<section class="blk light"><div class="wrap g12">
  <div class="blk__label"><p class="mono eyebrow">06 / Standards</p><h2 class="h3" style="margin-top:18px" data-split>Frameworks we align work to</h2></div>
  <div class="blk__body"><ul class="taglist">${arr(company.frameworks).map((t) => `<li>${esc(t)}</li>`).join('')}</ul><p class="muted" style="margin-top:28px;max-width:60ch">We prepare clients for audits. Licensed CPA firms, accredited certification bodies and Qualified Security Assessors issue the reports and certificates.</p></div>
</div></section>
<section class="blk paper"><div class="wrap g12">
  <div class="blk__label"><p class="mono eyebrow">07 / Questions</p></div>
  <div class="blk__body">${faqHTML(company.faqs)}</div>
</div></section>
${ctaBand(rel)}`;
  emit('about.html', page({ title: 'About', rel, body, description: company.missionStatement, ld: [{ '@type': 'AboutPage', url: canonOf('about.html'), about: ORG }] }));
}

/* ---------------- CAREERS ---------------- */
{
  const rel = '';
  const ct = company.careersTeaser;
  const body = `
<section class="phero dark grain" style="padding-bottom:140px">${cols()}<div class="wrap g12">
  <div style="grid-column:1/-1">${crumbs(rel, [['Careers']])}</div>
  <div class="phero__h"><p class="mono eyebrow">Careers</p><h1 class="display" data-split>${hl(ct.title + '.', 1)}</h1></div>
  <div class="phero__lede"><p class="lede">${esc(ct.body)}</p></div>
</div></section>
<section class="blk light"><div class="wrap g12">
  <div class="blk__label"><p class="mono eyebrow">01 / Disciplines</p><h2 class="h3" style="margin-top:18px" data-split>Who we are building toward</h2></div>
  <div class="blk__body"><ul class="links">${[['Security engineers', 'Cloud security, identity, detection and incident readiness.'], ['Platform engineers', 'Kubernetes, CI/CD and infrastructure as code.'], ['Reliability engineers', 'Observability, capacity, load testing and recovery.']].map(([a, b]) => `<li><a href="mailto:${EMAIL}?subject=${encodeURIComponent('Careers: ' + a)}"><span>${a}<small>${b}</small></span>${ARROW}</a></li>`).join('')}</ul>
  <p class="muted" style="margin-top:28px">No open roles are listed right now. We still read every introduction.</p></div>
</div></section>
<section class="blk paper"><div class="wrap">
  <div class="g12" style="margin-bottom:56px"><div style="grid-column:1/span 9"><p class="mono eyebrow">02 / How we work</p><h2 class="h2" data-split>The standards you would <em>share.</em></h2></div></div>
  <div class="princ">${arr(company.principles).slice(0, 4).map((p, i) => `<div data-reveal><span class="mono accent">${pad(i + 1)}</span><h3>${esc(p.title)}</h3><p>${esc(p.body)}</p></div>`).join('')}</div>
</div></section>
<section class="blk dark grain">${cols()}<div class="wrap g12">
  <div class="blk__label"><p class="mono eyebrow">03 / Introduce yourself</p></div>
  <div class="blk__body"><h2 class="h2" data-split>Write to us <em>directly.</em></h2><p class="lede muted" style="margin:28px 0 36px">Send a short note about the systems you have worked on and what you want to work on next. A link to your profile or code is enough; no cover letter needed.</p><a class="btn" href="mailto:${EMAIL}?subject=${encodeURIComponent('Careers: introduction')}">Email ${esc(EMAIL)} ${ARROW}</a></div>
</div></section>`;
  emit('careers.html', page({ title: 'Careers', rel, body, description: ct.body }));
}

/* ---------------- CONTACT ---------------- */
{
  const rel = '';
  const needs = ['Security assessment', 'DevSecOps', 'DevOps and platform', 'Compliance and audit readiness', 'Reliability and scale', 'Cloud and infrastructure', 'Data, AI and automation', 'Other'];
  const body = `
<section class="sec dark grain" style="padding-top:112px">${cols()}<div class="wrap">
  ${crumbs(rel, [['Contact']])}
  <div class="contact-grid" style="margin-top:56px">
    <div class="contact-l"><h1 class="h1" data-split>Tell us what must not <em>fail.</em></h1>
      <p class="lede muted" style="margin-top:32px">A first call is with an engineer. Tell us about the system, the deadline and what success looks like.</p>
      <ul class="direct">
        <li><span class="mono">New work</span><a href="mailto:${EMAIL}?subject=${encodeURIComponent('Project enquiry')}">${esc(EMAIL)}</a></li>
        <li><span class="mono">Security disclosures</span><a href="mailto:${EMAIL}?subject=${encodeURIComponent('Security report')}">${esc(EMAIL)}</a> <a class="mono muted" href="security.html" style="font-size:11px;margin-left:10px">Policy &rarr;</a></li>
        <li><span class="mono">Careers</span><a href="mailto:${EMAIL}?subject=${encodeURIComponent('Careers: introduction')}">${esc(EMAIL)}</a></li>
        <li><span class="mono">Base</span><span style="font-size:20px">Islamabad, Pakistan &middot; <span class="tnum" data-clock>--:--</span> PKT</span></li>
      </ul>
    </div>
    <div class="contact-r">
      <form class="form" data-form>
        <div class="f"><label class="mono" for="c-name">Name</label><input id="c-name" name="name" autocomplete="name" required><span class="err" role="alert"></span></div>
        <div class="f"><label class="mono" for="c-email">Work email</label><input id="c-email" name="email" type="email" autocomplete="email" required><span class="err" role="alert"></span></div>
        <div class="f"><label class="mono" for="c-company">Company</label><input id="c-company" name="company" autocomplete="organization"><span class="err" role="alert"></span></div>
        <div class="f"><label class="mono" for="c-need">What you need</label><select id="c-need" name="need" required><option value="">Choose one</option>${needs.map((n) => `<option>${n}</option>`).join('')}</select><span class="err" role="alert"></span></div>
        <div class="f"><label class="mono" for="c-budget">Budget range</label><select id="c-budget" name="budget"><option value="">Not sure yet</option><option>Under USD 10k</option><option>USD 10k to 25k</option><option>USD 25k to 50k</option><option>USD 50k to 100k</option><option>Over USD 100k</option></select><span class="err"></span></div>
        <div class="f"><label class="mono" for="c-time">Timeline</label><select id="c-time" name="timeline"><option value="">Flexible</option><option>As soon as possible</option><option>Within a month</option><option>This quarter</option><option>Planning ahead</option></select><span class="err"></span></div>
        <div class="f f--full"><label class="mono" for="c-msg">Message</label><textarea id="c-msg" name="message" required minlength="20" placeholder="The system, the deadline, and what success looks like"></textarea><span class="err" role="alert"></span></div>
        <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <div class="actions"><button class="btn" type="submit">Send message ${ARROW}</button><p>Want a call? Mention a 30 minute slot and your time zone in the message.</p></div>
      </form>
      <div class="formok formmsg" role="status"><p><b>Thank you. Your message has been sent.</b> An engineer will reply to you by email, usually within one business day. A copy is on its way to your inbox.</p></div>
      <div class="formmsg formfail" role="alert"><p><b><span data-reason></span> Nothing was sent.</b> Your message is ready to send from your own email app, addressed to ${esc(EMAIL)}.</p><div class="row"><a class="btn btn--sm" data-mailto href="mailto:${EMAIL}">Open in your email app ${ARROW}</a><button class="btn btn--sm btn--ghost" type="button" data-copymsg>Copy message</button></div></div>
    </div>
  </div>
</div></section>
<section class="blk paper"><div class="wrap">
  <h2 class="mono eyebrow">What happens next</h2>
  <div class="steps3" style="margin-top:32px">
    <div data-reveal><span class="mono accent">01</span><h3>A scoping call</h3><p>We talk with your technical lead about the system, the deadline and what success looks like.</p></div>
    <div data-reveal style="--d:1"><span class="mono accent">02</span><h3>A written scope</h3><p>Scope, access and exclusions are agreed in writing, with a fixed price or a monthly retainer.</p></div>
    <div data-reveal style="--d:2"><span class="mono accent">03</span><h3>Work starts</h3><p>Usually within one to two weeks of agreeing on scope. Urgent deadlines are discussed on the first call.</p></div>
  </div>
</div></section>
<section class="incident" id="incident"><div class="wrap"><div><h2>Incident in progress?</h2><p>Email us with INCIDENT in the subject line and a phone number. Include what you are seeing, when it started and what has changed.</p></div><a class="btn" href="mailto:${EMAIL}?subject=${encodeURIComponent('INCIDENT')}">Email ${esc(EMAIL)} ${ARROW}</a></div></section>`;
  emit('contact.html', page({ title: 'Contact', rel, body: fieldA11y(body), description: `Talk to an engineer about cloud security, compliance, DevOps or reliability work. Email ${EMAIL} or use the form. We reply within one business day.`, ld: [{ '@type': 'ContactPage', url: canonOf('contact.html'), about: { '@id': `${SITE}/#organization` } }] }));
}

/* ---------------- SECURITY + PRIVACY ---------------- */
{
  const rel = '';
  const body = `
<section class="phero paper"><div class="wrap g12">
  <div style="grid-column:1/-1">${crumbs(rel, [['Security and disclosure']])}</div>
  <div class="phero__h"><p class="mono eyebrow">Responsible disclosure</p><h1 class="h1" data-split>Found a weakness? <em>Tell us.</em></h1></div>
  <div class="phero__lede"><p class="lede">If you believe you have found a security vulnerability in this website or any system run by Avero Technologies, we want to hear about it.</p></div>
</div></section>
<section class="blk light" style="padding-top:96px"><div class="wrap g12"><div class="legal">
  <h2 style="margin-top:0">How to report</h2>
  <p>Email <a href="mailto:${EMAIL}?subject=${encodeURIComponent('Security report')}">${esc(EMAIL)}</a> with the subject line "Security report". Please include:</p>
  <ul><li>The URL or system affected, and the type of issue.</li><li>Steps to reproduce, with any proof of concept.</li><li>The impact you believe it has.</li><li>How you would like to be credited, if at all.</li></ul>
  <h2>What we ask of you</h2>
  <ul><li>Give us reasonable time to investigate and fix the issue before you disclose it publicly.</li><li>Do not access, change or delete data that is not yours. Stop and report as soon as you confirm the issue.</li><li>Do not run denial of service tests, spam, social engineering or physical attacks.</li><li>Do not test systems that belong to our clients. Report those to the client directly.</li></ul>
  <h2>What we will do</h2>
  <ul><li>Reply to confirm we received your report.</li><li>Keep you updated while we investigate and fix it.</li><li>Credit you publicly if you would like, once the issue is resolved.</li><li>Not pursue legal action against good faith research that follows this policy.</li></ul>
  <h2>Scope and status</h2>
  <p>This policy covers averotechnologies.com and systems operated by Avero Technologies. We do not run a paid bug bounty program at this time. A machine readable contact file is published at <a href=".well-known/security.txt">/.well-known/security.txt</a>.</p>
</div></div></section>`;
  emit('security.html', page({ title: 'Security and responsible disclosure', rel, body, description: 'How to report a security vulnerability to Avero Technologies.' }));
  const pbody = `
<section class="phero paper"><div class="wrap g12">
  <div style="grid-column:1/-1">${crumbs(rel, [['Privacy']])}</div>
  <div class="phero__h"><p class="mono eyebrow">Privacy</p><h1 class="h1" data-split>What this site <em>collects.</em></h1></div>
  <div class="phero__lede"><p class="lede">Short version: very little. This page explains it plainly.</p></div>
</div></section>
<section class="blk light" style="padding-top:96px"><div class="wrap g12"><div class="legal">
  <h2 style="margin-top:0">This website</h2>
  <p>This is a static website. We do not set cookies and we do not run analytics or advertising trackers on it.</p>
  <h2>Third party providers</h2>
  <p>Fonts are loaded from Google Fonts, and scripts for animation and 3D graphics are loaded from the jsDelivr content network. These providers receive your IP address and browser details when your browser requests those files, under their own privacy policies.</p>
  <h2>Contact form</h2>
  <p>When you submit a form on this site, we send its contents to our team by email and send you one confirmation email. We do not store form submissions in a database, use them for marketing, or share them with anyone else. Email delivery is handled by our email provider, Resend.</p>
  <h2>Email</h2>
  <p>When you email <a href="mailto:${EMAIL}">${esc(EMAIL)}</a>, we use your message only to reply and to carry out any work you ask for. We do not sell or share it. Ask us at any time to delete your correspondence.</p>
</div></div></section>`;
  emit('privacy.html', page({ title: 'Privacy', rel, body: pbody, description: 'What the Avero Technologies website collects: no cookies, no analytics and no trackers, plus how contact form messages and emails are handled.' }));
}

/* ---------------- 404 ---------------- */
emit('404.html', page({ title: 'Page not found', rel: '/', description: 'This page does not exist or has moved. Go back to the Avero Technologies homepage or browse our security, compliance and cloud services.', body: `
<section class="nf dark grain">${cols()}<div class="nf__globe" aria-hidden="true"><canvas data-globe="big"></canvas></div>
<div class="wrap"><p class="mono eyebrow"><span class="dotsig"></span>404</p><h1 class="display" data-split>This route is outside our <em>perimeter.</em></h1>
<p class="lede muted" style="margin:32px 0 40px">The page you asked for does not exist or has moved.</p>
<div style="display:flex;gap:28px;flex-wrap:wrap;align-items:center"><a class="btn" href="/index.html">Back to the homepage ${ARROW}</a><a class="link" href="/services/index.html">Browse services ${ARROW}</a></div></div></section>` }));

/* ============================================================ write */
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST, 'assets'), { recursive: true });
for (const [p, html] of out) { const f = path.join(DIST, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); }
for (const f of ['site.css', 'main.js', 'globe2d.js', 'motion-numbers.css', 'motion-numbers.js', 'motion-text.css', 'motion-text.js', 'motion-micro.css', 'motion-micro.js']) fs.copyFileSync(path.join(HERE, 'assets', f), path.join(DIST, 'assets', f));
const mask = packMask(landMask(path.join(HERE, 'data', 'land-110m.json'), 720, 360));
fs.mkdirSync(path.join(DIST, 'assets', 'art'), { recursive: true });
for (const [n, svg] of ART) fs.writeFileSync(path.join(DIST, 'assets', 'art', n), svg);
fs.writeFileSync(path.join(DIST, 'assets', 'land.js'), `/* Land mask 720x360, equirectangular, from world-atlas@2.0.2 land-110m (Natural Earth, public domain). */\nwindow.AVERO_LAND=${JSON.stringify(mask)};\n`);
fs.mkdirSync(path.join(DIST, '.well-known'), { recursive: true });
fs.writeFileSync(path.join(DIST, '.well-known', 'security.txt'), `Contact: mailto:${EMAIL}\nExpires: 2027-12-17T00:00:00.000Z\nPreferred-Languages: en\nPolicy: https://averotechnologies.com/security.html\n`);

const postDate = new Map(posts.map((p) => [`insights/${p.slug}.html`, p.date]));
const smap = out.filter(([p]) => p !== '404.html').map(([p]) => [p, postDate.get(p)]).sort((a, b) => (a[0] === 'index.html' ? -1 : b[0] === 'index.html' ? 1 : a[0].localeCompare(b[0])));
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${smap.map(([p, d]) => `  <url><loc>${canonOf(p)}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
for (const f of ['og.png', 'logo.png']) if (fs.existsSync(path.join(HERE, 'assets', f))) fs.copyFileSync(path.join(HERE, 'assets', f), path.join(DIST, 'assets', f));

// guard: no em or en dashes in generated output
let bad = 0;
for (const [p, html] of out) { const m = html.match(/[–—]/g); if (m) { bad += m.length; console.warn(`[dash] ${p}: ${m.length}`); } }
console.log(`[build] ${out.length} pages -> ${path.relative(process.cwd(), DIST) || DIST} in ${Date.now() - t0}ms${bad ? ` (WARNING: ${bad} dashes)` : ''}`);
