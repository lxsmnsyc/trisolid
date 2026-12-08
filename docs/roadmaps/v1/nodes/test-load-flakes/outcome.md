# Outcome: test-load-flakes

## Built

- Per-test timeout of 30 s on the tests that do honestly large work, set with a named constant in each file:
  - `packages/trisolid/test/core/sync-children-timing.test.tsx`: `TEST_TIMEOUT` on all 4 tests.
  - `packages/trisolid/test/events/hover-model.test.tsx`: `HOVER_TIMEOUT` on the fast-check model test.
  - `packages/trisolid/test/contract/catalog.test.tsx`: `CATALOG_TIMEOUT` on the first test (one canvas per catalog component).
- The global timeout and `vitest.config.ts` are unchanged. `fast-check` `numRuns` and the 1,000 by 1,000 sizes are unchanged, so coverage is unchanged.

## Proof

Cause per file. None uses real timers or real `requestAnimationFrame` waits.

- `sync-children-timing`: CPU work, 1,000 flushes on 1,000 children per test. The 5 s default allows a 6x to 25x slowdown only.
- `hover-model`: CPU work, 300 runs of up to 40 commands, each run mounts a canvas. The 5 s default allows about an 11x slowdown.
- `catalog`: the first test mounts about 100 canvases in one test. Its time is small, and it grows with the catalog.

Load: 64 `yes > /dev/null` processes on 8 cores. Idle and load are one run each. Times in ms.

| Test                     | Idle | Load (before) | Load (after) |
| ------------------------ | ---- | ------------- | ------------ |
| sync replace 1,000       | 580  | 2234          | 1851         |
| sync append/remove       | 205  | 1653          | 1606         |
| sync alone replace       | 163  | 1407          | 1683         |
| sync move to front       | 280  | 2196          | 1827         |
| hover model (300 runs)   | 440  | 2047          | 1887         |
| catalog, every component | 126  | below 100     | 385          |

Before and after differ by run noise only, since the test bodies are unchanged. The tests did not fail at 64 `yes` even before the change. The old 5 s limit fails when the slowdown passes about 10x, which the parallel full-suite load did. The new limit allows 30 s.

- branch, 3 loaded runs of the three files: 22 of 22 passed each time.
- branch, `pnpm test` with no load: 45 files, 601 tests passed.

Mutations, one per file, each restored after:

- `src/core/sync-children.ts` line 138: skip `parent.remove(object)` in a single removal. 3 tests failed in `sync-children-timing`.
- `src/events/connect.ts` line 319: comment out the `leaveExcept` call in `handleLeave`. The `hover-model` test failed.
- `src/primitives/create-component.ts` line 115: build `Object` instead of the class. 11 tests failed in `catalog`.

## Deviations

- The brief allowed fewer runs or shared setup. Neither was needed, because the work is real and the sizes are the coverage. Only a per-test timeout was added.

## Gotchas

- The per-test timeout is the only guard against a slowdown above 10x. A bound inside a test (the 20 s `total` limit in `sync-children-timing`) does not stop a test that the runner already timed out.

## Verification

- `pnpm build`: passed.
- `pnpm test`: 45 files, 601 tests passed.
- `tsc --noEmit` in `packages/trisolid`: no errors.
- `rtk proxy pnpm lint`: exit 0, existing warnings only.
- `pnpm format:check`: passed after formatting the 3 test files.
- `pgrep yes`: no process left.

## Size

- Estimated S, actual S.
- Risk estimated low, measured low.
