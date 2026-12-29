import { config } from '~/config';
import font from './poster-letters.json';

/**
 * Draws the 1200 x 630 picture people see when a job link is shared. It fills
 * the outlines of the poster font line by line and writes a small PNG with a
 * fixed palette, so it needs no image library and no other service.
 */
const W = 1200;
const H = 630;
const SHADES = 16;

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;

const letters = font.letters as unknown as Record<string, [number, string]>;
const letterOf = (char: string) =>
  letters[char] ?? letters[char.normalize('NFD')[0]!] ?? letters['-']!;
const widthOf = (text: string, size: number) =>
  [...text].reduce((sum, char) => sum + letterOf(char)[0], 0) * (size / font.unit);

type Edge = { x0: number; y0: number; x1: number; y1: number };

function outline(text: string, x: number, baseline: number, size: number): Edge[] {
  const scale = size / font.unit;
  const edges: Edge[] = [];
  let left = x;
  for (const char of text) {
    const [advance, path] = letterOf(char);
    let px = 0, py = 0, sx = 0, sy = 0;
    const line = (nx: number, ny: number) => {
      if (ny !== py)
        edges.push({
          x0: left + px * scale, y0: baseline - py * scale,
          x1: left + nx * scale, y1: baseline - ny * scale
        });
      px = nx;
      py = ny;
    };
    for (const [, command, rest] of path.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
      const n = rest!.split(' ').map(Number);
      if (command === 'M') [px, py, sx, sy] = [n[0]!, n[1]!, n[0]!, n[1]!];
      else if (command === 'L') line(n[0]!, n[1]!);
      else if (command === 'Z') line(sx, sy);
      else {
        const [ax, ay] = [px, py];
        for (let i = 1; i <= 8; i++) {
          const t = i / 8, u = 1 - t;
          if (command === 'Q')
            line(u * u * ax + 2 * u * t * n[0]! + t * t * n[2]!, u * u * ay + 2 * u * t * n[1]! + t * t * n[3]!);
          else
            line(
              u ** 3 * ax + 3 * u * u * t * n[0]! + 3 * u * t * t * n[2]! + t ** 3 * n[4]!,
              u ** 3 * ay + 3 * u * u * t * n[1]! + 3 * u * t * t * n[3]! + t ** 3 * n[5]!
            );
        }
      }
    }
    left += advance * scale;
  }
  return edges;
}

/** Fills outlines into the picture. `ramp` picks the color, 0 to 2. */
function fill(pixels: Uint8Array, edges: Edge[], ramp: number) {
  const SUB = 4;
  const rows = new Map<number, Float32Array>();
  for (let s = 0; s < H * SUB; s++) {
    const y = (s + 0.5) / SUB;
    const hits: [number, number][] = [];
    for (const e of edges)
      if ((e.y0 <= y && e.y1 > y) || (e.y1 <= y && e.y0 > y))
        hits.push([e.x0 + ((y - e.y0) * (e.x1 - e.x0)) / (e.y1 - e.y0), e.y1 > e.y0 ? 1 : -1]);
    if (!hits.length) continue;
    hits.sort((a, b) => a[0] - b[0]);
    const row = Math.floor(s / SUB);
    let cover = rows.get(row);
    if (!cover) rows.set(row, (cover = new Float32Array(W)));
    let winding = 0;
    for (let i = 0; i < hits.length - 1; i++) {
      winding += hits[i]![1];
      if (!winding) continue;
      const from = Math.max(0, hits[i]![0]);
      const to = Math.min(W, hits[i + 1]![0]);
      for (let x = Math.floor(from); x < to; x++)
        cover[x]! += (Math.min(to, x + 1) - Math.max(from, x)) / SUB;
    }
  }
  for (const [row, cover] of rows)
    for (let x = 0; x < W; x++)
      if (cover[x]! > 0.03)
        pixels[row * W + x] = ramp * SHADES + Math.min(SHADES - 1, Math.round(cover[x]! * (SHADES - 1)));
}

const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  out.set(new TextEncoder().encode(type), 4);
  out.set(data, 8);
  let crc = 0xffffffff;
  for (let i = 4; i < 8 + data.length; i++) crc = crcTable[(crc ^ out[i]!) & 255]! ^ (crc >>> 8);
  view.setUint32(8 + data.length, (crc ^ 0xffffffff) >>> 0);
  return out;
}

async function png(pixels: Uint8Array, palette: Rgb[]): Promise<Uint8Array> {
  const raw = new Uint8Array(H * (W + 1));
  for (let y = 0; y < H; y++) raw.set(pixels.subarray(y * W, (y + 1) * W), y * (W + 1) + 1);
  const packed = new Uint8Array(
    await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()
  );
  const head = new Uint8Array(13);
  const view = new DataView(head.buffer);
  view.setUint32(0, W);
  view.setUint32(4, H);
  head.set([8, 3, 0, 0, 0], 8);
  const parts = [
    Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
    chunk('IHDR', head),
    chunk('PLTE', Uint8Array.from(palette.flat())),
    chunk('IDAT', packed),
    chunk('IEND', new Uint8Array())
  ];
  return new Uint8Array(await new Blob(parts as BlobPart[]).arrayBuffer());
}

function breakLines(text: string, size: number, width: number) {
  const lines: string[] = [''];
  for (const word of text.split(' ')) {
    const next = `${lines.at(-1)} ${word}`.trim();
    if (widthOf(next, size) > width && lines.at(-1)) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  return lines;
}

export function sharePicture(input: { title: string; company: string; line: string; closed: boolean }) {
  const { colors } = config;
  const ground = rgb(input.closed ? colors.ink : colors.green);
  const inks: Rgb[] = [rgb(colors.wall), rgb('#b9cfc3'), rgb(colors.red)];
  const palette = inks.flatMap((ink) =>
    Array.from({ length: SHADES }, (_, i) =>
      ground.map((g, c) => Math.round(g + ((ink[c]! - g) * i) / (SHADES - 1))) as Rgb
    )
  );
  const pixels = new Uint8Array(W * H);
  const margin = 72;
  let size = 250;
  let lines = breakLines(input.title, size, W - 2 * margin);
  while ((lines.length * size * 0.98 > 360 || lines.some((l) => widthOf(l, size) > W - 2 * margin)) && size > 60) {
    size -= 6;
    lines = breakLines(input.title, size, W - 2 * margin);
  }
  fill(pixels, outline(input.company, margin, 122, 62), 1);
  lines.forEach((line, i) =>
    fill(pixels, outline(line, margin, 535 - size * 0.24 - (lines.length - 1 - i) * size * 0.98, size), 0)
  );
  let small = 46;
  while (widthOf(input.line, small) > W - 2 * margin && small > 20) small -= 2;
  fill(pixels, outline(input.line, margin, 580, small), 1);
  // A strip of red paper that hangs over the edge, like on the board.
  for (let y = 78; y < 120; y++)
    for (let x = W - 150; x < W; x++) pixels[y * W + x] = 2 * SHADES + SHADES - 1;
  return png(pixels, palette);
}
