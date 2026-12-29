/**
 * Everything people type is kept as plain text. This removes scripts, markup,
 * and control characters before it is saved; React and the emails escape the
 * rest when they show it.
 */
export function cleanText(value: string, max = 5000): string {
  let out = value.normalize('NFC').replace(/\r\n?/g, '\n');
  let before: string;
  do {
    before = out;
    out = out
      .replace(/<(script|style|iframe|object|svg|math)\b[\s\S]*?<\/\1\s*>/gi, '')
      .replace(/<\/?[a-z!][^>]*>/gi, '')
      .replace(/<(script|style|iframe|object|svg|math)\b/gi, '')
      .replace(/\b(?:javascript|vbscript|data)\s*:(?=\s*\S)/gi, (m) =>
        /^data/i.test(m) ? m : ''
      );
  } while (out !== before);
  return (
    out
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .slice(0, max)
  );
}

export const cleanLine = (value: string, max = 160) =>
  cleanText(value, max * 2).replace(/\s+/g, ' ').trim().slice(0, max);

export const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** 1 CSV cell that a spreadsheet can't run as a formula. */
export function csvCell(value: string | number | null | undefined): string {
  let text = value == null ? '' : String(value);
  if (typeof value !== 'number' && /^[\s\u00a0\ufeff]*[=+\-@\t\r\n|%＝＋－＠]/.test(text))
    text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export const toCsv = (rows: (string | number | null | undefined)[][]) =>
  `\ufeff${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;

export const slugify = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'untitled';

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? '';

export const count = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

export const list = (items: string[]) =>
  items.length < 3
    ? items.join(' and ')
    : `${items.slice(0, -1).join(', ')}, and ${items.at(-1)}`;

const SCHOOL =
  /(?:\b[A-Z][\w.’'-]*\s+){0,4}\b(?:University|College|Institute|Academy|Polytechnic|Conservatory|High School|Seminary|School)\b(?:\s+(?:of|at|for)(?:\s+(?:the\s+)?[A-Z][\w.’'-]*)+)?(?:,?\s+(?:at\s+)?[A-Z][\w.’'-]+)?/g;
const STREET =
  /\b\d{1,6}\s+(?:[NSEW]\.?\s+)?(?:[A-Z0-9][\w.’'-]*\s+){1,4}(?:Street|St|Avenue|Ave|Road|Rd|Lane|Ln|Drive|Dr|Boulevard|Blvd|Court|Ct|Way|Place|Pl|Terrace|Highway|Hwy)\b\.?/g;

/** Hides a person's name, schools, and addresses in text they wrote. */
export function redact(text: string, name: string): string {
  let out = text
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email hidden]')
    .replace(/\bhttps?:\/\/\S+|\bwww\.\S+/gi, '[link hidden]')
    .replace(/(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g, '[phone hidden]')
    .replace(STREET, '[address hidden]')
    .replace(SCHOOL, '[school hidden]');
  const parts = [name, ...name.split(/[\s-]+/)]
    .filter((part) => part.length > 1)
    .sort((a, b) => b.length - a.length);
  for (const part of parts) {
    const safe = part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(
      new RegExp(`(?<![\\p{L}\\p{N}])${safe}(?![\\p{L}\\p{N}])`, 'giu'),
      '[name hidden]'
    );
  }
  return out.replace(/(\[name hidden\])(?:[\s-]+\[name hidden\])+/g, '$1');
}

export const money = (from: number, to: number | null, unit: 'HOUR' | 'YEAR') => {
  const show = (n: number) => `$${n.toLocaleString('en-US')}`;
  const range = to && to !== from ? `${show(from)} to ${show(to)}` : show(from);
  return `${range} ${unit === 'HOUR' ? 'an hour' : 'a year'}`;
};
