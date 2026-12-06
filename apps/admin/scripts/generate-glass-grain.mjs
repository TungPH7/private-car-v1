// Writes src/assets/textures/glass-grain.png, the grain of the glass surfaces of the admin (PCAR-10): a 128 × 128 PNG
// of faint white and black specks on transparency, which tokens.css lays over the glass colour with the soft-light
// blend mode. It is made here from a seeded noise, so the file is the same on every run and owes nothing to the grain
// texture of cirrel, which the SPEC forbids copying.
// Usage, from apps/admin: node scripts/generate-glass-grain.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';

const SIZE = 128;
const SEED = 0x1a2b3c4d;
// The strongest speck: about 13 % opacity. Soft-light halves what shows, so the grain stays a texture, not a pattern.
const MAX_ALPHA = 32;
// Eight opacity steps of white (indices 0–7, the first fully transparent) and eight of black (indices 8–15): a
// palette of 16 colours fits 4 bits per pixel.
const LEVELS = 8;
const OUTPUT = new URL('../src/assets/textures/glass-grain.png', import.meta.url);

// mulberry32, a small seeded generator: the same seed gives the same file.
function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

const alphaOf = (level) => Math.round((level / (LEVELS - 1)) * MAX_ALPHA);
const palette = Buffer.alloc(LEVELS * 2 * 3);
const alphas = Buffer.alloc(LEVELS * 2);
for (let level = 0; level < LEVELS; level++) {
  palette.fill(0xff, level * 3, level * 3 + 3);
  alphas[level] = alphaOf(level);
  // Black (zero in the palette buffer) starts one step up: index 8 is the faintest black, as index 1 is the faintest
  // white. The last index is never used.
  alphas[LEVELS + level] = alphaOf(Math.min(level + 1, LEVELS - 1));
}

// Each pixel: a roughly normal value in [-1, 1] (the mean of three uniforms), white above zero, black below, its
// opacity step the size of the value.
const next = random(SEED);
const rowBytes = SIZE / 2;
const raw = Buffer.alloc((rowBytes + 1) * SIZE);
for (let y = 0; y < SIZE; y++) {
  const row = y * (rowBytes + 1);
  raw[row] = 0; // filter type None
  for (let x = 0; x < SIZE; x++) {
    const value = (next() + next() + next()) / 1.5 - 1;
    const level = Math.min(LEVELS - 1, Math.round(Math.abs(value) * (LEVELS - 1)));
    const index = value >= 0 || level === 0 ? level : LEVELS + level - 1;
    const byte = row + 1 + (x >> 1);
    raw[byte] |= x % 2 === 0 ? index << 4 : index;
  }
}

const header = Buffer.alloc(13);
header.writeUInt32BE(SIZE, 0);
header.writeUInt32BE(SIZE, 4);
header[8] = 4; // bit depth
header[9] = 3; // colour type: indexed
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', header),
  chunk('PLTE', palette),
  chunk('tRNS', alphas),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);
writeFileSync(OUTPUT, png);
console.log(`Wrote ${fileURLToPath(OUTPUT)} (${png.length} bytes)`);
