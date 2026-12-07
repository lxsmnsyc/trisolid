// @vitest-environment node
import solid from '@solidjs/vite-plugin';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { build } from 'vite';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '../..');

describe('trisolid/testing, built', () => {
  // The entry must resolve through the package export map, as it does for a user.
  it('resolves the ./testing subpath to the built entry and exports the helpers', async () => {
    // The build runs first, so the test never depends on an old `dist`.
    execFileSync('pnpm', ['exec', 'tsdown'], { cwd: ROOT, stdio: 'ignore' });

    const dir = await mkdtemp(join(ROOT, '.dist-test-'));
    try {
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
        resolve: { conditions: ['solid'] },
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
