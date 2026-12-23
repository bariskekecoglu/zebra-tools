// Çalıştır: node test.js   Gerçek ZEBRA testi ../zebra/ZEBRA.exe varsa yapılır.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const { CARDS, locate, explain, diagnose, fixes, hints, choices, outline, withPower } = require('./cards.js'), c = require('./media/core.js'), { scene, table, nearest } = require('./media/scene.js');
const { findPower } = require('./power.js');
const { findExe, missingTables, runZebra, keepResults, reason } = require('./run.js'), { outPath, previousOf, runNames } = require('./files.js');

const deck = ['beaver valley', '1.008e+8 3152.0 .974  1.0', '1.55 1.55 1.55 1.03 1.03 1.03', '144.0 41448.0 0.496', '0.3225 0.0065 0.374 0.0225', '2250.0 542.5 300.0', '1.00 10 1 2 ', '5 1 1 3 3 0', '1.4 72.0', '1'];
const edit = changes => deck.map((l, k) => changes[k + 1] ?? l).join('\n');
const at = (text, line, value) => { const v = locate(text).values.filter(q => q.line === line)[value]; return v && `${v.card}.${v.field + 1}=${v.value}`; };

// --- girdi kartları ---
const base = locate(deck.join('\n'));
assert.equal(base.values.length, 6 * 2 + 4 + 3 + 4 + 3 + 4 + 2 + 1);
assert.deepEqual([base.missing, base.end], [[], 10]);
assert.equal(at(edit({}), 7, 4), '8.5=3');
assert.equal(at(edit({}), 9, 0), 'w3.1=1');
assert.equal(at(edit({ 8: '-5 1 1 3 3 0' }), 8, 1), '9.2=72');  // kılavuzdaki örnek
assert.equal(at(edit({ 3: '3*1.55 3*1.03' }), 2, 5), '3.6=1.03');
assert.equal(at(edit({ 8: '5,1,1,3,3,0 ! x' }), 7, 5), '8.6=0');
assert.equal(at(edit({ 8: '5 1 1\n3 3 0' }), 8, 1), '8.5=3');
assert.equal(at(edit({ 6: '2250.0,,300' }), 5, 1), '6.3=300');
assert.equal(at(edit({ 2: '1.008d8 3152 .974 1.' }), 1, 0), '2.1=100800000');
assert.equal(at(edit({ 8: '1 1 1 3 4 0', 9: '', 10: '' }), 8, 0), undefined);
const extra = edit({ 8: '5 1 3 2 3 0', 10: '0.013 6.2\n1000.\n1' });
assert.deepEqual([[9, 0], [9, 1], [10, 0], [11, 0]].map(([l, k]) => at(extra, l, k)), ['rohsenow.1=0.013', 'rohsenow.2=6.2', 'gap.1=1000', 'w3.1=1']);
assert.equal(explain(edit({ 8: '4 1 1 3 3 0' }), 9, 0, 'tr'), null);
const grids = edit({ 8: '5 1 1 3 3 4', 10: '1\n2\n1 3\n1.0 0.2 20\n0.5 0.1 60 80 100' });
assert.deepEqual([[10, 0], [11, 1], [12, 2], [13, 0], [13, 4]].map(([l, k]) => at(grids, l, k)), ['grid1.1=2', 'grid2.2=3', 'grid3.3=20', 'grid3.1=0.5', 'grid3.5=100']);
assert.deepEqual([locate(grids).missing, locate(grids).end], [[], 14]);
assert.match(explain(grids, 13, 14, 'tr').markdown, /5\. değer: Izgaranın bulunduğu eksenel düğüm/);
assert.match(explain(edit({ 8: '5 1 1 3 3 4' }), 7, 10, 'tr').markdown, /1\. ızgara kartı: bu dosyada eksik/);
assert.match(explain(edit({ 8: '-5 1 1 3 3 0' }), 7, 1, 'tr').markdown, /\*\*5 = Westinghouse\*\* ✓/);
assert.doesNotMatch(explain(edit({ 8: '-5 1 1 3 3 0' }), 7, 1, 'tr').markdown, /⚠/);
assert.match(explain(edit({ 8: '5 1 1 4 3 0' }), 7, 6, 'en').markdown, /\*\*4 = Dean’s model\*\* ✓$/m);
assert.match(explain(deck.join('\n'), 7, 8, 'tr').markdown, /^\*\*Kart 8, 5\. değer: Kritik ısı akısı[^]*\*\*3 = W-3[^]*✓/);
assert.match(explain(edit({ 8: '5 1 1 3 6 0' }), 7, 8, 'en').markdown, /⚠ ZEBRA gives no error but writes 0/);
assert.match(explain(edit({ 8: '5 1 1 2 1 0', 10: '' }), 7, 6, 'tr').markdown, /boşluk iletkenliği\): bu dosyada eksik/);
assert.doesNotMatch(explain(deck.join('\n'), 7, 8, 'tr').markdown, /⚠/);
assert.match(explain(deck.join('\r\n') + '\r\nnot', 10, 1, 'tr').markdown, /okumaz/);
const both = edit({ 8: '5 1 3 3 3 0', 10: '' });
assert.match(explain(both, 7, 4, 'tr').markdown, /Rohsenow\): bu dosyada eksik/);
assert.match(explain(both, 7, 8, 'tr').markdown, /W-3\): bu dosyada eksik/);
assert.deepEqual(locate(edit({ 8: '5 1 1 3 3 2', 10: '1\n-2' })).end, 11);
assert.match(explain(edit({ 8: '5 1 1 3 3 -2' }), 7, 11, 'tr').markdown, /⚠ Eksi olamaz/);
assert.match(explain(edit({ 8: '5 1 1 ! yorum\n3 3 0' }), 7, 6, 'tr').markdown, /ZEBRA burada durur/);
assert.match(explain(edit({ 6: 'abc 1 2' }), 5, 1, 'tr').markdown, /Sayı okunamıyor/);
assert.equal(explain('', 0, 0, 'tr'), null);
assert.equal(explain('x', 5, 0, 'tr'), null);
for (const text of ['', 'x', deck.join('\n')]) locate(text);
for (const card of Object.values(CARDS)) for (const [tr, en, unit, more] of card) { assert(tr && en && unit); assert.equal(!more?.tr, !more?.en); }

