import config from '@lxsmnsyc/oxlint-config';
import { defineConfig } from 'oxlint';

export default defineConfig({
  extends: [config],
  // Agent worktrees under .claude/ hold other branches' work in progress.
  ignorePatterns: ['dist/**', 'benchmarks/**', '.claude/**', 'website/samples-generated/**'],
  overrides: [
    {
      // Demos are shown on the docs pages, so they read like the samples.
      files: ['website/src/demos/**'],
      rules: {
        'import/prefer-default-export': 'off',
        'typescript/strict-void-return': 'off',
        'typescript/no-confusing-void-expression': 'off',
        'typescript/explicit-function-return-type': 'off',
        'typescript/explicit-module-boundary-types': 'off',
      },
    },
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
