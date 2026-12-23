// Editördeki yardımlar: hover, canlı uyarılar, sayı etiketleri, eksik kart ekleme, seçenek listesi, Outline.
const vscode = require('vscode');
const { explain, diagnose, fixes, hints, choices, outline } = require('./cards.js');

const TEMPLATES = Object.values(require('./snippets.json'));
const SELECTOR = [{ language: 'zebra', scheme: 'file' }, { language: 'zebra', scheme: 'untitled' }];

/** ZEBRA.OUT bölümleri; sayfa başlarında yinelenen başlık bir kez yazılır. */
function sections(doc) {
  const out = [];
  for (let n = 0; n < doc.lineCount; n++) {
    const m = /^[01+ ]?((SUMMARY OF INPUT DATA|RESULTS FROM SUBROUTINE|AXIAL POWER SHAPE|INTEGRATED POWER SHAPE|PRIMARY RESULTS|SECONDARY RESULTS|\* \* \*  (NORMAL END|FATAL))[^\r\n]*)/.exec(doc.lineAt(n).text);
    const name = m?.[1].replace(/\s*\(CONTINUED\):?|:\s*$/g, '').trim();
    if (name && name !== out.at(-1)?.name) out.push({ name, detail: '', line: n });
  }
  return out.map((s, k) => ({ ...s, last: (out[k + 1]?.line ?? doc.lineCount) - 1 }));
}
const symbols = (doc, list) => list.map(s => new vscode.DocumentSymbol(s.name, s.detail, vscode.SymbolKind.Struct,
  new vscode.Range(s.line, 0, s.last, doc.lineAt(s.last).text.length), doc.lineAt(s.line).range));

/** language(): 'tr' ya da 'en'. */
exports.register = language => {
  const marks = vscode.languages.createDiagnosticCollection('zebra'), relabel = new vscode.EventEmitter();
  const range = d => new vscode.Range(d.line, d.start, d.line, d.end);
  const refresh = doc => {
    if (!vscode.languages.match(SELECTOR, doc)) return marks.delete(doc.uri);  // dili değiştirilmiş olabilir
    marks.set(doc.uri, diagnose(doc.getText(), language()).map(d => {
      const S = vscode.DiagnosticSeverity, mark = new vscode.Diagnostic(range(d), d.message, { error: S.Error, warning: S.Warning, unread: S.Hint }[d.level]);
      mark.source = 'ZEBRA';
      if (d.level === 'unread') mark.tags = [vscode.DiagnosticTag.Unnecessary];  // satır soluk görünür
      if (d.missing) mark.code = 'missing-card';
      return mark;
    }));
  };
  const all = () => vscode.workspace.textDocuments.forEach(refresh);
  all();
  return vscode.Disposable.from(marks, relabel,
    vscode.workspace.onDidOpenTextDocument(refresh),
    vscode.workspace.onDidChangeTextDocument(e => refresh(e.document)),
    vscode.workspace.onDidCloseTextDocument(doc => marks.delete(doc.uri)),
    vscode.workspace.onDidChangeConfiguration(e => { if (e.affectsConfiguration('zebra')) { all(); relabel.fire(); } }),
    vscode.languages.registerHoverProvider({ language: 'zebra' }, {
      provideHover(doc, pos) {
        const hit = explain(doc.getText(), pos.line, pos.character, language());
        return hit && new vscode.Hover(new vscode.MarkdownString(hit.markdown), new vscode.Range(pos.line, hit.start, pos.line, hit.end));
      },
    }),
    vscode.languages.registerInlayHintsProvider(SELECTOR, {
      onDidChangeInlayHints: relabel.event,
      provideInlayHints(doc, visible) {
        if (!vscode.workspace.getConfiguration('zebra').get('inlayHints')) return [];
        const text = doc.getText(), lang = language();
        return hints(text, lang).filter(h => h.line >= visible.start.line && h.line <= visible.end.line).map(h => {
          const hint = new vscode.InlayHint(new vscode.Position(h.line, h.col), h.label, vscode.InlayHintKind.Parameter);
          hint.paddingRight = true;
          hint.tooltip = new vscode.MarkdownString(explain(text, h.line, h.col, lang).markdown);  // fare etiketin üstündeyken de açıklama çıksın
          return hint;
        });
      },
    }),
    vscode.languages.registerDocumentSymbolProvider(SELECTOR, { provideDocumentSymbols: doc => symbols(doc, outline(doc.getText(), language())) }),
    vscode.languages.registerDocumentSymbolProvider({ language: 'zebra-out' }, { provideDocumentSymbols: doc => symbols(doc, sections(doc)) }),
    vscode.languages.registerCompletionItemProvider(SELECTOR, {
      provideCompletionItems(doc, pos) {
        if (/^\s*\w*\s*$/.test(doc.getText())) return TEMPLATES.map(({ prefix, description, body }) => {  // şablonlar yalnız boş dosyada
          const item = new vscode.CompletionItem({ label: prefix, description }, vscode.CompletionItemKind.Snippet);
          item.insertText = new vscode.SnippetString(body.join('\n'));
          return item;
        });
        const found = choices(doc.getText(), pos.line, pos.character, language());
        return found && found.items.map(({ code, name, warn }) => {
          const item = new vscode.CompletionItem({ label: `${code} = ${name}`, description: warn && '⚠' }, vscode.CompletionItemKind.EnumMember);
          item.range = new vscode.Range(pos.line, found.start, pos.line, found.end);
          item.insertText = code;
          item.filterText = `${doc.getText(item.range)} ${code} = ${name}`.trim();  // yazılı sayı listeyi daraltmasın, yazmaya devam edince süzülsün
          item.sortText = code;
          item.documentation = warn;
          return item;
        });
      },
    }),
    vscode.languages.registerCodeActionsProvider(SELECTOR, {
      provideCodeActions(doc, _, { diagnostics }) {
        const mark = diagnostics.filter(d => d.source === 'ZEBRA' && d.code === 'missing-card');
        if (!mark.length) return [];
        return fixes(doc.getText(), language()).map((f, k) => {
          const action = new vscode.CodeAction(f.title, vscode.CodeActionKind.QuickFix), eol = doc.eol === vscode.EndOfLine.CRLF ? '\r\n' : '\n';
          const text = f.text.replaceAll('\n', eol);
          action.edit = new vscode.WorkspaceEdit();
          if (f.line < doc.lineCount) action.edit.insert(doc.uri, new vscode.Position(f.line, 0), text + eol);
          else action.edit.insert(doc.uri, doc.lineAt(doc.lineCount - 1).range.end, eol + text);
          action.diagnostics = mark;
          action.isPreferred = k === 0;
          return action;
        });
      },
    }, { providedCodeActionKinds: [vscode.CodeActionKind.QuickFix] }));
};
