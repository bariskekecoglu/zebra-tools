// zebra.in içindeki her sayının hangi kartın hangi değeri olduğunu bulur ve açıklar.
// Kaynak: Nuc E 430 ders notları bölüm 8.2 (ZEBRA Code); her seçenek ZEBRA.exe ile de denendi: docs/tasarim.md

// [Türkçe ad, İngilizce ad, birim, ek bilgi: {tr, en, options, warn(v)}]
const crash0 = { tr: 'Bu değerle ZEBRA çöker.', en: 'ZEBRA crashes with this value.', stops: true };
const yours = { tr: 'Boş kullanıcı seçeneği: katsayıyı 0 yapar, sonuç anlamsız olur.', en: 'Empty user option: the coefficient becomes 0 and results are meaningless.' };
const code = (options, warn = {}) => ({ options, warn: v => warn[v] ?? (v in options ? null : crash0) });
const notNegative = v => v >= 0 ? null : { tr: 'Eksi olamaz.', en: 'Must not be negative.' };
const positive = v => v > 0 ? null : { tr: '0’dan büyük olmalı.', en: 'Must be greater than 0.' };
const share = v => v > 0 && v <= 1 ? null : { tr: '0 ile 1 arasında olmalı.', en: 'Must be between 0 and 1.' };
const hot = (tr, en) => ({ tr: tr + ' 1.0 = sıcak kanal payı yok.', en: en + ' 1.0 = no hot-channel margin.', warn: v => v >= 1 ? null : { tr: 'Genelde 1.0 veya daha büyüktür.', en: 'Normally 1.0 or greater.' } });

