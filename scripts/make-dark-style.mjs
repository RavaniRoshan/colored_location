#!/usr/bin/env node
/**
 * Generate public/dark-style.json from OpenFreeMap's Liberty style by
 * remapping paint colors into a dark palette (same keyless vector source,
 * glyphs and sprite). OpenFreeMap's own Dark style is near-black/incomplete
 * (verified); CARTO keyless endpoints now watermark/redirect. Re-run anytime:
 *   node scripts/make-dark-style.mjs
 */
import { writeFileSync } from 'node:fs';

const SRC = 'https://tiles.openfreemap.org/styles/liberty';
const style = await (await fetch(SRC)).json();

function parseColor(c) {
  if (typeof c !== 'string') return null;
  const hex = c.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
  }
  const rgb = c.match(/^rgba?\(([^)]+)\)$/);
  if (rgb) {
    const [r, g, b, a = 1] = rgb[1].split(',').map((s) => parseFloat(s));
    return { r, g, b, a };
  }
  return null;
}

function toHsl({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0));
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return { h, s, l };
}

function fromHsl({ h, s, l }, a) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
  const R = Math.round((r + m) * 255), G = Math.round((g + m) * 255), B = Math.round((b + m) * 255);
  return a < 1 ? `rgba(${R},${G},${B},${a})` : `rgb(${R},${G},${B})`;
}

function remap(layerId, prop, color) {
  const parsed = parseColor(color);
  if (!parsed) return color; // expressions / named colors: leave untouched
  const id = layerId.toLowerCase();
  if (prop === 'background-color') return 'rgb(17,20,24)';
  if (prop === 'text-color') return 'rgb(223,232,240)';
  if (prop === 'text-halo-color') return 'rgb(17,20,24)';
  if (id.includes('water')) return fromHsl({ h: 207, s: 0.55, l: 0.16 }, parsed.a);
  const hsl = toHsl(parsed);
  if (prop === 'line-color') {
    // Roads: mid-lightness greys, keep a hint of original hue (motorways stay warm).
    return fromHsl({ h: hsl.h, s: Math.min(hsl.s, 0.35), l: 0.38 }, parsed.a);
  }
  if (prop === 'fill-color' || prop === 'fill-outline-color') {
    // Landuse/buildings: compress into a dark band so roads read above them.
    const l = 0.13 + 0.13 * hsl.l;
    return fromHsl({ h: hsl.h, s: Math.min(hsl.s, 0.5), l }, parsed.a);
  }
  // Generic: invert lightness, compressed range.
  return fromHsl({ h: hsl.h, s: hsl.s * 0.8, l: 0.12 + 0.65 * (1 - hsl.l) }, parsed.a);
}

for (const layer of style.layers ?? []) {
  const paint = layer.paint ?? {};
  const id = (layer.id ?? '').toLowerCase();
  // Fill layers in Liberty often use expression colors (interpolate on zoom/
  // class) that plain-color remapping cannot touch — overwrite with fixed
  // dark tones by feature keyword so land does not render near-white.
  if (layer.type === 'fill') {
    if (id.includes('water')) paint['fill-color'] = 'rgb(13,43,69)';
    else if (/park|forest|grass|wood|vegetation|pitch/.test(id)) paint['fill-color'] = 'rgb(20,38,28)';
    else if (id.includes('building')) paint['fill-color'] = 'rgb(35,42,51)';
    else paint['fill-color'] = 'rgb(23,29,36)';
    if ('fill-outline-color' in paint) paint['fill-outline-color'] = 'rgb(23,29,36)';
  }
  if (layer.type === 'line' && id.includes('water')) paint['line-color'] = 'rgb(28,75,115)';
  for (const [k, v] of Object.entries(paint)) {
    if (k.endsWith('-color') || k === 'background-color') paint[k] = remap(layer.id ?? '', k, v);
  }
  // Re-assert fixed fills after generic remap (remap would shift them).
  if (layer.type === 'fill') {
    if (id.includes('water')) paint['fill-color'] = 'rgb(13,43,69)';
    else if (/park|forest|grass|wood|vegetation|pitch/.test(id)) paint['fill-color'] = 'rgb(20,38,28)';
    else if (id.includes('building')) paint['fill-color'] = 'rgb(35,42,51)';
    else paint['fill-color'] = 'rgb(23,29,36)';
  }
}
style.name = 'colored_location dark (from OpenFreeMap Liberty, remapped)';

writeFileSync('public/dark-style.json', JSON.stringify(style, null, 1) + '\n');
console.log(`wrote public/dark-style.json from ${SRC}: ${style.layers?.length} layers`);
