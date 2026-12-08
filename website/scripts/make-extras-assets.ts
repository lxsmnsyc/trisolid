/**
 * One-off script that writes the two small files the extras visual loads: `src/assets/sky.hdr`
 * for `Environment` and `src/assets/grid.png` for `useTexture`. Both are generated from a few
 * numbers, so they have no license to track. Run it with `node scripts/make-extras-assets.ts`.
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { crc32, deflateSync } from 'node:zlib';

const ASSETS = path.join(import.meta.dirname, '../src/assets');

type Color = [number, number, number];

/** Packs a linear color into the four bytes of the Radiance RGBE format. */
function packRgbe(color: Color): [number, number, number, number] {
  const peak = Math.max(...color);
  if (peak < 1e-32) {
    return [0, 0, 0, 0];
  }
  const exponent = Math.ceil(Math.log2(peak));
  const scale = 256 / 2 ** exponent;
  return [
    Math.floor(color[0] * scale),
    Math.floor(color[1] * scale),
    Math.floor(color[2] * scale),
    exponent + 128,
  ];
}

function mix(from: Color, to: Color, amount: number): Color {
  return [
    from[0] + (to[0] - from[0]) * amount,
    from[1] + (to[1] - from[1]) * amount,
    from[2] + (to[2] - from[2]) * amount,
  ];
}

const WIDTH = 64;
const HEIGHT = 32;
const SKY: Color = [0.2, 0.4, 1];
const HORIZON: Color = [0.95, 0.88, 0.8];
const GROUND: Color = [0.12, 0.12, 0.15];
/** The sun's direction on the equirectangular map, as fractions of its width and height. */
const SUN = { x: 0.3, y: 0.3, radius: 0.05, power: 14 };

/** A sky with a horizon glow and one sun, as an equirectangular map. */
function createSky(): Buffer {
  const header = `#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${HEIGHT} +X ${WIDTH}\n`;
  const pixels = Buffer.alloc(WIDTH * HEIGHT * 4);
  for (let row = 0; row < HEIGHT; row += 1) {
    for (let column = 0; column < WIDTH; column += 1) {
      const v = (row + 0.5) / HEIGHT;
      const u = (column + 0.5) / WIDTH;

      // Blue at the top, a warm horizon in the middle and a dark ground below.
      let color =
        v < 0.5 ? mix(SKY, HORIZON, v * 2) : mix(HORIZON, GROUND, Math.min(1, (v - 0.5) * 3));

      // The sun is the one bright spot that the block's clearcoat reflects.
      const distance = Math.hypot(u - SUN.x, (v - SUN.y) * 2);
      if (distance < SUN.radius) {
        color = [SUN.power, SUN.power * 0.92, SUN.power * 0.8];
      }

      // A first pixel starting with 2, 2 would read as run-length encoded.
      const [r, g, b, e] = packRgbe(color);
      pixels.set([r === 2 && g === 2 ? 3 : r, g, b, e], (row * WIDTH + column) * 4);
    }
  }
  return Buffer.concat([Buffer.from(header, 'latin1'), pixels]);
}

function createChunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.byteLength);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
}

const SIZE = 128;
const CELL = 16;
const LIGHT = [0x76, 0xb3, 0xe1];
const DARK = [0x2c, 0x5a, 0xa0];

/** A checker of the logo's two blues, as an 8-bit RGB PNG. */
function createGrid(): Buffer {
  const rows: Buffer[] = [];
  for (let y = 0; y < SIZE; y += 1) {
    const row = Buffer.alloc(1 + SIZE * 3);
    for (let x = 0; x < SIZE; x += 1) {
      const dark = (Math.floor(x / CELL) + Math.floor(y / CELL)) % 2 === 0;
      row.set(dark ? DARK : LIGHT, 1 + x * 3);
    }
    rows.push(row);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(SIZE, 0);
  header.writeUInt32BE(SIZE, 4);
  // Bit depth 8, color type 2 (RGB), and the default compression, filter and interlace.
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    createChunk('IHDR', header),
    createChunk('IDAT', deflateSync(Buffer.concat(rows), { level: 9 })),
    createChunk('IEND', Buffer.alloc(0)),
  ]);
}

const sky = createSky();
const grid = createGrid();
await writeFile(path.join(ASSETS, 'sky.hdr'), sky);
await writeFile(path.join(ASSETS, 'grid.png'), grid);
process.stdout.write(`sky.hdr ${sky.byteLength} B, grid.png ${grid.byteLength} B\n`);