for (const [line, col, want] of [[5, 1, '2250 psia ≈ 15.51 MPa'], [5, 8, '542.5 °F ≈ 283.6 °C'], [4, 14, '0.374 in ≈ 9.5 mm'], [3, 1, '144 in ≈ 3.658 m'], [1, 1, '100800000 lbm/h ≈ 12700 kg/s']])
  assert(explain(deck.join('\n'), line, col, 'tr').markdown.includes(want), want);
assert.doesNotMatch(explain(deck.join('\n'), 6, 1, 'tr').markdown, /≈/);
// seçenek listesi: yazılı sayının üstünde, boşlukta ve satır sonunda
const pickCode = (text, line, col) => { const q = choices(text, line, col, 'tr'); return q && [q.start, q.end, q.items.length, q.items[2]?.name]; };
assert.deepEqual(pickCode(deck.join('\n'), 7, 9), [8, 9, 6, 'W-3 (ek kart ister)']);
assert.deepEqual(pickCode(edit({ 8: '5 1 1 3 ' }), 7, 8), [8, 8, 6, 'W-3 (ek kart ister)']);
assert.equal(pickCode(edit({ 8: '' }), 7, 0)?.[2], 9);
assert.equal(pickCode(deck.join('\n'), 5, 2), null);
assert.equal(choices(edit({ 7: '1.00 10 ' }), 6, 8, 'en').items[1].name, 'Triangular');
assert.deepEqual(outline(deck.join('\n'), 'tr').map(s => [s.name, s.line, s.last]).slice(0, 3), [['Kart 1: beaver valley', 0, 0], ['Kart 2', 1, 1], ['Kart 3', 2, 2]]);
assert.equal(outline(grids, 'en').length, 14);
assert.deepEqual(outline('', 'tr'), []);
assert.equal(outline('\n, 3152 0.974 1.0', 'tr')[0].detail, 'güç, yakıt payı, adım');
assert.deepEqual(outline(edit({ 3: ', 1.55 1.55 1.03 1.03 1.03' }), 'tr').slice(1, 3).map(s => s.detail), ['debi, güç, yakıt payı, adım', 'PW, PQ, EC, EW, EQ']);
assert.equal(withPower(deck.join('\r\n'), 1.25), deck.join('\r\n').replace('1.00 10', '1.25 10'));
assert.equal(withPower(deck.join('\n'), 2).split('\n')[6], '2.0 10 1 2 ');
assert.equal(withPower(edit({ 7: '2*1 1 2' }), 1), null);
assert.equal(withPower('x', 1), null);

