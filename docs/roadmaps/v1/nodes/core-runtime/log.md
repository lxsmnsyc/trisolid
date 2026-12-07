# Log: core-runtime

## 2026-12-08

- Branch renamed to `feat/core-runtime`, reset to `batch/v1` at `8d1644a`. All core modules were still stubs.
- Checked against installed sources: `createRenderEffect(compute, effect, options)`, `createSignal(value, { ownedWrite })`, `children`, `untrack`, `flush`, `useContext` (throws `ContextNotFoundError` for a default-less context), `DEV` from `solid-js`. `createStore` has no `ownedWrite` option, so the canvas size uses two signals.
- three 0.187 `Timer`: `update(timestamp)` subtracts a private `_startTime` set in the constructor. The loop runs one update at timescale 0 at creation, so elapsed starts at exactly 0 and test steps give exact deltas.
- jsdom reports `document.hidden === true`, so `timer.connect(document)` would zero every delta. The canvas connects the timer only when no `CanvasTestContext` is provided.
- `types.test.ts` (frozen) pins `ThreeInternals`, so the `time` field the brief asked for fails `tsc`. The time signal lives on the internal `FrameLoop` instead. Change request item 3.
- `Color` has `setScalar`, so `color={0xff0000}` became gray under the contract rule. Excluded `Color`. Change request item 2.
- The `.copy()` rule would write into a user's geometry on a second `geometry` prop change. `.copy()` is limited to targets with `.set()`. Change request item 1.
- Coordinator heads-up: keep the demand-mode rule of `useTime` in one place. Then core-api v5 decided it: a mounted `useTime` keeps `demand` rendering every frame. Implemented with `FrameLoop.holdTime()` and `shouldTick()` in `loop.ts`. Test: "renders every frame in demand mode while a caller is mounted, and stops after it unmounts".
- Mutations run, each caught, then restored: no `placeInOrder` (3 failures), no `settingTime` guard (1), unsorted subscriptions (2), no `Color` exclusion (2), no `timeHolders` in `shouldTick` (1).
- Lint needed type guards (`isObject3D`, `isAttribute`) instead of `instanceof` on `Object3D<any>`, and `Reflect.apply` for method calls in `setProp`.

## 2026-12-08, review round

- Rebased on `batch/v1` `c646fdc` (core-api v6, docs only).
- `tick` schedules the next frame in a `finally`. Tests: a throwing callback and a throwing render, next frame renders.
- `step` always runs one frame. Contract tests for `demand`, `never`, the exported `invalidate` and the v5 `useTime` rule moved to the rAF loop with `test/core/frame-queue.tsx`.
- Subscriptions: copy-on-write during a frame, with a `removed` flag so a callback removed mid-frame is skipped. Test added.
- `syncChildren`: reused buffers, `isInOrder` check before `placeInOrder`, one-pass removal of several objects. Timing test added. Medians moved by 2% to 9%, sync alone within noise. The O(n) passes per apply dominate.
- `setProp` assigns an instance of another class on a `.set()` target (`scene.background` texture test).
- First size read only when the wrapper `isConnected`.
- `bindProps` calls `useEvents` for every `Object3D` target.
- Mutations: no `removed` skip (1 failure), no `finally` in `tick` (2). Both restored.
