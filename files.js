const fs = require('fs');
const path = require('path');

/** ZEBRA çıktısı verilirse kendisi, girdi verilirse yanındaki aynı adlı .OUT dosyası. */
function outPath(file) {
  if (/\.out$/i.test(file)) return file;
  const { dir, name } = path.parse(file), out = path.join(dir, name + '.OUT');
  if (/\.in$/i.test(file) || fs.existsSync(out) && !fs.readFileSync(file, 'latin1').includes('PRIMARY RESULTS')) return out;
  return file;  // başka adla saklanmış çıktı
}

/** Bir önceki koşunun saklandığı dosya. */
const previousOf = out => out.replace(/(_onceki)?(\.[^.\\/]*)$/, '_onceki$2');

/** Koşuları ayırt eden en kısa adlar (her koşu klasöründe ZEBRA.OUT vardır). */
function runNames(files) {
  if (files.length === 1) return [path.basename(files[0])];
  const full = files.map(f => path.resolve(f));
  let root = path.dirname(full[0]);
  const outside = f => { const r = path.relative(root, f); return r.startsWith('..') || path.isAbsolute(r); };
  while (full.some(outside)) {
    if (path.dirname(root) === root) return files;  // farklı sürücüler
    root = path.dirname(root);
  }
  const names = full.map(f => path.relative(root, f)), folders = names.map(n => path.dirname(n));
  return new Set(names.map(n => path.basename(n))).size === 1 && folders.every(f => f !== '.') ? folders : names;
}

module.exports = { outPath, previousOf, runNames };
