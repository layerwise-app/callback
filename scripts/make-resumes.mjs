// Makes the 1-page resume PDFs of the sample candidates in public/sample/resumes.
// Run `pnpm resumes` after you change someone in src/sample/candidates.
// 8 plain layouts, each varied by font, size, margins, order, and headings, so
// no 2 resumes look alike, the way they do in a real inbox.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const source = new URL('../src/sample/candidates/', import.meta.url);
const target = new URL('../public/sample/resumes/', import.meta.url);

const people = [];
for (const file of readdirSync(source).filter((f) => f.endsWith('.ts') && f !== 'index.ts').sort())
  people.push(...Object.values(await import(new URL(file, source).href)).flat());

rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });

const families = {
  times: [StandardFonts.TimesRoman, StandardFonts.TimesRomanBold, StandardFonts.TimesRomanItalic],
  helvetica: [StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.HelveticaOblique],
  courier: [StandardFonts.Courier, StandardFonts.CourierBold, StandardFonts.CourierOblique]
};
const INK = rgb(0.08, 0.08, 0.08);
const GRAY = rgb(0.36, 0.36, 0.36);
const LINE = rgb(0.6, 0.6, 0.6);
const WIDTH = 612;
const HEIGHT = 792;

async function make(person, index) {
  const { resume: r, name } = person;
  const email = `${person.key.replace(/-/g, '.')}@example.com`;
  const layout = index % 8;
  const vary = Math.floor(index / 8);
  const family = layout === 3 ? 'courier' : [0, 5, 6].includes(layout) !== (vary % 2 === 1) ? 'times' : 'helvetica';
  const doc = await PDFDocument.create();
  const [body, bold, italic] = await Promise.all(families[family].map((f) => doc.embedFont(f)));
  const page = doc.addPage([WIDTH, HEIGHT]);
  const size = [11, 11.5, 10.5, 12, 11, 11.5][vary] - (family === 'courier' ? 1 : 0);
  const margin = [64, 72, 56, 80, 60, 68][vary];
  const upper = (index * 7) % 3 === 0;
  let y = HEIGHT - margin;

  const wrap = (text, font, at, width) => {
    const lines = [''];
    for (const word of text.split(' ')) {
      const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
      if (font.widthOfTextAtSize(next, at) > width && lines.at(-1)) lines.push(word);
      else lines[lines.length - 1] = next;
    }
    return lines;
  };
  const write = (text, o = {}) => {
    const { x = margin, font = body, at = size, width = WIDTH - margin - x, color = INK, align = 'left', gap = 0, lead = 1.42 } = o;
    for (const line of wrap(text, font, at, width)) {
      const w = font.widthOfTextAtSize(line, at);
      const left = align === 'center' ? x + (width - w) / 2 : align === 'right' ? x + width - w : x;
      y -= at;
      page.drawText(line, { x: left, y, size: at, font, color });
      y -= at * (lead - 1);
    }
    y -= gap;
  };
  const rule = (x = margin, width = WIDTH - 2 * margin, thickness = 0.7) => {
    page.drawLine({ start: { x, y }, end: { x: x + width, y }, thickness, color: LINE });
    y -= 10;
  };
  const names = [
    ['Work', 'Training', 'Other things'],
    ['Experience', 'Education', 'Also'],
    ['Where I’ve worked', 'What I learned', 'And'],
    ['Employment', 'Education', 'Additional'],
    ['Jobs', 'School', 'Skills and so on'],
    ['Work history', 'Training', 'Good to know']
  ][vary];
  const title = (text, o = {}) => {
    const label = upper ? text.toUpperCase() : text;
    y -= 12;
    if (layout === 7) {
      page.drawRectangle({ x: margin - 6, y: y - size * 1.5, width: WIDTH - 2 * margin + 12, height: size * 1.8, color: rgb(0.92, 0.92, 0.92) });
      write(label, { font: bold, at: size, gap: 8 });
    } else {
      write(label, { font: bold, at: size + (upper ? 0 : 2), gap: 3, ...o });
      if (layout === 0 || layout === 4) rule(o.x, o.width);
    }
  };
  const contact = [r.town, r.phone, email];

  const jobs = (o = {}) => {
    title(names[0], o);
    for (const w of r.work) {
      if (layout === 1 || layout === 5) {
        // Dates in the margin.
        const top = y;
        write(w.years, { x: margin, width: 96, color: GRAY, at: size - 1 });
        const after = y;
        y = top;
        write(`${w.role}, ${w.at}`, { x: margin + 108, font: bold });
        write(w.did, { x: margin + 108, gap: 8 });
        y = Math.min(y, after);
      } else if (layout === 6) {
        write(`${w.years}: ${w.role} at ${w.at}. ${w.did}`, { ...o, gap: 8 });
      } else if (layout === 3) {
        write(`${w.years}`, { ...o });
        write(`${w.role}, ${w.at}`, { ...o, font: bold });
        write(`- ${w.did}`, { ...o, gap: 9 });
      } else {
        write(w.role, { ...o, font: bold });
        write(`${w.at}, ${w.years}`, { ...o, font: italic, color: GRAY });
        write(w.did, { ...o, gap: 9 });
      }
    }
  };
  const school = (o = {}) => {
    title(names[1], o);
    for (const s of r.school) write(s, { ...o, gap: 2 });
  };
  const also = (o = {}) => {
    title(names[2], o);
    write(r.also, o);
  };

  if (layout === 0) {
    write(name, { font: bold, at: 24 + vary, align: 'center' });
    write(contact.join('  |  '), { align: 'center', color: GRAY, at: size - 1, gap: 14 });
    write(r.about, { align: 'center', font: italic, gap: 6 });
    jobs(); school(); also();
  } else if (layout === 1) {
    write(name, { font: bold, at: 20 + 2 * vary });
    write(contact.join(', '), { color: GRAY, gap: 10 });
    write(r.about, { gap: 6 });
    for (const part of vary % 2 ? [school, jobs] : [jobs, school]) part();
    also();
  } else if (layout === 2) {
    // A narrow column on the right.
    const side = WIDTH - margin - 150;
    write(name, { font: bold, at: 26 - vary, gap: 12 });
    const top = y;
    const right = { x: side, width: 150, at: size - 1 };
    title('Contact', right);
    for (const c of contact) write(c, right);
    school(right); also(right);
    y = top;
    const left = { width: side - margin - 26 };
    write(r.about, { ...left, gap: 6 });
    jobs(left);
  } else if (layout === 3) {
    write(name.toUpperCase(), { font: bold, at: 15 });
    for (const c of contact) write(c);
    y -= 12;
    write(r.about, { gap: 6 });
    jobs(); school(); also();
  } else if (layout === 4) {
    write(name, { font: bold, at: 38 - vary * 2, lead: 1.15, gap: 8 });
    write(r.about, { at: size + 1.5, gap: 6 });
    write(contact.join('   '), { color: GRAY, at: size - 1, gap: 4 });
    jobs(); for (const part of vary % 2 ? [also, school] : [school, also]) part();
  } else if (layout === 5) {
    const top = y;
    write(name, { font: bold, at: 22, width: 290 });
    const after = y;
    y = top;
    for (const c of contact) write(c, { align: 'right', at: size - 1 });
    y = Math.min(y, after) - 6;
    rule();
    write(r.about, { font: italic, gap: 4 });
    jobs(); school(); also();
  } else if (layout === 6) {
    for (const c of contact) write(c, { align: 'right', color: GRAY });
    y -= 20;
    write(name, { font: bold, at: 18, gap: 10 });
    write(r.about, { gap: 6 });
    jobs(); school(); also();
  } else {
    write(name, { at: 28 - vary, lead: 1.25 });
    write(contact.join(' · '), { color: GRAY, gap: 6 });
    write(r.about, { gap: 4 });
    jobs(); also(); school();
  }
  if (y < 30) throw new Error(`${name}: the resume no longer fits on 1 page.`);
  doc.setTitle(`${name}, resume`);
  doc.setProducer('Callback sample data');
  doc.setCreator('scripts/make-resumes.mjs');
  doc.setCreationDate(new Date(0));
  doc.setModificationDate(new Date(0));
  // Without object streams, the file keeps the plain structure our check reads.
  writeFileSync(new URL(`${person.key}.pdf`, target), await doc.save({ useObjectStreams: false }));
}

await Promise.all(people.map(make));
console.log(`Wrote ${people.length} resumes.`);
