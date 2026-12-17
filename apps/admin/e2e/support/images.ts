import { crc32, deflateSync } from 'node:zlib';

// Images made in code for the E2E of the image field (PCAR-84): no binary fixture in the repository, and each file is
// exactly what its test needs. The PNGs follow the PNG specification: the 8-byte signature, then chunks of a 4-byte
// length, a 4-byte type, the data and a CRC-32 of the type and the data.

/** A file as Playwright hands it to a file chooser. */
export interface FilePayload {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const BIT_DEPTH = 8;
const COLOR_TYPE_RGB = 2;
const BYTES_PER_PIXEL = 3;
const FILTER_NONE = 0;

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function header(width: number, height: number): Buffer {
  const data = Buffer.alloc(13);
  data.writeUInt32BE(width, 0);
  data.writeUInt32BE(height, 4);
  data.writeUInt8(BIT_DEPTH, 8);
  data.writeUInt8(COLOR_TYPE_RGB, 9);
  // Compression, filter and interlace methods: 0, the only ones of the specification, no interlace.
  return chunk('IHDR', data);
}

/** The deflated rows of an image of one colour, each row a filter byte then its pixels. */
function pixels(width: number, height: number, rgb: readonly [number, number, number]): Buffer {
  const row = Buffer.alloc(1 + width * BYTES_PER_PIXEL);
  row.writeUInt8(FILTER_NONE, 0);
  for (let x = 0; x < width; x += 1) row.set(rgb, 1 + x * BYTES_PER_PIXEL);
  const rows = Buffer.concat(Array.from({ length: height }, () => row));
  return deflateSync(rows);
}

function png(width: number, height: number, idat: Buffer): Buffer {
  return Buffer.concat([
    SIGNATURE,
    header(width, height),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** A valid PNG of one colour, which the api accepts. */
export function photoPng(name = 'photo.png', width = 480, height = 320): FilePayload {
  return {
    name,
    mimeType: 'image/png',
    buffer: png(width, height, pixels(width, height, [0, 96, 216])),
  };
}

/**
 * A valid PNG 10,001 px wide: above the 10,000 px of a long side, which the api reads from the header before it decodes
 * anything, and refuses with 400 IMAGE_DIMENSIONS_TOO_LARGE. A few hundred bytes once deflated, so the field sends it.
 */
export function tooWidePng(): FilePayload {
  const width = 10_001;
  return {
    name: 'panorama.png',
    mimeType: 'image/png',
    buffer: png(width, 1, pixels(width, 1, [200, 200, 200])),
  };
}

/** A PNG whose image data is no deflate stream: the api reads its header, cannot decode it, and answers IMAGE_UNREADABLE. */
export function damagedPng(): FilePayload {
  return {
    name: 'damaged.png',
    mimeType: 'image/png',
    buffer: png(64, 48, Buffer.from('this is not the deflate stream of an image', 'ascii')),
  };
}

/** The first bytes of a lossy WebP: RIFF, its length, WEBP, then a VP8 chunk. The field refuses it before sending it. */
export function webp(): FilePayload {
  const buffer = Buffer.concat([
    Buffer.from('RIFF', 'ascii'),
    Buffer.from([0x1a, 0x00, 0x00, 0x00]),
    Buffer.from('WEBPVP8 ', 'ascii'),
    Buffer.alloc(18),
  ]);
  return { name: 'beach.webp', mimeType: 'image/webp', buffer };
}
