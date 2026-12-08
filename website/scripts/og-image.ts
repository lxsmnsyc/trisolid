/**
 * One-off script that writes `public/og.png`, the 1200 by 630 share image. It
 * opens the built site, lets the hero pile settle, and turns the hero into a
 * share card: the logo and name, the headline in large type, and the live pile.
 * Buttons and small text are hidden, since a link preview cannot use them.
 * Run it again after the hero changes:
 *
 *   pnpm --filter website build
 *   node scripts/og-image.ts
 */
import { type ChildProcess, spawn } from 'node:child_process';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { OG_IMAGE } from '../src/lib/site.ts';

const ROOT = path.join(import.meta.dirname, '..');
const OUTPUT = path.join(ROOT, 'public', 'og.png');
const PORT = 4317;

/** Serves the build with `vite preview` and resolves once it answers. */
async function startPreview(): Promise<ChildProcess> {
  const server = spawn(
    'pnpm',
    ['exec', 'vite', 'preview', '--port', String(PORT), '--strictPort'],
    {
      cwd: ROOT,
      stdio: 'ignore',
    },
  );
  // Poll until the server answers, for up to 20 seconds.
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const response = await fetch(`http://localhost:${PORT}/`);
      if (response.ok) {
        return server;
      }
    } catch {
      // Not up yet.
    }
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 250);
    });
  }
  server.kill();
  throw new Error('vite preview did not start');
}

const server = await startPreview();
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  // Reduced motion makes the hero start from a settled pile.
  const page = await browser.newPage({
    viewport: { width: OG_IMAGE.width, height: OG_IMAGE.height },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
    colorScheme: 'light',
  });
  await page.goto(`http://localhost:${PORT}/`);

  // The hero fills the image: no header, no page margin, no rounded corners,
  // and only the parts a link preview can use.
  await page.addStyleTag({
    content: `
      .site-header { display: none !important; }
      body, main, .home { margin: 0 !important; padding: 0 !important; }
      .hero { width: ${OG_IMAGE.width}px; height: ${OG_IMAGE.height}px; min-height: 0;
        padding: 64px 72px; border-radius: 0; box-sizing: border-box; }
      .hero-tagline, .hero-actions, .hero-copy .install, .hero-readout { display: none !important; }
      .hero-copy { max-width: 560px; gap: 36px; }
      .hero-title { font-size: 76px; }
      .og-brand { display: flex; align-items: center; gap: 16px; font-size: 40px;
        font-weight: 800; letter-spacing: -0.03em; }
      .og-brand .logo-mark { width: 60px; height: 60px; color: inherit; }
    `,
  });

  // The brand row reuses the header's logo mark, so it matches the site.
  await page.evaluate(() => {
    const mark = document.querySelector('.site-header .logo-mark');
    const copy = document.querySelector('.hero-copy');
    if (!mark || !copy) {
      throw new Error('the page has no logo mark or hero copy');
    }
    // The clip paths of the hidden header do not apply, so the copy gets its own ids.
    const clone = mark.cloneNode(true);
    if (!(clone instanceof SVGElement)) {
      throw new TypeError('the logo mark is not an SVG');
    }
    for (const clip of clone.querySelectorAll('clipPath')) {
      const id = clip.id;
      clip.id = `og-${id}`;
      for (const user of clone.querySelectorAll(`[clip-path="url(#${id})"]`)) {
        user.setAttribute('clip-path', `url(#og-${id})`);
      }
    }
    const brand = document.createElement('div');
    brand.className = 'og-brand';
    brand.append(clone, 'trisolid');
    copy.prepend(brand);
  });
  await page.waitForSelector('.hero canvas');
  await page.waitForTimeout(3000);
  await page.locator('.hero').screenshot({ path: OUTPUT });
  process.stdout.write(`wrote ${path.relative(process.cwd(), OUTPUT)}\n`);
} finally {
  await browser.close();
  server.kill();
}
