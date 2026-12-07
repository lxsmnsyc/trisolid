import config from '@lxsmnsyc/oxlint-config';
import { defineConfig } from 'oxlint';

export default defineConfig({
  extends: [config],
  // Agent worktrees under .claude/ hold other branches' work in progress.
  ignorePatterns: ['dist/**', 'benchmarks/**', '.claude/**'],
  overrides: [
    {
      // Example code reads like the README samples.
      files: ['examples/**'],
      rules: {
        'import/prefer-default-export': 'off',
        'typescript/strict-void-return': 'off',
        'typescript/explicit-function-return-type': 'off',
      },
    },
  ],
});
