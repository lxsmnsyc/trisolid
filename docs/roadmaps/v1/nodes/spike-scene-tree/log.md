# Log: spike-scene-tree

- Branch `spike/spike-scene-tree`, reset to `batch/v1`. No spike tests existed before.
- Read `solid-js` 2.0.5 `dist/solid.js`. A context provider returns two lazy memos: one reads `props.children`, one flattens it. Nothing runs until something reads the provider's result. A root that discards the result without reading it creates no children. The spike tests this.
- `Show` returns a `sync` memo. `For` is `mapArray`. `Loading` is `createLoadingBoundary` from `@solidjs/signals`, which has no DOM code.
- Tree tests pass in both root modes. Creation is breadth first: siblings run before the first sibling's children. Each parent still gets the right children, in source order.
- A pending read in a component body throws `PENDING_ASYNC_UNTRACKED_READ`. Without `Errored` it halts the reactive system for every later test in the file. Added `resetErrorHalt()` in `afterEach`.
- A pending read only in an effect compute does not make `Loading` pending. The fallback never shows.
- Under a pending `Loading` (pending `Show`), `createEffect` apply is held until the boundary resolves. Body code and `createRenderEffect` apply run at once. So only attach in `createEffect` apply keeps content out of the scene while the fallback shows.
- `createEffect` attach does nothing until the first flush. Tree tests call `flush()` after mount. Within one flush it removes before it adds, where body attach adds before it removes.
- Timing: `createRenderEffect` apply runs during creation. `createEffect` apply runs in a microtask after `createRoot` returns, before the first frame. Inside `render()` both run before `render()` returns.
- A component that returns an accessor reading its async props makes the boundary pending, so the whole boundary is held. `JSX.Element` excludes functions, so the return needs a cast.
- `children()` called in a 3D component before its provider creates the children under the grandparent.
- Fast check passes. `pnpm format:check` fails on 11 docs files outside this node, unchanged by this branch.
- Review round: rebased on `batch/v1` (e0a16d4).
- `PENDING_ASYNC_UNTRACKED_READ` is dev only. Added `vitest.prod.config.ts` in `test/spike/`. `resolve.conditions` alone still loaded the dev builds. Setting `NODE_ENV=production` in the config loads the prod builds. In prod the body read suspends to `Loading` and the component runs again after the data lands.
- The dev halt also calls `reportError`. The halt test spies on it so Vitest does not report an unhandled error.
- Swap order asserted raw per attach mode. `createEffect` attach removes before it adds.
- A microtask queued after mount runs after the `createEffect` apply.
- Option a (bare function) vs a' (memo), 60 position changes with one sibling: root reads 60 vs 0, sibling re-reads 60 vs 0. With a single child and option a, the root read did not re-run in a first draft, because the flattened value stayed `undefined`. The provider's flatten still re-ran.
