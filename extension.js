const vscode = require('vscode');
const fs = require('fs');
const path = require('path');
const editor = require('./editor.js');
const { withPower } = require('./cards.js');
const { findPower } = require('./power.js');
const { findExe, missingTables, runZebra, keepResults } = require('./run.js');
const { TEXT, parse, g } = require('./media/core.js');
const { outPath, previousOf, runNames } = require('./files.js');

const MSG = {
  tr: {
    input: 'Önce bir ZEBRA girdisi (zebra.in) açın.', busy: 'ZEBRA zaten çalışıyor.', windows: 'ZEBRA yalnızca Windows’ta çalışır.', trust: 'ZEBRA’yı çalıştırmak için klasöre güvenin (Manage → Trust).',
    pick: 'ZEBRA.exe dosyasını seçin (Zebra_Prop tabloları aynı klasörde olmalı)', tables: 'Su özellik tabloları ZEBRA.exe’nin yanında yok', running: 'ZEBRA çalışıyor', stopped: 'ZEBRA durduruldu; eski sonuçlar değişmedi.',
    done: 'ZEBRA bitti', failed: 'ZEBRA koşuyu bitiremedi', missing: 'Girdide eksik değer ya da eksik ek kart var. Seçenek kodlarının üzerine gelin; hangi kartın eksik olduğu yazar.', kept: 'Önceki iyi sonuçlar değişmedi.',
    plot: 'Grafikleri Aç', previous: 'Öncekiyle Karşılaştır', output: 'Çıktıyı Aç', error: 'ZEBRA çalıştırılamadı', left: 'Sonuçlar burada duruyor',
    findTitle: 'Güç sınırını bul: hangi sınıra kadar?', findChfr: 'En düşük CHFR', findTfc: 'En yüksek yakıt merkez sıcaklığı (°F)', findNumber: '0’dan büyük bir sayı girin.', melting: 'UO₂ erime sıcaklığı yaklaşık 5080 °F’tır (2805 °C); yanmayla düşer.',
    finding: 'Güç sınırı aranıyor', power: 'güç oranı', result: (f, what) => `Güç oranı en fazla ${f} (tam gücün %${(f * 100).toFixed(1)}’i, pay %${((f - 1) * 100).toFixed(1)}). ${what}`, at: 'yükseklik', exit: 'çıkış kalitesi',
    write: 'Kart 7’ye Yaz', noPower: 'Kart 7’deki güç oranı okunamadı.', low: 'Sınır, tam gücün %10’unda bile aşılıyor.', none: 'Sınır, tam gücün 3 katında bile aşılmıyor.', chf: 'Seçilen CHF bağıntısı 0 veriyor; başka bağıntı seçin.', unread: 'ZEBRA bu ölçütü okunamayan değerlerle (*****) yazdı; sınır bulunamadı.',
  },
  en: {
    input: 'Open a ZEBRA input (zebra.in) first.', busy: 'ZEBRA is already running.', windows: 'ZEBRA runs on Windows only.', trust: 'Trust this folder to run ZEBRA (Manage → Trust).',
    pick: 'Select ZEBRA.exe (the Zebra_Prop tables must be in the same folder)', tables: 'Water property tables are not next to ZEBRA.exe', running: 'ZEBRA is running', stopped: 'ZEBRA stopped; earlier results are unchanged.',
    done: 'ZEBRA finished', failed: 'ZEBRA could not finish the run', missing: 'The input has a missing value or a missing extra card. Hover over the option codes to see which card is missing.', kept: 'Earlier good results are unchanged.',
    plot: 'Open Plots', previous: 'Compare with Previous', output: 'Open Output', error: 'Cannot run ZEBRA', left: 'The results are kept here',
    findTitle: 'Find power limit: up to which limit?', findChfr: 'Minimum CHFR', findTfc: 'Maximum fuel center temperature (°F)', findNumber: 'Enter a number greater than 0.', melting: 'UO₂ melts at about 5080 °F (2805 °C); it drops with burnup.',
    finding: 'Finding power limit', power: 'power fraction', result: (f, what) => `Power fraction can be at most ${f} (${(f * 100).toFixed(1)}% of full power, margin ${((f - 1) * 100).toFixed(1)}%). ${what}`, at: 'height', exit: 'exit quality',
    write: 'Write to Card 7', noPower: 'Cannot read the power fraction on card 7.', low: 'The limit is exceeded even at 10% of full power.', none: 'The limit is not exceeded even at 3 times full power.', chf: 'The selected CHF correlation gives 0; choose another one.', unread: 'ZEBRA wrote unreadable values (*****) for this quantity; the limit was not found.',
  },
};
const config = () => vscode.workspace.getConfiguration('zebra');
/** 'auto': VS Code'un dili Türkçeyse Türkçe, değilse İngilizce. */
function language() {
  const set = config().get('language');
  return set === 'tr' || set === 'en' ? set : vscode.env.language.startsWith('tr') ? 'tr' : 'en';
}

