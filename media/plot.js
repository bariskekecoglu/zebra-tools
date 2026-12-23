// Grafik panelinin arayüzü. Dosyalara ve pencerelere yalnız extension.js erişir.
const { available, TEXT, QUANTITIES, GROUPS, idsOf, unit, toSystem, fromSystem, label, convert, differences, limitReport, summary, toCsv, g } = core;
const vscode = acquireVsCodeApi();
const $ = id => document.getElementById(id);

let lang = 'tr', raw = [], runs = [], show = 'temps', view = null, drawn = null, drag = null, shownLimit = '', follow = true;  // follow: koyu temada koyu grafik
const hidden = new Set(), limits = new Map();  // limits: grafik -> İngiliz birimiyle değer
const system = () => Number($('system').value || 0);

/** Birimleri ve kutuları yeniler, çizer. */
function fill() {
  const t = TEXT[lang], s = system();
  document.documentElement.lang = lang;
  for (const id of ['open', 'reload', 'compare', 'uncompare', 'previous', 'csv', 'summary', 'home']) $(id).textContent = t[id];
  for (const id of ['lang', 'limit', 'units', 'graph', 'delta', 'zones']) $(id + 'Text').textContent = t[id];
  $('home').title = t.hint;
  $('lang').value = lang;
  $('system').replaceChildren(...t.systems.map((n, k) => new Option(n, k, false, k === s)));
  if (!available(raw, show)) show = 'temps';
  const part = (name, items) => { const o = document.createElement('optgroup'); o.label = name; o.append(...items.filter(([v]) => available(raw, v)).map(([v, n]) => new Option(n, v, false, v === show))); return o; };
  $('show').replaceChildren(part(t.groups, Object.keys(GROUPS).map(k => [k, t[k]])),
    part(t.singles, Object.keys(QUANTITIES).filter(k => k !== 'z').map(k => [k, QUANTITIES[k][lang]])));
  $('uncompare').disabled = $('delta').disabled = raw.length < 2;
  if (raw.length < 2) $('delta').checked = false;
  runs = raw.map(r => convert(r, s));
  showLimit();
  if ($('table').open) fillSummary();
  paint();
}

function showLimit() {
  const id = idsOf(show)[0];
  $('limit').value = shownLimit = limits.has(show) ? g(toSystem(limits.get(show), id, system())) : '';
  $('limitUnit').textContent = unit(id, system());
}
function setLimit() {
  const text = $('limit').value.trim();
  if (text === shownLimit) return;
  const value = Number(text.replace(',', '.'));
  if (text && Number.isFinite(value)) limits.set(show, fromSystem(value, idsOf(show)[0], system()));
  else if (!text) limits.delete(show);
  showLimit();
  view = null;  // limit görünür alanda olsun
  paint();
}

/** Eksenleri verilen aralığa getirir; okunamayacak kadar dar ya da geniş aralık yok sayılır. */
function zoomTo(next) {
  const fine = ([a, b]) => b - a > Math.max(1e-8 * Math.max(Math.abs(a), Math.abs(b)), 1e-30) && b - a < 1e12;
  if (fine(next.x) && fine(next.y)) { view = next; paint(); }
}

/** scene() seçenekleri. Kaydedilen dosya her zaman açık renklidir. */
function options(W, H, dark) {
  const delta = $('delta').checked;
  return { W, H, runs: delta ? differences(runs) : runs, delta, show, system: system(), lang, hidden, view, dark, zones: $('zones').checked,
    limit: limits.has(show) && !delta ? toSystem(limits.get(show), idsOf(show)[0], system()) : null };
}

/** Limit kutusunun altındaki özet: aşılan yükseklikler, aşılmıyorsa en yakın değer. */
function showReport({ runs, limit }) {
  const t = TEXT[lang], s = system(), many = runs.length > 1, group = GROUPS[show];
  const all = limit === null ? [] : runs.flatMap(run => idsOf(show).filter(id => !group || !hidden.has(id)).map(id => ({ id, run, ...limitReport(run, id, limit) }))).filter(q => q.over);
  const name = q => [many && q.run.name, QUANTITIES[q.id][lang]].filter(Boolean).join(' - ');
  const over = all.filter(q => q.over.length), room = q => q.lower ? q.value - limit : limit - q.value;
  const near = over.length || !all.length ? [] : [all.reduce((a, b) => room(b) < room(a) ? b : a)];
  $('report').textContent = [
    ...over.map(q => `${name(q)}: ${q.over.map(([a, b]) => `${g(a, 4)}-${g(b, 4)}`).join(', ')} ${unit('z', s)} ${q.lower ? t.below : t.above} (${g(q.value)}, ${g(q.z, 4)} ${unit('z', s)})`),
    ...near.map(q => `${name(q)}: ${t.within} ${g(q.value)} (${g(q.z, 4)} ${unit('z', s)}), ${t.margin} ${g(room(q), 4)} ${unit(q.id, s)}`),
  ].join('\n');
  $('report').className = over.length ? 'over' : '';
  $('report').hidden = !all.length;
}
const isDark = () => follow && document.body.matches('.vscode-dark, .vscode-high-contrast:not(.vscode-high-contrast-light)');

