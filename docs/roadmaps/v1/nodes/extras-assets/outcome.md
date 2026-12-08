# Outcome: extras-assets

## Built

- `packages/trisolid/src/extras/gltf.ts`: `useGLTF`, `useGLTF.preload`, `useGLTF.clear`, `GLTFOptions`. A URL becomes `asset(GLTFLoader, url, extend)`. An `Asset` passes through unchanged. A list and an accessor of either go to `useLoader` in handle form.
- `extend` for GLTF is one stable function per `(meshopt, draco path)` pair, kept in a module `Map`. `draco` sets a shared `DRACOLoader` for the path. `meshopt` sets a lazy facade that imports the decoder on first use. With neither option there is no `extend`, so the entry is the plain `GLTFLoader` one.
- `packages/trisolid/src/extras/texture.ts`: `useTexture`, `useTexture.preload`, `useTexture.clear`, `TextureOptions`. A URL becomes `asset(TextureLoader, url, extend)`, where `extend` is one stable function per color space.
- Color space: `extend` replaces `loader.loadAsync` on the instance, and the wrapper sets `texture.colorSpace` before the texture reaches any reader. A single URL or a list uses `options.colorSpace`, default `SRGBColorSpace`. A record uses `SRGBColorSpace` for `map`, `emissiveMap`, `specularColorMap` and `sheenColorMap`, and `LinearSRGBColorSpace` for every other key.
- Record: the values load as one list through `useLoader`, and a memo maps the list back to the keys. The result keeps the key order of the input.
- `clear` takes the loader and URL form of `useLoader.clear`, so it drops the URL for every option set and color space.
- Tests: `test/contract/extras/gltf.test.tsx` (15 tests) and `test/contract/extras/texture.test.tsx` (17 tests), no todos left. Helper `test/extras/assets/mock-loaders.ts` replaces `loadAsync` on `GLTFLoader` and `TextureLoader` with promises the test settles.
- Mutation checks, each restored: removing `sheenColorMap` from the color keys and changing the default color space failed 4 texture tests. Removing the `extend` cache and the meshopt call failed 3 gltf tests.

## Deviations

- `useGLTF` options do not apply to an `Asset`, and a dev-only `console.warn` says so. Wrapping it would give it a different cache entry than the same `Asset` passed to `useLoader`.
- `useTexture` composes the `extend` of an `Asset` with the color space `extend`, one stable function per asset `extend` and color space. An `Asset` of a record or a single `Asset` gets the same color space as a URL.
- `useTexture.clear` and `useGLTF.clear` take no options, as the contract says. They clear every option set of a URL.
- The source files disable `typescript/no-unsafe-type-assertion` for the whole file. The overload implementation reads untyped input, as in `use-loader.ts`.

## Stubs left

- None. `src/not-implemented.ts` stays for the orchestrator to remove.

## Gotchas

- The tests use absolute URLs. `useLoader` rejects a relative URL for three loaders that fetch (`GLTFLoader`), because `new Request('/a')` throws in Node (loader-api v3 known limit). `TextureLoader` is exempt, but the shared helper makes all URLs absolute.
- The loader cache outlives a test, so tests make a new URL per test with `createUrl`.
- Meshopt is a lazy facade, so the decoder module (7.7 kB gzip plus a wasm instantiate) loads on the first compressed buffer. `dist/extras/gltf.jsx` holds only a dynamic import of it.
- One `DRACOLoader` per decoder path is shared by every option set and never disposed. The path must end in `/`.
- `useTexture.preload` warms only the default color space, or the per-key one for a record.
- The color space wrapper sets `colorSpace` on the cached texture. A later `Texture` edit by the app changes the shared object for every reader.
- A `<Loading>` read must be in a tracked scope. A test that calls `useTexture(url)` inside a prop getter creates a new memo on each read.
- Parallel workers slow the machine, and `test/core/sync-children-timing.test.tsx` and `test/events/hover-model.test.tsx` time out in `pnpm test`. They do not touch this node.

## Proposed learnings

- Use one stable function for `extend` per option set, kept in a module `Map` | `useLoader` keys its cache by the function | `packages/trisolid/src/extras` | no

## Verification

- `pnpm build`: passes.
- `pnpm test`: 450 passed, 59 todo, 2 failed in `test/core/sync-children-timing.test.tsx` and `test/events/hover-model.test.tsx` (5000ms timeouts). A rerun of those two files alone fails 5 tests the same way while other workers run. `vitest run test/contract/extras test/extras`: 58 passed, 59 todo.
- `tsc --noEmit` in `packages/trisolid`: no errors.
- `rtk proxy pnpm lint`: 0 errors, warnings only (`no-explicit-any` in files this node does not own).
- `pnpm format:check`: all matched files use the correct format.

## Size

- Estimated M, actual M.
- Risk estimated low, measured low.
