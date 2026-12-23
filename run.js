// ZEBRA.exe'yi geçici klasörde çalıştırır: program her zaman bulunduğu klasördeki ZEBRA.IN'i okur, çıktı adları sabittir.
const fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');

const TABLES = ['Zebra_Prop_Liq.txt', 'Zebra_Prop_Sat.txt'];
const OUTPUTS = ['OUT', 'D', 'DP', 'SAS'];

/** Girdinin klasöründen yukarı doğru ZEBRA.exe arar. */
function findExe(input) {
  for (let d = path.dirname(input); ; d = path.dirname(d)) {
    for (const p of [path.join(d, 'ZEBRA.exe'), path.join(d, 'zebra', 'ZEBRA.exe')]) if (fs.existsSync(p)) return p;
    if (d === path.dirname(d)) return null;
  }
}

const missingTables = exe => TABLES.filter(t => !fs.existsSync(path.join(path.dirname(exe), t)));

/** source: girdinin içeriği (Buffer). Döndürür: {work, ok, code, detail}. work klasörünü çağıran siler. onStart(child) durdurmak içindir. */
async function runZebra(exe, source, onStart = () => {}) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'zebra-'));
  try {
    for (const t of TABLES) fs.copyFileSync(path.join(path.dirname(exe), t), path.join(work, t));
    // son satırın sonunda satır sonu yoksa eski Fortran o satırı okumayabilir
    fs.writeFileSync(path.join(work, 'ZEBRA.IN'), Buffer.concat([source, Buffer.from('\r\n')]));
    let printed = '';
    const code = await new Promise((resolve, reject) => {
      const child = spawn(exe, [], { cwd: work, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
      for (const s of [child.stdout, child.stderr]) s.on('data', b => { printed = (printed + b.toString('latin1')).slice(-4000); });
      child.on('error', reject);
      child.on('close', resolve);
      onStart(child);
    });
    const text = f => { const file = path.join(work, f); return fs.existsSync(file) ? fs.readFileSync(file, 'latin1') : ''; };
    const out = text('ZEBRA.OUT');
    const ok = code === 0 && out.includes('NORMAL END OF EXECUTION');
    return { work, ok, code, detail: ok ? '' : reason(code, [out, printed].join('\n'), text('fort.71')) };
  } catch (e) {
    fs.rmSync(work, { recursive: true, force: true });
    throw e;
  }
}

/** 'missing': girdi erken bitti; yoksa ZEBRA'nın kendi hata satırı ya da ''. */
function reason(code, text, range = '') {
  if (range) return range.trim().split(/\s*\r?\n\s*/).slice(0, 2).join(', ');  // su tablosu aralık hatası ayrı dosyaya yazılır
  if ([24, 153].includes((code ?? 0) & 0xfff) || /EXPECTING ADDITIONAL CARD/.test(text)) return 'missing';  // Fortran 24: dosya sonu, 153: ek kart yok
  const lines = text.split(/\r?\n/).map(s => s.replace(/^0/, '').trim());
  return lines.find(s => /FATAL ERROR|Program Exception|forrtl|PROBABLE CAUSE/.test(s)) ?? '';
}

/** Sonuçları girdinin yanına koyar. Başarılı koşuda eski sonuç _onceki olur; başarısız koşu iyi sonucu ezmez, _hatali adıyla yazılır. .OUT yolunu döndürür. */
function keepResults(work, input, ok) {
  const { dir, name } = path.parse(input), at = (tail, ext) => path.join(dir, `${name}${tail}.${ext}`);
  for (const ext of ok ? OUTPUTS : ['OUT']) {
    const from = path.join(work, `ZEBRA.${ext}`);
    if (!fs.existsSync(from)) continue;
    if (ok && fs.existsSync(at('', ext))) fs.renameSync(at('', ext), at('_onceki', ext));
    fs.copyFileSync(from, at(ok ? '' : '_hatali', ext));
  }
  const out = at(ok ? '' : '_hatali', 'OUT');
  return fs.existsSync(out) ? out : null;
}

module.exports = { findExe, missingTables, runZebra, keepResults, reason };
