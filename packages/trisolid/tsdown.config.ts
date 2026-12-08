import { defineConfig } from 'tsdown';

export default defineConfig({
  // Every browser entry is in one build, so core is one shared chunk and `ThreeContext` and
  // `ThreeInternalsContext` exist once. Each extra is its own entry, `extras/<name>`.
  entry: {
    index: 'src/index.ts',
    'testing/index': 'src/testing/index.ts',
    'extras/*': 'src/extras/*',
  },
  // `three/addons/*` is a subpath of the `three` peer dependency and stays an import.
  deps: { neverBundle: [/^three(\/.*)?$/] },
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  dts: true,
  sourcemap: true,
  // Solid's JSX is left untouched for the consuming app's Solid plugin to
  // compile, so the output is named `.jsx` and reached through the `solid`
  // export condition.
  outExtensions: () => ({ js: '.jsx' }),
});