const CARDS = {
  2: [
    ['Kor soğutucu debisi', 'Total core coolant flow', 'lbm/h', { warn: positive }],
    ['Kor ısıl gücü', 'Total core heat output', 'MWt', { warn: positive }],
    ['Yakıtta üretilen ısı oranı', 'Fraction of total heat generated in the fuel pin', '-', { warn: share, tr: 'Isı akısını ve kW/ft’yi çarpar. Soğutucu toplam ısıyı aldığından sıcaklığı değişmez.', en: 'Multiplies heat flux and kW/ft. Coolant temperature does not change because the coolant receives all the heat.' }],
    ['Eksenel adım uzunluğu', 'Length of axial increments', 'in', { warn: positive, tr: 'Kılavuz 1 inçi yeterli bulur. 144 in kor ve 1.0 in adım = 144 düğüm.', en: 'The manual finds 1 inch satisfactory. 144 in core with 1.0 in steps = 144 nodes.' }],
  ],
  3: [
    ['Nükleer sıcak kanal faktörü PC (soğutucu)', 'Nuclear hot channel factor PC (coolant)', '-', hot('Soğutucunun entalpi artışını çarpar; kaliteyi yükseltir, kritik ısı akısını düşürür.', 'Multiplies the coolant enthalpy rise; raises quality and lowers critical heat flux.')],
    ['Nükleer sıcak kanal faktörü PW (zarf yüzeyi)', 'Nuclear hot channel factor PW (clad wall)', '-', hot('Zarf yüzeyindeki ısı akısını çarpar; zarf dış sıcaklığını ve CHFR’yi etkiler.', 'Multiplies the clad surface heat flux; affects clad outside temperature and CHFR.')],
    ['Nükleer sıcak kanal faktörü PQ (yakıt)', 'Nuclear hot channel factor PQ (fuel)', '-', hot('Lineer ısı üretimini (kW/ft) çarpar; zarf içi, boşluk ve yakıt sıcaklıklarını etkiler. CHFR’yi etkilemez.', 'Multiplies linear heat generation (kW/ft); affects clad inside, gap and fuel temperatures. Does not affect CHFR.')],
    ['Mühendislik sıcak kanal faktörü EC (soğutucu)', 'Engineering hot channel factor EC (coolant)', '-', hot('İmalat ve akış toleransları için PC ile çarpılır.', 'Tolerance factor multiplied with PC.')],
    ['Mühendislik sıcak kanal faktörü EW (zarf yüzeyi)', 'Engineering hot channel factor EW (clad wall)', '-', hot('İmalat toleransları için PW ile çarpılır.', 'Tolerance factor multiplied with PW.')],
    ['Mühendislik sıcak kanal faktörü EQ (yakıt)', 'Engineering hot channel factor EQ (fuel)', '-', hot('İmalat toleransları için PQ ile çarpılır.', 'Tolerance factor multiplied with PQ.')],
  ],
  4: [
    ['Aktif kor uzunluğu', 'Total length of active core', 'in', { warn: positive }],
    ['Yakıt çubuğu (kanal) sayısı', 'Number of fuel rods (channels)', '-', { warn: positive }],
    ['Çubuk adımı (merkezden merkeze uzaklık)', 'Fuel rod pitch (centre to centre)', 'in', { warn: positive, tr: 'Çubuk dış çapından büyük olmalı.', en: 'Must be larger than the rod diameter.' }],
  ],
  5: [
    ['Yakıt peleti çapı', 'Fuel pellet diameter', 'in', { warn: positive }],
    ['Yakıt-zarf boşluğu (soğuk, çap farkı)', 'Fuel-clad gap (cold, diametral)', 'in', { warn: notNegative, tr: 'ZEBRA bu değeri kullanmaz; boşluğu çubuk dış çapı − 2 × zarf kalınlığı − pelet çapı olarak hesaplar. Boşluğu değiştirmek için bu ölçüleri değiştirin.',
      en: 'ZEBRA does not use this value; it computes the gap as rod diameter − 2 × clad thickness − pellet diameter. Change those dimensions to change the gap.' }],
    ['Yakıt çubuğu dış çapı', 'Fuel rod outer diameter', 'in', { warn: positive }],
    ['Zarf kalınlığı', 'Cladding thickness', 'in', { warn: positive }],
  ],
  6: [
    ['Soğutucu basıncı', 'Core coolant pressure', 'psia', { tr: 'ZEBRA’nın geçerlilik aralığı 1000-3000 psia.', en: 'ZEBRA is valid for 1000-3000 psia.',
      warn: v => !(v >= 10 && v <= 3100) ? { tr: 'Su tablolarının aralığı (10-3100 psia) dışında; ZEBRA durur.', en: 'Outside the water tables (10-3100 psia); ZEBRA stops.', stops: true }
        : v < 1000 || v > 3000 ? { tr: 'Geçerlilik aralığı dışında; ZEBRA çalışır ama sonuç güvenilir olmayabilir.', en: 'Outside the valid range; ZEBRA runs but results may be unreliable.' } : null }],
    ['Kor giriş sıcaklığı (en yüksek)', 'Core inlet temperature (maximum)', '°F', { tr: 'ZEBRA’nın geçerlilik aralığı: soğutucu 400-600 °F.', en: 'ZEBRA is valid for coolant at 400-600 °F.',
      warn: v => v >= 400 && v <= 600 ? null : { tr: 'Geçerlilik aralığı dışında.', en: 'Outside the valid range.' } }],
    ['Çubuk iç gaz basıncı', 'Fuel rod internal gas pressure', 'psia', { warn: notNegative }],
  ],
  7: [
    ['Hesapta kullanılan güç oranı', 'Fraction of reactor power used', '-', { warn: positive, tr: '1.00 = tam güç, 1.14 = %14 fazla güç.', en: '1.00 = full power, 1.14 = 14% overpower.' }],
    ['Yakıttaki radyal bölme sayısı', 'Number of fuel divisions', '-', { tr: 'Yakıt merkez sıcaklığı hesabı için. Kılavuzun önerisi: 10.', en: 'For the fuel centerline temperature. The manual recommends 10.',
      warn: v => v >= 1 && v <= 20 ? null : { tr: '1-20 arası denendi ve çalışıyor; 30 ile ZEBRA çöküyor.', en: '1-20 is tested and works; ZEBRA crashes with 30.' } }],
    ['Çubuk dizilimi', 'Fuel rod lattice', '-', { options: { 1: ['Kare', 'Square'], 2: ['Üçgen', 'Triangular'] }, warn: v => v === 1 || v === 2 ? null : { tr: 'ZEBRA bunu kare dizilim gibi hesaplar.', en: 'ZEBRA treats this as a square lattice.' } }],
    ['Zirkaloy türü', 'Zircaloy type', '-', { options: { 1: ['Zircaloy-2', 'Zircaloy-2'], 2: ['Zircaloy-4', 'Zircaloy-4'] }, warn: v => v === 1 || v === 2 ? null : { tr: 'ZEBRA bunu 1 gibi hesaplar.', en: 'ZEBRA treats this as 1.' } }],
  ],
  8: [
    ['Eksenel akı şekli', 'Axial flux shape', '-', { ...code({
      1: ['Peach Bottom (tepe/ort. = 1.68)', 'Peach Bottom (max/avg = 1.68)'], 2: ['Sinüs', 'Sine'], 3: ['San Onofre (tepe/ort. = 1.68)', 'San Onofre (max/avg = 1.68)'], 4: ['Kendi eğrin, Curvefit (ek satırlar ister)', 'Your curve, Curvefit (needs extra lines)'],
      5: ['Westinghouse', 'Westinghouse'], 6: ['General Electric', 'General Electric'], 7: ['Babcock & Wilcox', 'Babcock & Wilcox'], 8: ['Combustion Engineering', 'Combustion Engineering'], 9: ['Kendi X,Y noktaların (kılavuzda yok, ek satırlar ister)', 'Your X,Y pairs (not in the manual, needs extra lines)'],
    }), sign: true, tr: '5-8 kart 9’u ister. Eksi işareti (örn. -5) aynı şekli kullanır, güç dağılımı tablolarını da yazdırır; 5-8 bunları zaten yazdırır.',
      en: '5-8 need card 9. A minus sign (e.g. -5) uses the same shape and also prints the power shape tables; 5-8 print them anyway.' }],
    ['Aşırı soğutulmuş zorlanmış taşınım bağıntısı', 'Subcooled forced convection correlation', '-', code({ 1: ['Dittus-Boelter'], 2: ['Sieder-Tate'], 3: ['Weisman'], 4: ['Kullanıcı (boş)', 'Yours (empty)'] }, { 4: yours })],
    ['Kabarcıklı kaynama bağıntısı', 'Nucleate boiling correlation', '-', code({ 1: ['Thom'], 2: ['Jens-Lottes'], 3: ['Rohsenow (ek kart ister)', 'Rohsenow (needs an extra card)'], 4: ['Kullanıcı (boş)', 'Yours (empty)'] }, { 4: yours })],
    ['Yakıt-zarf boşluk iletkenliği', 'Fuel-to-clad gap conductance', '-', code({ 1: ['Helyum iletkenliği', 'Conductivity of helium'], 2: ['Sabit değer (ek kart ister)', 'Constant value (needs an extra card)'], 3: ['Ross & Stoute'], 4: ['Dean modeli', 'Dean’s model'] },
      { 5: { tr: 'Tanımlı bir seçenek değil; ZEBRA uyarmadan hesap yapar.', en: 'Not a defined option; ZEBRA runs without warning.' } })],
    ['Kritik ısı akısı (CHF) bağıntısı', 'Critical heat flux (CHF) correlation', '-', code({ 1: ['Janssen-Levy (GE 1962)'], 2: ['Hench-Levy (GE 1966, yaklaşık)', 'Hench-Levy (GE 1966, approximation)'], 3: ['W-3 (ek kart ister)', 'W-3 (needs an extra card)'], 4: ['B&W-2'], 5: ['Biasi'], 6: ['GEXL (kılavuzda yok, çalışmıyor)', 'GEXL (not in the manual, not working)'] },
      Object.fromEntries([6, 7].map(k => [k, { tr: 'ZEBRA hata vermez ama kritik ısı akısını ve CHFR’yi 0 yazar.', en: 'ZEBRA gives no error but writes 0 for critical heat flux and CHFR.' }])))],
    ['Ara ızgaraların eksenel konum sayısı', 'Number of axial spacer grid locations', '-', { tr: '0 = ızgara modeli yok. 0’dan büyükse en az üç ızgara kartı gerekir.', en: '0 = no grid model. Above 0, at least three grid cards are needed.', warn: v => v >= 0 ? null : { tr: 'Eksi olamaz; ZEBRA durur.', en: 'Must not be negative; ZEBRA stops.', stops: true } }],
  ],
  9: [
    ['Eksenel tepe / ortalama güç oranı', 'Peak / average axial power', '-', { warn: positive,
      tr: 'Eğrinin biçimini değiştirmez, tamamını ölçekler; bu yüzden toplam güç de değişir. Tepe ortadayken gücü koruyan değerler: Westinghouse 1.48, General Electric 1.41, Babcock & Wilcox 1.50, Combustion Engineering 1.60. Örnek: Westinghouse ile 1.40 yazılırsa güç yaklaşık %5 eksik hesaplanır.',
      en: 'Does not change the curve’s form but scales all of it, so total power changes too. Values that conserve power with a mid-core peak: Westinghouse 1.48, General Electric 1.41, Babcock & Wilcox 1.50, Combustion Engineering 1.60. Example: 1.40 with Westinghouse gives about 5% too little power.' }],
    ['Güç tepesinin kor altından uzaklığı', 'Location of the peak from core bottom', 'in', { warn: positive, tr: 'Kor ortası = aktif uzunluk / 2.', en: 'Core mid-plane = active length / 2.' }],
  ],
  rohsenow: [
    ['Rohsenow yüzey sabiti Csf', 'Rohsenow empirical constant Csf', '-', { warn: positive }],
    ['Doymuş su buharı yoğunluğu', 'Density of water vapor at saturation', 'lbm/ft³', { warn: positive }],
  ],
  gap: [['Boşluk iletkenliği (sabit)', 'Gap conductance (constant)', 'Btu/(h·ft²·°F)', { warn: positive, tr: 'Kılavuzdaki örnek değer: 1000.', en: 'Example value in the manual: 1000.' }]],
  w3: [['W-3 için C denklemi (X: kalite, G: lbm/(h·ft²))', 'Equation for C in W-3 (X: quality, G: lbm/(h·ft²))', '-', {
    options: { 1: ['C = 0.44 (1 − X)^7.9 / (G/10⁶)^1.72'], 2: ['C = 0.15 (1 − X)^4.31 / (G/10⁶)^0.478'] }, warn: v => v === 1 || v === 2 ? null : { tr: 'ZEBRA bunu 2 gibi hesaplar.', en: 'ZEBRA treats this as 2.' } }]],
  // ızgara kartlarında son alan tekrarlanır
  grid1: [['Izgara türü sayısı (ntype)', 'Number of spacer grid types (ntype)', '-', { warn: positive }]],
  grid2: [['Bu türdeki ızgara sayısı', 'Number of spacer grids of this type', '-', { warn: positive, tr: 'Her ızgara türü için bir sayı yazılır.', en: 'One number for each grid type.' }]],
  grid3: [
    ['Izgara kayıp katsayısı Cv', 'Spacer form loss coefficient Cv', '-', { warn: notNegative }],
    ['Alan oranı ε = Ag / AB', 'Area ratio ε = Ag / AB', '-', { warn: share, tr: 'Izgaranın izdüşüm alanı / ızgarasız akış alanı.', en: 'Projected grid area / undisturbed flow area.' }],
    ['Izgaranın bulunduğu eksenel düğüm', 'Axial node of the grid', '-', { warn: positive, tr: 'Alttan sayılan düğüm numarası, inç değil. Düğüm sayısından büyükse ZEBRA uyarmadan yok sayar.', en: 'Node number from the bottom, not inches. ZEBRA silently ignores numbers above the node count.' }],
  ],
};
const EXTRA = {
  rohsenow: ['Ek kart (Rohsenow)', 'Extra card (Rohsenow)'], gap: ['Ek kart (boşluk iletkenliği)', 'Extra card (gap conductance)'], w3: ['Ek kart (W-3)', 'Extra card (W-3)'],
  grid1: ['1. ızgara kartı', 'Grid card 1'], grid2: ['2. ızgara kartı', 'Grid card 2'], grid3: ['3. ızgara kartı (her tür için bir tane)', 'Grid card 3 (one per type)'],
};
// 8. karttaki seçenek -> istediği kartlar
const NEEDS = { 0: [9], 2: ['rohsenow'], 3: ['gap'], 4: ['w3'], 5: ['grid1', 'grid2', 'grid3'] };

