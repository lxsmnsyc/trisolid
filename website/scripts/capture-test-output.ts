/**
 * Runs the test file the testing visual shows and saves what vitest prints, so the page shows
 * a real run. Run it again after the test or vitest changes: `node scripts/capture-test-output.ts`.
 */
import { spawnSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

const EXAMPLE = path.join(import.meta.dirname, '../../examples/basic');
const OUTPUT = path.join(import.meta.dirname, '../src/assets/block-click-test-output.txt');
const ESCAPE = String.fromCodePoint(27);
const COLOR_CODES = new RegExp(`${ESCAPE}\\[[0-9;]*m`, 'g');

const run = spawnSync(
  'pnpm',
  ['exec', 'vitest', 'run', 'test/block-click.test.tsx', '--reporter=verbose'],
  { cwd: EXAMPLE, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' } },
);
if (run.status !== 0) {
  process.stderr.write(run.stdout + run.stderr);
  process.exit(run.status ?? 1);
}

// The run line names the project folder, which is a path on this machine.
const lines: string[] = [];
for (const line of run.stdout.replaceAll(COLOR_CODES, '').split('\n')) {
  lines.push(line.trimEnd().replace(/^( RUN\s+v[\d.]+).*$/, '$1'));
}
await writeFile(OUTPUT, `${lines.join('\n').trim()}\n`);
process.stdout.write(`wrote ${path.relative(process.cwd(), OUTPUT)}\n`);
