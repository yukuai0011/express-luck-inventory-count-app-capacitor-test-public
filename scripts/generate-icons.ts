import { PNG } from 'pngjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const SKY = { r: 14, g: 165, b: 233 };
const WHITE = { r: 255, g: 255, b: 255 };

function fill(png: PNG, color: { r: number; g: number; b: number }, x0 = 0, y0 = 0, w?: number, h?: number) {
  const W = png.width, H = png.height;
  const x1 = w ? x0 + w : W;
  const y1 = h ? y0 + h : H;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const idx = (W * y + x) << 2;
      png.data[idx] = color.r;
      png.data[idx + 1] = color.g;
      png.data[idx + 2] = color.b;
      png.data[idx + 3] = 255;
    }
  }
}

function drawLetterI(png: PNG, color: { r: number; g: number; b: number }) {
  const W = png.width, H = png.height;
  const cx = Math.floor(W / 2);
  const barH = Math.max(2, Math.floor(H * 0.08));
  const barW = Math.floor(W * 0.4);
  const stemW = Math.max(2, Math.floor(W * 0.12));
  fill(png, color, cx - Math.floor(barW / 2), Math.floor(H * 0.28), barW, barH);
  fill(png, color, cx - Math.floor(stemW / 2), Math.floor(H * 0.28), stemW, Math.floor(H * 0.44));
  fill(png, color, cx - Math.floor(barW / 2), Math.floor(H * 0.72 - barH), barW, barH);
}

function makeIcon(size: number, maskable = false) {
  const png = new PNG({ width: size, height: size });
  fill(png, SKY);
  if (maskable) {
    const pad = Math.floor(size * 0.1);
    const innerSize = size - pad * 2;
    fill(png, WHITE, pad, pad, innerSize, innerSize);
    drawLetterI(png, SKY);
  } else {
    drawLetterI(png, WHITE);
  }
  return PNG.sync.write(png);
}

function writeIcon(path: string, buf: Buffer) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, buf);
}

const publicDir = resolve(process.cwd(), 'public');

writeIcon(resolve(publicDir, 'pwa-192.png'), makeIcon(192));
writeIcon(resolve(publicDir, 'pwa-512.png'), makeIcon(512));
writeIcon(resolve(publicDir, 'pwa-512-maskable.png'), makeIcon(512, true));

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="12" fill="#0ea5e9"/>
  <rect x="20" y="16" width="24" height="6" fill="#fff"/>
  <rect x="29" y="16" width="6" height="32" fill="#fff"/>
  <rect x="20" y="42" width="24" height="6" fill="#fff"/>
</svg>
`;
writeFileSync(resolve(publicDir, 'favicon.svg'), favicon, 'utf8');

console.log('Generated: pwa-192.png, pwa-512.png, pwa-512-maskable.png, favicon.svg');