const number = s => Number(s.replace(/d/i, 'e'));

/** Her değerin yeri: {values: [{line, start, end, card, field, value}], missing: eksik kartlar, starts: {kart: okunmaya başladığı satır}, got: {'kart.alan': değer}, end: okunmayan ilk satır}. */
function locate(text) {
  const lines = text.split(/\r?\n/), values = [], missing = [], got = {}, starts = {};
  let row = 1;  // 0. satır başlık
  /** Fortran serbest biçimli READ: yeni satırda başlar, sayı tamamlanana kadar sürer; kalan yazı okunmaz. */
  const read = (card, count = CARDS[card].length) => {
    starts[card] ??= row;
    let field = 0, comma = true;  // comma: art arda virgül değeri atlar
    while (field < count) {
      if (row >= lines.length) { missing.push(card); return; }
      const line = lines[row];
      for (const m of line.matchAll(/,|\/|[^\s,/]+/g)) {
        if (field >= count) break;
        if (m[0] === '/') { field = count; break; }
        if (m[0] === ',') { if (comma) field++; comma = true; continue; }
        comma = false;
        const [, times, what] = /^(\d+)\*(.*)$/.exec(m[0]) ?? [null, 1, m[0]];
        for (let k = 0; k < Number(times) && field < count; k++, field++) {
          const v = { line: row, start: m.index, end: m.index + m[0].length, card, field, value: number(what) };
          values.push(v);
          got[`${card}.${field}`] = v.value;
        }
      }
      row++;
    }
  };
  for (const card of [2, 3, 4, 5, 6, 7, 8]) read(card);
  const [flux, , boil, gap, chf, grids] = CARDS[8].map((_, k) => got[`8.${k}`]), shape = Math.abs(flux);
  if (shape >= 5 && shape <= 8) read(9);
  if (boil === 3) read('rohsenow');
  if (gap === 2) read('gap');
  if (chf === 3) read('w3');
  if (grids > 0) {
    read('grid1');
    const count = (key, most) => Math.min(Math.max(Math.trunc(got[key]) || 0, 0), most), types = count('grid1.0', 100);
    read('grid2', types);
    const counts = Array.from({ length: types }, (_, k) => count(`grid2.${k}`, 1000));
    for (const n of counts) read('grid3', 2 + n);
  }
  return { values, missing, starts, got, end: shape === 4 || shape === 9 ? Infinity : row };  // kendi akı eğrisinin satırları da okunur
}

