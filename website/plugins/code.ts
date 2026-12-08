import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Plugin } from 'vite';
import { highlight } from './highlight.ts';

const PREFIX = 'virtual:code/';

/** A snippet the landing page shows as code. It is written out here, so it stays short. */
const SNIPPETS: Record<string, string> = {
  assets: [
    "import block from './solid-block.glb?three';",
    '',
    'const gltf = useLoader(block);',
    '',
    '<Errored fallback={<Failed />}>',
    '  <Loading fallback={<Wireframe />}>',
    '    <Primitive object={gltf().scene} />',
    '  </Loading>',
    '</Errored>',
  ].join('\n'),
};

/** Files of the repository the landing page shows as code, as paths from the repository root. */
const FILES: Record<string, string> = {
  test: 'examples/basic/test/block-click.test.tsx',
};

/** The captured output of that test. `scripts/capture-test-output.ts` writes it. */
const TEST_OUTPUT = 'website/src/assets/block-click-test-output.txt';

/**
 * Highlights code into one HTML string per line. The highlighter wraps each line in
 * `<span class="l">`, and none of the tokens it produces for these files crosses a line.
 */
function createLines(source: string): string[] {
  const html = highlight(source, 'tsx');
  const open = '<pre class="twinkleplop"><code>';
  const close = '</code></pre>';
  const body = html.slice(open.length, html.length - close.length);
  const lines = body
    .slice('<span class="l">'.length, -'</span>'.length)
    .split('</span>\n<span class="l">');
  // The source ends with a newline, which leaves one empty line.
  if (lines.at(-1) === '') {
    lines.pop();
  }
  return lines;
}

interface ExtraSize {
  name: string;
  import: string;
  minified: number;
  gzip: number;
}

/**
 * Serves highlighted code to the landing page at build time, so no highlighter ships to
 * the browser. `virtual:code/<name>` exports `{ lines }`, `virtual:code/test-output` exports the
 * captured test output as plain lines, and `virtual:code/extras` exports
 * the measured extras with their import lines highlighted.
 */
export default function code(root: string): Plugin {
  const sizes = path.join(import.meta.dirname, '../src/assets/extras-sizes.json');
  return {
    name: 'trisolid-code',
    enforce: 'pre',
    resolveId(id) {
      return id.startsWith(PREFIX) ? `\0${id}` : null;
    },
    async load(id) {
      if (!id.startsWith(`\0${PREFIX}`)) {
        return null;
      }
      const name = id.slice(PREFIX.length + 1);

      // The extras come from the size script's output.
      if (name === 'extras') {
        this.addWatchFile(sizes);
        // The size script wrote this file, so its shape is known.
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion
        const measured = JSON.parse(await readFile(sizes, 'utf8')) as { extras: ExtraSize[] };
        const extras = [];
        for (const extra of measured.extras) {
          extras.push({ ...extra, lines: createLines(extra.import) });
        }
        return `export default ${JSON.stringify({ extras })};`;
      }

      // The test output is plain text, one string per line.
      if (name === 'test-output') {
        const file = path.join(root, TEST_OUTPUT);
        this.addWatchFile(file);
        const lines = (await readFile(file, 'utf8')).trimEnd().split('\n');
        return `export default ${JSON.stringify({ lines })};`;
      }

      if (name in FILES) {
        const file = path.join(root, FILES[name]);
        this.addWatchFile(file);
        const lines = createLines(await readFile(file, 'utf8'));
        return `export default ${JSON.stringify({ lines })};`;
      }
      if (name in SNIPPETS) {
        return `export default ${JSON.stringify({ lines: createLines(`${SNIPPETS[name]}\n`) })};`;
      }
      return this.error(`no code named ${name}`);
    },
  };
}
