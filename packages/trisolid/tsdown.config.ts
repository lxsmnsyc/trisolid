import { defineConfig } from 'tsdown';

export default defineConfig({
  // Every browser entry is in one build, so core is one shared chunk and `ThreeContext` and
  // `ThreeInternalsContext` exist once.
  entry: {
    index: 'src/index.ts',
    'testing/index': 'src/testing/index.ts',
  },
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