const cardName = (card, lang) => EXTRA[card]?.[lang === 'tr' ? 0 : 1] ?? `${lang === 'tr' ? 'Kart' : 'Card'} ${card}`;
const spec = (card, field) => CARDS[card][Math.min(field, CARDS[card].length - 1)];  // ızgara kartlarında son alan tekrarlanır
const nodeCount = got => Math.floor(got['4.0'] / got['2.3'] + 1e-6);

/** Bütün uyarılar: [{at: values'taki değer, tr, en, stops: ZEBRA durur mu, missing: eksik kart}]. */
function check({ values, missing, got }) {
  const out = [], at = (card, field) => values.find(v => v.card === card && v.field === field);
  const add = (v, warn, more) => { if (v && warn) out.push({ at: v, ...warn, ...more }); };
  for (const v of values) {
    const more = spec(v.card, v.field)[3] ?? {};
    add(v, Number.isNaN(v.value) ? { stops: true, tr: 'Sayı okunamıyor; ZEBRA burada durur. Yorum ancak karttaki değerler bittikten sonra yazılabilir.', en: 'Not a valid number; ZEBRA stops here. A comment is allowed only after all values of the card.' }
      : more.warn?.(more.sign ? Math.abs(v.value) : v.value));
    const lost = missing.find(m => m === v.card || v.card === 8 && NEEDS[v.field]?.includes(m));
    if (lost) add(v, { tr: `${cardName(lost, 'tr')}: bu dosyada eksik; ZEBRA durur.`, en: `${cardName(lost, 'en')}: missing from this file; ZEBRA will stop.`, stops: true, missing: lost });
  }
  // kartlar arası tutarlılık
  const gap = got['5.2'] - 2 * got['5.3'] - got['5.0'], size = Math.max(gap, 0).toFixed(4);
  if (gap < -1e-6) add(at(5, 2), { tr: 'Pelet ve zarf bu çapa sığmıyor.', en: 'The pellet and cladding do not fit in this diameter.' });
  else if (Math.abs(gap - got['5.1']) > 1e-4) add(at(5, 1), { tr: `Çaplarla uyuşmuyor; ZEBRA ${size} in kullanır.`, en: `Does not match the diameters; ZEBRA uses ${size} in.` });
  if (got['4.2'] <= got['5.2']) add(at(4, 2), { tr: 'Çubuk dış çapından büyük olmalı.', en: 'Must be larger than the rod diameter.' });
  const nodes = nodeCount(got), counts = values.filter(v => v.card === 'grid2').map(v => v.value), sum = counts.reduce((a, b) => a + b, 0);
  for (const v of values) if (v.card === 'grid3' && v.field > 1 && nodes > 0 && v.value > nodes) add(v, { tr: `Korda ${nodes} düğüm var; ZEBRA bu ızgarayı yok sayar.`, en: `The core has ${nodes} nodes; ZEBRA ignores this grid.` });
  if (got['8.5'] > 0 && counts.length && !missing.includes('grid2') && sum !== got['8.5']) add(at(8, 5), { tr: `2. ızgara kartındaki sayıların toplamı ${sum}.`, en: `The numbers on grid card 2 add up to ${sum}.` });
  return out;
}