// --- çalıştırma ---
let child = null, busy = false, stopped = false;

async function chooseExe(input) {
  const set = config().get('exePath');
  // klasör yazılmışsa içindeki ZEBRA.exe
  const chosen = set && [set, path.join(set, 'ZEBRA.exe')].find(p => fs.statSync(p, { throwIfNoEntry: false })?.isFile());
  if (chosen) return chosen;
  const found = findExe(input);
  if (found) return found;
  const picked = await vscode.window.showOpenDialog({ title: MSG[language()].pick, filters: { 'ZEBRA.exe': ['exe'] } });
  if (picked?.[0]) await config().update('exePath', picked[0].fsPath, vscode.ConfigurationTarget.Global);
  return picked?.[0]?.fsPath;
}

/** Koşunun ortak ön ve son işleri; work({exe, doc, m}) koşarken Durdur çalışır. */
async function withZebra(work) {
  const m = MSG[language()], doc = vscode.window.activeTextEditor?.document;
  const warn = s => void vscode.window.showWarningMessage(s);
  if (process.platform !== 'win32') return warn(m.windows);
  if (!vscode.workspace.isTrusted) return warn(m.trust);
  if (doc?.languageId !== 'zebra' || doc.uri.scheme !== 'file') return warn(m.input);
  if (busy) return warn(m.busy);
  busy = true; stopped = false;
  try {
    if (doc.isDirty && !await doc.save()) return;
    const exe = await chooseExe(doc.fileName);
    if (!exe) return;
    const absent = missingTables(exe);
    if (absent.length) return void vscode.window.showErrorMessage(`${m.tables}: ${absent.join(', ')} (${path.dirname(exe)})`);
    vscode.commands.executeCommand('setContext', 'zebra.running', true);
    return await work({ exe, doc, m });
  } catch (e) {
    vscode.window.showErrorMessage(`${m.error}: ${e.message}`);
  } finally {
    child = null; busy = false;
    vscode.commands.executeCommand('setContext', 'zebra.running', false);
  }
}
const progress = (title, task) => vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title, cancellable: true }, (bar, token) => {
  token.onCancellationRequested(stop);
  return task(bar);
});
const start = (exe, source) => runZebra(exe, source, c => { child = c; if (stopped) c.kill(); });
const clean = work => fs.rm(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }, () => {});

async function run(context) {
  const done = await withZebra(async ({ exe, doc, m }) => {
    const input = doc.fileName, result = await progress(`${m.running}: ${path.basename(input)}`, () => start(exe, fs.readFileSync(input)));
    let out;
    try { if (!stopped) out = keepResults(result.work, input, result.ok); } catch (e) { throw new Error(`${e.message}. ${m.left}: ${result.work}`); }
    clean(result.work);
    return { m, result, out, stopped };
  });
  if (!done) return;
  const { m, result, out } = done;
  if (done.stopped) return void vscode.window.showWarningMessage(m.stopped);
  let choice;
  if (result.ok) {
    for (const p of panels) if (p.has(out)) p.refresh();
    choice = await vscode.window.showInformationMessage(`${m.done}: ${path.basename(out)}`, m.plot, ...fs.existsSync(previousOf(out)) ? [m.previous] : [], m.output);
  } else {
    const why = result.detail === 'missing' ? m.missing : result.detail;
    choice = await vscode.window.showErrorMessage(`${m.failed}. ${why ? why + ' ' : ''}${m.kept}`, ...out ? [m.output] : []);
  }
  if (choice === m.plot) return openPlot(context, [out]);
  if (choice === m.previous) return openPlot(context, [out], true);
  if (choice === m.output) return vscode.commands.executeCommand('vscode.open', vscode.Uri.file(out));
}

