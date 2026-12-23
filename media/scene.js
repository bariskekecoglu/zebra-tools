// Grafiği çizim parçalarına (çizgi, çokgen, yazı) çevirir; ekran, PNG, SVG ve PDF aynı parçalardan üretilir.
(() => {
const { TEXT, QUANTITIES, GROUPS, idsOf, unit, label, g } = typeof module === 'object' ? require('./core.js') : globalThis.core;
const DASHES = [[], [7, 3], [2, 3], [7, 3, 2, 3]];
const LIGHT = { COLORS: ['#2a78d6', '#eb6834', '#2e9e5b', '#8a4fc4', '#c43c5e', '#555555', '#b8860b'], PAPER: '#ffffff', GRID: '#e6e6e6', INK: '#222222', SOFT: '#666666',
  LIMIT: '#c43c5e', GRID_LINE: '#8a8a8a', PALE: '#cccccc', OFF: '#aaaaaa', RUN: '#555555', ZONES: [null, '#e3eefb', '#fde8dd'] };
const DARK = { COLORS: ['#5aa2f0', '#f08a5d', '#56c27f', '#b58ae0', '#ee7f99', '#c8c8c8', '#d9ac3a'], PAPER: '#1e1e1e', GRID: '#383838', INK: '#dddddd', SOFT: '#a0a0a0',
  LIMIT: '#ff7b93', GRID_LINE: '#8a8a8a', PALE: '#555555', OFF: '#777777', RUN: '#c8c8c8', ZONES: [null, '#22344a', '#4a2f25'] };
const textWidth = (s, size) => s.length * size * 0.56;

function wrap(text, width) {
  const out = [''];
  for (let word of text.split(/\s+/)) {
    if (out.at(-1) && out.at(-1).length + 1 + word.length > width) out.push('');
    else if (out.at(-1)) out[out.length - 1] += ' ';
    while (word.length > width) { out[out.length - 1] += word.slice(0, width); word = word.slice(width); out.push(''); }
    out[out.length - 1] += word;
  }
  return out;
}

/** [değer, yazı] çiftleri. */
function ticks(lo, hi, count) {
  if (!(hi - lo > 1e-10 * Math.max(Math.abs(lo), Math.abs(hi)))) return [];  // sayı hassasiyetinin altında adım ilerlemez, döngü bitmez
  const rough = (hi - lo) / count, ten = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map(k => k * ten).find(s => s >= rough * 0.999);
  const digits = Math.min(Math.max(6, Math.ceil(Math.log10(Math.max(Math.abs(lo), Math.abs(hi)) / step)) + 2), 12);
  const out = [];
  for (let k = Math.ceil(lo / step - 1e-9); k * step <= hi + step * 1e-9; k++) out.push([k * step, g(k * step, digits)]);
  return out;
}

/** Sonlu değerlerin aralığı, iki ucunda %5 payla. */
function padded(values) {
  let lo = Infinity, hi = -Infinity;
  for (const v of values) if (Number.isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; }
  if (lo > hi) return [0, 1];
  const pad = (hi - lo) * 0.05 || Math.abs(hi) * 0.05 || 1;
  return [lo - pad, hi + pad];
}

/** o: {W, H, runs, show: grup ya da büyüklük, system, lang, hidden: gizli büyüklükler, limit, delta: koşular differences() sonucu mu, view: {x, y} yakınlaştırma, zones: ilk koşunun kaynama bölgeleri boyansın mı, dark: koyu zemin}. İlk koşu düz çizgidir. */
function scene({ W, H, runs, show, system, lang, hidden = new Set(), limit = null, view = null, delta = false, zones = false, dark = false }) {
  const { COLORS, PAPER, GRID, INK, SOFT, LIMIT, GRID_LINE, PALE, OFF, RUN, ZONES } = dark ? DARK : LIGHT;
  zones &&= !!runs[0].regime;  // fark eğrisinin bölgesi yoktur
  const t = TEXT[lang], ids = idsOf(show), group = GROUPS[show], many = runs.length > 1 || delta, shapes = [];
  const line = (pts, stroke, width = 1, more) => shapes.push({ t: 'line', pts, stroke, width, dash: [], ...more });
  const text = (s, x, y, more) => shapes.push({ t: 'text', s, x, y, size: 12, anchor: 'start', fill: INK, rotate: 0, ...more });
  const box = (l, r, top, b) => [[l, top], [r, top], [r, b], [l, b]];
  shapes.push({ t: 'poly', pts: box(0, W, 0, H), fill: PAPER });

  const title = (delta ? 'Δ ' : '') + (group ? t[show] : QUANTITIES[show][lang]), u = unit(ids[0], system);
  const cases = [...new Set(runs.map(r => r.title))], subtitle = cases.length === 1 ? cases[0] : '';  // koşuların başlığı farklıysa yazılmaz
  const xName = label('z', lang, system), yName = (group ? (delta ? 'Δ ' : '') + t[group.axis] : title) + (u && ` (${u})`);
  const lines = runs.flatMap((run, r) => ids.map((id, k) => ({
    id, xs: run.data.z, ys: run.data[id], run, stroke: COLORS[(group ? k : r) % COLORS.length], dash: DASHES[r % DASHES.length], visible: !group || !hidden.has(id),
    tip: [many ? run.name : '', group ? QUANTITIES[id][lang] : ''].filter(Boolean).join(' - '),  // bilgi kutusu ve CSV başlığı
  })));
  const shown = lines.filter(l => l.visible);
  const xr = view?.x ?? padded(shown.flatMap(l => l.xs)), yr = view?.y ?? padded([...shown.flatMap(l => l.ys), limit ?? NaN]);

  const keys = [
    ...group ? ids.map((id, k) => ({ id, texts: wrap(QUANTITIES[id][lang], 30), stroke: COLORS[k], dash: [] })) : [],
    ...many ? runs.map((r, k) => ({ texts: wrap(r.name, 30), stroke: group ? RUN : COLORS[k % COLORS.length], dash: DASHES[k % DASHES.length] })) : [],
    ...zones ? [1, 2].filter(k => runs[0].regime.includes(k)).map(k => ({ texts: wrap(t.regime[k], 30), fill: ZONES[k] })) : [],
    ...runs.some(r => r.grids?.length) ? [{ texts: [t.grid], stroke: GRID_LINE, dash: [2, 2] }] : [],
  ];
  const pick = group ? t.pick.split('\n') : [];
  const legendWidth = keys.length ? 40 + Math.max(...keys.flatMap(k => k.texts).map(s => textWidth(s, 11)), ...pick.map(s => textWidth(s, 9) - 28)) : 0;
  const yTicks = ticks(...yr, Math.max(3, Math.round(H / 60)));
  const L = 34 + Math.max(20, ...yTicks.map(k => textWidth(k[1], 12))), T = subtitle ? 48 : 33, B = H - 46, R = Math.max(L + 80, W - 14 - legendWidth);
  const X = v => L + (v - xr[0]) / (xr[1] - xr[0]) * (R - L), Y = v => B - (v - yr[0]) / (yr[1] - yr[0]) * (B - T);
  const mid = (L + R) / 2, clip = { clip: [L, T, R - L, B - T] };

  if (zones) {  // sınır, iki düğümün ortası
    const { regime, data: { z } } = runs[0], edge = k => k <= 0 ? z[0] : k >= z.length ? z.at(-1) : (z[k - 1] + z[k]) / 2;
    for (let from = 0, k = 1; k <= z.length; k++) {
      if (regime[k] === regime[from]) continue;
      if (ZONES[regime[from]]) shapes.push({ t: 'poly', pts: box(X(edge(from)), X(edge(k)), T, B), fill: ZONES[regime[from]], ...clip });
      from = k;
    }
  }
  text(title, mid, 20, { size: 14, anchor: 'middle' });
  const room = Math.floor((R - L) / (11 * 0.56));
  if (subtitle) text(subtitle.length > room ? subtitle.slice(0, room - 1) + '…' : subtitle, mid, 38, { size: 11, anchor: 'middle', fill: SOFT });
  text(xName, mid, H - 10, { anchor: 'middle' });
  text(yName, 15, (T + B) / 2, { anchor: 'middle', rotate: -90 });
  for (const [v, s] of ticks(...xr, Math.max(3, Math.round((R - L) / 80)))) {
    line([[X(v), T], [X(v), B]], GRID); line([[X(v), B], [X(v), B + 4]], INK);
    text(s, X(v), B + 17, { anchor: 'middle' });
  }
  for (const [v, s] of yTicks) {
    line([[L, Y(v)], [R, Y(v)]], GRID); line([[L - 4, Y(v)], [L, Y(v)]], INK);
    text(s, L - 7, Y(v) + 4, { anchor: 'end' });
  }
  for (const z of new Set(runs.flatMap(r => r.grids ?? []))) line([[X(z), T], [X(z), B]], GRID_LINE, 1, { dash: [2, 2], ...clip });
  for (const l of shown) {
    l.px = l.xs.map((v, k) => [X(v), Y(l.ys[k])]);
    const parts = [[]];  // okunamayan değerde çizgi bölünür
    for (const p of l.px) if (p.every(Number.isFinite)) parts.at(-1).push(p); else if (parts.at(-1).length) parts.push([]);
    for (const pts of parts) {
      if (pts.length > 1) line(pts, l.stroke, 2, { dash: l.dash, ...clip });
      else if (pts.length) shapes.push({ t: 'dot', x: pts[0][0], y: pts[0][1], r: 2, fill: l.stroke, ...clip });
    }
  }
  if (limit !== null) {
    const p = Y(limit), s = `Limit: ${g(limit)}`;
    line([[L, p], [R, p]], LIMIT, 1.5, { dash: [6, 3], ...clip });
    if (p > T + 14 && p <= B) {
      shapes.push({ t: 'poly', pts: box(L + 5, L + 9 + textWidth(s, 12), p - 16, p - 2), fill: PAPER });
      text(s, L + 7, p - 5, { fill: LIMIT });
    }
  }
  line([...box(L, R, T, B), [L, T]], INK, 0.8);

  const legend = [], left = R + 12;
  let top = T + 8;
  pick.forEach((s, k) => text(s, left, top + 11 * k, { size: 9, fill: SOFT, screenOnly: true }));
  top += 11 * pick.length + 4;
  const row = Math.min(18, Math.max(7, (H - top - 6) / Math.max(1, keys.reduce((n, k) => n + k.texts.length, 0))));
  for (const key of keys) {
    const off = hidden.has(key.id), h = row * key.texts.length;
    if (key.fill) shapes.push({ t: 'poly', pts: box(left, left + 22, top, top + 10), fill: key.fill });
    else line([[left, top + 5], [left + 22, top + 5]], off ? PALE : key.stroke, 2, { dash: key.dash });
    key.texts.forEach((s, k) => text(s, left + 28, top + 9 + row * k, { size: Math.min(11, row), fill: off ? OFF : INK }));
    if (key.id) legend.push({ id: key.id, label: QUANTITIES[key.id][lang], x: left - 2, y: top - 3, w: legendWidth - 8, h });
    top += h;
  }
  return { W, H, shapes, title, lines, legend, xName, yName, plot: [L, T, R, B], xr, yr,
    toAxis: (px, py) => [xr[0] + (px - L) / (R - L) * (xr[1] - xr[0]), yr[0] + (B - py) / (B - T) * (yr[1] - yr[0])] };
}

/** Çizili grafiğin sayıları, CSV satırları olarak; yüksekliği aynı olan çizgiler tek yükseklik sütununu paylaşır. */
function table(s) {
  const columns = [];
  let last;
  for (const l of s.lines.filter(q => q.visible)) {
    if (!last || last.length !== l.xs.length || last.some((v, k) => v !== l.xs[k])) { columns.push([s.xName, ...l.xs]); last = l.xs; }
    columns.push([[s.yName, l.tip].filter(Boolean).join(' - '), ...l.ys]);
  }
  const rows = Math.max(0, ...columns.map(c => c.length));
  return [[s.title], ...Array.from({ length: rows }, (_, k) => columns.map(c => c[k] ?? ''))];
}

/** İmlecin 8 piksel yakınındaki çizginin en yakın hesap noktası: {line, k}; çizgi yoksa null. */
function nearest(s, px, py) {
  let best = null;
  for (const line of s.lines) {
    if (!line.visible) continue;
    let touch = false, near = { gap: Infinity };
    line.px.forEach((p, k) => {
      if (!p.every(Number.isFinite)) return;
      const gap = Math.hypot(p[0] - px, p[1] - py), q = line.px[k + 1];
      if (gap < near.gap) near = { gap, line, k };
      if (gap <= 8) touch = true;
      if (!q?.every(Number.isFinite)) return;
      const dx = q[0] - p[0], dy = q[1] - p[1];
      const u = Math.min(Math.max(((px - p[0]) * dx + (py - p[1]) * dy) / (dx * dx + dy * dy || 1), 0), 1);
      if (Math.hypot(p[0] + u * dx - px, p[1] + u * dy - py) <= 8) touch = true;
    });
    if (touch && (!best || near.gap < best.gap)) best = near;
  }
  return best;
}

const api = { scene, table, nearest };
if (typeof module === 'object') module.exports = api; else globalThis.plot = api;
})();
