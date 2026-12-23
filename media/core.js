// ZEBRA.OUT okuma ve hesaplar: hem eklenti (Node) hem grafik paneli (tarayıcı) kullanır.
(() => {
const TEXT = {
  tr: {
    home: 'Görünümü sıfırla', hint: 'Sürükle: yakınlaştır\nShift + sürükle: kaydır\nTekerlek: yakınlaştır\nÇift tık: sıfırla', close: 'Kapat',
    units: 'Birim:', systems: ['İngiliz (°F)', 'SI (°C)', 'SI (K)'], reload: 'Yenile (F5)', compare: 'Karşılaştır...', uncompare: 'Karşılaştırmayı kaldır',
    csv: 'CSV kaydet...', summary: 'Özet', columns: ['Koşu', 'Büyüklük', 'Değer', 'Yükseklik'], max: 'En yüksek', min: 'En düşük', last: 'Kor çıkışı',
    limit: 'Limit (Y):', previous: 'Öncekiyle karşılaştır (Δ)', zones: 'Kaynama bölgeleri', regime: ['Tek fazlı taşınım', 'Aşırı soğutulmuş kaynama', 'Doymuş kaynama'], height: 'Yükseklik',
    above: 'sınırın üstünde', below: 'sınırın altında', within: 'sınır aşılmıyor; en yakın', margin: 'pay', delta: 'Fark (Δ)', grid: 'Ara ızgara', copy: 'Kopyala', pick: 'Sol tık: gizle/göster\nSağ tık: yalnız bu', graph: 'Grafik:', open: 'Dosya aç...', lang: 'Dil / Language:',
    groups: 'Birlikte', singles: 'Tek büyüklük', temps: 'Sıcaklıklar', fluxes: 'Isı akısı ve kritik ısı akısı', drops: 'Basınç düşüşü (toplam ve payları)', temp: 'Sıcaklık', flux: 'Isı akısı', drop: 'Basınç düşüşü',
    choose: 'ZEBRA.OUT dosyasını seçin', all: 'Tüm dosyalar', unreadable: 'Dosya okunamadı', unwritable: 'Dosya yazılamadı',
    absent: 'Dosya yok. Önce ZEBRA’yı çalıştırın.', not_out: 'Bu bir ZEBRA çıktısı değil ya da sonuç tablosu yok (ZEBRA koşuyu bitirememiş olabilir).',
    unfinished: 'ZEBRA bu koşuyu normal bitirmemiş; sonuçlar eksik olabilir.', skipped: '{} satır okunamadı ve atlandı.', no_chf: 'Kritik ısı akısı ve CHFR 0 yazılmış: seçilen CHF bağıntısı bu ZEBRA sürümünde çalışmıyor.',
  },
  en: {
    home: 'Reset view', hint: 'Drag: zoom\nShift + drag: pan\nWheel: zoom\nDouble-click: reset', close: 'Close',
    units: 'Units:', systems: ['US customary (°F)', 'SI (°C)', 'SI (K)'], reload: 'Reload (F5)', compare: 'Compare...', uncompare: 'Clear comparison',
    csv: 'Save CSV...', summary: 'Summary', columns: ['Run', 'Quantity', 'Value', 'Height'], max: 'Maximum', min: 'Minimum', last: 'Core exit',
    limit: 'Limit (Y):', previous: 'Compare with previous (Δ)', zones: 'Boiling regions', regime: ['Single-phase convection', 'Subcooled boiling', 'Saturated boiling'], height: 'Height',
    above: 'above the limit', below: 'below the limit', within: 'limit not exceeded; closest', margin: 'margin', delta: 'Difference (Δ)', grid: 'Spacer grid', copy: 'Copy', pick: 'Left click: hide/show\nRight click: only this', graph: 'Plot:', open: 'Open file...', lang: 'Dil / Language:',
    groups: 'Together', singles: 'Single quantity', temps: 'Temperatures', fluxes: 'Heat flux and critical heat flux', drops: 'Pressure drop (total and components)', temp: 'Temperature', flux: 'Heat flux', drop: 'Pressure drop',
    choose: 'Select a ZEBRA.OUT file', all: 'All files', unreadable: 'Cannot read file', unwritable: 'Cannot write file',
    absent: 'File not found. Run ZEBRA first.', not_out: 'This is not a ZEBRA output, or it has no result table (ZEBRA may have stopped early).',
    unfinished: 'ZEBRA did not finish this run normally; results may be incomplete.', skipped: 'Unreadable lines skipped: {}', no_chf: 'Critical heat flux and CHFR are 0: the selected CHF correlation does not work in this ZEBRA version.',
  },
};
// boyut: [İngiliz birimi, SI birimi, çarpan]; sıcaklık convert() içinde
const DIMS = {
  length: ['ft', 'm', 0.3048], small: ['in', 'mm', 25.4], temp: ['°F', '°C'], flux: ['Btu/(h·ft²)', 'kW/m²', 0.003154591],
  linear: ['kW/ft', 'kW/m', 3.280839895], press: ['psia', 'MPa', 0.006894757], drop: ['psi', 'kPa', 6.894757], htc: ['Btu/(h·ft²·°F)', 'W/(m²·K)', 5.678263], none: ['', '', 1],
};
// ZEBRA.OUT'taki sütun sırasıyla: [anahtar, Türkçe, İngilizce, boyut]
const PRIMARY = [
  ['z', 'Kor altından yükseklik', 'Distance from core bottom', 'length'],
  ['tcool', 'Soğutucu sıcaklığı', 'Coolant temperature', 'temp'],
  ['tco', 'Zarf dış yüzey sıcaklığı', 'Clad outside temperature', 'temp'],
  ['tci', 'Zarf iç yüzey sıcaklığı', 'Clad inside temperature', 'temp'],
  ['tgap', 'Boşluk sıcaklığı', 'Gap temperature', 'temp'],
  ['tfs', 'Yakıt yüzey sıcaklığı', 'Fuel surface temperature', 'temp'],
  ['tfc', 'Yakıt merkez sıcaklığı', 'Fuel center temperature', 'temp'],
  ['flux', 'Isı akısı', 'Heat flux', 'flux'],
  ['chf', 'Kritik ısı akısı', 'Critical heat flux', 'flux'],
  ['lhgr', 'Lineer ısı üretimi', 'Linear heat generation rate', 'linear'],
  ['chfr', 'Kritik ısı akısı oranı (CHFR)', 'Critical heat flux ratio (CHFR)', 'none'],
  ['quality', 'Kalite (denge)', 'Quality (equilibrium)', 'none'],
  ['press', 'Basınç', 'Pressure', 'press'],
  ['tsat', 'Doyma sıcaklığı', 'Saturation temperature', 'temp'],
];
const SECONDARY = [
  null,  // yükseklik yine yazılır
  ['tong', 'Tong düzeltme çarpanı', 'Tong correction factor', 'none'],
  ['hconv', 'Taşınım katsayısı (aşırı soğutulmuş)', 'Subcooled convection HTC', 'htc'],
  ['hboil', 'Kabarcıklı kaynama katsayısı', 'Nucleate boiling HTC', 'htc'],
  ['hlocal', 'Rohsenow yerel kaynama katsayısı', 'Rohsenow local boiling HTC', 'htc'],
  ['hfull', 'Rohsenow tam gelişmiş kaynama katsayısı', 'Rohsenow fully developed boiling HTC', 'htc'],
  ['hgap', 'Boşluk iletkenliği', 'Gap conductance', 'htc'],
  ['gap', 'Boşluk genişliği (sıcak)', 'Gap size (hot)', 'small'],
  ['contact', 'Yakıt-zarf temas basıncı', 'Fuel-clad contact pressure', 'press'],
  ['re', 'Reynolds sayısı (sıvı)', 'Liquid Reynolds number', 'none'],
  ['pr', 'Prandtl sayısı (sıvı)', 'Liquid Prandtl number', 'none'],
];
// ZEBRA.DP sütunları (bölge ve yükseklikten sonra): kor girişinden o yüksekliğe kadar birikmiş basınç değişimi, düşüş eksi yazılır
const DROPS = [
  ['dpfric', 'Sürtünme basınç düşüşü', 'Friction pressure drop', 'drop'],
  ['dpacc', 'İvmelenme basınç düşüşü', 'Acceleration pressure drop', 'drop'],
  ['dpelev', 'Yükseklik basınç düşüşü', 'Elevation pressure drop', 'drop'],
  ['dpgrid', 'Ara ızgara basınç düşüşü', 'Spacer grid pressure drop', 'drop'],
  ['dptot', 'Toplam basınç düşüşü', 'Total pressure drop', 'drop'],
];
const QUANTITIES = Object.fromEntries([...PRIMARY, ...SECONDARY.slice(1), ...DROPS].map(([id, tr, en, dim]) => [id, { tr, en, dim }]));
QUANTITIES.contact.gauge = true;  // mutlak basınç değil
const GROUPS = { temps: { ids: ['tcool', 'tco', 'tci', 'tgap', 'tfs', 'tfc', 'tsat'], axis: 'temp' }, fluxes: { ids: ['flux', 'chf'], axis: 'flux' }, drops: { ids: ['dptot', 'dpfric', 'dpelev', 'dpacc', 'dpgrid'], axis: 'drop' } };
const SUMMARY = [['tfc', 'max'], ['tfs', 'max'], ['tci', 'max'], ['tco', 'max'], ['chfr', 'min'], ['flux', 'max'], ['lhgr', 'max'], ['gap', 'min'], ['tcool', 'last'], ['quality', 'last'], ['press', 'last'], ['dptot', 'last']];

/** system: 0 İngiliz, 1 SI (°C), 2 SI (K). */
function unit(id, system) {
  const { dim, gauge } = QUANTITIES[id];
  if (dim === 'temp') return ['°F', '°C', 'K'][system];
  return gauge && !system ? 'psi' : DIMS[dim][system ? 1 : 0];
}
function toSystem(v, id, system) {
  const { dim } = QUANTITIES[id];
  if (!system) return v;
  return dim === 'temp' ? (v - 32) / 1.8 + (system === 2 ? 273.15 : 0) : v * DIMS[dim][2];
}
function fromSystem(v, id, system) {
  const { dim } = QUANTITIES[id];
  if (!system) return v;
  return dim === 'temp' ? (v - (system === 2 ? 273.15 : 0)) * 1.8 + 32 : v / DIMS[dim][2];
}
const label = (id, lang, system) => { const u = unit(id, system); return QUANTITIES[id][lang] + (u && ` (${u})`); };
const idsOf = view => GROUPS[view]?.ids ?? [view];

function num(s) {
  if (s.includes('*')) return NaN;  // Fortran alan taşması
  s = s.replace(/(\d)([+-]\d{3})$/, '$1E$2');  // 0.12345-100 -> E-100
  return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s) ? Number(s) : NaN;
}

/** ZEBRA.DP'nin basınç düşüşleri; dosya yoksa ya da başka koşudan kaldıysa hepsi NaN. */
function drops(text, { z, press }) {
  const rows = text.split(/\r?\n/).filter(l => /^\w/.test(l)).map(l => l.trim().split(/\s+/).slice(1).map(num));
  const total = rows.map(r => r[5]);
  // aynı koşu: yükseklikler ve ZEBRA.OUT'taki basınç değişimi tutmalı (OUT iki basamak yazar)
  const same = rows.length === z.length && rows.every((r, k) => Math.abs(r[0] - z[k]) < 2e-3 && Math.abs(total[k] - total[0] - press[k] + press[0]) < 0.03);
  return Object.fromEntries(DROPS.map(([id], k) => [id, Float64Array.from(z, (_, n) => same ? 0 - rows[n][k + 1] : NaN)]));
}

/** dp: ZEBRA.DP'nin içeriği. Döndürür: {data: {anahtar: [değerler]}, title: vaka başlığı, finished, skipped, noChf}. */
function parse(text, lang = 'tr', dp = '') {
  const from = text.indexOf('PRIMARY RESULTS'), split = text.indexOf('SECONDARY RESULTS', from);
  if (from < 0) throw new Error(TEXT[lang].not_out);
  let skipped = 0;
  const table = (part, columns) => part.split(/\r?\n/).filter(l => /^\s+\d+\.\d{3}\s/.test(l)).flatMap(l => {
    const p = l.replace(/\*+/g, ' * ').trim().split(/\s+/);
    if (p.length !== columns.length) { skipped++; return []; }
    return [p.map(num)];
  });
  const first = table(text.slice(from, split < 0 ? undefined : split), PRIMARY);
  if (!first.length) throw new Error(TEXT[lang].not_out);
  const second = new Map(split < 0 ? [] : table(text.slice(split), SECONDARY).map(r => [r[0], r]));  // yüksekliğe göre eşlenir
  const data = {};
  PRIMARY.forEach(([id], k) => { data[id] = Float64Array.from(first, r => r[k]); });
  SECONDARY.forEach((c, k) => { if (c) data[c[0]] = Float64Array.from(first, r => second.get(r[0])?.[k] ?? NaN); });  // NaN panele yalnız bu dizi türüyle bozulmadan gider
  Object.assign(data, drops(dp, data));
  const title = /CASE EXECUTED ON[^\n]*\n([^\n]*)/.exec(text)?.[1].trim() ?? '';
  return { data, title, skipped, finished: text.includes('NORMAL END OF EXECUTION'), noChf: data.chf.every(v => v === 0) };
}

/** Birimleri çevirir; grids: ızgara basınç düşüşünün arttığı yükseklikler, regime: her düğümde TEXT.regime sırası. */
function convert(run, system) {
  const data = Object.fromEntries(Object.entries(run.data).map(([id, v]) => [id, Array.from(v, x => toSystem(x, id, system))]));
  const step = 1e-4 * data.dpgrid.at(-1);
  const boils = k => data.hboil[k] > 0 || data.hlocal[k] > 0 || data.hfull[k] > 0;
  const regime = data.z.map((_, k) => data.quality[k] >= 0 ? 2 : boils(k) ? 1 : 0);  // ZEBRA.DP'deki SAT/UNS ile aynı ayrım
  return { ...run, data, regime, grids: data.z.filter((_, k) => step > 0 && data.dpgrid[k] - (data.dpgrid[k - 1] ?? 0) > step) };
}

/** xs artan dizisinde doğrusal ara değer; aralık dışında değer uydurulmaz (NaN). */
function interp(x, xs, ys) {
  const k = xs.findIndex(v => v >= x);
  if (k < 0 || k === 0 && xs[0] > x) return NaN;
  return xs[k] === x ? ys[k] : ys[k - 1] + (ys[k] - ys[k - 1]) * (x - xs[k - 1]) / (xs[k] - xs[k - 1]);
}

/** Öteki koşuların ilk koşudan farkı, ilk koşunun yüksekliklerinde; kaynama bölgesi iki koşuda farklı olabildiğinden verilmez. convert() edilmiş koşular ister. */
function differences([base, ...others]) {
  return others.map(run => ({ ...base, title: '', regime: null, name: `${run.name} − ${base.name}`, grids: [...new Set([...base.grids, ...run.grids])],
    data: Object.fromEntries(Object.entries(base.data).map(([id, v]) => [id, id === 'z' ? v : v.map((b, k) => interp(base.data.z[k], run.data.z, run.data[id]) - b)])) }));
}

/** Bu büyüklükte sınırın altına inmek mi aşmaktır? */
const LOWER = new Set(['chfr', 'chf']);
/** Eğrinin sınıra göre durumu: {lower, over: [[z0, z1], ...] aşılan aralıklar, value, z: sınıra göre en kötü nokta}; değer yoksa null. */
function limitReport(run, id, limit) {
  const lower = LOWER.has(id), { z } = run.data, by = run.data[id].map(v => lower ? limit - v : v - limit);  // by > 0: aşıldı
  let worst = -1;
  by.forEach((v, k) => { if (Number.isFinite(v) && (worst < 0 || v > by[worst])) worst = k; });
  if (worst < 0) return null;
  const over = [], cross = k => z[k - 1] + (z[k] - z[k - 1]) * by[k - 1] / (by[k - 1] - by[k]);
  by.forEach((v, k) => {
    if (v > 0 && !(by[k - 1] > 0)) over.push([Number.isFinite(by[k - 1]) ? cross(k) : z[k], z[k]]);
    else if (v > 0) over.at(-1)[1] = z[k];
    else if (by[k - 1] > 0 && Number.isFinite(v)) over.at(-1)[1] = cross(k);
  });
  return { lower, over, value: run.data[id][worst], z: z[worst] };
}

/** {id, kind, value, z} satırları. */
function summary(run) {
  return SUMMARY.flatMap(([id, kind]) => {
    const v = run.data[id];
    if (id === 'chfr' && run.noChf || !v.some(Number.isFinite)) return [];
    let at = v.length - 1;
    if (kind !== 'last') v.forEach((x, k) => { if (Number.isFinite(x) && (!Number.isFinite(v[at]) || (kind === 'max' ? x > v[at] : x < v[at]))) at = k; });
    return [{ id, kind, value: v[at], z: run.data.z[at] }];
  });
}

/** Türkçe Excel ; ayraç ve ondalık virgül, İngilizce Excel / Python / MATLAB virgül ayraç ve nokta bekler. */
function toCsv(rows, lang, separator) {
  const [normal, point] = lang === 'tr' ? [';', ','] : [',', '.'];
  const sep = separator ?? normal;
  return rows.map(row => row.map(c => {
    const s = typeof c === 'number' ? String(c).replace('.', point) : String(c);
    return s.includes(sep) || /["\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  }).join(sep) + '\r\n').join('');
}

/** Python'un %g biçimi. */
function g(v, digits = 6) {
  if (!Number.isFinite(v)) return Number.isNaN(v) ? 'nan' : v > 0 ? 'inf' : '-inf';
  if (v === 0) return '0';
  const [m, e] = v.toExponential(digits - 1).split('e');
  if (e < -4 || e >= digits) return `${Number(m)}e${e[0]}${e.slice(1).padStart(2, '0')}`;
  return String(Number(v.toPrecision(digits)));
}

/** Koşulardan en az birinde çizilecek değeri olan grafik mi? */
const available = (runs, view) => runs.some(r => idsOf(view).some(id => r.data[id].some(Number.isFinite)));

const core = { available, TEXT, QUANTITIES, GROUPS, idsOf, unit, toSystem, fromSystem, label, num, parse, convert, differences, limitReport, summary, toCsv, g };
if (typeof module === 'object') module.exports = core; else globalThis.core = core;
})();
