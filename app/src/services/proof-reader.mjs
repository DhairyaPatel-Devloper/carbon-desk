// Reads the text of a supplier's PDF and says whether the figure they typed is in it.
// This is plain text search, not AI: it helps the person who checks the report, it decides nothing.
// A photo or a scanned page has no text to read, and the result says so.

const MAX_PAGES = 15;
const MAX_CHARS = 200000;
const MAX_MS = 8000;

const NUMBER = /\d+(?:[.,]\d+)?/g;
const squash = (text) => String(text).replace(/\s+/g, ' ').trim();

// The first place a number equal to `value` stands in the pages, with the words around it.
export function findFigure(pages, value) {
  for (let i = 0; i < pages.length; i += 1) {
    const text = squash(pages[i]);
    for (const match of text.matchAll(NUMBER)) {
      const before = text[match.index - 1] || '';
      const after = text[match.index + match[0].length] || '';
      if (/[\d.,]/.test(before) || (/[.,]/.test(after) && /\d/.test(text[match.index + match[0].length + 1] || ''))) continue; // part of a date or a longer number
      if (Math.abs(Number(match[0].replace(',', '.')) - value) < 1e-9) {
        const from = Math.max(0, match.index - 70);
        const to = Math.min(text.length, match.index + match[0].length + 40);
        return { page: i + 1, line: `${from ? '…' : ''}${text.slice(from, to)}${to < text.length ? '…' : ''}` };
      }
    }
  }
  return null;
}

// The reader's core is imported directly: the package's front door also looks for a file that
// is not installed, and Forge's packager stops on that.
async function pagesOf(bytes) {
  const { getDocument } = await import(/* webpackMode: "eager" */ 'unpdf/pdfjs');
  const pdf = await getDocument({ data: new Uint8Array(bytes), verbosity: 0, isEvalSupported: false, useSystemFonts: true }).promise;
  const pages = [];
  for (let i = 1; i <= Math.min(pdf.numPages, MAX_PAGES); i += 1) {
    const content = await (await pdf.getPage(i)).getTextContent();
    pages.push(content.items.map((x) => `${x.str || ''}${x.hasEOL ? '\n' : ''}`).join(''));
  }
  return pages;
}

// proof: { contentType, bytes }. Never throws and never takes long: an unreadable file is just "unreadable".
export async function readProof(proof, answer) {
  if (!proof || answer?.answer !== 'number') return null;
  if (proof.contentType !== 'application/pdf') return { kind: 'photo' };
  let timer;
  try {
    const late = new Promise((resolve) => {
      timer = setTimeout(() => resolve(null), MAX_MS);
    });
    const pages = await Promise.race([pagesOf(proof.bytes), late]);
    if (!pages) return { kind: 'unreadable' };
    const text = pages.join(' ').slice(0, MAX_CHARS);
    if (squash(text).length < 20) return { kind: 'scan' };
    const found = findFigure(pages, answer.see);
    const verifier = squash(answer.verifierName || '').toLowerCase();
    return {
      kind: 'read',
      figure: Boolean(found),
      page: found?.page || null,
      line: found ? found.line.slice(0, 200) : null,
      verifier: verifier ? squash(text).toLowerCase().includes(verifier) : null,
    };
  } catch {
    return { kind: 'unreadable' };
  } finally {
    clearTimeout(timer);
  }
}