/** Seçilen sınırı aşmayan en yüksek güç oranını bulur; sonuç dosyalarına dokunmaz. */
async function power() {
  const done = await withZebra(async ({ exe, doc, m }) => {
    const text = fs.readFileSync(doc.fileName, 'latin1');
    if (!withPower(text, 1)) return void vscode.window.showErrorMessage(m.noPower);
    const kind = await vscode.window.showQuickPick([{ label: m.findChfr, id: 'chfr', value: '1.30' }, { label: m.findTfc, id: 'tfc', value: '5080', prompt: m.melting }], { title: m.findTitle });
    if (!kind) return;
    const number = s => Number(s.trim().replace(',', '.'));
    const typed = await vscode.window.showInputBox({ title: kind.label, prompt: kind.prompt, value: kind.value, validateInput: s => number(s) > 0 && Number.isFinite(number(s)) ? null : m.findNumber });
    if (typed === undefined) return;
    const what = p => `${kind.label}: ${g(p.value, 5)}`, halt = new Error('stopped');
    const found = await progress(m.finding, bar => findPower(text, kind.id, number(typed), async changed => {
      const r = await start(exe, Buffer.from(changed, 'latin1')), file = path.join(r.work, 'ZEBRA.OUT');
      const out = r.ok ? fs.readFileSync(file, 'latin1') : '';
      clean(r.work);
      if (stopped) throw halt;
      return { ...r, out };
    }, p => bar.report({ message: `${m.power} ${g(p.f, 4)}, ${what(p)}` }))).catch(e => { if (e !== halt) throw e; });
    return found && { m, doc, found, what };
  });
  if (!done) return;
  const { m, doc, found, what } = done;
  if (found.fail) {
    const why = found.fail === 'run' ? `${m.failed} (${m.power} ${g(found.f, 4)}). ${found.detail === 'missing' ? m.missing : found.detail}` : m[found.fail];
    return void vscode.window.showWarningMessage(why);
  }
  const choice = await vscode.window.showInformationMessage(m.result(found.f, `${what(found)}, ${m.at} ${g(found.z, 4)} ft, ${m.exit} ${g(found.quality, 3)}.`), m.write);
  if (choice !== m.write) return;
  const text = doc.getText(), next = withPower(text, found.f);  // arama sürerken girdi değişmiş olabilir
  if (!next) return void vscode.window.showErrorMessage(m.noPower);
  const edit = new vscode.WorkspaceEdit();
  edit.replace(doc.uri, new vscode.Range(doc.positionAt(0), doc.positionAt(text.length)), next);
  return vscode.workspace.applyEdit(edit);
}

function stop() { if (busy) { stopped = true; child?.kill(); } }

// --- grafik ---
const key = file => path.resolve(file).toLowerCase();
const panels = new Set();  // açık paneller: {has(dosya), leads(dosya): panelin asıl koşusu mu, previous(), refresh(), panel}

/** Dosyayı okur ya da hatayı gösterip null döndürür. */
function read(file) {
  const lang = language(), t = TEXT[lang];
  try {
    file = outPath(file);
    const dp = file.replace(/\.out$/i, '.DP');
    const result = parse(fs.readFileSync(file, 'latin1'), lang, dp !== file && fs.existsSync(dp) ? fs.readFileSync(dp, 'latin1') : '');
    const notes = [!result.finished && t.unfinished, result.skipped && t.skipped.replace('{}', result.skipped), result.noChf && t.no_chf].filter(Boolean);
    if (notes.length) vscode.window.showWarningMessage(`${path.basename(file)}: ${notes.join(' ')}`);
    return { ...result, path: file };
  } catch (e) {
    vscode.window.showErrorMessage(`${t.unreadable}: ${file} - ${e.code === 'ENOENT' ? t.absent : e.message}`);
    return null;
  }
}

async function choose(near) {
  const t = TEXT[language()];
  const picked = await vscode.window.showOpenDialog({
    title: t.choose, defaultUri: near ? vscode.Uri.file(path.dirname(near)) : vscode.workspace.workspaceFolders?.[0]?.uri,
    filters: { 'ZEBRA': ['OUT', 'out'], [t.all]: ['*'] },
  });
  return picked?.[0].fsPath;
}