function paint() {
  const W = $('plot').clientWidth, H = Math.max($('plot').clientHeight, 160);  // çok kısa pencerede alt kısmı kesilir
  if (!runs.length || W < 50) return;
  const focused = document.activeElement?.dataset?.key;
  hideTip();
  const asked = options(W, H, isDark());
  $('limit').disabled = $('zones').disabled = asked.delta;
  showReport(asked);
  drawn = plot.scene(asked);
  $('plot').innerHTML = exporter.svg(drawn);
  const svg = $('plot').firstChild;
  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', drawn.title);
  for (const k of drawn.legend) {  // açıklama satırlarının üstünde tıklanabilir alanlar
    const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    for (const [name, value] of Object.entries({ x: k.x, y: k.y, width: k.w, height: k.h, fill: 'transparent', tabindex: 0, role: 'button',
      'aria-label': k.label, 'aria-pressed': !hidden.has(k.id), 'data-key': k.id })) r.setAttribute(name, value);
    svg.append(r);
  }
  if (focused) svg.querySelector(`[data-key="${focused}"]`)?.focus();
}

// --- açıklamada çizgi seçme ---
function pick(id, only) {
  const others = idsOf(show).filter(k => k !== id);
  if (only) {
    const already = !hidden.has(id) && others.every(k => hidden.has(k));
    hidden.clear();
    if (!already) others.forEach(k => hidden.add(k));
  } else if (!hidden.delete(id)) hidden.add(id);
  view = null;
  paint();
}
const keyOf = e => e.target.dataset?.key;
$('plot').addEventListener('click', e => { if (keyOf(e)) pick(keyOf(e), false); });
$('plot').addEventListener('contextmenu', e => { e.preventDefault(); if (keyOf(e)) pick(keyOf(e), true); });

// --- değer okuma ---
function hideTip() { $('tip').hidden = $('dot').hidden = true; }
const inside = (x, y) => drawn && x >= drawn.plot[0] && x <= drawn.plot[2] && y >= drawn.plot[1] && y <= drawn.plot[3];
function hover(e) {
  const area = $('plot').getBoundingClientRect(), px = e.clientX - area.left, py = e.clientY - area.top;
  const hit = inside(px, py) && plot.nearest(drawn, px, py);
  if (!hit) return hideTip();
  const { line, k } = hit, at = line.px[k], x = area.left + at[0], y = area.top + at[1], tip = $('tip');
  tip.textContent = `${line.tip ? line.tip + '\n' : ''}${drawn.xName}: ${g(line.xs[k])}\n${drawn.yName}: ${g(line.ys[k])}${line.run.regime ? '\n' + TEXT[lang].regime[line.run.regime[k]] : ''}`;
  tip.hidden = $('dot').hidden = false;
  $('dot').style.left = x + 'px'; $('dot').style.top = y + 'px';
  const fit = (v, size, room) => Math.max(4, Math.min(v, room - size - 4)) + 'px';  // kutu pencereden taşmasın
  tip.style.left = fit(at[0] > area.width / 2 ? x - tip.offsetWidth - 12 : x + 12, tip.offsetWidth, innerWidth);
  tip.style.top = fit(at[1] > area.height / 2 ? y - tip.offsetHeight - 12 : y + 12, tip.offsetHeight, innerHeight);
}

// --- yakınlaştırma ve kaydırma ---
$('plot').addEventListener('pointerdown', e => {
  const area = $('plot').getBoundingClientRect(), x = e.clientX - area.left, y = e.clientY - area.top;
  if (e.button || keyOf(e) || !inside(x, y)) return;
  drag = { x, y, area, pan: e.shiftKey, from: drawn };
  $('plot').setPointerCapture(e.pointerId);
});
$('plot').addEventListener('pointermove', e => {
  if (!drag) return hover(e);
  hideTip();
  const x = e.clientX - drag.area.left, y = e.clientY - drag.area.top, dx = x - drag.x, dy = y - drag.y;
  if (drag.pan) {
    const { plot: [L, T, R, B], xr, yr } = drag.from, u = -dx / (R - L) * (xr[1] - xr[0]), v = dy / (B - T) * (yr[1] - yr[0]);
    return zoomTo({ x: xr.map(q => q + u), y: yr.map(q => q + v) });
  }
  const s = $('zoom').style;
  $('zoom').hidden = false;
  s.left = drag.area.left + Math.min(x, drag.x) + 'px'; s.top = drag.area.top + Math.min(y, drag.y) + 'px';
  s.width = Math.abs(dx) + 'px'; s.height = Math.abs(dy) + 'px';
});
$('plot').addEventListener('pointerup', e => {
  const d = drag;
  drag = null;
  $('zoom').hidden = true;
  if (!d || d.pan) return;
  const [L, T, R, B] = d.from.plot, fit = (v, a, b) => Math.min(Math.max(v, a), b);
  const x = fit(e.clientX - d.area.left, L, R), y = fit(e.clientY - d.area.top, T, B);
  if (Math.abs(x - d.x) < 6 || Math.abs(y - d.y) < 6) return;
  const [x0, y0] = d.from.toAxis(Math.min(x, d.x), Math.max(y, d.y)), [x1, y1] = d.from.toAxis(Math.max(x, d.x), Math.min(y, d.y));
  zoomTo({ x: [x0, x1], y: [y0, y1] });
});
$('plot').addEventListener('pointercancel', () => { drag = null; $('zoom').hidden = true; });
$('plot').addEventListener('pointerleave', hideTip);
$('plot').addEventListener('wheel', e => {
  if (!drawn) return;
  e.preventDefault();
  const k = e.deltaY > 0 ? 1.15 : 1 / 1.15, area = $('plot').getBoundingClientRect(), [cx, cy] = drawn.toAxis(e.clientX - area.left, e.clientY - area.top);
  zoomTo({ x: drawn.xr.map(q => cx + (q - cx) * k), y: drawn.yr.map(q => cy + (q - cy) * k) });
}, { passive: false });
const home = () => { view = null; paint(); };
$('plot').addEventListener('dblclick', e => { if (!keyOf(e)) home(); });
$('home').onclick = home;

