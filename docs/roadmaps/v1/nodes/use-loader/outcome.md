# Outcome: use-loader

## Built

- `packages/trisolid/src/loader/use-loader.ts`: `useLoader`, `useLoader.preload`, `useLoader.clear`. The accessor is `createMemo(async () => ...)`, so `<Loading>` shows its fallback and `<Errored>` gets failures. The `Object.assign` keeps `/* @__PURE__ */`.
- `packages/trisolid/src/loader/asset.ts`: `asset()` returns `{ url, Loader, extend }`.
- Cache: a `WeakMap` from `Loader` class to `{ plain, byExtend, all }`. `plain` is the entry with no `extend`, `byExtend` is a `WeakMap` from `extend` function to `{ loader, results }`, and `all` is a set of `WeakRef`s to every entry of the class. `results` maps URL to the load promise. A dropped `extend` function frees its entry. One loader instance per class and extend function. A handle and the loader-and-URL form share an entry.
- A rejected load is removed from `results`, so the next read or `preload` loads again.
- `clear(Loader, url)` drops the URL in every extend entry of the class. `clear(handle)` drops it in the handle's own entry.
- Dispatch: the loader-and-URL form is chosen when `first.prototype.loadAsync` is a function. Anything else is a handle, a list, or an accessor of one. A loader with no URL throws `trisolid: useLoader needs a URL`.
- Tests: `packages/trisolid/test/contract/loader.test.tsx` (12 tests, no todos), `packages/trisolid/test/loader/use-loader.test.tsx` (extend sharing, `clear` on extend paths, handle accessors and lists, dispatch), helper `packages/trisolid/test/loader/fake-loader.ts` (controllable promises, a fresh class per test).

## Deviations

- None to the contract or the public types.
- Lint: `use-loader.ts` and `asset.ts` disable the `no-unsafe-*` rules for the whole file. The overload implementation takes untyped arguments, and the overloads give callers the types.

## Stubs left

- None.

## Gotchas

- `extend` must be a stable reference to share a loader. An inline arrow is a new function on every call, so each call makes its own loader instance and cache entry. A test shows this.
- A failed load stays failed for mounted readers until their input changes. `clear` does not re-run them.
- A `<Loading>` boundary that has resolved once keeps its old content while a changed input loads. The fallback shows only on the first load.
- The cache is keyed by `Loader` class and never emptied by a test. Tests need a fresh class each (`createFakeLoaderClass`).
- `clear` does not reload a mounted reader. It only affects the next read.
- A failed `preload` is swallowed, and the next `useLoader` read reports its own error.
- `Errored` passes its error as an accessor (`error()`).

## Proposed learnings

- Build a tracked async value with `createMemo(async () => ...)` and read inputs before the first await | Solid 2.0 tracks the synchronous part and routes pending and errors to `Loading` and `Errored` | `packages/trisolid/src` | no

## Verification

- `pnpm --filter trisolid test`: 9 files pass, 107 tests pass, 88 todo.
- `tsc --noEmit` in `packages/trisolid`: pass. The `rtk` wrapper cannot run `pnpm --filter trisolid typecheck`, so I ran `tsc` directly.
- `pnpm lint`: 0 errors, only `no-explicit-any` warnings.
- `pnpm format:check`: pass.

## Size

- Estimated M, actual S.
- Risk estimated low, measured low. The contract fit, with no change request.
