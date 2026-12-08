# Outcome: diagnose-loader-unmount

Verdict: the bug is in three.js, not in trisolid or Solid. three's `FileLoader` leaves a URL marked as in flight when `new Request(url)` throws, and every later load of that URL never settles. The unmount plays no part. Next step: work around it in the examples/basic test, and open an issue (or a one-line PR) against three.js.

## Diagnosis

### Symptom

- Reported: in examples/basic, a test mounts `<Scene>` after an earlier test in the same file loaded `triangle` (`asset(GLTFLoader, '/triangle.gltf')`). The `<Loading>` fallback stays, and the `<Errored>` fallback never appears. The test passes alone. `useLoader.clear(triangle)` between the tests does not help.
- Seen at: `batch/v1` at 8acf001, jsdom 31, three 0.187.0, solid-js 2.0.5, vitest 5.1.2.

### Loop

- Command: two tests in one file in examples/basic. The first mounts `<Scene animate />`. The second mounts it again and waits for `error-fallback`. Run with `pnpm exec vitest run <file>` after `pnpm --filter trisolid build`.
- Result: red on every run (3 of 3), about 1 s per run, because `vi.waitFor` times out.
- Minimal reproduction: `packages/trisolid/test/loader/failed-load-retry.test.tsx`, test "reaches Errored on the second load of the same URL". It mounts `useLoader(asset(FileLoader, '/three-sync-throw.bin'))` in `<Errored><Loading>` twice. No glTF, no canvas, no unmount while loading. The parts that remain:
  - The real three `FileLoader`. The fake loader does not show the bug.
  - A URL that makes `new Request` throw. In jsdom any relative URL does: `TypeError: Failed to parse URL from /three-sync-throw.bin`, cause `TypeError: Invalid URL`.
  - Two loads of the same URL in one module graph.

### Hypotheses

| #   | Hypothesis                                                                                                            | Prediction                                                                                                               | Probe                                                                                                                                                                                     | Result                                                                                                                                                                         |
| --- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | The shared in-flight cache entry outlives its disposed first owner, and the rejection only reaches the disposed memo. | A fake load that is mounted, unmounted, mounted again and then rejected stays in `<Loading>`.                            | Test "reaches Errored when the shared in-flight promise rejects after the remount".                                                                                                       | Ruled out. The remount reads the same promise and reaches `<Errored>`.                                                                                                         |
| 2   | `clear` drops the cache entry but not the in-flight promise.                                                          | After unmount and `clear`, the second mount's own rejected load stays in `<Loading>`.                                    | Test "loads again and reaches Errored after clear drops the in-flight entry".                                                                                                             | Ruled out. A second request starts and its rejection reaches `<Errored>`.                                                                                                      |
| 3   | Solid 2.0's async memo misbehaves after dispose, or an error halt from the first test leaks into the second.          | A first test that fails and reaches `<Errored>` with no unmount while loading still passes the second test.              | examples/basic loop with a first test that waits for `error-fallback` before cleanup. Fake-loader test "loads again and reaches Errored when the first load rejected before the remount". | Ruled out. With the fake loader, both loads reach `<Errored>`. With `GLTFLoader`, the second test fails even with no unmount while loading, so the unmount is not the trigger. |
| 4   | The second `loadAsync` call never settles, so neither `<Errored>` nor the content can show.                           | Calling `new GLTFLoader().loadAsync('/triangle.gltf')` twice outside Solid: the first rejects, the second stays pending. | Plain vitest probe in examples/basic with a 500 ms race.                                                                                                                                  | Confirmed. First: `rejected: TypeError: Failed to parse URL from /triangle.gltf`. Second: `pending after 500ms`. A different URL still rejects at once.                        |

### Cause

- Flaw: `three/src/loaders/FileLoader.js` in three 0.187.0, also on three's `dev` branch at the time of writing.
  - Line 121: `loading[ url ] = [];` marks the URL as in flight in a module-level map.
  - Line 130: `const req = new Request( url, ... );` throws synchronously when the URL cannot be parsed.
  - Lines 280 and 304: `delete loading[ url ]` runs only in the `fetch` promise handlers, which never run after the throw.
  - Line 106: the next `load` of the same URL finds the stale entry, pushes its callbacks onto it and returns. Nothing ever calls them.
