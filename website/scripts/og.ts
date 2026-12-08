/**
 * Renders `scripts/og.html` to `public/og.png`, the 1200 by 630 image that
 * link previews show. The logo comes from `src/lib/logo.ts`, so the card
 * follows it. Run it again after changing the page or the logo.
 *
 * Usage: `pnpm og`. Set `CHROME` to use another Chrome binary.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  LOGO_FACES,
  LOGO_SIDES,
  LOGO_STYLE,
  LOGO_VIEWBOX,
  createLattice,
} from '../src/lib/logo.ts';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const HERE = import.meta.dirname;
const OUTPUT = path.join(HERE, '..', 'public', 'og.png');

/** Writes the logo as inline SVG, with the faces for a dark background. */
function createLogo(): string {
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${LOGO_VIEWBOX}" fill="none">`,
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
    parts.push(`<path fill="${LOGO_STYLE.faceDark}" d="${face}"/>`);
  }
  parts.push('</svg>');
  return parts.join('');
}

// The filled page sits next to the template, so its font URLs still resolve.
const page = path.join(HERE, '.og.render.html');
writeFileSync(
  page,
  readFileSync(path.join(HERE, 'og.html'), 'utf8').replace('<!-- logo -->', createLogo()),
);
const profile = mkdtempSync(path.join(tmpdir(), 'og-chrome-'));
try {
  execFileSync(CHROME, [
    '--headless=new',
    `--user-data-dir=${profile}`,
    '--hide-scrollbars',
    // The card loads three and the block model from disk.
    '--allow-file-access-from-files',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--force-device-scale-factor=1',
    '--window-size=1200,630',
    // Wait for the fonts and the 3D render before the screenshot.
    '--virtual-time-budget=8000',
    `--screenshot=${OUTPUT}`,
    pathToFileURL(page).href,
  ]);
} finally {
  rmSync(profile, { recursive: true, force: true });
  rmSync(page, { force: true });
}
process.stdout.write(`Wrote ${OUTPUT}\n`);
