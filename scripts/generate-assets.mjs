import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const root = process.cwd();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function writePng(filePath, width, height, pixelFn) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0; // no filter
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = pixelFn(x, y, width, height);
      const idx = rowStart + 1 + x * 4;
      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 9 });
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);

  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, png);
  console.log(`Generated ${path.relative(root, filePath)} (${width}x${height})`);
}

function clamp(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

// Repo icon (256x256) with rounded gradient badge and subtle geometric mark
writePng(path.join(root, 'CydiaIcon.png'), 256, 256, (x, y, w, h) => {
  const nx = x / w;
  const ny = y / h;
  const dx = x - w / 2;
  const dy = y - h / 2;
  const dist = Math.hypot(dx, dy);

  // Smooth teal-to-indigo gradient
  let r = 20 + nx * 36 + ny * 22;
  let g = 148 + (1 - ny) * 48 - nx * 28;
  let b = 178 + nx * 56;

  // Soft outer ring glow
  if (dist > 64 && dist < 82) {
    const glow = 1 - Math.abs(dist - 73) / 9;
    r += glow * 70;
    g += glow * 85;
    b += glow * 85;
  }

  // Minimal center diamond
  const manhattan = Math.abs(dx) + Math.abs(dy);
  if (manhattan < 42) {
    const edge = Math.min(1, (42 - manhattan) / 4);
    r = r * (1 - edge) + 255 * edge;
    g = g * (1 - edge) + 255 * edge;
    b = b * (1 - edge) + 255 * edge;
  }

  return [clamp(r), clamp(g), clamp(b), 255];
});

// Featured banner (526x296)
writePng(path.join(root, 'assets', 'banners', 'featured-welcome.png'), 526, 296, (x, y, w, h) => {
  const nx = x / w;
  const ny = y / h;
  let r = 13 + nx * 26;
  let g = 28 + ny * 46 + nx * 38;
  let b = 56 + nx * 110 + (1 - ny) * 32;

  // Subtle decorative glow orbs
  const d1 = Math.hypot(x - w * 0.82, y - h * 0.28);
  if (d1 < 180) {
    const glow = Math.pow(1 - d1 / 180, 2);
    r += glow * 28;
    g += glow * 135;
    b += glow * 145;
  }

  const d2 = Math.hypot(x - w * 0.18, y - h * 0.78);
  if (d2 < 160) {
    const glow = Math.pow(1 - d2 / 160, 2);
    r += glow * 78;
    g += glow * 52;
    b += glow * 140;
  }

  return [clamp(r), clamp(g), clamp(b), 255];
});
