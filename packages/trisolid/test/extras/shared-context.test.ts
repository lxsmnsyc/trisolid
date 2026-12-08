// @vitest-environment node
import solid from '@solidjs/vite-plugin';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { basename, extname, join, relative, resolve } from 'node:path';
import { build } from 'vite';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '../..');
const EXTRAS = join(ROOT, 'src/extras');
const CONTEXT_NAME = 'trisolid.ThreeContext';

/** Lists the extras by subpath name, one per file in `src/extras`. */
async function listExtras(): Promise<string[]> {
  const names: string[] = [];
  for (const entry of await readdir(EXTRAS, { withFileTypes: true })) {
    if (entry.isFile()) {
      names.push(basename(entry.name, extname(entry.name)));
    }
  }
  return names;
}

/** Runs tsdown into `outDir`, and prints its output when it fails. */
function runBuild(outDir: string): void {
  try {
    execFileSync('pnpm', ['exec', 'tsdown', '--out-dir', outDir], { cwd: ROOT, stdio: 'pipe' });
  } catch (error) {
    // `execFileSync` puts the child's output on the error it throws.
    process.stderr.write(`${String(Reflect.get(Object(error), 'stdout') ?? '')}\n`);
    process.stderr.write(`${String(Reflect.get(Object(error), 'stderr') ?? '')}\n`);
    throw error;
  }
}

describe('trisolid/extras, built', () => {
  it('defines ThreeContext in one emitted file, and an app that imports every extra bundles it once', async () => {
    const dir = await mkdtemp(join(ROOT, '.extras-test-'));
    try {
      // Build into a package folder under the temp `node_modules`, so the entries resolve
      // through the export map of a copy of `package.json`, as they do for a user.
      const pkg = join(dir, 'node_modules/trisolid');
      const outDir = join(pkg, 'dist');
      runBuild(outDir);
      await copyFile(join(ROOT, 'package.json'), join(pkg, 'package.json'));

      // Every emitted module, `extras/` included: only one defines the context.
      const definers: string[] = [];
      for (const entry of await readdir(outDir, { recursive: true, withFileTypes: true })) {
        if (!entry.isFile() || !entry.name.endsWith('.jsx')) {
          continue;
        }
        const path = join(entry.parentPath, entry.name);
        if ((await readFile(path, 'utf8')).includes(CONTEXT_NAME)) {
          definers.push(relative(outDir, path));
        }
      }
      expect(definers).toHaveLength(1);

      // An app that imports `trisolid` and every extra through the export map holds the
      // context once.
      const extras = await listExtras();
      expect(extras.length).toBeGreaterThanOrEqual(8);
      const lines = [`import * as core from 'trisolid';`];
      for (const [index, name] of extras.entries()) {
        lines.push(`import * as extra${index} from 'trisolid/extras/${name}';`);
      }
      lines.push(`console.log(core, ${extras.map((_, index) => `extra${index}`).join(', ')});`, '');
      const entry = join(dir, 'entry.ts');
      await writeFile(entry, lines.join('\n'));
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
          rolldownOptions: { external: [/^three(\/.*)?$/, /^solid-js/, /^@solidjs\//] },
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
      expect(code.split(CONTEXT_NAME)).toHaveLength(2);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }, 60_000);

  it('imports only relative core modules, three, three/addons and Solid in each extra', async () => {
    // A `trisolid` import would bundle a second copy of core, and with it a second context.
    const allowed =
      /^(\.\.\/(core|events|loader|primitives)\/|\.\.\/not-implemented$|three$|three\/addons\/|solid-js$|@solidjs\/web$)/;
    const rejected: string[] = [];
    for (const name of await readdir(EXTRAS)) {
      const source = await readFile(join(EXTRAS, name), 'utf8');
      for (const match of source.matchAll(/\b(?:from|import)\s*'([^']+)'/g)) {
        if (!allowed.test(match[1])) {
          rejected.push(`${name}: ${match[1]}`);
        }
      }
    }
    expect(rejected).toEqual([]);
  });
});
