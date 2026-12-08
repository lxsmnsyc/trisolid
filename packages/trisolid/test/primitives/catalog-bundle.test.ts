// @vitest-environment node
import solid from '@solidjs/vite-plugin';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SRC = resolve(import.meta.dirname, '../../src/index.ts');

let dir = '';

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'trisolid-bundle-'));
});

afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

/** Bundles an app entry that imports `names` from the package source, minified. */
async function bundle(name: string, names: string[]): Promise<string> {
  const entry = join(dir, `${name}.ts`);
  const list = names.join(', ');
  await writeFile(
    entry,
    `import { ${list} } from ${JSON.stringify(SRC)};\nconsole.log(${list});\n`,
  );

  const result = await build({
    root: dir,
    logLevel: 'silent',
    configFile: false,
    plugins: [solid()],
    build: {
      write: false,
      minify: true,
      target: 'es2022',
      lib: { entry, formats: ['es'], fileName: name },
    },
  });

  // `write: false` returns the output of each build.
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
  return code;
}

describe('catalog pure annotations', () => {
  // The bundler may drop unused calls on its own. Bundlers that cannot tell need the annotation.
  it('marks every top-level createComponent call as pure', async () => {
    const files = ['catalog.ts', 'cameras.tsx'];
    let calls = 0;
    for (const file of files) {
      const source = await readFile(
        join(import.meta.dirname, '../../src/primitives', file),
        'utf8',
      );
      for (const line of source.split('\n')) {
        // Top-level declarations start at column 0, so a nested call is not counted.
        if (!/^(export )?const \w+ = .*createComponent\(/.test(line)) {
          continue;
        }
        calls += 1;
        expect(line, line).toContain('/* @__PURE__ */ createComponent(');
      }
    }
    // The catalog holds 51 calls and the two camera bases add 2.
    expect(calls).toBe(53);
  });
});

describe('built output', () => {
  // The bundler may keep or move comments, so the check reads the real build output.
  it('keeps /* @__PURE__ */ on every createComponent call in the built index.jsx', async () => {
    const root = resolve(import.meta.dirname, '../..');
    // Build into the temp folder, so the test never cleans the shared `dist`.
    const outDir = join(dir, 'dist');
    execFileSync('pnpm', ['exec', 'tsdown', '--out-dir', outDir], { cwd: root, stdio: 'ignore' });
    const built = await readFile(join(outDir, 'index.jsx'), 'utf8');

    let calls = 0;
    for (const line of built.split('\n')) {
      // The definition is `function createComponent(Class) {`. Every other mention is a call.
      if (!line.includes('createComponent(') || line.startsWith('function createComponent(')) {
        continue;
      }
      calls += 1;
      expect(line, line).toContain('/* @__PURE__ */ createComponent(');
    }
    expect(calls).toBe(53);
  }, 60_000);
});

describe('catalog bundle size', () => {
  it('drops unused primitives from an app that imports only Canvas and Mesh', async () => {
    const code = await bundle('canvas-mesh', ['Canvas', 'Mesh']);
    expect(code.length).toBeGreaterThan(1000);
    expect(code).not.toContain('TorusKnotGeometry');
    expect(code).not.toContain('IcosahedronGeometry');
  }, 60_000);

  it('keeps a primitive the app imports', async () => {
    // The control: the same check finds the name when the app uses it.
    const code = await bundle('torus-knot', ['Canvas', 'Mesh', 'TorusKnotGeometry']);
    expect(code).toContain('TorusKnotGeometry');
  }, 60_000);
});
