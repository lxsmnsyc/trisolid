// Copy of the `vite-env.d.ts` lines in the "Vite plugin" section of `packages/trisolid/README.md`.
// A global module declaration cannot use top-level imports, so the types are inline `import()` types.
/* oxlint-disable typescript/consistent-type-imports, typescript/triple-slash-reference */
/// <reference path="../../vite-env.d.ts" />

declare module '*.stl?three' {
  const asset: import('trisolid').Asset<import('three').BufferGeometry>;
  export default asset;
}
