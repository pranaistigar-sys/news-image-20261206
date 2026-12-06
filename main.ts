// news-image-20261206 entrypoint.
//
// Copies the rendered one-day news image (entry.png, next to this file) to the
// entry output location, after checking the image is a whole, valid PNG of the
// size the competition requires. Node 22, standard library only, no network.
//
// Run it the way the kit documents it:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Without MAKEFUN_OUTPUT_DIR it writes to /output/entry.png. The program runs
// twice in grading and both runs must write the same bytes, so the copy is
// verified byte for byte after it is written.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const IMAGE_NAME = "entry.png";
const EXPECTED_WIDTH = 1024;
const EXPECTED_HEIGHT = 1024;
const MAX_BYTES = 1048576; // 1 MiB, the competition's cap
const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function sha256Hex(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

// CRC-32 (IEEE 802.3) over a buffer. PNG stores a CRC after every chunk, so
// the table below lets us check each chunk instead of trusting the file.
const CRC_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// ---------------------------------------------------------------------------
// PNG validation
// ---------------------------------------------------------------------------

interface PngInfo {
  width: number;
  height: number;
  chunkCount: number;
}

function readUint32BE(bytes: Buffer, offset: number): number {
  return bytes.readUInt32BE(offset);
}

function validatePng(bytes: Buffer): PngInfo {
  if (bytes.length < 8 || !bytes.subarray(0, 8).equals(PNG_SIGNATURE)) {
    fail("entry.png does not start with the PNG signature");
  }
  if (bytes.length < 8 + 25) {
    fail("entry.png is too short to hold a PNG header");
  }

  // The first chunk must be IHDR: length 13, type "IHDR", then width, height.
  const firstLength = readUint32BE(bytes, 8);
  const firstType = bytes.subarray(12, 16).toString("ascii");
  if (firstLength !== 13 || firstType !== "IHDR") {
    fail(`entry.png first chunk is ${firstType} (${firstLength} bytes), expected IHDR (13 bytes)`);
  }
  const width = readUint32BE(bytes, 16);
  const height = readUint32BE(bytes, 20);
  if (width !== EXPECTED_WIDTH || height !== EXPECTED_HEIGHT) {
    fail(
      `entry.png is ${width}x${height}, expected ${EXPECTED_WIDTH}x${EXPECTED_HEIGHT}`,
    );
  }
  const bitDepth = bytes[24];
  const colorType = bytes[25];
  if (bitDepth !== 8) {
    fail(`entry.png bit depth is ${bitDepth}, expected 8`);
  }
  if (colorType !== 2 && colorType !== 6) {
    fail(`entry.png color type is ${colorType}, expected 2 (RGB) or 6 (RGBA)`);
  }

  // Walk every chunk, checking its CRC, until the IEND terminator. A file
  // that stops early or carries a corrupt chunk is not a whole image.
  let offset = 8;
  let chunkCount = 0;
  let sawIend = false;
  while (offset + 8 <= bytes.length) {
    const length = readUint32BE(bytes, offset);
    const type = bytes.subarray(offset + 4, offset + 8).toString("ascii");
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    const crcEnd = dataEnd + 4;
    if (crcEnd > bytes.length) {
      fail(`entry.png chunk ${type} at offset ${offset} runs past the end of the file`);
    }
    const storedCrc = readUint32BE(bytes, dataEnd);
    const actualCrc = crc32(bytes.subarray(offset + 4, dataEnd));
    if (storedCrc !== actualCrc) {
      fail(
        `entry.png chunk ${type} at offset ${offset} has a bad CRC ` +
          `(stored ${storedCrc.toString(16)}, computed ${actualCrc.toString(16)})`,
      );
    }
    chunkCount += 1;
    offset = crcEnd;
    if (type === "IEND") {
      sawIend = true;
      break;
    }
  }
  if (!sawIend) {
    fail("entry.png has no IEND terminator: the image is truncated");
  }
  if (offset !== bytes.length) {
    fail(`entry.png has ${bytes.length - offset} trailing bytes after IEND`);
  }
  return { width, height, chunkCount };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main(): void {
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  const sourcePath = join(scriptDir, IMAGE_NAME);

  if (!existsSync(sourcePath)) {
    fail(`cannot find ${IMAGE_NAME} next to main.ts (${sourcePath})`);
  }
  const bytes = readFileSync(sourcePath);
  if (bytes.length === 0) {
    fail("entry.png is empty");
  }
  if (bytes.length > MAX_BYTES) {
    fail(`entry.png is ${bytes.length} bytes, over the ${MAX_BYTES} byte cap`);
  }

  const info = validatePng(bytes);

  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  const destPath = resolve(join(outDir, IMAGE_NAME));

  // If the output directory is the repository itself, the source and the
  // destination are one file: there is nothing to copy, so verify the image
  // in place instead of writing it over itself.
  const sameFile = resolve(sourcePath) === destPath;
  if (!sameFile) {
    mkdirSync(outDir, { recursive: true });
    writeFileSync(destPath, bytes);
  }

  // Read the copy back and prove it is the same image, byte for byte: the
  // grader runs this program twice and both runs must write identical bytes.
  const written = readFileSync(destPath);
  if (!written.equals(bytes)) {
    fail(`${destPath} differs from ${sourcePath} after copying`);
  }

  console.log(
    `${sameFile ? "verified in place" : "wrote"} ${destPath}: ` +
      `${info.width}x${info.height} PNG, ` +
      `${info.chunkCount} chunks, ${bytes.length} bytes, ` +
      `sha256 ${sha256Hex(bytes)}`,
  );
}

main();
