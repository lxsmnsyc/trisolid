/**
 * One-off script that writes `public/favicon.svg` from the logo in
 * `src/lib/logo.ts`. The faces switch color with the browser's color scheme.
 * Run it again after the logo changes: `node scripts/favicon.ts`.
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  LOGO_FACES,
  LOGO_SIDES,
  LOGO_STYLE,
  LOGO_VIEWBOX,
  createLattice,
} from '../src/lib/logo.ts';

const OUTPUT = path.join(import.meta.dirname, '..', 'public', 'favicon.svg');

// The lattice is written once and reused through `<use>` in each side.
const parts: string[] = [
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${LOGO_VIEWBOX}" fill="none">`,
  `<style>.face{fill:${LOGO_STYLE.faceLight}}@media (prefers-color-scheme:dark){.face{fill:${LOGO_STYLE.faceDark}}}</style>`,
  `<defs><path id="w" d="${createLattice(LOGO_STYLE.wireSpacing)}" stroke="${LOGO_STYLE.side}" stroke-width="${LOGO_STYLE.wireWidth}"/>`,
];
for (const [index, side] of LOGO_SIDES.entries()) {
  parts.push(`<clipPath id="s${index}"><path d="${side}"/></clipPath>`);
}
parts.push('</defs>');
for (const [index, side] of LOGO_SIDES.entries()) {
  parts.push(
    `<path d="${side}" fill="${LOGO_STYLE.side}" fill-opacity="${LOGO_STYLE.sideFill}"/>`,
    `<use href="#w" clip-path="url(#s${index})"/>`,
    `<path d="${side}" stroke="${LOGO_STYLE.side}" stroke-width="${LOGO_STYLE.outline}" stroke-linejoin="round"/>`,
  );
}
for (const face of LOGO_FACES) {
  parts.push(`<path class="face" d="${face}"/>`);
}
parts.push('</svg>');

const svg = `${parts.join('')}\n`;
await writeFile(OUTPUT, svg);
process.stdout.write(`wrote ${path.relative(process.cwd(), OUTPUT)}: ${svg.length} bytes\n`);
