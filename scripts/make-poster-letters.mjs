// Turns the poster font into plain outlines for the share pictures, which the
// server draws itself. Run `pnpm letters` after you change the poster font.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as fontkit from 'fontkit';

const folder = '@fontsource/league-gothic/files/league-gothic';
const require = createRequire(import.meta.url);
const letters = {};
let info;
for (const part of ['latin', 'latin-ext']) {
  const font = fontkit.openSync(require.resolve(`${folder}-${part}-400-normal.woff2`));
  info ??= { unit: font.unitsPerEm, cap: font.capHeight, ascent: font.ascent };
  for (const code of font.characterSet) {
    if (code < 32 || code > 0x17f && ![0x2018, 0x2019, 0x201c, 0x201d, 0x2013, 0x2014, 0x2026].includes(code)) continue;
    const char = String.fromCodePoint(code);
    if (letters[char]) continue;
    const glyph = font.glyphForCodePoint(code);
    const path = glyph.path.commands
      .map(({ command, args }) => ({ moveTo: 'M', lineTo: 'L', quadraticCurveTo: 'Q', bezierCurveTo: 'C', closePath: 'Z' })[command] + args.map(Math.round).join(' '))
      .join('');
    letters[char] = [Math.round(glyph.advanceWidth), path];
  }
}
writeFileSync(
  new URL('../src/server/poster-letters.json', import.meta.url),
  JSON.stringify({ ...info, letters })
);
console.log(`Wrote ${Object.keys(letters).length} letters.`);
