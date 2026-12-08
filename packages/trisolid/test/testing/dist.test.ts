// @vitest-environment node
import solid from '@solidjs/vite-plugin';
import { execFileSync } from 'node:child_process';
import { access, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { build } from 'vite';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '../..');

describe('trisolid/testing, built', () => {
  // The entry must resolve through the package export map, as it does for a user.
  it('resolves the ./testing subpath to the built entry and exports the helpers', async () => {
    const dir = await mkdtemp(join(ROOT, '.dist-test-'));
    try {
      // Build into the temp folder, so the test never cleans the shared `dist`.
      const outDir = join(dir, 'dist');
      execFileSync('pnpm', ['exec', 'tsdown', '--out-dir', outDir], { cwd: ROOT, stdio: 'ignore' });

      // The export map must point at the entry the build writes, relative to the output folder.
      const manifest = await import('../../package.json', { with: { type: 'json' } });
      expect(manifest.default.exports['./testing'].solid).toBe('./dist/testing/index.jsx');
      const builtEntry = join(outDir, 'testing/index.jsx');
      await access(builtEntry);

      const names = ['renderCanvas', 'cleanup', 'click', 'firePointer', 'createFakeRenderer'];
      const entry = join(dir, 'entry.ts');
      await writeFile(
        entry,
        `import { ${names.join(', ')} } from 'trisolid/testing';\nconsole.log(${names.join(', ')});\n`,
      );
      const result = await build({
        root: dir,
        logLevel: 'silent',
        configFile: false,
        plugins: [solid()],
        resolve: { conditions: ['solid'], alias: { 'trisolid/testing': builtEntry } },
        build: {
          write: false,
          minify: false,
          target: 'es2022',
          lib: { entry, formats: ['es'], fileName: 'entry' },
          rolldownOptions: { external: ['three', 'solid-js', '@solidjs/web'] },
        },
      });

      const outputs = Array.isArray(result) ? result : [result];
      let code = '';
      for (const output of outputs) {
        if (!('output' in output)) {
          continue;
        }
        for (const chunk of output.output) {
          if (chunk.type === 'chunk') {
            code += chunk.code;
          }
        }
      }
      // The built helpers are in the bundle, and no test framework came with them.
      expect(code).toContain('function renderCanvas');
      expect(code).toContain('function firePointer');
      expect(code).not.toContain('vitest');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }, 60_000);
});
