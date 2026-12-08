# Outcome: testing-frame-pending

## Built

`view.framePending()` from testing-api v3.

- `packages/trisolid/src/core/loop.ts`: `FrameLoop.framePending()` returns `!disposed && shouldTick()`. The new internal `getFrameLoop(state)` finds the loop of a canvas. Neither is exported from `trisolid`.
- `packages/trisolid/src/testing/render-canvas.tsx`: `CanvasView.framePending()` calls `getFrameLoop(state)?.framePending()`. It returns `false` when the view has no loop.
- `packages/trisolid/test/contract/testing.test.tsx`: 7 new tests in a `framePending` block.
- `packages/trisolid/README.md`: a `view.framePending()` item with a 6-line sample in the testing section. `test/readme/readme.test.tsx` has a running copy.

## Deviations

- `packages/trisolid/test/contract/types.test.ts` is outside the owned paths. Its `ExpectedView` type pin lacked `framePending(): boolean`, so `tsc --noEmit` failed. One line added to match contract v3.
- The brief says to expose the state through the handle that testing "already reaches". Testing only held the `step` function, so `getFrameLoop` is the new way in. `core/context.ts` is untouched.

## Stubs left

- None.

## Gotchas

- A mounted `useTime()` keeps `framePending()` true after `advance`, as the demand rule says. The README `Box` (R3F sample) calls `useTime`, so the README sample uses `<Mesh />`.
- `invalidate()` does nothing in `never` mode, so `framePending()` stays false there.
- After `unmount`, `framePending()` is false in every mode.

## Proposed learnings

- None.

## Verification

- `pnpm build`: passes.
- `pnpm test`: 47 files, 619 tests pass (rerun after the `types.test.ts` line: same result). `examples/basic`: 3 files, 6 tests pass.
- `tsc --noEmit` in `packages/trisolid`: first run failed on `types.test.ts` (see Deviations). After the fix: "TypeScript: No errors found".
- `rtk proxy pnpm lint`: 0 errors. Warnings are the existing `no-explicit-any` and `unbound-method`.
- `pnpm format:check`: "All matched files use the correct format." (after formatting the README).
- Mutations, each caught and restored:
  - `framePending` returns `true`: 7 tests fail.
  - `timeHolders > 0` replaced by `false` in `shouldTick`: the `useTime` test fails.
  - `step` no longer uses up a pending frame: 5 tests fail.

## Size

- Estimated S, actual S.
- Risk estimated low, measured low.
