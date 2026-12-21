// Genera los PNG de la PWA a partir de public/icon.svg usando el Chromium preinstalado.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFileSync } from 'node:fs';

const svg = readFileSync(new URL('../public/icon.svg', import.meta.url), 'utf8');
const browser = await chromium.launch();
const page = await browser.newPage();
const make = async (size, file, maskable = false) => {
  await page.setViewportSize({ width: size, height: size });
  const inner = maskable ? svg.replace('rx="112"', 'rx="0"') : svg;
  const scale = maskable ? 0.8 : 1;
  await page.setContent(`<html><body style="margin:0;background:${maskable ? '#1b1b1f' : 'transparent'};display:grid;place-items:center;width:${size}px;height:${size}px">
    <div style="width:${size * scale}px;height:${size * scale}px">${inner.replace('<svg ', `<svg width="${size * scale}" height="${size * scale}" `)}</div></body></html>`);
  await page.screenshot({ path: new URL(`../public/${file}`, import.meta.url).pathname, omitBackground: !maskable });
};
await make(192, 'icon-192.png');
await make(512, 'icon-512.png');
await make(512, 'icon-maskable-512.png', true);
await make(180, 'apple-touch-icon.png', true);
await browser.close();
console.log('iconos generados');
