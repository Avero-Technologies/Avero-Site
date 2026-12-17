// Markdown + front-matter parsing (adapted from the v2 builder). Zero dependencies.
import fs from 'node:fs';
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const slugify = (s) => String(s ?? '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'item';
const arr = (v) => (Array.isArray(v) ? v.filter((x) => x !== null && x !== undefined && x !== '') : v ? [v] : []);
const str = (v, d = '') => (typeof v === 'string' ? v : v == null ? d : String(v));
function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, '')); }
  catch (e) { if (fs.existsSync(file)) console.warn(`[build] could not parse ${file}: ${e.message}`); return fallback; }
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function fmtDate(d) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str(d));
  if (!m) return str(d);
  return `${MONTHS[+m[2] - 1].slice(0, 3)} ${+m[3]}, ${m[1]}`;
}
const initials = (n) => str(n, 'A').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
/* ----------------------------------------------------------- front-matter */
function parseScalar(raw) {
  let v = raw.trim();
  if (v === '') return '';
  if (v.startsWith('[') && v.endsWith(']')) {
    const inner = v.slice(1, -1); const out = []; let cur = ''; let q = null;
    for (const ch of inner) {
      if (q) { if (ch === q) q = null; else cur += ch; continue; }
      if (ch === '"' || ch === "'") { q = ch; continue; }
      if (ch === ',') { out.push(cur.trim()); cur = ''; continue; }
      cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out.filter((x) => x !== '');
  }
  if (v.startsWith('"')) { try { return JSON.parse(v.replace(/"\s*(#.*)?$/, '"')); } catch { return v.replace(/^"|"$/g, ''); } }
  if (v.startsWith("'")) return v.replace(/^'|'\s*(#.*)?$/g, '').replace(/''/g, "'");
  v = v.replace(/\s+#.*$/, '');
  if (/^(true|yes)$/i.test(v)) return true;
  if (/^(false|no)$/i.test(v)) return false;
  return v;
}
function parseFrontMatter(src) {
  src = src.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const m = /^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(src);
  if (!m) return { data: {}, body: src };
  const data = {}; let lastKey = null;
  for (const line of m[1].split('\n')) {
    if (/^\s*(#|$)/.test(line)) continue;
    const li = /^\s+-\s+(.*)$/.exec(line) || /^-\s+(.*)$/.exec(line);
    if (li && lastKey) { if (!Array.isArray(data[lastKey])) data[lastKey] = []; data[lastKey].push(parseScalar(li[1])); continue; }
    const kv = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(line);
    if (kv) { lastKey = kv[1]; data[kv[1]] = parseScalar(kv[2]); }
  }
  return { data, body: src.slice(m[0].length) };
}

/* --------------------------------------------------------------- markdown */
function inline(text) {
  const store = [];
  const keep = (html) => `\u0001${store.push(html) - 1}\u0001`;
  let s = String(text);
  s = s.replace(/(`+)([\s\S]+?)\1/g, (_, __, c) => keep(`<code>${esc(c.trim())}</code>`));
  s = s.replace(/\\([\\`*_{}\[\]()#+\-.!|>])/g, (_, c) => keep(esc(c)));
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g, (_, alt) => keep(esc(alt)));
  s = s.replace(/\[([^\]]+)\]\(\s*([^)\s]+)(?:\s+"([^"]*)")?\s*\)/g, (_, t, u, title) => {
    const ext = /^https?:\/\//i.test(u);
    const safe = /^(javascript|data|vbscript):/i.test(u) ? '#' : u;
    return keep(`<a href="${esc(safe)}"${title ? ` title="${esc(title)}"` : ''}${ext ? ' target="_blank" rel="noopener noreferrer"' : ''}>${inline(t)}</a>`);
  });
  s = s.replace(/<(https?:\/\/[^>\s]+)>/g, (_, u) => keep(`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u)}</a>`));
  s = esc(s);
  s = s.replace(/\*\*\*(?=\S)([\s\S]*?\S)\*\*\*/g, '<strong><em>$1</em></strong>');
  s = s.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>').replace(/(^|[^\w])__(?=\S)([\s\S]*?\S)__(?!\w)/g, '$1<strong>$2</strong>');
  s = s.replace(/(^|[^*\w])\*(?=[^\s*])([\s\S]*?[^\s*])\*(?!\*)/g, '$1<em>$2</em>').replace(/(^|[^\w])_(?=[^\s_])([\s\S]*?[^\s_])_(?!\w)/g, '$1<em>$2</em>');
  s = s.replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<del>$1</del>');
  s = s.replace(/ {2,}\n/g, '<br>\n');
  for (let k = 0; k < 3 && s.includes('\u0001'); k++) s = s.replace(/\u0001(\d+)\u0001/g, (_, i) => store[+i]);
  return s;
}

const RE = {
  fence: /^ {0,3}(`{3,}|~{3,})\s*([\w#+.-]*)/,
  heading: /^ {0,3}(#{1,6})\s+(.*?)\s*#*\s*$/,
  hr: /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/,
  quote: /^ {0,3}>/,
  list: /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/,
  tableSep: /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?\s*$/,
};
const indentOf = (l) => { const m = /^(\s*)/.exec(l)[1]; return m.replace(/\t/g, '    ').length; };
function splitRow(l) {
  let t = l.trim(); if (t.startsWith('|')) t = t.slice(1); if (t.endsWith('|') && !t.endsWith('\\|')) t = t.slice(0, -1);
  const cells = []; let cur = ''; let code = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (ch === '\\' && t[i + 1] === '|') { cur += '|'; i++; continue; }
    if (ch === '`') code = !code;
    if (ch === '|' && !code) { cells.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}

function markdown(src, ctx = { headings: [], ids: new Set() }) {
  const lines = String(src).replace(/\r\n?/g, '\n').split('\n');
  const out = []; let i = 0;
  const blank = (l) => /^\s*$/.test(l);
  const startsBlock = (l, next) => RE.fence.test(l) || RE.heading.test(l) || RE.hr.test(l) || RE.quote.test(l) || RE.list.test(l) || (l.includes('|') && next !== undefined && RE.tableSep.test(next) && next.includes('-'));

  while (i < lines.length) {
    const l = lines[i]; let m;
    if (blank(l)) { i++; continue; }

    if ((m = RE.fence.exec(l))) {
      const fence = m[1]; const lang = m[2] || ''; const buf = []; i++;
      while (i < lines.length && !new RegExp(`^ {0,3}${fence[0]}{${fence.length},}\\s*$`).test(lines[i])) { buf.push(lines[i]); i++; }
      i++;
      const label = lang || 'text';
      out.push(`<div class="codeblock"><div class="codeblock__bar"><span>${esc(label)}</span><button type="button" class="codeblock__copy" data-copy>Copy</button></div><pre><code${lang ? ` class="language-${esc(lang)}"` : ''}>${esc(buf.join('\n'))}</code></pre></div>`);
      continue;
    }
    if ((m = RE.heading.exec(l))) {
      const lvl = m[1].length; const raw = m[2];
      const plain = raw.replace(/[`*_~]/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
      let id = slugify(plain); let n = 2; while (ctx.ids.has(id)) id = `${slugify(plain)}-${n++}`; ctx.ids.add(id);
      ctx.headings.push({ level: lvl, text: plain, id });
      out.push(`<h${lvl} id="${id}">${inline(raw)}</h${lvl}>`);
      i++; continue;
    }
    if (RE.hr.test(l)) { out.push('<hr>'); i++; continue; }
    if (RE.quote.test(l)) {
      const buf = [];
      while (i < lines.length && !blank(lines[i]) && (RE.quote.test(lines[i]) || buf.length)) {
        if (!RE.quote.test(lines[i]) && startsBlock(lines[i], lines[i + 1])) break;
        buf.push(lines[i].replace(/^ {0,3}> ?/, '')); i++;
        if (i < lines.length && blank(lines[i]) && i + 1 < lines.length && RE.quote.test(lines[i + 1])) { buf.push(''); i++; }
      }
      out.push(`<blockquote>${markdown(buf.join('\n'), { headings: [], ids: ctx.ids })}</blockquote>`);
      continue;
    }
    if (l.includes('|') && i + 1 < lines.length && RE.tableSep.test(lines[i + 1]) && lines[i + 1].includes('-')) {
      const head = splitRow(l);
      const aligns = splitRow(lines[i + 1]).map((c) => (/^:-+:$/.test(c) ? 'center' : /-+:$/.test(c) ? 'right' : /^:-+/.test(c) ? 'left' : ''));
      i += 2; const rows = [];
      while (i < lines.length && !blank(lines[i]) && lines[i].includes('|')) { rows.push(splitRow(lines[i])); i++; }
      const al = (k) => (aligns[k] ? ` style="text-align:${aligns[k]}"` : '');
      out.push(`<div class="table-wrap"><table><thead><tr>${head.map((c, k) => `<th${al(k)}>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${head.map((_, k) => `<td${al(k)}>${inline(r[k] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if ((m = RE.list.exec(l))) {
      const base = indentOf(l); const ordered = /\d/.test(m[2]); const start = ordered ? parseInt(m[2], 10) : 1;
      const items = []; let cur = null; let loose = false;
      while (i < lines.length) {
        const line = lines[i]; const lm = RE.list.exec(line);
        if (blank(line)) {
          let j = i + 1; while (j < lines.length && blank(lines[j])) j++;
          if (j >= lines.length) { i = j; break; }
          const nm = RE.list.exec(lines[j]);
          const contIndent = indentOf(lines[j]) > base;
          const sameList = nm && indentOf(lines[j]) === base && /\d/.test(nm[2]) === ordered;
          if (contIndent || sameList) { if (cur) cur.push(''); if (sameList) loose = true; i = j; continue; }
          i = j; break;
        }
        if (lm && indentOf(line) === base) {
          if (/\d/.test(lm[2]) !== ordered) break;
          cur = [lm[3]]; items.push(cur); i++; continue;
        }
        if (indentOf(line) > base) { cur.push(line.replace(new RegExp(`^\\s{0,${base + 4}}`), '')); i++; continue; }
        if (lm && indentOf(line) < base) break;
        if (startsBlock(line, lines[i + 1])) break;
        cur.push(line.trim()); i++;
      }
      const lis = items.map((it) => {
        let html = markdown(it.join('\n'), { headings: [], ids: ctx.ids });
        if (!loose) html = html.replace(/^<p>([\s\S]*?)<\/p>/, '$1');
        return `<li>${html}</li>`;
      }).join('');
      out.push(ordered ? `<ol${start !== 1 ? ` start="${start}"` : ''}>${lis}</ol>` : `<ul>${lis}</ul>`);
      continue;
    }
    const buf = [l]; i++;
    while (i < lines.length && !blank(lines[i]) && !startsBlock(lines[i], lines[i + 1])) { buf.push(lines[i]); i++; }
    out.push(`<p>${inline(buf.join('\n'))}</p>`);
  }
  return out.join('\n');
}

export { esc, slugify, arr, str, readJSON, fmtDate, MONTHS, initials, parseFrontMatter, markdown, inline };