// --- editör işaretleri ---
const marks = (text, lang = 'tr') => diagnose(text, lang).map(d => `${d.line + 1}:${d.start}-${d.end} ${d.level} ${d.message}`);
assert.deepEqual(marks(deck.join('\n')), []);
assert.deepEqual(marks(''), []);
assert.deepEqual(marks(deck.join('\n') + '\n\nnot'), ['12:0-3 unread ZEBRA bu satırı okumaz.']);
assert.deepEqual(marks(edit({ 5: '0.3225 0.0100 0.374 0.0225' })), ['5:7-13 warning Çaplarla uyuşmuyor; ZEBRA 0.0065 in kullanır.']);
assert.match(marks(edit({ 5: '0.3525 0.0100 0.374 0.0225' })).join(), /5:14-19 warning Pelet ve zarf/);
for (let d = 300; d < 500; d++) for (let t = 150; t < 350; t += 5) {  // kapalı boşluk: kayan nokta hatası uyarı vermesin
  const p = (d / 1000 - 2 * t / 10000).toFixed(4);
  assert(!marks(edit({ 5: `${p} 0.0 ${d / 1000} ${t / 10000}`, 4: '144.0 41448.0 0.9' })).length, p);
}
assert(!marks(edit({ 2: '1e8 3152 .97 -1.0', 8: '5 1 1 3 3 1', 10: '1\n1\n1\n1.0 0.2 20' })).join().includes('düğüm'));
assert.match(marks(edit({ 4: '144.0 41448.0 0.374' })).join(), /4:14-19 warning Çubuk dış çapından/);
assert.match(marks(edit({ 3: '3*0 3*1' })).join('|'), /^3:0-3 warning [^|]*$/);
assert.deepEqual(marks(grids), []);
assert.deepEqual(marks(grids.replace('80 100', '80 145')).map(m => m.slice(0, 13)), ['14:14-17 warn']);
assert.match(marks(grids.replace('\n1 3\n', '\n1 2\n')).join(), /8:10-11 warning 2\. ızgara kartındaki sayıların toplamı 3/);
assert.match(marks(deck.slice(0, 5).join('\n')).join(), /^5:0-26 error Kart 6: bu dosyada eksik/);
assert.match(marks(edit({ 8: '5 1 1 3 3 0', 10: '' })).join(), /^8:8-9 error Ek kart \(W-3\)/);
for (const lang of ['tr', 'en']) for (const h of hints(grids, lang)) assert(h.label.length > 1);
for (const text of [grids, extra]) for (const lang of ['tr', 'en']) {
  const total = {};
  for (const h of hints(text, lang)) total[h.line] = (total[h.line] ?? 0) + h.label.length;
  assert(Math.max(...Object.values(total)) <= 43, JSON.stringify(total));
}
assert.equal(hints(edit({ 3: '3*1.55 3*1.03' }), 'tr').filter(h => h.line === 2).length, 2);
const apply = (text, f) => { const l = text.replace(/\s+$/, '').split('\n'); l.splice(f.line, 0, f.text); return l.join('\n'); };
// unutulan her ek kart için: önerilenler arasında o kart var ve uygulanınca girdi tamam
const forgotten = [['9', { 8: '5 1 1 3 4 0', 9: '', 10: '' }], ['w3', { 10: '' }], ['rohsenow', { 8: '5 1 3 3 3 0' }], ['gap', { 8: '5 1 1 2 3 0' }], ['grid1', { 8: '5 1 1 3 3 4' }]].map(([card, change]) => {
  const text = edit(change).replace(/\n\n+/g, '\n'), f = fixes(text, 'tr').find(q => q.card === card);
  assert(f, card);
  const fixed = apply(text, f);
  assert.deepEqual(diagnose(fixed, 'tr'), [], card);
  return fixed;
});
assert.deepEqual(fixes(deck.join('\n'), 'tr'), []);
const gridFix = n => fixes(edit({ 8: `5 1 1 3 3 ${n}` }), 'tr').find(f => f.card === 'grid1')?.text;
assert.equal(gridFix('3.7'), '1\n3\n1.0 0.2 36 72 108');
assert.equal(gridFix('9999'), undefined);
for (const f of fixes(edit({ 4: 'abc 41448 .496', 9: '', 10: '' }), 'tr')) assert.doesNotMatch(f.text, /NaN|undefined/);
assert.deepEqual(fixes(deck.slice(0, 5).join('\n'), 'tr'), []);
const templates = Object.values(require('./snippets.json')).map(s => s.body.join('\n').replace(/\$\{1:(\w+)\}/, '$1'));
for (const text of templates) assert.deepEqual(diagnose(text, 'tr'), []);

