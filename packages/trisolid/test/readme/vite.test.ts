/**
 * Copy of the `vite.config.ts` samples in the "Vite plugin" section of
 * `packages/trisolid/README.md`. The README imports the plugin from `trisolid/vite`, and this file
 * imports it from `src`.
 */
import { expect, it } from 'vitest';
import { defineConfig } from 'vite';
import trisolid from '../../src/vite/index';

it('setup', () => {
  const config = defineConfig({ plugins: [trisolid()] });
  expect(config.plugins).toHaveLength(1);
});

it('custom loaders', () => {
  const plugin = trisolid({
    loaders: { '.stl': { from: 'three/addons/loaders/STLLoader.js', name: 'STLLoader' } },
  });
  expect(plugin.name).toBe('trisolid:asset');
});
