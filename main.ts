// main.ts — news-image-20261206 (make.fun, program/v1)
//
// Copies the pre-rendered news image (entry.png, shipped next to this file)
// into the grader's output directory, then self-checks the competition gate
// before finishing: file size, image format, wholeness and pixel dimensions.
//
// Node 22, standard library only. No network, no dependencies, no input
// besides the image file shipped in this repository.

import { chmodSync, copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Gate limits from the competition rules.
const MAX_BYTES = 1_048_576; // 1 MiB
const MAX_SIDE = 1024; // px on either side

// Any gate violation is reported on stderr and exits non-zero.
function fail(reason: string): never {
  console.error(`gate: ${reason}`);
  process.exit(1);
}

// --- CRC-32 (IEEE 802.3), used to verify every PNG chunk's checksum. ---

const CRC_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (const byte of data) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// --- Image inspection -----------------------------------------------------

interface ImageInfo {
  kind: "png" | "jpeg";
  width: number;
  height: number;
}

// Reads width/height out of a PNG's IHDR chunk and walks every chunk,
// verifying each checksum, until the IEND chunk. Any gap means the file
// is not a whole PNG.
function inspectPng(data: Buffer): ImageInfo {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!data.subarray(0, 8).equals(signature)) fail("not a PNG or JPEG image");

  let offset = 8;
  let width = 0;
  let height = 0;
  let seenIhdr = false;
  let seenIend = false;

  while (offset + 8 <= data.length) {
    const length = data.readUInt32BE(offset);
    const type = data.subarray(offset + 4, offset + 8).toString("ascii");
    const chunkEnd = offset + 8 + length + 4; // header + payload + CRC
    if (chunkEnd > data.length) fail(`PNG chunk ${type} is truncated`);

    const storedCrc = data.readUInt32BE(offset + 8 + length);
    const actualCrc = crc32(data.subarray(offset + 4, offset + 8 + length));
    if (storedCrc !== actualCrc) fail(`PNG chunk ${type} has a bad checksum`);

    if (!seenIhdr) {
      if (type !== "IHDR") fail("PNG does not start with an IHDR chunk");
      if (length !== 13) fail("PNG IHDR chunk has the wrong length");
      width = data.readUInt32BE(offset + 8);
      height = data.readUInt32BE(offset + 12);
      seenIhdr = true;
    }
    if (type === "IEND") {
      if (length !== 0) fail("PNG IEND chunk carries data");
      if (chunkEnd !== data.length) fail("trailing bytes after PNG IEND chunk");
      seenIend = true;
      break;
    }
    offset = chunkEnd;
  }

  if (!seenIhdr) fail("PNG has no IHDR chunk");
  if (!seenIend) fail("PNG has no IEND chunk");
  return { kind: "png", width, height };
}

// Reads width/height out of a JPEG's frame header (the SOF marker) and
// walks the segment list until the EOI marker. Any gap means the file is
// not a whole JPEG.
function inspectJpeg(data: Buffer): ImageInfo {
  if (data[0] !== 0xff || data[1] !== 0xd8) fail("not a PNG or JPEG image");

  let offset = 2;
  let width = 0;
  let height = 0;
  let seenFrame = false;

  while (offset + 1 < data.length) {
    if (data[offset] !== 0xff) fail("JPEG marker does not start with 0xFF");
    let marker = data[offset + 1];
    // Padding 0xFF bytes before a marker are allowed; skip them.
    while (marker === 0xff) {
      offset++;
      marker = data[offset + 1];
    }
    offset += 2;

    if (marker === 0xd9) {
      // End of image: must be the very last bytes.
      if (offset !== data.length) fail("trailing bytes after JPEG end marker");
      if (!seenFrame) fail("JPEG has no frame header");
      return { kind: "jpeg", width, height };
    }
    // Standalone markers carry no length field.
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue;

    if (offset + 2 > data.length) fail("JPEG segment header is truncated");
    const segLength = data.readUInt16BE(offset);
    if (segLength < 2 || offset + segLength > data.length) {
      fail("JPEG segment is truncated");
    }

    // Start-of-frame markers (baseline, extended, progressive, lossless).
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2 || marker === 0xc3) {
      if (segLength < 7) fail("JPEG frame header is too short");
      height = data.readUInt16BE(offset + 3);
      width = data.readUInt16BE(offset + 5);
      seenFrame = true;
    }

    if (marker === 0xda) {
      // Start of scan: entropy-coded data follows, so scan for the end
      // marker instead of trusting segment lengths from here on.
      const end = data.indexOf(Buffer.from([0xff, 0xd9]), offset + segLength);
      if (end === -1) fail("JPEG has no end marker after the scan data");
      if (end + 2 !== data.length) fail("trailing bytes after JPEG end marker");
      if (!seenFrame) fail("JPEG has no frame header");
      return { kind: "jpeg", width, height };
    }

    offset += segLength;
  }

  fail("JPEG has no end marker");
}

// --- Entry point ----------------------------------------------------------

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "entry.png");

// The grader sets MAKEFUN_OUTPUT_DIR; /output is the documented default.
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const target = join(outDir, "entry.png");

mkdirSync(outDir, { recursive: true });
copyFileSync(source, target);
// The grader reads outputs as another user, so make the copy world-readable
// (this shell runs umask 027, which would otherwise leave it unreadable).
chmodSync(target, 0o644);

const bytes = readFileSync(target);
if (bytes.length > MAX_BYTES) {
  fail(`file is ${bytes.length} bytes, over the 1 MiB limit`);
}

const info =
  // Dispatch on the first byte: 0x89 is a PNG signature, 0xFF a JPEG SOI.
  // inspectPng/inspectJpeg each re-validate the full magic before trusting it.
  bytes[0] === 0x89 ? inspectPng(bytes) : inspectJpeg(bytes);
if (info.width < 1 || info.height < 1) {
  fail(`image has invalid dimensions ${info.width}x${info.height}`);
}
if (info.width > MAX_SIDE || info.height > MAX_SIDE) {
  fail(`image is ${info.width}x${info.height}, over the 1024x1024 limit`);
}

console.log(
  `ok: ${info.kind} ${info.width}x${info.height}, ${bytes.length} bytes -> ${target}`,
);