/** Editördeki işaretler: [{line, start, end, message, level: 'error' | 'warning' | 'unread', missing}]. */
function diagnose(text, lang) {
  if (!text.trim()) return [];
  const lines = text.split(/\r?\n/), found = locate(text), seen = new Set(), out = [];
  for (const p of check(found)) {
    const { line, start, end } = p.at, key = [line, start, p[lang]].join();
    if (!seen.has(key)) out.push({ line, start, end, message: p[lang], level: p.stops ? 'error' : 'warning', missing: p.missing });  // 3*0 tek uyarı
    seen.add(key);
  }
  if (found.missing.length && !out.some(d => d.missing)) {  // kartın hiç değeri yok: son dolu satıra yazılır
    const line = lines.findLastIndex(l => l.trim()), card = found.missing[0];
    out.push({ line, start: 0, end: lines[line].length, level: 'error', missing: card, message: lang === 'tr' ? `${cardName(card, lang)}: bu dosyada eksik; ZEBRA durur.` : `${cardName(card, lang)}: missing from this file; ZEBRA will stop.` });
  }
  lines.forEach((l, line) => {
    if (line >= found.end && l.trim()) out.push({ line, start: 0, end: l.length, level: 'unread', message: lang === 'tr' ? 'ZEBRA bu satırı okumaz.' : 'ZEBRA does not read this line.' });
  });
  return out;
}

