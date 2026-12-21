// A very small PDF writer: A4 pages of text in Helvetica, Helvetica-Bold and Courier.
// It exists so the app can produce a report a buyer can open anywhere, without any outside
// service or library. Text outside Latin-1 is replaced by "?" (the standard fonts cannot show it).

const PAGE_W = 595;
const PAGE_H = 842;
const MARGIN = 50;
const FONTS = { regular: 'F1', bold: 'F2', mono: 'F3' };
// Average glyph width as a share of the font size; deliberately a little wide so lines never overflow.
const WIDTH = { regular: 0.52, bold: 0.56, mono: 0.6 };

const latin1 = (s) => String(s ?? '').replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
const escape = (s) => latin1(s).replace(/[\\()]/g, (c) => `\\${c}`);

export function wrapText(text, maxChars) {
  const out = [];
  for (const paragraph of String(text ?? '').split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      let w = word;
      while (w.length > maxChars) {
        if (line) {
          out.push(line);
          line = '';
        }
        out.push(w.slice(0, maxChars));
        w = w.slice(maxChars);
      }
      if (!line) line = w;
      else if (line.length + 1 + w.length <= maxChars) line += ` ${w}`;
      else {
        out.push(line);
        line = w;
      }
    }
    out.push(line);
  }
  return out;
}

export function makePdf({ footer } = {}) {
  const pages = [];
  let ops = [];
  let y = PAGE_H - MARGIN;

  const newPage = () => {
    if (ops.length) pages.push(ops);
    ops = [];
    y = PAGE_H - MARGIN;
  };
  const need = (height) => {
    if (y - height < MARGIN + 20) newPage();
  };
  const put = (text, { font = 'regular', size = 10, x = MARGIN, gray = 0 } = {}) => {
    ops.push(`BT /${FONTS[font]} ${size} Tf ${gray} g ${x} ${y.toFixed(1)} Td (${escape(text)}) Tj ET`);
  };

  const api = {
    space(points = 8) {
      y -= points;
      return api;
    },
    // A paragraph, wrapped to the page width.
    text(text, { font = 'regular', size = 10, gray = 0, indent = 0 } = {}) {
      const maxChars = Math.floor((PAGE_W - 2 * MARGIN - indent) / (size * WIDTH[font]));
      for (const line of wrapText(text, maxChars)) {
        need(size + 4);
        y -= size + 4;
        put(line, { font, size, gray, x: MARGIN + indent });
      }
      return api;
    },
    heading(text, size = 13) {
      need(size + 16);
      y -= 10;
      return api.text(text, { font: 'bold', size }).space(2);
    },
    // "Label   value" rows; the value wraps under itself.
    facts(rows, { labelWidth = 190, size = 10 } = {}) {
      const maxChars = Math.floor((PAGE_W - 2 * MARGIN - labelWidth) / (size * WIDTH.regular));
      // Keep a short block together: start a new page rather than splitting it.
      const total = rows.reduce((sum, [, value]) => sum + (value === undefined || value === null || value === '' ? 0 : wrapText(String(value), maxChars).length * (size + 4)), 0);
      if (total < 400) need(total);
      for (const [label, value] of rows) {
        if (value === undefined || value === null || value === '') continue;
        const lines = wrapText(String(value), maxChars);
        need((size + 4) * lines.length);
        lines.forEach((line, i) => {
          y -= size + 4;
          if (i === 0) put(label, { size, gray: 0.35 });
          put(line, { size, x: MARGIN + labelWidth });
        });
      }
      return api;
    },
    // A table in a fixed-width font. widths are in characters; long cells wrap inside their column.
    table(head, rows, widths, { size = 8 } = {}) {
      const lineHeight = size + 3;
      const draw = (cells, font) => {
        const wrapped = cells.map((cell, i) => wrapText(String(cell ?? ''), widths[i]));
        const height = Math.max(...wrapped.map((w) => w.length));
        need(lineHeight * height + 2);
        for (let line = 0; line < height; line += 1) {
          y -= lineHeight;
          let x = MARGIN;
          wrapped.forEach((w, i) => {
            if (w[line]) put(w[line], { font, size, x });
            x += (widths[i] + 2) * size * WIDTH.mono;
          });
        }
        y -= 2;
      };
      draw(head, 'bold');
      ops.push(`0.6 G 0.5 w ${MARGIN} ${(y - 1).toFixed(1)} m ${PAGE_W - MARGIN} ${(y - 1).toFixed(1)} l S`);
      y -= 2;
      rows.forEach((row) => draw(row, 'mono'));
      return api;
    },
    // A grey box with a short notice.
    notice(text, { size = 10 } = {}) {
      const maxChars = Math.floor((PAGE_W - 2 * MARGIN - 20) / (size * WIDTH.bold));
      const lines = wrapText(text, maxChars);
      const height = lines.length * (size + 4) + 14;
      need(height + 6);
      y -= 6;
      ops.push(`0.92 g ${MARGIN} ${(y - height).toFixed(1)} ${PAGE_W - 2 * MARGIN} ${height} re f 0 g`);
      y -= 5;
      for (const line of lines) {
        y -= size + 4;
        put(line, { font: 'bold', size, x: MARGIN + 10 });
      }
      y -= 9;
      return api;
    },
    build() {
      if (ops.length) pages.push(ops);
      if (!pages.length) pages.push([]);
      const objects = [];
      const add = (body) => {
        objects.push(body);
        return objects.length;
      };
      const catalog = add('');
      const tree = add('');
      const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
      const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
      const f3 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>');
      const kids = [];
      pages.forEach((pageOps, index) => {
        const foot = `BT /F1 8 Tf 0.45 g ${MARGIN} 30 Td (${escape(`${footer ? `${footer}   ` : ''}Page ${index + 1} of ${pages.length}`)}) Tj ET`;
        const stream = [...pageOps, foot].join('\n');
        const content = add(`<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`);
        kids.push(add(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Contents ${content} 0 R /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R /F3 ${f3} 0 R >> >> >>`));
      });
      objects[catalog - 1] = `<< /Type /Catalog /Pages ${tree} 0 R >>`;
      objects[tree - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;

      let out = '%PDF-1.4\n';
      const offsets = [];
      objects.forEach((body, i) => {
        offsets.push(Buffer.byteLength(out, 'latin1'));
        out += `${i + 1} 0 obj\n${body}\nendobj\n`;
      });
      const xref = Buffer.byteLength(out, 'latin1');
      out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
      out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
      return Buffer.from(out, 'latin1');
    },
  };
  return api;
}
