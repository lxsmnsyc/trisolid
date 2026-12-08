// @vitest-environment node
/* oxlint-disable typescript/no-unsafe-type-assertion */
import { execFileSync } from 'node:child_process';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '../..');
// Static imports and re-exports at the start of a line. Text inside comments and template strings is skipped.
const IMPORT_PATTERN = /^(?:import|export)\b.*?["']([^"']+)["'];$/gm;
const REQUIRE_PATTERN = /\brequire\(|\bimport\(/;

describe('trisolid/vite, built', () => {
  it('imports neither three nor solid-js and matches the export map', async () => {
    const dir = await mkdtemp(join(ROOT, '.dist-vite-test-'));
    try {
      // Build into the temp folder, so the test never cleans the shared `dist`.
      const outDir = join(dir, 'dist');
      const viteDir = join(outDir, 'vite');
      const options = { cwd: ROOT, stdio: 'ignore' } as const;
      execFileSync('pnpm', ['exec', 'tsdown', '--out-dir', outDir], options);
      execFileSync(
        'pnpm',
        ['exec', 'tsdown', '--config', 'tsdown.vite.config.ts', '--out-dir', viteDir],
        options,
      );

      // A second main build, as `pnpm build` or a plain `tsdown` run does, keeps `dist/vite`.
      execFileSync('pnpm', ['exec', 'tsdown', '--out-dir', outDir], options);
      await access(join(outDir, 'index.jsx'));
      await access(join(viteDir, 'index.js'));

      const manifest = await import('../../package.json', { with: { type: 'json' } });
      // `pnpm build` runs the main config, then the Node config.
      expect(manifest.default.scripts.build).toBe(
        'tsdown && tsdown --config tsdown.vite.config.ts',
      );

      // The export map points at the file the build writes.
      expect(manifest.default.exports['./vite']).toEqual({
        types: './dist/vite/index.d.ts',
        default: './dist/vite/index.js',
      });
      await access(join(viteDir, 'index.js'));
      await access(join(viteDir, 'index.d.ts'));

      // Every import specifier in the built `.js` files is a Node built-in.
      const code = await readFile(join(viteDir, 'index.js'), 'utf8');
      const specifiers: string[] = [];
      for (const match of code.matchAll(IMPORT_PATTERN)) {
        specifiers.push(match[1]);
      }
      expect(code).not.toMatch(REQUIRE_PATTERN);
      expect(specifiers.length).toBeGreaterThan(0);
      for (const specifier of specifiers) {
        expect(specifier).toMatch(/^node:/);
        expect(specifier).not.toMatch(/^(three|solid-js|@solidjs|trisolid)/);
      }

      // The built plugin loads under Node without those packages.
      const built: unknown = await import(join(viteDir, 'index.js'));
      expect(built).toHaveProperty('default');
      const create: unknown = (built as { default: unknown }).default;
      expect(typeof create).toBe('function');
      expect((create as () => { name: string })().name).toBe('trisolid:asset');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }, 120_000);
});