// --- kaydetme ---
/** Dosyaya yazılacak hâli: açık renkli, tıklama ipucu olmadan. */
function clean() {
  const s = plot.scene(options(drawn.W, drawn.H, false));
  return { ...s, shapes: s.shapes.filter(q => !q.screenOnly) };
}
const save = (kind, data, tail = '') => vscode.postMessage({ type: 'save', kind, data, tail });
$('csv').onclick = () => save('csv', '\ufeff' + toCsv(plot.table(drawn), lang));
$('svg').onclick = () => save('svg', exporter.svg(clean()));
$('png').onclick = async () => save('png', await exporter.png(clean()));
$('pdf').onclick = () => save('pdf', exporter.pdf(clean()));

// --- özet ---
let rows = [];
function fillSummary() {
  const t = TEXT[lang], s = system();
  rows = [[...t.columns.slice(0, 3), `${t.columns[3]} (${unit('z', s)})`],
    ...runs.flatMap(r => summary(r).map(q => [r.name, `${t[q.kind]}: ${label(q.id, lang, s)}`, q.value, q.z]))];
  const row = (cells, tag) => { const tr = document.createElement('tr'); tr.append(...cells.map(c => { const d = document.createElement(tag); d.textContent = typeof c === 'number' ? g(c) : c; return d; })); return tr; };
  $('tableTitle').textContent = t.summary;
  $('table').querySelector('thead').replaceChildren(row(rows[0], 'th'));
  $('table').querySelector('tbody').replaceChildren(...rows.slice(1).map(r => row(r, 'td')));
  $('tableCsv').textContent = t.csv; $('tableCopy').textContent = t.copy; $('tableClose').textContent = t.close;
}
$('summary').onclick = () => { fillSummary(); $('table').showModal(); };
$('tableCsv').onclick = () => save('csv', '\ufeff' + toCsv(rows, lang), lang === 'tr' ? '_ozet' : '_summary');
$('tableCopy').onclick = () => vscode.postMessage({ type: 'copy', text: toCsv(rows, lang, '\t').replaceAll('\r\n', '\n') });  // Excel ve Word'e tablo olarak yapışır
$('tableClose').onclick = () => $('table').close();

// --- seçimler ve tuşlar ---
$('show').onchange = () => { show = $('show').value; view = null; showLimit(); paint(); };
$('delta').onchange = home;
$('zones').onchange = paint;
$('system').onchange = () => { view = null; fill(); };
$('limit').onchange = setLimit;
$('limit').onkeydown = e => { if (e.key === 'Enter') $('limit').blur(); };
$('lang').onchange = () => { lang = $('lang').value; vscode.postMessage({ type: 'lang', lang }); fill(); };
for (const id of ['open', 'compare', 'uncompare', 'previous', 'reload']) $(id).onclick = () => vscode.postMessage({ type: id });
document.addEventListener('keydown', e => {
  const act = f => { e.preventDefault(); e.stopPropagation(); f(); };  // VS Code'un aynı tuşa bağlı komutu çalışmasın
  if (e.key === 'F5') act(() => vscode.postMessage({ type: 'reload' }));
  else if (keyOf(e) && (e.key === 'Enter' || e.key === ' ')) act(() => pick(keyOf(e), e.shiftKey));
});
new ResizeObserver(paint).observe($('plot'));
new MutationObserver(paint).observe(document.body, { attributeFilter: ['class'] });  // tema değişti

addEventListener('message', ({ data: m }) => {
  if (m.type === 'theme') { follow = m.follow; paint(); }
  if (m.type === 'lang' && m.lang !== lang && raw.length) { lang = m.lang; fill(); }
  if (m.type !== 'runs') return;
  lang = m.lang;
  raw = m.runs;
  follow = m.follow;
  $('previous').disabled = !m.previous;
  if (m.fresh) { hidden.clear(); view = null; }
  if (m.delta) { $('delta').disabled = false; $('delta').checked = true; }
  fill();
});
vscode.postMessage({ type: 'ready' });
