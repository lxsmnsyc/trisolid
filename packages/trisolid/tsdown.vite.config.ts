import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: { index: 'src/vite/index.ts' },
  // The main build cleans `dist` except `dist/vite`, so this build owns and cleans that folder.
  outDir: 'dist/vite',
  clean: true,
  // `three` and `trisolid` appear only inside strings the plugin emits, never as imports.
  format: 'esm',
  platform: 'node',
  target: 'node20',
  dts: true,
  sourcemap: true,
  // The package is `"type": "module"`, so `.js` is ESM.
  outExtensions: () => ({ js: '.js', dts: '.d.ts' }),
});