- Why it gives this symptom: the first load rejects, and trisolid's cache drops the failed entry as the loader-api contract asks (`packages/trisolid/src/loader/use-loader.ts:111`). The second `useLoader` calls `loadAsync` again, and three hands back a promise that never settles. The async memo stays pending, so `<Loading>` keeps its fallback and `<Errored>` gets nothing.
- Why the test passes alone: no earlier load left the stale entry.
- Why `clear` does not help: the stale entry lives in three's module scope, not in trisolid's cache.
- Why it looked tied to the unmount: app.test.tsx mounts `<Scene>` in every test, so the first load always happens in an earlier test. Whether the earlier test unmounts before or after the rejection does not matter.
- Same flaw elsewhere: every three loader built on `FileLoader` (`GLTFLoader`, `OBJLoader`, `FBXLoader` and the rest). `ImageLoader` and `TextureLoader` do not use `FileLoader` and were not checked. In a browser a relative URL does not throw, so users only hit this with a URL that fails to parse, such as `http://[`.
- trisolid: `use-loader.ts` behaves as the contract says. A loader that throws synchronously from `loadAsync` reaches `<Errored>` on every mount (test "reaches Errored twice in a row when loadAsync throws synchronously").
- Confirmed by: removing `.fails` from the minimal test turns it red with `expected '<b>wait</b>' to contain '<i>error</i>'`. That is the exact symptom. The four fake-loader tests that cover the same steps pass.

### Evidence

- Failing test: `packages/trisolid/test/loader/failed-load-retry.test.tsx`, "three FileLoader after a synchronous failure", marked `it.fails` (`pnpm --filter trisolid test`, expected fail on 8acf001).
- Guard tests in the same file, passing: remount with a shared in-flight promise, remount after a rejection, remount after `clear`, and a loader that throws synchronously.
- Seam: the test lives at the trisolid seam with the real three `FileLoader`. Remove `.fails` when three clears the mark on a synchronous throw.

### Fix options

| Option          | Change                                                                                                                                                                                                  | Reach                                   | Cost              | Undo                                                                               |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | ----------------- | ---------------------------------------------------------------------------------- |
| A (recommended) | examples/basic: in `model-error.test.tsx`, make the load fail with `vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockRejectedValue(...)` instead of a real jsdom fetch, and drop the separate-file note. | One example test file. No library code. | Test only.        | Reverts alone.                                                                     |
| B               | Upstream three.js: build the `Request` before `loading[ url ] = []`, or wrap it and call the error callbacks on a throw.                                                                                | Every `FileLoader` user.                | None at run time. | A three release. trisolid can only wait for it.                                    |
| C               | trisolid: give `FileLoader` an absolute URL in tests, for example through `vi.stubGlobal` of `Request` or a jsdom `url` option.                                                                         | Test setup of examples/basic.           | Test only.        | Reverts alone. Hides the real three bug and still depends on jsdom fetch behavior. |

- Not recommended: patching three's `loading` map from trisolid. It is module-private, and reaching it needs a fork or a patch-package entry.
- Not recommended: a timeout or retry in `useLoader`. It changes the public loader behavior to cover a bug in one loader.

### Verdict

- `not-a-bug` for trisolid. `fix-small` for the example test.
- Next:
  - A small roadmap node or a pr-author fix PR for examples/basic with option A. It owns `examples/basic/test/**`.
  - An issue against three.js for option B, written with the issue-author skill. Ask the user before opening it.
- Spent: about 25 tool calls. No budget was set.

## Built

- `packages/trisolid/test/loader/failed-load-retry.test.tsx`: four passing guard tests and one `it.fails` test with the real `FileLoader`.

## Verification

- `pnpm --filter trisolid test`: 32 files, 380 passed, 1 expected fail.
- `tsc --noEmit` in `packages/trisolid`: clean.
- `pnpm lint`: no errors. Warnings are the existing `no-explicit-any` ones.
- `pnpm format:check`: clean.
