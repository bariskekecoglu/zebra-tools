// scene() parçalarını SVG, tuval (PNG) ve PDF'e yazar. Kitaplık gerekmez.
(() => {
const FONT = 'Arial, Helvetica, sans-serif';
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`).replace(/[\x00-\x1f]/g, ' ');
const n = v => Number(v.toFixed(2));

function svg({ W, H, shapes }) {
  const clips = new Map(), body = shapes.map(s => {
    let more = '';
    if (s.clip) {
      const key = s.clip.map(n).join(' ');
      if (!clips.has(key)) clips.set(key, `clip${clips.size}`);
      more = ` clip-path="url(#${clips.get(key)})"`;
    }
    const pts = () => s.pts.map(p => `${n(p[0])},${n(p[1])}`).join(' ');
    if (s.t === 'line') return `<polyline points="${pts()}" fill="none" stroke="${s.stroke}" stroke-width="${s.width}" stroke-linejoin="round"${s.dash.length ? ` stroke-dasharray="${s.dash}"` : ''}${more}/>`;
    if (s.t === 'poly') return `<polygon points="${pts()}" fill="${s.fill}"${s.stroke ? ` stroke="${s.stroke}" stroke-width="${s.width}"` : ''}${more}/>`;
    if (s.t === 'dot') return `<circle cx="${n(s.x)}" cy="${n(s.y)}" r="${s.r}" fill="${s.fill}"${more}/>`;
    return `<text x="${n(s.x)}" y="${n(s.y)}" font-size="${n(s.size)}" text-anchor="${s.anchor}" fill="${s.fill}"${s.rotate ? ` transform="rotate(${s.rotate} ${n(s.x)} ${n(s.y)})"` : ''}>${esc(s.s)}</text>`;
  }).join('\n');
  const defs = [...clips].map(([k, id]) => { const [x, y, w, h] = k.split(' '); return `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>`; }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}"><defs>${defs}</defs>\n${body}\n</svg>`;
}

function canvas({ W, H, shapes }, scale) {
  const c = document.createElement('canvas');
  c.width = Math.round(W * scale); c.height = Math.round(H * scale);
  const x = c.getContext('2d');
  x.scale(scale, scale);
  x.lineJoin = 'round';
  for (const s of shapes) {
    x.save();
    if (s.clip) { x.beginPath(); x.rect(...s.clip); x.clip(); }
    x.beginPath();
    if (s.pts) s.pts.forEach((p, k) => k ? x.lineTo(...p) : x.moveTo(...p));
    if (s.t === 'poly') {
      x.closePath(); x.fillStyle = s.fill; x.fill();
    }
    if (s.t === 'line' || s.stroke) { x.strokeStyle = s.stroke; x.lineWidth = s.width; x.setLineDash(s.dash ?? []); x.stroke(); }
    if (s.t === 'dot') { x.arc(s.x, s.y, s.r, 0, 7); x.fillStyle = s.fill; x.fill(); }
    if (s.t === 'text') {
      x.translate(s.x, s.y); x.rotate(s.rotate * Math.PI / 180);
      x.font = `${s.size}px ${FONT}`; x.textAlign = s.anchor === 'middle' ? 'center' : s.anchor; x.fillStyle = s.fill;
      x.fillText(s.s, 0, 0);
    }
    x.restore();
  }
  return c;
}

const png = async s => new Uint8Array(await (await new Promise(ok => canvas(s, 2).toBlob(ok, 'image/png'))).arrayBuffer());

// Her görüntüleyicide hazır olan Helvetica'da bu harfler yok: benzeri yazılır, eksik işareti üstüne çizilir
const PLAIN = { ğ: 'g', Ğ: 'G', ş: 's', Ş: 'S', İ: 'I', '−': '\u2013' };
const CODES = { ı: 0x80, '\u2013': 0x96, '…': 0x85 };

/** Yazıyı yerel eksenlerde (y yukarı) PDF komutlarına çevirir. */
function pdfText(s, size, width) {
  const out = [], hex = t => [...t].map(c => {
    const u = CODES[c] ?? c.charCodeAt(0);
    return (u >= 32 && u < 256 ? u : 63).toString(16).padStart(2, '0');
  }).join('');
  const show = (font, x, t) => out.push(`BT /${font} ${n(size)} Tf ${n(x)} 0 Td <${hex(t)}> Tj ET`);
  let from = 0;
  s.split('Δ').forEach((part, k) => {
    if (k) { show('S', width(s.slice(0, from)), 'D'); from++; }  // Symbol yazı tipinde D = Δ
    if (part) show('F', width(s.slice(0, from)), [...part].map(c => PLAIN[c] ?? c).join(''));
    from += part.length;
  });
  [...s].forEach((c, k) => {
    if (!'ğĞşŞİ'.includes(c)) return;
    const w = width(PLAIN[c]), mid = width(s.slice(0, k)) + w / 2, e = v => n(v * size), at = v => n(mid + v * size);
    if (c === 'ş' || c === 'Ş') return show('F', mid - 0.1665 * size, '\u00b8');
    const y = c === 'ğ' ? 0.6 : 0.79;
    out.push(c === 'İ' ? `${e(0.1)} w 0 J ${at(-0.05)} ${e(0.84)} m ${at(0.05)} ${e(0.84)} l S`
      : `${e(0.065)} w 0 J ${at(-0.13)} ${e(y + 0.12)} m ${at(-0.1)} ${e(y)} ${at(0.1)} ${e(y)} ${at(0.13)} ${e(y + 0.12)} c S`);
  });
  return out.join(' ');
}

function pdf({ W, H, shapes }) {
  const measure = document.createElement('canvas').getContext('2d'), k = 0.75;  // piksel -> punto
  const paint = (hex, op) => [1, 3, 5].map(q => n(parseInt(hex.slice(q, q + 2), 16) / 255)).join(' ') + ` ${op}`;
  const path = pts => pts.map((p, q) => `${n(p[0])} ${n(p[1])} ${q ? 'l' : 'm'}`).join(' ');
  const out = [`${k} 0 0 ${-k} 0 ${n(H * k)} cm 1 j`];
  for (const s of shapes) {
    out.push('q');
    if (s.clip) out.push(`${s.clip.map(n).join(' ')} re W n`);
    if (s.t === 'line') out.push(`${paint(s.stroke, 'RG')} ${s.width} w [${s.dash.join(' ')}] 0 d ${path(s.pts)} S`);
    if (s.t === 'poly') {
      out.push(`${paint(s.fill, 'rg')} ${s.stroke ? `${paint(s.stroke, 'RG')} ${s.width} w ` : ''}${path(s.pts)} h ${s.stroke ? 'B' : 'f'}`);
    }
    if (s.t === 'dot') out.push(`${paint(s.fill, 'RG')} ${2 * s.r} w 1 J ${n(s.x)} ${n(s.y)} m ${n(s.x)} ${n(s.y)} l S`);  // yuvarlak uçlu sıfır uzunlukta çizgi
    if (s.t === 'text') {
      measure.font = `${s.size}px ${FONT}`;
      const width = t => measure.measureText(t).width;
      const back = width(s.s) * { start: 0, middle: 0.5, end: 1 }[s.anchor];
      const a = s.rotate * Math.PI / 180, [c, d] = [Math.cos(a), Math.sin(a)];
      const real = [...s.s].map(ch => ch.charCodeAt(0).toString(16).padStart(4, '0')).join('');  // kopyalanan ve aranan metin
      out.push(`/Span << /ActualText <feff${real}> >> BDC ${paint(s.fill, 'rg')} ${paint(s.fill, 'RG')}`,
        `${n(c)} ${n(d)} ${n(d)} ${n(-c)} ${n(s.x - back * c)} ${n(s.y - back * d)} cm ${pdfText(s.s, s.size, width)} EMC`);
    }
    out.push('Q');
  }
  const stream = out.join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(W * k)} ${n(H * k)}] /Contents 4 0 R /Resources << /Font << /F 5 0 R /S 6 0 R >> >> >>`,
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding << /Type /Encoding /BaseEncoding /WinAnsiEncoding /Differences [128 /dotlessi] >> >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Symbol >>',
  ];
  let file = '%PDF-1.4\n';
  const at = objects.map((o, q) => { const p = file.length; file += `${q + 1} 0 obj\n${o}\nendobj\n`; return p; });
  const xref = file.length;
  file += `xref\n0 7\n0000000000 65535 f \n${at.map(p => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(file);  // dosyanın tamamı ASCII
}

globalThis.exporter = { svg, png, pdf };
})();
