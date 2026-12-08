/**
 * Type-checks every code sample in the docs. Each `ts`, `tsx` and `jsx` fence
 * in `src/content/docs` becomes its own module in `samples-generated/`, and `tsc`
 * checks the folder against the built `trisolid` package.
 *
 * A fence with `nocheck` after the language is skipped. A fence with `ambient`
 * is written as a `.d.ts` file, for `declare module` lines. Demos in
 * `src/demos` are not copied here, because the site's own type-check covers them.
 *
 * Usage: `node scripts/check-samples.ts`. Build `trisolid` first.
 */
import { spawnSync } from 'node:child_process';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const DOCS = path.join(ROOT, 'src', 'content', 'docs');
const OUT = path.join(ROOT, 'samples-generated');
// A fence in a list item is indented, and its closing line has the same indent.
const FENCE = /^([ \t]*)```([\w-]*)[ \t]*([^\n]*)\n([\s\S]*?)^\1```[ \t]*$/gm;
const CHECKED = new Set(['ts', 'tsx', 'jsx']);

interface Sample {
  file: string;
  code: string;
}

/** Removes the list indent from each line of a fence. */
function dedent(body: string, width: number): string {
  const lines: string[] = [];
  for (const line of body.split('\n')) {
    lines.push(line.slice(width));
  }
  return lines.join('\n');
}

/** Returns the samples of one doc, named after the doc and the fence's order. */
function findSamples(slug: string, source: string): Sample[] {
  const samples: Sample[] = [];
  let count = 0;
  for (const match of source.matchAll(FENCE)) {
    const [, indent, lang, meta, body] = match;
    const code = dedent(body, indent.length);
    if (!CHECKED.has(lang) || meta.includes('nocheck')) {
      continue;
    }
    count += 1;
    const ambient = meta.includes('ambient');
    const extension = ambient ? 'd.ts' : 'tsx';
    samples.push({ file: `${slug}-${count}.${extension}`, code });
  }
  return samples;
}

async function main(): Promise<void> {
  // Start from an empty folder, so a removed sample leaves no file behind.
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });

  // Write each sample as a file of its own.
  let total = 0;
  for (const name of await readdir(DOCS)) {
    if (!name.endsWith('.md')) {
      continue;
    }
    const slug = path.basename(name, '.md');
    const source = await readFile(path.join(DOCS, name), 'utf8');
    for (const sample of findSamples(slug, source)) {
      await writeFile(path.join(OUT, sample.file), sample.code);
      total += 1;
    }
  }
  await writeFile(
    path.join(OUT, 'vite-env.d.ts'),
    '/// <reference types="vite/client" />\n/// <reference types="trisolid/vite-env" />\n',
  );
  process.stdout.write(`Wrote ${total} samples to samples-generated\n`);

  // Check them against the built package.
  const result = spawnSync('pnpm', ['exec', 'tsc', '--noEmit', '-p', 'tsconfig.samples.json'], {
    cwd: ROOT,
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

await main();
