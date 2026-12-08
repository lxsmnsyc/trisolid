/**
 * Fails when the built landing page has more than 600 visible words in
 * `<main>`. The FAQ and code blocks do not count. It runs the landing-page
 * skill's `word_count.py` on `dist/client/index.html`.
 *
 * Usage: `node scripts/check-words.ts` after `pnpm build`.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const BUDGET = '600';

const result = spawnSync(
  'python3',
  [
    path.join(ROOT, 'scripts', 'word_count.py'),
    path.join(ROOT, 'dist', 'client', 'index.html'),
    '--budget',
    BUDGET,
    '--exclude',
    '#faq',
  ],
  { stdio: 'inherit' },
);
process.exit(result.status ?? 1);
