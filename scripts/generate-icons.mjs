#!/usr/bin/env node
/**
 * Gera os ícones do PWA/APK sem dependências externas (PNG + ICO).
 * Uso: npm run icons
 */
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const publicDir = resolve(__dirname, "../public");
const iconsDir = resolve(publicDir, "icons");
mkdirSync(iconsDir, { recursive: true });

// ---------------------------------------------------------------- raster

function createCanvas(size) {
  return Buffer.alloc(size * size * 4, 0);
}

function blendPixel(buffer, size, x, y, [r, g, b, a = 255]) {
  if (x < 0 || y < 0 || x >= size || y >= size) return;
  const index = (y * size + x) * 4;
  const dstA = buffer[index + 3] / 255;
  const srcA = a / 255;
  const outA = srcA + dstA * (1 - srcA);
  if (outA <= 0) return;
  buffer[index] = Math.round((r * srcA + buffer[index] * dstA * (1 - srcA)) / outA);
  buffer[index + 1] = Math.round((g * srcA + buffer[index + 1] * dstA * (1 - srcA)) / outA);
  buffer[index + 2] = Math.round((b * srcA + buffer[index + 2] * dstA * (1 - srcA)) / outA);
  buffer[index + 3] = Math.round(outA * 255);
}

function roundedRect(buffer, size, x0, y0, w, h, radius, color) {
  const r = Math.min(radius, w / 2, h / 2);
  for (let y = Math.floor(y0); y < Math.ceil(y0 + h); y += 1) {
    for (let x = Math.floor(x0); x < Math.ceil(x0 + w); x += 1) {
      const dx = Math.max(x0 + r - x, 0, x - (x0 + w - r - 1));
      const dy = Math.max(y0 + r - y, 0, y - (y0 + h - r - 1));
      if (dx * dx + dy * dy <= r * r) blendPixel(buffer, size, x, y, color);
    }
  }
}

function circle(buffer, size, cx, cy, radius, color) {
  for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y += 1) {
    for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x += 1) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= radius * radius) blendPixel(buffer, size, x, y, color);
    }
  }
}

function radialGlow(buffer, size, cx, cy, radius, color) {
  for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y += 1) {
    for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x += 1) {
      const distance = Math.hypot(x - cx, y - cy);
      if (distance > radius) continue;
      const alpha = Math.round(color[3] * (1 - distance / radius));
      blendPixel(buffer, size, x, y, [color[0], color[1], color[2], alpha]);
    }
  }
}

function drawIcon(size, { maskable = false } = {}) {
  const canvas = createCanvas(size);
  const bg = [11, 17, 26, 255];
  const radius = maskable ? 0 : size * 0.22;
  roundedRect(canvas, size, 0, 0, size, size, radius, bg);

  radialGlow(canvas, size, size * 0.78, size * 0.18, size * 0.55, [52, 211, 153, 42]);
  radialGlow(canvas, size, size * 0.12, size * 0.92, size * 0.5, [167, 139, 250, 26]);

  const scale = maskable ? 0.8 : 1;
  const offset = (size - size * scale) / 2;
  const s = size * scale;
  const barWidth = s * 0.105;
  const gap = s * 0.075;
  const baseY = offset + s * 0.73;
  const startX = offset + s * 0.255;
  const heights = [0.2, 0.32, 0.46];
  const colors = [
    [52, 211, 153, 255],
    [16, 185, 129, 255],
    [5, 150, 105, 255],
  ];

  heights.forEach((heightRatio, index) => {
    const height = s * heightRatio;
    roundedRect(
      canvas,
      size,
      startX + index * (barWidth + gap),
      baseY - height,
      barWidth,
      height,
      barWidth * 0.42,
      colors[index],
    );
  });

  // "moeda" dourada no topo direito
  circle(canvas, size, offset + s * 0.735, offset + s * 0.285, s * 0.062, [251, 191, 36, 255]);
  circle(canvas, size, offset + s * 0.735, offset + s * 0.285, s * 0.03, [11, 17, 26, 255]);

  return canvas;
}

// ---------------------------------------------------------------- PNG

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(canvas, size) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y += 1) {
    raw[y * (stride + 1)] = 0;
    canvas.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function encodeIco(png) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  const entry = Buffer.alloc(16);
  entry[0] = 32;
  entry[1] = 32;
  entry[2] = 0;
  entry[3] = 0;
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(png.length, 8);
  entry.writeUInt32LE(22, 12);
  return Buffer.concat([header, entry, png]);
}

// ---------------------------------------------------------------- executar

const targets = [
  { file: "icons/icon-192.png", size: 192, options: {} },
  { file: "icons/icon-512.png", size: 512, options: {} },
  { file: "icons/maskable-512.png", size: 512, options: { maskable: true } },
  { file: "apple-icon.png", size: 180, options: {} },
];

for (const target of targets) {
  const canvas = drawIcon(target.size, target.options);
  const png = encodePng(canvas, target.size);
  const output = resolve(publicDir, target.file);
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, png);
  console.log(`✅ ${target.file} (${target.size}x${target.size}, ${(png.length / 1024).toFixed(1)} KB)`);
}

const faviconPng = encodePng(drawIcon(32), 32);
writeFileSync(resolve(publicDir, "favicon.ico"), encodeIco(faviconPng));
console.log("✅ favicon.ico");

// SVG oficial (usado no metadata e como fallback)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512" role="img" aria-label="Finanças Inteligentes">
  <defs>
    <radialGradient id="glow" cx="78%" cy="18%" r="60%">
      <stop offset="0" stop-color="#34d399" stop-opacity=".22"/>
      <stop offset="1" stop-color="#34d399" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="#0b111a"/>
  <rect width="512" height="512" rx="112" fill="url(#glow)"/>
  <rect x="131" y="271" width="54" height="103" rx="23" fill="#34d399"/>
  <rect x="223" y="209" width="54" height="165" rx="23" fill="#10b981"/>
  <rect x="315" y="133" width="54" height="241" rx="23" fill="#059669"/>
  <circle cx="376" cy="146" r="32" fill="#fbbf24"/>
  <circle cx="376" cy="146" r="15" fill="#0b111a"/>
</svg>`;
writeFileSync(resolve(publicDir, "icon.svg"), svg);
console.log("✅ icon.svg");
