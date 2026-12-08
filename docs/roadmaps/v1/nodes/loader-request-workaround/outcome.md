# Outcome: loader-request-workaround

## Built

- `packages/trisolid/src/loader/assert-request-url.ts`: `assertRequestUrl(loader, url)`, not exported from `src/index.ts`.
  - It runs only when `globalThis.Request` exists and the loader is a three `Loader` instance.
  - It skips `ImageLoader`, `TextureLoader`, `CubeTextureLoader` and `ImageBitmapLoader`, subclasses included. They never use `FileLoader`.
  - It builds the URL the way `FileLoader.load` does: `loader.path + url`, then `loader.manager.resolveURL`.
  - It builds the same `Request` as FileLoader.js lines 130 to 136: `headers`, `credentials`, `priority` and `cache`. Only the abort signal is left out. A URL or header that `new Request` refuses throws there.
- `packages/trisolid/src/loader/use-loader.ts`: `loadRequest` calls `assertRequestUrl` inside the promise executor, before `loadAsync`. The throw becomes the rejection, and three never sets `loading[url]`, so its module-level map is never left with a stale entry.
- The cache key stays the URL as given. The rebuilt URL is used only for the check.
- The comment on `assertRequestUrl` names three 0.187 `src/loaders/FileLoader.js` lines 82, 84, 106, 121, 130, 280 and 304, and says to remove the function once three builds the `Request` before it sets `loading[url]`.
- `packages/trisolid/test/loader/failed-load-retry.test.tsx`:
  - The `it.fails` test is a normal test. It also checks that a direct `new FileLoader().loadAsync` of the same URL still rejects afterwards.
  - A real `GLTFLoader` with a relative URL reaches `<Errored>` on the first and the second load.
  - `useLoader` now runs in a `Model` component body instead of inside a JSX prop.
- `packages/trisolid/test/loader/assert-request-url.test.tsx`:
  - A custom loader that is not a three `Loader` loads a relative path.
  - `setPath` with an absolute base loads. `setPath` with a relative base rejects without calling `loadAsync`.
  - A URL modifier on the loader's `LoadingManager` that makes the URL absolute lets the load through.
  - A `TextureLoader` with an absolute URL, and a `TextureLoader` and an `ImageLoader` with a relative URL, load. Their `loadAsync` is overridden in a subclass, since jsdom loads no images.
  - A plain `class extends Loader` with a relative URL rejects without calling `loadAsync`, as loader-api v2 documents.
  - `setRequestHeader({ 'bad header': 'x' })` with an absolute URL rejects on the first and the second load, and a direct `FileLoader` load with that header still rejects instead of hanging.
  - The cache key is the URL as given: preload and read share one `loadAsync('a.bin')` call, and `clear(handle)` starts a second one.
- `examples/basic/test/model-error.test.tsx`: the `GLTFLoader.prototype.loadAsync` mock is gone. The real jsdom load of `/triangle.gltf` fails, and two tests in the same file both reach `error-fallback`.

## Proof

- base: `pnpm exec vitest run test/loader` in `packages/trisolid` with the `assertRequestUrl` call commented out: 5 of 27 failed. They are the FileLoader retry test (`expected '<b>wait</b>' to contain '<i>error</i>'`), the GLTFLoader test, the relative `setPath` test, the plain `Loader` subclass test and the bad header test.
- base, headers only: with only the `headers` line commented out, only the bad header test fails (`expected '<b>wait</b>' to contain '<i>error</i>'`).
- branch: the same command with the check in place: 3 files, 27 passed.

## Deviations

- After review, the gate skips the four image loaders and the check builds the full `Request` init, as loader-api v2 says. A check that only runs for loaders that go through `FileLoader` was weighed and dropped.
  - Detecting whether a loader's `load` goes through `FileLoader` is not possible from outside. `GLTFLoader` creates its `FileLoader` inside `load`.
  - Marking a URL only after its first load failed would leave the first trisolid load hanging when code outside trisolid poisoned the entry first, and it would block retries of other failures.

## Stubs left

- None.

## Gotchas

- Call `useLoader` once in a component body, as loader-api v2 says. `<Show read={useLoader(handle)} />` compiles to a prop getter, so each read makes a new memo. With a load that resolves, that loops and the vitest worker dies with `SIGABRT`. No dev guard was added.
- Remaining false-rejection risk: a user subclass of three `Loader` that does not use `FileLoader`, such as one that reads the file system in Node with a relative path. It is rejected with `Failed to parse URL`. loader-api v2 documents this. A plain class with `loadAsync` that does not extend `Loader` is not affected.
- Unguarded: the requests `GLTFLoader` makes after the `.gltf` file arrives. Its buffer loads (GLTFLoader.js about line 3147) and image loads (about line 3475) go through their own `FileLoader` and `ImageLoader` with URLs from the file. A bad URL there can still leave a stale `loading` entry in three. Only the top-level URL passed to `loadAsync` is checked.
- The `catalog-bundle` flake seen in the first round is gone after the rebase on `batch/v1`, which moved the tests that read `dist/` to a temp outDir.

## Proposed learnings

- In loader tests, create the `useLoader` accessor in a component body, never inside a JSX prop | a prop getter makes a new async memo on every read, and a resolved load then loops | `packages/trisolid/test/` | no

## Verification

Run one at a time, after the rebase on `batch/v1`:

- `pnpm build`: exit 0.
- `pnpm test`, run 1: `packages/trisolid` 33 files, 394 passed. `examples` 3 files, 6 passed.
- `pnpm test`, run 2: the same, 394 and 6 passed.
- `tsc --noEmit` in `packages/trisolid`: exit 0.
- `rtk proxy pnpm lint`: exit 0, 0 errors, 54 warnings, all existing `no-explicit-any`.
- `pnpm format:check`: "All matched files use the correct format."
- `pnpm e2e`: 1 passed, `tests/smoke.spec.ts` "renders the basic example in real WebGL".

## Size

- Estimated S, actual S.
- Risk estimated medium, measured low. The check runs only for three `Loader` instances other than the image loaders, and the cache key is unchanged.