/** Eksik ek kart için eklenebilecek satırlar: [{card, title, line, text}]. ZEBRA kartları sırayla okuduğundan hangisinin unutulduğu
 *  kesin bilinemez (sonraki kart onun yerine okunur); bu yüzden istenen her ek kart sunulur, en olası olan başta. */
function fixes(text, lang) {
  const { missing, starts, got } = locate(text), lines = text.split(/\r?\n/), last = lines.findLastIndex(l => l.trim()) + 1;
  if (!missing.length || !Object.values(NEEDS).flat().includes(missing[0])) return [];
  const shape = Math.abs(got['8.0']), n = Math.trunc(got['8.5']), nodes = nodeCount(got), length = got['4.0'] > 0 ? got['4.0'] : 144;
  const steam = [[1000, 2.242], [1500, 3.61], [2000, 5.314], [2250, 6.372], [2500, 7.653], [3000, 11.83]];  // Zebra_Prop_Sat.txt: psia, lbm/ft³
  const near = steam.reduce((a, b) => Math.abs(b[0] - got['6.0']) < Math.abs(a[0] - got['6.0']) ? b : a)[1];
  const example = {
    9: () => `${{ 5: 1.48, 6: 1.41, 7: 1.5, 8: 1.6 }[shape]} ${length / 2}`,
    rohsenow: () => `0.013 ${near}`, gap: () => '1000.0', w3: () => '1',
    grid1: () => `1\n${n}\n1.0 0.2 ${Array.from({ length: n }, (_, k) => Math.round((k + 1) * nodes / (n + 1))).join(' ')}`,
  };
  const wanted = Object.keys(example).filter(k => starts[k] !== undefined && 
    (k !== 'grid1' || missing.includes('grid1') && n >= 1 && n <= Math.min(nodes, 50)));  // kısmen yazılmış ya da sayısı anlamsız ızgara kartı önerilmez
  return wanted.sort((a, b) => (String(missing[0]) === b) - (String(missing[0]) === a)).map(card => ({
    card, line: Math.min(starts[card], last), text: example[card](),
    title: lang === 'tr' ? `${card === 'grid1' ? 'Izgara kartlarını' : cardName(card, lang)} ekle (örnek değerle)` : `Add ${card === 'grid1' ? 'grid cards' : cardName(card, lang)} (example values)`,
  }));
}

