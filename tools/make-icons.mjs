// Renders icons/icon{16,32,48,128}.png from one SVG. Needs the dev dependency "sharp".
import { mkdirSync } from 'node:fs';

let sharp;
try {
  sharp = (await import('sharp')).default;
} catch {
  console.error('Missing "sharp". Run: npm install --save-dev sharp');
  process.exit(1);
}

// A cobalt "pass" with a perforated stub and a K made of strokes; a yellow highlighter tab.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <rect x="6" y="14" width="116" height="100" rx="18" fill="#2448C8"/>
  <path d="M40 22 V106" stroke="#fff" stroke-width="5" stroke-dasharray="7 7" stroke-linecap="round" opacity=".55"/>
  <path d="M62 34 V94 M62 66 L92 34 M70 58 L94 94" stroke="#fff" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <rect x="12" y="40" width="16" height="48" rx="5" fill="#FFE27A"/>
</svg>`;

mkdirSync(new URL('../icons/', import.meta.url), { recursive: true });
for (const size of [16, 32, 48, 128]) {
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(new URL(`../icons/icon${size}.png`, import.meta.url).pathname);
  console.log(`icons/icon${size}.png`);
}