// --- çıktı ---
const primary = z => `   ${z}    543.9    562.7    589.0    713.9    838.9   ${1000 + z * 100}   0.11400E+06   0.20380E+07    3.27    ${10 - z}   -0.3884 2249.65  652.73`;
const second = z => `   ${z}   1.000000     6053.        0.        0.        0.      481.   0.00277          0.     432806.   0.831`;
const zs = ['1.000', '2.000', '3.000'];
const text = ['X CASE EXECUTED ON 1', ' my case   ', '0PRIMARY RESULTS', ...zs.map(primary), '0SECONDARY RESULTS', ...zs.map(second), '0* * *  NORMAL END OF EXECUTION  * * *'].join('\r\n');
const dpRow = (z, q) => `UNS ${z} -.10E+01 -.20E-01 -.30E+01 0.000000E+00 -.402E+01 -.39E+00`;
const dpText = ['%REG    Z   TOT FRIC', '%ION   (FT)', ...zs.map(dpRow)].join('\r\n') + '\r\n';
const run = c.parse(text, 'tr', dpText);
assert.deepEqual(['dpfric', 'dpacc', 'dpelev', 'dpgrid', 'dptot'].map(id => run.data[id][2]), [1, 0.02, 3, 0, 4.02]);
assert.equal(c.available([run], 'drops'), true);
for (const other of ['', dpText.replace('UNS 3.000', 'UNS 4.000'), dpText.replace(/-\.402E\+01(?=[^]*$)/, '-.9E+01'), dpText.split('UNS 3')[0]]) assert.equal(c.available([c.parse(text, 'tr', other)], 'drops'), false);
assert.deepEqual([run.title, run.finished, run.skipped, run.noChf], ['my case', true, 0, false]);
assert.deepEqual([...run.data.tfc], [1100, 1200, 1300]);
assert.deepEqual([...run.data.hgap], [481, 481, 481]);
assert.equal(c.parse(text.replace('0.20380E+07', '***********')).data.chf[0] !== 0, true);
assert.equal(c.parse(text.split('0SECONDARY')[0]).finished, false);
assert(Number.isNaN(c.parse(text.split('0SECONDARY')[0]).data.hgap[0]));
assert.throws(() => c.parse('abc', 'en'), { message: c.TEXT.en.not_out });
assert.throws(() => c.parse('PRIMARY RESULTS\n'), { message: c.TEXT.tr.not_out });
for (const [id, v, s, want] of [['tfc', 212, 1, 100], ['tfc', 212, 2, 373.15], ['z', 10, 1, 3.048], ['press', 2250, 1, 15.5132], ['flux', 1e6, 1, 3154.591], ['tfc', 212, 0, 212]]) {
  assert(Math.abs(c.toSystem(v, id, s) - want) < 1e-3, id);
  assert(Math.abs(c.fromSystem(c.toSystem(v, id, s), id, s) - v) < 1e-6, id);
}
const sum = Object.fromEntries(c.summary(run).map(r => [r.id, r]));
assert.deepEqual([sum.tfc.value, sum.tfc.z, sum.chfr.value, sum.chfr.z], [1300, 3, 7, 3]);
assert.equal(c.toCsv([['a,b', 1.5]], 'tr'), 'a,b;1,5\r\n');
assert.equal(c.toCsv([['a,b', 1.5]], 'en'), '"a,b",1.5\r\n');
assert.deepEqual(Object.keys(c.TEXT.tr), Object.keys(c.TEXT.en));

