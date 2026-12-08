# Outcome: vite-plugin

## Built

- `packages/trisolid/src/vite/index.ts`: default export `trisolid(options?)` returning a Vite `Plugin` named `trisolid:asset`. Exports the types `LoaderEntry` and `TrisolidViteOptions`.
- The `load` hook compiles `<file>?three` into a module that imports `asset` from `trisolid`, the loader class from its `from` module, and the URL from `<file>?url`. It exports `asset(Loader, url)`. The plugin has `enforce: 'pre'`, so it loads the id before Vite's asset plugin.
- Default table: `.glb` and `.gltf` to `GLTFLoader`, `.png`, `.jpg`, `.jpeg` and `.webp` to `TextureLoader` (from `three`), `.hdr` to `HDRLoader`, `.exr` to `EXRLoader`, `.obj` to `OBJLoader`, `.fbx` to `FBXLoader`. The `three` 0.187 files and `@types/three` were checked for each path and name.
- Options: `loaders` adds or replaces an extension, `query` renames `three`. Extensions match case-insensitively.
- An unknown extension fails with `trisolid/vite: no loader for <ext>`.
- HMR (dev only, vite-api v2): the emitted module also imports `useLoader` and adds `import.meta.hot.dispose(() => useLoader.clear(handle))` and `import.meta.hot.accept(() => import.meta.hot.invalidate())`. The update reaches the `?three` module, then `invalidate()` sends it on to the importers. Tests start a real dev server and a WebSocket client. An importer with an HMR boundary gets a `js-update`. With no boundary, the server sends `full-reload`. A plain `accept()` stops at the `?three` module, and the tests fail if the code is changed to that.
- The URL import is relative to the asset folder (`./robot.glb?url`) and keeps other query params (`?v=2` gives `./robot.glb?v=2&url`). Root-absolute public files are not supported through `?three`, and the doc comment says so.
- The `loaders` doc comment and the `vite-env.d.ts` header show a `declare module '*.ktx2?three'` example.
- `packages/trisolid/tsdown.vite.config.ts`: Node build to `dist/vite/index.js` and `index.d.ts`, with its own `outDir` and clean.
- `packages/trisolid/vite-env.d.ts`: one `declare module '*.<ext>?three'` per default extension.
- `packages/trisolid/package.json`: `./vite` and `./vite-env` exports, `vite-env.d.ts` in `files`, `vite` peer `>=6.0.0` with `peerDependenciesMeta` optional, and `build` runs both configs. `vite` was already a devDependency (`^8.4.1`, the current version).
- Tests: `test/contract/vite.test.ts` (transform per extension, custom entry, replaced default, renamed query, unknown extension, a real Vite build of `test/vite/fixture/`, a missing-file build error, a dev server transform) and `test/vite/dist.test.ts` (built `.js` has only `node:` imports, no dynamic import or require, and loads under Node).

## Deviations

- None from vite-api v2. The dev-only HMR block and the extra `useLoader` import are the HMR behavior v2 describes. The build output has neither.
- The fixture build is an app build, not lib mode, because lib mode inlines assets as data URLs.

## Stubs left

- None.

## Gotchas

- The main tsdown config cleans its output folder except `vite/`, and the Node config writes and cleans `dist/vite`. Either build can run alone or in any order. The `clean` globs follow `--out-dir`, so tests that build into a temp folder never touch the shared `dist`.
- Dev HMR keeps the same asset URL. The Vite dev server sends `Cache-Control: no-cache` with an ETag, so the browser revalidates and gets the new file (checked by the review on Vite 8.4.1).
- `vite-env.d.ts` imports `trisolid` through the package self-reference, which resolves to `dist/index.d.ts`. Type-checking a consumer needs the package built.

## Proposed learnings

- Give each tsdown config of one package its own output folder, and exclude it from the other config's `clean` | a shared clean deletes the other build | packages/trisolid | yes

## Verification

- `pnpm build`: passed. Emits `dist/vite/index.js`, `index.js.map` and `index.d.ts`.
- `pnpm --filter trisolid exec vitest run test/contract/vite.test.ts test/vite`: 2 files, 22 tests passed.
- `pnpm test`: 467 passed, 4 failed, 64 todo. The failures are timeouts at 5000ms in `test/core/sync-children-timing.test.tsx` and `test/events/hover-model.test.tsx`, which are tracked separately.
- `tsc --noEmit` in `packages/trisolid`: no errors.
- `rtk proxy pnpm lint`: no errors (existing `no-explicit-any` warnings only).
- `pnpm format:check`: all files formatted.
- Mutation checks: removing `enforce: 'pre'` and adding `import 'solid-js'` to the plugin made the Vite build test and the dist test fail. Both were restored.

## Size

- Estimated M, actual M.
- Risk estimated low, measured low.
