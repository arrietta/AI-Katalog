/**
 * Lightweight markdown for assistant replies: paragraphs, bullet/numbered lists, headings, **bold**
 * and product references written as [12345678].
 */

const LIST_RE = /^\s*(?:[-*•]|\d+[.)])\s+(.*)$/;
const HEADING_RE = /^\s*#{1,6}\s+(.*)$/;
const INLINE_RE = /(\*\*[^*]+\*\*|\[\d{5,}\])/g;

/** Splits a line into text, bold and product-reference tokens. */
export function parseInline(text) {
  return text
    // Models like to bold references: **[123]** -> [123]
    .replace(/\*\*\s*(\[\d{5,}\])\s*\*\*/g, '$1')
    .split(INLINE_RE)
    .filter(Boolean)
    .map((part) => {
      if (part.startsWith('**') && part.endsWith('**')) return { type: 'bold', text: part.slice(2, -2) };
      const ref = part.match(/^\[(\d{5,})\]$/);
      if (ref) return { type: 'product', id: Number(ref[1]) };
      return { type: 'text', text: part };
    });
}

/** Groups lines into blocks: { type: 'p' | 'h' | 'ul', lines } */
export function parseBlocks(text) {
  // Hide a product reference that is still being streamed, e.g. "[1004".
  const clean = text.replace(/\[\d*$/, '');
  const blocks = [];
  for (const line of clean.split('\n')) {
    const list = line.match(LIST_RE);
    const heading = line.match(HEADING_RE);
    const last = blocks[blocks.length - 1];
    if (list) {
      if (last?.type === 'ul') last.lines.push(list[1]);
      else blocks.push({ type: 'ul', lines: [list[1]] });
    } else if (heading) {
      blocks.push({ type: 'h', lines: [heading[1]] });
    } else if (!line.trim()) {
      blocks.push({ type: 'gap' });
    } else if (last?.type === 'p') {
      last.lines.push(line);
    } else {
      blocks.push({ type: 'p', lines: [line] });
    }
  }
  return blocks.filter((b, i, all) => b.type !== 'gap' || (i > 0 && all[i - 1].type !== 'gap'));
}

export function shortName(name, words = 5) {
  const parts = name.split(/\s+/);
  return parts.length > words ? `${parts.slice(0, words).join(' ')}…` : name;
}