// Sayıların önündeki kısa etiketler: [Türkçe, İngilizce]. VS Code bir satırda toplam 43 harften sonrasını keser.
const SHORT = {
  2: [['debi', 'flow'], ['güç', 'power'], ['yakıt payı', 'fuel frac.'], ['adım', 'step']],
  3: ['PC', 'PW', 'PQ', 'EC', 'EW', 'EQ'].map(s => [s, s]),
  4: [['uzunluk', 'length'], ['çubuk', 'rods'], ['adım', 'pitch']],
  5: [['pelet', 'pellet'], ['boşluk', 'gap'], ['çubuk çapı', 'rod dia.'], ['zarf', 'clad']],
  6: [['basınç', 'press.'], ['giriş T', 'inlet T'], ['iç gaz', 'gas']],
  7: [['güç oranı', 'power frac.'], ['bölme', 'divisions'], ['dizilim', 'lattice'], ['zirkaloy', 'zircaloy']],
  8: [['akı', 'flux'], ['taşınım', 'conv.'], ['kaynama', 'boiling'], ['boşluk', 'gap'], ['CHF', 'CHF'], ['ızgara', 'grids']],
  9: [['tepe/ort.', 'peak/avg'], ['tepe yeri', 'peak at']],
  rohsenow: [['Csf', 'Csf'], ['buhar yoğ.', 'vapor dens.']], gap: [['h boşluk', 'h gap']], w3: [['C denklemi', 'C eq.']],
  grid1: [['tür', 'types']], grid2: [['adet', 'count']], grid3: [['Cv', 'Cv'], ['ε', 'ε'], ['düğüm', 'node']],
};
/** [{line, col, label}]; tekrarlarda (3*1.55, düğüm listesi) yalnız ilk değer etiketlenir. */
function hints(text, lang) {
  const seen = new Set();
  return locate(text).values.flatMap(({ line, start, card, field }) => {
    const key = `${line}.${start}`, s = SHORT[card][field]?.[lang === 'tr' ? 0 : 1];
    if (seen.has(key) || field >= SHORT[card].length) return [];
    seen.add(key);
    return [{ line, col: start, label: s + ':' }];
  });
}

// Girdi birimi -> [SI birimi, çeviri]
const SI = {
  'lbm/h': ['kg/s', v => v * 1.259979e-4], in: ['mm', v => v * 25.4], psia: ['MPa', v => v * 0.006894757], '°F': ['°C', v => (v - 32) / 1.8],
  'lbm/ft³': ['kg/m³', v => v * 16.01846], 'Btu/(h·ft²·°F)': ['W/(m²·K)', v => v * 5.678263],
};
/** "2250 psia ≈ 15.51 MPa"; SI karşılığı olmayan birimde ''. */
function inSI(value, unit) {
  if (!SI[unit] || !Number.isFinite(value)) return '';
  let [name, turn] = SI[unit], v = turn(value);
  if (name === 'mm' && Math.abs(v) >= 1000) { name = 'm'; v /= 1000; }
  return `${value} ${unit} ≈ ${name === '°C' ? v.toFixed(1) : Number(v.toPrecision(4))} ${name}`;
}

/** Kart 7'deki güç oranını değiştirilmiş girdi; değer bulunamazsa ya da tekrar yazımının (2*1) parçasıysa null. */
function withPower(text, f) {
  const at = locate(text).values.filter(v => v.card === 7), v = at.find(q => q.field === 0);
  if (!v || at.some(q => q !== v && q.line === v.line && q.start === v.start)) return null;
  const lines = text.split('\n');
  lines[v.line] = lines[v.line].slice(0, v.start) + String(Number(f.toFixed(5))).replace(/^\d+$/, '$&.0') + lines[v.line].slice(v.end);
  return lines.join('\n');
}