// --- her grafik sonlu koordinat üretmeli ---
function draws(raw) {
  for (const show of [...Object.keys(c.GROUPS), ...Object.keys(c.QUANTITIES)]) for (const system of [0, 1, 2]) for (const lang of ['tr', 'en']) for (const n of [1, 2]) {
    const runs = [{ ...raw, name: 'a' }, { ...raw, name: 'b' }].slice(0, n).map(r => c.convert(r, system));
    const s = scene({ W: 900, H: 550, runs, show, system, lang, limit: 1.7, hidden: new Set(['tsat']) });
    for (const p of s.shapes) for (const v of p.pts?.flat() ?? [p.x, p.y]) assert(Number.isFinite(v), `${show} ${p.t}`);
    assert(table(s).length > 2);
    if (n === 1) { const [px, py] = s.lines[0].px[1]; assert.equal(nearest(s, px + 1, py).k, 1); assert.equal(nearest(s, 0, 0), null); }
  }
}
draws(run);
const one = { ...c.convert(run, 0), name: 'a' }, two = { ...one, name: 'b', data: { ...one.data, z: [2, 3, 4], tfc: [1250, 1350, 1450] } };
const report = (v, limit, id = 'tfc') => { const q = c.limitReport({ data: { z: [1, 2, 3, 4], [id]: v } }, id, limit); return q && [q.over, q.value, q.z]; };
assert.deepEqual(report([0, 10, 10, 0], 5), [[[1.5, 3.5]], 10, 2]);
assert.deepEqual(report([10, 0, 0, 10], 5), [[[1, 1.5], [3.5, 4]], 10, 1]);
assert.deepEqual(report([1, 2, 3, 2], 5), [[], 3, 3]);
assert.deepEqual(report([5, 2, 1, 4], 1.5, 'chfr'), [[[2.5, 3 + 0.5 / 3]], 1, 3]);
assert.deepEqual(report([NaN, 9, NaN, 1], 5), [[[2, 2]], 9, 2]);
assert.equal(report([NaN, NaN, NaN, NaN], 5), null);
assert.deepEqual(one.regime, [0, 0, 0]);
const zoned = o => scene({ W: 900, H: 550, runs: [{ ...one, regime: [0, 1, 2] }], show: 'temps', system: 0, lang: 'tr', ...o });
assert.equal(zoned({ zones: true }).shapes.filter(s => s.t === 'poly').length, zoned().shapes.filter(s => s.t === 'poly').length + 4);  // iki bölge, iki açıklama
assert.equal(zoned({ dark: true }).shapes[0].fill, '#1e1e1e');
assert.equal(zoned().shapes[0].fill, '#ffffff');
assert(zoned({ dark: true, zones: true }).shapes.every(s => [s.fill, s.stroke].every(q => q === undefined || q === 'none' || /^#[0-9a-f]{6}$/.test(q))));
const [delta] = c.differences([one, two]);
assert.equal(delta.name, 'b − a');
assert.equal(delta.regime, null);
assert(!scene({ W: 900, H: 550, runs: [delta], delta: true, zones: true, show: 'temps', system: 0, lang: 'tr' }).shapes.some(s => s.fill === '#e3eefb' || s.fill === '#fde8dd'));
assert.deepEqual([delta.data.z, delta.data.tfc], [[1, 2, 3], [NaN, 50, 50]]);
const kelvin = c.differences([{ ...c.convert(run, 0), name: 'a' }, { ...c.convert(run, 0), name: 'b' }].map(r => ({ ...r })))[0];
assert(kelvin.data.tfc.every(v => v === 0));
const drawn = scene({ W: 900, H: 550, runs: [delta], delta: true, show: 'temps', system: 0, lang: 'tr' });
assert(drawn.title.startsWith('Δ '));
assert(drawn.shapes.every(s => (s.pts?.flat() ?? [s.x, s.y]).every(Number.isFinite)));
assert(scene({ W: 900, H: 550, runs: [one], show: 'temps', system: 0, lang: 'tr' }).shapes.some(s => s.s === 'my case'));
assert(scene({ W: 900, H: 550, runs: [{ ...c.convert(run, 0), name: 'a' }], show: 'fluxes', system: 0, lang: 'tr', hidden: new Set(['flux', 'chf']) }).shapes.length);
for (const view of [{ x: [5, 5 + 4e-15], y: [600, 600 + 2e-13] }, { x: [1, 1], y: [2, 2] }])  // donmamalı
  scene({ W: 900, H: 550, runs: [{ ...c.convert(run, 0), name: 'a' }], show: 'temps', system: 0, lang: 'tr', view });
assert(scene({ W: 300, H: 60, runs: [{ ...c.convert(run, 0), name: 'a' }], show: 'temps', system: 0, lang: 'tr' }).shapes.every(s => s.t !== 'text' || s.size > 0));
const long = scene({ W: 420, H: 400, runs: [{ ...one, title: 'x'.repeat(80) }], show: 'temps', system: 0, lang: 'tr' });
assert(long.shapes.find(s => s.s?.startsWith('xxx')).s.length < 45);
const p = (...q) => path.resolve('/a', ...q);
assert.deepEqual(runNames([p('x', 'ZEBRA.OUT'), p('y', 'ZEBRA.OUT')]), ['x', 'y']);
assert.equal(previousOf('C:\\a.b\\zebra.OUT'), 'C:\\a.b\\zebra_onceki.OUT');
assert.equal(previousOf('zebra_onceki.OUT'), 'zebra_onceki.OUT');
assert.equal(reason(3221225496, ''), 'missing');
assert.equal(reason(1, 'a\n0* * *  FATAL ERROR ENCOUNTERED  * * *\n'), '* * *  FATAL ERROR ENCOUNTERED  * * *');

// --- gerçek ZEBRA ---
(async () => {
  const exe = path.join(__dirname, '..', 'zebra', 'ZEBRA.exe');
  if (process.platform !== 'win32' || !fs.existsSync(exe)) return console.log('tamam (ZEBRA.exe yok, gerçek koşu atlandı)');
  assert.deepEqual(missingTables(exe), []);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zebra türkçe-'));
  try {
    const input = path.join(dir, 'zebra.in'), read = f => fs.readFileSync(path.join(dir, f), 'latin1');
    const go = async t => { fs.writeFileSync(input, t); const r = await runZebra(exe, fs.readFileSync(input)); const out = keepResults(r.work, input, r.ok); fs.rmSync(r.work, { recursive: true }); return { ...r, out }; };
    const good = await go(deck.join('\n'));  // son satırda satır sonu yok
    assert(good.ok, good.detail);
    const real = c.parse(read('zebra.OUT'), 'tr', read('zebra.DP'));
    assert(Math.abs(2250 - real.data.dptot.at(-1) - real.data.press.at(-1)) < 0.01);
    real.data.dptot.forEach((v, k) => assert(Math.abs(v - real.data.dpfric[k] - real.data.dpacc[k] - real.data.dpelev[k] - real.data.dpgrid[k]) < 1e-3));
    assert.deepEqual([real.data.z.length, real.skipped, real.finished, real.data.z.at(-1)], [144, 0, true, 12]);
    assert([...real.data.hgap].every(Number.isFinite));
    draws(real);
    const before = read('zebra.OUT'), file = n => path.join(dir, n);
    fs.writeFileSync(file('sonuc.txt'), before); fs.writeFileSync(file('zebra.txt'), deck.join('\n'));
    assert.deepEqual(['zebra.in', 'zebra.OUT', 'sonuc.txt', 'zebra.txt'].map(n => path.basename(outPath(file(n)))), ['zebra.OUT', 'zebra.OUT', 'sonuc.txt', 'zebra.OUT']);
    const bad = await go(edit({ 8: '5 1 1 2 1 0', 10: '' }));
    assert.deepEqual([bad.ok, bad.detail, path.basename(bad.out)], [false, 'missing', 'zebra_hatali.OUT']);
    assert.equal(read('zebra.OUT'), before);  // başarısız koşu iyi sonucu ezmez
    assert((await go(grids)).ok);
    const placed = c.convert(c.parse(read('zebra.OUT'), 'tr', read('zebra.DP')), 0).grids;
    assert.deepEqual(placed.map(z => Math.round(z * 12)), [20, 60, 80, 100]);  // girdideki düğümler, 1 inçlik adım
    assert(c.parse(read('zebra.OUT'), 'tr', read('zebra.DP')).data.dpgrid.at(-1) > 0.05);
    assert.equal(c.available([c.parse(before, 'tr', read('zebra.DP'))], 'drops'), false);  // başka koşunun DP dosyası kullanılmaz
    fs.copyFileSync(path.join(dir, 'zebra_onceki.OUT'), path.join(dir, 'zebra.OUT'));
    assert((await go(edit({ 8: '5 1 1 3 6 0', 10: '' }))).ok);
    assert.equal(read('zebra_onceki.OUT'), before);
    assert.equal(c.parse(read('zebra.OUT')).noChf, true);
    for (const text of [...forgotten, ...templates]) {
      const r = await runZebra(exe, Buffer.from(text));
      fs.rmSync(r.work, { recursive: true });
      assert(r.ok, `${r.detail}\n${text}`);
    }
    const quick = async t => { const r = await runZebra(exe, Buffer.from(t)); const out = r.ok ? fs.readFileSync(path.join(r.work, 'ZEBRA.OUT'), 'latin1') : ''; fs.rmSync(r.work, { recursive: true }); return { ...r, out }; };
    const [chfr, melt, never, zero] = await Promise.all([findPower(deck.join('\n'), 'chfr', 1.3, quick), findPower(deck.join('\n'), 'tfc', 5080, quick),
      findPower(deck.join('\n'), 'chfr', 1e-9, quick), findPower(edit({ 8: '5 1 1 3 6 0', 10: '' }), 'chfr', 1.3, quick)]);
    assert(chfr.f > 1.2 && chfr.f < 1.3 && chfr.value >= 1.3 && chfr.value < 1.32, JSON.stringify(chfr));
    assert(melt.f > 1.6 && melt.f < 1.8 && melt.value <= 5080 && melt.value > 5070, JSON.stringify(melt));
    assert.equal(zero.fail, 'chf');
    const stars = before.replace(/^(\s+\d+\.\d{3}(?:\s+\S+){9}\s+)\S+((?:\s+\S+){3}\s*)$/gm, '$1*****$2');
    assert(!c.parse(stars).data.chfr.some(Number.isFinite));
    assert.equal((await findPower(deck.join('\n'), 'chfr', 1.3, async () => ({ ok: true, out: stars }))).fail, 'unread');
    console.log('güç sınırı:', JSON.stringify(chfr), JSON.stringify(melt), JSON.stringify(never));
    const high = await go(edit({ 6: '9000 542.5 300' }));
    assert.equal(high.ok, false);
    assert.match(high.detail, /PRESSURE VALUE ABOVE RANGE, PRESSURE DATA ENDS AT +3100/);
    assert.equal(findExe(path.join(__dirname, 'x', 'zebra.in')), exe);
    console.log('tamam (gerçek ZEBRA ile)');
  } finally { fs.rmSync(dir, { recursive: true }); }
})().catch(e => { console.error(e); process.exit(1); });
