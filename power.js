// Güç sınırı: seçilen ölçüt (CHFR ya da yakıt merkez sıcaklığı) sınıra gelene kadar kart 7'deki güç oranını artırır.
const { withPower } = require('./cards.js');
const { parse } = require('./media/core.js');

const LIMITS = {
  chfr: { pick: Math.min, broken: (v, limit) => v < limit },
  tfc: { pick: Math.max, broken: (v, limit) => v > limit },
};
const STEP = 0.1, MOST = 3;  // tarama adımı ve en yüksek güç oranı

/** run(text): {ok, detail, out}. Döndürür: {f, value, z, quality} sınırı aşmayan en yüksek güç; ya da {fail: 'low' | 'none' | 'run' | 'chf' | 'unread', f, detail}.
 *  Alttan yukarı tarar: bağıntılar sınırın çok üstünde anlamsız (eksi) CHFR verebildiğinden ilk aşılan nokta aranır. */
async function findPower(text, id, limit, run, report = () => {}) {
  const { pick, broken } = LIMITS[id];
  const at = async f => {
    const { ok, detail, out } = await run(withPower(text, f));
    if (!ok) return { f, fail: 'run', detail };
    const { data, noChf } = parse(out);
    if (noChf && id === 'chfr') return { f, fail: 'chf' };
    const read = data[id].filter(Number.isFinite);
    if (!read.length) return { f, fail: 'unread' };  // sütunun tamamı taşmış (*****)
    const value = pick(...read), point = { f, value, z: data.z[data[id].indexOf(value)], quality: data.quality.at(-1), over: broken(value, limit) };
    report(point);
    return point;
  };
  let good = null, bad = null;
  for (let k = 1; k <= Math.round(MOST / STEP) && !bad; k++) {
    const p = await at(k * STEP);
    if (p.fail) return p;
    if (p.over) bad = p; else good = p;
  }
  if (!good) return { fail: 'low', f: STEP };
  if (!bad) return { fail: 'none', f: MOST };
  while (bad.f - good.f > 0.0005) {
    const p = await at((good.f + bad.f) / 2);
    if (p.fail) return p;
    if (p.over) bad = p; else good = p;
  }
  const rounded = await at(Math.floor(good.f * 1000 + 1e-6) / 1000);  // girdiye yazılacak sayı da sınırın içinde kalsın
  return rounded.fail || !rounded.over ? rounded : { ...good, f: Number(good.f.toFixed(5)) };
}

module.exports = { findPower, LIMITS };
