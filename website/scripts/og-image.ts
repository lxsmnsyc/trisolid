/**
 * One-off script that writes `public/og.png`, the 1200 by 630 share image. It
 * opens the built site, lets the hero pile settle, and photographs the hero
 * alone. Run it again after the hero changes:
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

  // The hero fills the image: no header, no page margin, no rounded corners.
  await page.addStyleTag({
    content: `
      .site-header { display: none !important; }
      body, main, .home { margin: 0 !important; padding: 0 !important; }
      .hero { width: ${OG_IMAGE.width}px; height: ${OG_IMAGE.height}px; min-height: 0;
        border-radius: 0; box-sizing: border-box; }
      .hero-readout { display: none !important; }
    `,
  });
  await page.waitForSelector('.hero canvas');
  await page.waitForTimeout(3000);
  await page.locator('.hero').screenshot({ path: OUTPUT });
  process.stdout.write(`wrote ${path.relative(process.cwd(), OUTPUT)}\n`);
} finally {
  await browser.close();
  server.kill();
}
