// Generates the Windows installer icon (build/icon.ico) and a PNG (build/icon.png)
// from build/icon.svg. Run via `npm run icons`. Requires `sharp` and `png-to-ico`
// (devDependencies). No network access needed.

import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const svgPath = path.join(root, 'build', 'icon.svg');
const pngPath = path.join(root, 'build', 'icon.png');
const icoPath = path.join(root, 'build', 'icon.ico');

const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];

async function main() {
  const svg = await readFile(svgPath);

  // Master PNG used by electron-builder for Linux/macOS and as a fallback.
  await sharp(svg, { density: 384 }).resize(512, 512).png().toFile(pngPath);
  console.log('✓ build/icon.png (512×512)');

  // Multi-resolution Windows .ico.
  const pngBuffers = await Promise.all(
    ICO_SIZES.map((size) =>
      sharp(svg, { density: 384 }).resize(size, size).png().toBuffer(),
    ),
  );
  const ico = await pngToIco(pngBuffers);
  await writeFile(icoPath, ico);
  console.log(`✓ build/icon.ico (${ICO_SIZES.join(', ')})`);
}

main().catch((err) => {
  console.error('Icon generation failed:', err);
  process.exit(1);
});
