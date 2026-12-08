/**
 * Measures each extra as a user would pay for it, and writes `src/assets/extras-sizes.json`.
 * Each `trisolid/extras/*` entry is bundled and minified with Vite. `three`, `solid-js`,
 * `@solidjs/web` and the chunks that `trisolid` shares between its entries stay external,
 * so a size is the extra's own code. The size is then gzipped at level 9.
 *
 * Usage: `pnpm --filter trisolid build`, then `node scripts/measure-extras.ts`.
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import solid from '@solidjs/vite-plugin';
import { build } from 'vite';

const DIST = path.join(import.meta.dirname, '../../packages/trisolid/dist/extras');
const OUTPUT = path.join(import.meta.dirname, '../src/assets/extras-sizes.json');

/** The extras, with the export that the page shows in its import line. */
const EXTRAS = [
  { name: 'bounds', export: 'Bounds' },
  { name: 'center', export: 'Center' },
  { name: 'environment', export: 'Environment' },
  { name: 'gltf', export: 'useGLTF' },
  { name: 'html', export: 'Html' },
  { name: 'orbit-controls', export: 'OrbitControls' },
  { name: 'pointer-lock-controls', export: 'PointerLockControls' },
  { name: 'texture', export: 'useTexture' },
];

interface Size {
  name: string;
  import: string;
  minified: number;
  gzip: number;
}

/** Keeps packages and the chunks outside `dist/extras` out of the bundle. */
function isExternal(id: string, importer: string | undefined): boolean {
  if (!id.startsWith('.')) {
    return !path.isAbsolute(id);
  }
  return importer !== undefined && path.dirname(path.resolve(path.dirname(importer), id)) !== DIST;
}

async function measureExtra(extra: (typeof EXTRAS)[number]): Promise<Size> {
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    plugins: [solid()],
    build: {
      write: false,
      minify: true,
      lib: { entry: path.join(DIST, `${extra.name}.jsx`), formats: ['es'], fileName: 'extra' },
      rolldownOptions: { external: isExternal },
    },
  });

  // A library build with one entry returns one output with one chunk.
  const outputs = Array.isArray(result) ? result : [result];
  let code = '';
  for (const output of outputs) {
    if ('output' in output) {
      for (const chunk of output.output) {
        if ('code' in chunk) {
          code += chunk.code;
        }
      }
    }
  }
  if (code === '') {
    throw new Error(`no output for ${extra.name}`);
  }
  return {
    name: extra.name,
    import: `import { ${extra.export} } from 'trisolid/extras/${extra.name}';`,
    minified: Buffer.byteLength(code),
    gzip: gzipSync(code, { level: 9 }).byteLength,
  };
}

const extras: Size[] = [];
for (const extra of EXTRAS) {
  extras.push(await measureExtra(extra));
}
await writeFile(OUTPUT, `${JSON.stringify({ extras }, null, 2)}\n`);
for (const size of extras) {
  process.stdout.write(`${size.name}: ${size.minified} B minified, ${size.gzip} B gzip\n`);
}
