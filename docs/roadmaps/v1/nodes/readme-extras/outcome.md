# Outcome: readme-extras

## Built

- `packages/trisolid/README.md`: two sections after "Instancing", both in the contents list.
  - "Extras": a subpath table, then one part each for `gltf`, `texture`, `orbit-controls`, `pointer-lock-controls`, `environment`, `html`, `center` and `bounds`. Each has the import line, one sample, what it does and its limits.
  - "Vite plugin": setup in `vite.config.ts`, `/// <reference types="trisolid/vite-env" />`, a `?three` import with `useLoader`, the default extension table with handle types, "Custom loaders" (`loaders` with the `declare module` augmentation, and `query`), "HMR" and "Limits" (public files, no Draco or KTX2 defaults, Vite only).
- Required limits are all listed: Html occlude cost, Bounds sphere fit, `useGLTF` options ignored for an `Asset`, the Environment stack, and public files not supported by `?three`.
- Compile-only copies in `packages/trisolid/test/readme/`:
  - `extras.test.tsx`: 8 type tests, one per subpath.
  - `vite-sample.tsx`: the `?three` samples. It is not a test file, because vitest cannot resolve the imports without the plugin. `tsc --noEmit` checks it.
  - `vite-env.d.ts`: the `*.stl?three` augmentation, plus a reference to the package `vite-env.d.ts`.
  - `vite.test.ts`: the `vite.config.ts` samples run against `src/vite`.
- Root `README.md` is unchanged: it lists no features.

## Deviations

Contract against code. The README follows the code.

- Bounds (extras-api v4): the contract says the box "fills the view". The code fits the bounding sphere of the box. The README says so.
- Bounds restores the camera pose (position, quaternion, `near`, `far`, `zoom`, controls target) when the last `Bounds` on it unmounts. The contract does not say this. The README lists it.
- Center: `onCentered` reports the box before the offset, in the local space of the `Center`. The contract is silent.
- Html: the code fills gaps in the contract (ancestors are ignored by `occlude`, the `zIndexRange` mapping, the orthographic `distanceFactor` rule, the overlay clipped to the canvas).
- `useGLTF` and `useTexture` options do not apply to an `Asset` (a dev warning for gltf). The contract says options go with the input.
- `useTexture` takes no options for a record. The contract Interface lists none, and the README says the record rule is per key.
- Vite plugin: no difference from vite-api v2. The README adds the type of each default handle, taken from `vite-env.d.ts`.
- The README `.stl` example for custom loaders replaces the contract's `.ktx2` example. `KTX2Loader` needs a transcoder path and `detectSupport`, which the plugin cannot set, so it would not work as shown. The README says Draco and KTX2 need a hand-written `asset(Loader, url, extend)`.
- The contract usage shows `<Loading fallback={null}>` around `Environment`. The README uses `<Group name="wait" />`, because a fallback inside `<Canvas>` must be a three object. `null` is not safe there.

## Stubs left

- None.

## Gotchas

- A file named `x.d.ts` beside `x.tsx` is treated by TypeScript as the output of `x.tsx` and skipped. The ambient declaration file is `vite-env.d.ts`, not `vite-sample.d.ts`.
- The README `?three` samples need `trisolid` built, because `vite-env.d.ts` imports `trisolid` through the package self-reference.
- When an extra changes, change its section and its copy in `test/readme/` together. A copy only type-checks, so a behavior change is not caught.

## Proposed learnings

- None.

## Verification

- `pnpm build`: passes.
- `pnpm --filter trisolid exec vitest run test/readme`: 3 files, 29 tests passed.
- `tsc --noEmit` in `packages/trisolid`: no errors.
- `rtk proxy pnpm lint`: exit 0 after fixing 4 errors in the new test files. Only the existing `no-explicit-any` and `unbound-method` warnings remain, in `src`.
- `pnpm format:check`: all matched files use the correct format.
- `check_prose.py` on the README: one long-sentence warning, fixed.

## Size

- Estimated S, actual S.
- Risk estimated low, measured low.