/** İmlecin yerindeki seçenek listesi: {start, end, items: [{code, name, warn}]} ya da null. */
function choices(text, line, col, lang) {
  const lines = text.split(/\r?\n/), L = lang === 'tr' ? 0 : 1, on = v => v.line === line && col >= v.start && col <= v.end;
  let v = locate(text).values.find(on), start = v?.start, end = v?.end;
  if (!v) {  // henüz sayı yok: buraya yazılacak sayının hangi değer olacağı
    lines[line] = `${lines[line].slice(0, col)} 0 ${lines[line].slice(col)}`;
    v = locate(lines.join('\n')).values.find(q => q.line === line && q.start === col + 1);
    start = end = col;
  }
  const more = v && spec(v.card, v.field)[3];
  if (!more?.options) return null;
  return { start, end, items: Object.entries(more.options).map(([k, o]) => ({ code: k, name: o[L] ?? o[0], warn: more.warn?.(Number(k))?.[lang] })) };
}

/** Outline: [{name, detail, line, last}]; kart başına bir satır. */
function outline(text, lang) {
  const lines = text.split(/\r?\n/), out = lines[0].trim() ? [{ name: `${cardName(1, lang)}: ${lines[0].trim()}`, detail: '', line: 0, last: 0 }] : [];
  for (const v of locate(text).values) {
    // ilk değer virgülle atlanmış olabilir; 3. ızgara kartı ise art arda yinelenir
    if (v.field === 0 || out.at(-1)?.card !== v.card) out.push({ name: cardName(v.card, lang), card: v.card, names: [], line: v.line });
    const c = out.at(-1), s = SHORT[v.card][v.field]?.[lang === 'tr' ? 0 : 1];
    c.last = v.line;
    if (s) c.names?.push(s);
  }
  return out.map(({ names, card, ...c }) => ({ detail: names?.join(', ') ?? '', ...c }));
}

/** İmlecin altındaki değerin açıklaması: {start, end, markdown} ya da null. */
function explain(text, line, col, lang) {
  const tr = lang === 'tr', L = tr ? 0 : 1, source = text.split(/\r?\n/)[line] ?? '';
  const whole = markdown => source.trim() ? { start: 0, end: source.length, markdown } : null;
  if (line === 0) return whole(tr ? '**Kart 1: Başlık**\n\nÇıktının her sayfasına yazılır.' : '**Card 1: Title**\n\nPrinted on every output page.');
  const found = locate(text), { values, end } = found, warnings = check(found);
  const here = values.filter(v => v.line === line && col >= v.start && col <= v.end);
  if (!here.length) {
    if (line >= end) return whole(tr ? 'ZEBRA bu satırı okumaz.' : 'ZEBRA does not read this line.');
    return null;
  }
  // iki değerin ortak sınırı olamaz; r*değer yazımında aynı sayı birden çok alana gider
  const markdown = here.map(v => {
    const { card, field, value } = v, [trName, enName, unit, more = {}] = spec(card, field), out = [], shown = more.sign ? Math.abs(value) : value;
    out.push(`**${cardName(card, lang)}, ${tr ? `${field + 1}. değer` : `value ${field + 1}`}: ${tr ? trName : enName}**${unit === '-' ? '' : ` [${unit}]`}`);
    const si = inSI(value, unit);
    if (si) out.push(si);
    if (more[lang]) out.push(more[lang]);
    if (more.options) out.push(Object.entries(more.options).map(([k, o]) => {
      const s = `${k} = ${o[L] ?? o[0]}`;
      return Number(k) === shown ? `- **${s}** ✓` : `- ${s}`;
    }).join('\n'));
    for (const w of warnings) if (w.at === v) out.push(`⚠ ${w[lang]}`);
    return out.join('\n\n');
  }).join('\n\n---\n\n');
  return { start: here[0].start, end: here[0].end, markdown };
}

module.exports = { CARDS, locate, explain, diagnose, fixes, hints, choices, outline, withPower };