/** previous: önceki koşuyla fark açılsın. */
async function openPlot(context, files, previous = false) {
  if (!files.length) {
    const file = await choose();
    if (!file) return;
    files = [file];
  }
  const same = files.length === 1 && [...panels].find(p => p.leads(outPath(files[0])));
  if (same) { if (previous) same.previous(); else same.refresh(); return same.panel.reveal(); }
  const opened = files.map(read).filter(Boolean);
  if (!opened.length) return;
  let runs = [...new Map(opened.map(r => [key(r.path), r])).values()];  // zebra.in ve ZEBRA.OUT birlikte seçilirse bir kez

  const media = vscode.Uri.joinPath(context.extensionUri, 'media');
  const panel = vscode.window.createWebviewPanel('zebraPlot', 'ZEBRA', vscode.ViewColumn.Active, { enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [media] });
  panel.iconPath = vscode.Uri.joinPath(context.extensionUri, 'icon.png');
  let closed = false;
  const post = message => { if (!closed) panel.webview.postMessage(message); };  // dosya penceresi açıkken panel kapatılmış olabilir
  const lead = () => runs.find(r => !/_onceki\.out$/i.test(r.path)) ?? runs[0];  // farkta ilk koşu öncekidir, ad yenisinden alınır
  const older = () => { const p = previousOf(lead().path); return p !== lead().path && fs.existsSync(p) ? p : null; };
  const follow = () => config().get('plotTheme') !== 'light';
  const send = (fresh, delta = false) => {
    if (closed) return;
    const names = runNames(runs.map(r => r.path));
    panel.title = `ZEBRA - ${path.basename(lead().path)}${runs.length > 1 ? ` (+${runs.length - 1})` : ''}`;
    post({ type: 'runs', lang: language(), fresh, delta, follow: follow(), previous: !!older(), runs: runs.map((r, k) => ({ ...r, name: names[k] })) });
  };
  const add = async compare => {
    const file = await choose(lead().path), one = file && read(file);
    if (!one) return;
    if (!compare) runs = [one];
    else if (runs.some(r => key(r.path) === key(one.path))) return;
    else runs = [...runs, one];
    send(!compare);
  };
  const actions = {
    ready: () => previous ? actions.previous() : send(true),
    open: () => add(false),
    compare: () => add(true),
    uncompare: () => { runs = [lead()]; send(false); },
    previous: () => { const file = older(), old = file && read(file), now = old && read(lead().path); if (now) runs = [old, now]; send(true, !!now); },
    reload: () => { const again = runs.map(r => read(r.path)); if (again.every(Boolean)) { runs = again; send(false); } },
    lang: ({ lang }) => config().update('language', lang, vscode.ConfigurationTarget.Global),
    copy: ({ text }) => vscode.env.clipboard.writeText(text),
    async save({ kind, data, tail }) {
      const { dir, name } = path.parse(lead().path);
      const target = await vscode.window.showSaveDialog({ defaultUri: vscode.Uri.file(path.join(dir, `${name}${tail}.${kind}`)), filters: { [kind.toUpperCase()]: [kind] } });
      if (!target) return;
      try { await fs.promises.writeFile(target.fsPath, data); } catch (e) {
        vscode.window.showErrorMessage(`${TEXT[language()].unwritable}: ${target.fsPath} - ${e.message}`);
      }
    },
  };
  const settings = vscode.workspace.onDidChangeConfiguration(e => { if (e.affectsConfiguration('zebra.language')) post({ type: 'lang', lang: language() }); if (e.affectsConfiguration('zebra.plotTheme')) post({ type: 'theme', follow: follow() }); });
  const self = { panel, has: file => runs.some(r => key(r.path) === key(file)), leads: file => key(lead().path) === key(file), previous: actions.previous, refresh: actions.reload };
  panels.add(self);
  panel.onDidDispose(() => { closed = true; settings.dispose(); panels.delete(self); });
  panel.webview.onDidReceiveMessage(m => actions[m.type]?.(m));
  panel.webview.html = fs.readFileSync(path.join(media.fsPath, 'index.html'), 'utf8')
    .replaceAll('{{base}}', panel.webview.asWebviewUri(media).toString()).replaceAll('{{source}}', panel.webview.cspSource);
  return panel;
}

exports.activate = context => {
  context.subscriptions.push(
    editor.register(language),
    vscode.commands.registerCommand('zebra.run', () => run(context)),
    vscode.commands.registerCommand('zebra.stop', stop),
    vscode.commands.registerCommand('zebra.power', power),
    // Gezginden gelirse (tıklanan, seçilenlerin hepsi); birden çok dosya karşılaştırmalı açılır
    vscode.commands.registerCommand('zebra.plot', (clicked, selected) => {
      const uris = Array.isArray(selected) && selected.length ? selected : [clicked ?? vscode.window.activeTextEditor?.document.uri];
      const files = [...new Set([clicked, ...uris].filter(u => u?.scheme === 'file').map(u => u.fsPath))].filter(f => /\.(in|out)$/i.test(f)
        || vscode.workspace.textDocuments.some(d => d.uri.scheme === 'file' && d.fileName === f && ['zebra', 'zebra-out'].includes(d.languageId)));
      return openPlot(context, files);  // dosya yoksa sorulur
    }),
  );
};
exports.deactivate = stop;
