# Log: contract-v4

## Returned-tree spike

- Read `insert`, `insertExpression`, `normalize` and `reconcileArrays` in `@solidjs/web` 2.0.5 (`dist/web.js`). `insert` runs one `createRenderEffect` (options `transparent`, `sync`) whose compute calls `flatten(accessor(), { skipNonRendered: true })` and whose apply reconciles the old node list against the new one. The test's `syncChildren` copies that shape: compute collects the `Object3D`s of `children()`, apply removes the gone ones and adds the new ones. Order inside `Object3D.children` is not reconciled, as the spike outcome noted.
- `children()` in `solid-js` 2.0.5 is two lazy memos (`fn`, then `flatten`). Reading it in the render effect compute is what creates the child components.
- First run: 8 of 14 tests passed. The 6 failures were my guessed log orders, not behavior. Recorded orders:
  - Show off: `name off`, `dispose on1`, `dispose on`, `remove on1 from on`, `remove on from root`, `add off to root`. Show builds the new branch before it disposes the old one, and the root swaps both in one apply.
  - Loading resolve: `dispose fallback`, `name model`, `remove fallback from root`, `add model to root`, `add sibling to root`. The fallback owner is disposed before the reconcile removes its object.
  - Root dispose: `dispose a1`, `dispose a`, `remove a1 from a`, `remove a from root`. Owner cleanups run child first, then the `syncChildren` cleanups take objects off their parents.
- No dev warnings (`STRICT_READ_UNTRACKED` or other) in the run.
- `JSX.Element` in Solid 2.0.5 is `RenderedElement | ArrayElement | string | number | boolean | null | undefined`, where `RenderedElement = object & { call?: never; apply?: never; bind?: never }` (`solid-js/types/types.d.ts`). An `Object3D` is assignable, and oxlint flags `as unknown as JSX.Element` as `no-unnecessary-type-assertion`. Components return the object with no cast.

## Source

- Removed `src/core/object3d.ts` and `src/core/apply-prop.ts`, `ParentContext` from `context.ts`, `useParent` from `use-three.ts`.
- Added stubs `src/core/bind-props.ts` (`setProp`, `bindProps`), `src/core/sync-children.ts` (`setAttach`, `getAttach`, `syncChildren`), `src/core/use-time.ts` (`useTime`, `UseTimeOptions`).
- `sync-children.ts` imports the `Attach` type from `primitives/create-component.ts`. Type-only, so no runtime cycle.
- `use-three.ts` now has one export and needs the `import/prefer-default-export` disable, like the other one-export stubs.
- No change request. Both Interface blocks compile as written. `types.ts` keeps the earlier deviation of dropping the unused `Accessor` and `OrthographicCamera` imports.

## Review round 1

- Rebased on `batch/v1` (docs only).
- The spike `syncChildren` now puts synced objects in resolved order with `placeInOrder`: it finds the slots the synced objects hold in `parent.children` and writes them back in resolved order. The reference-keyed `For` reorder gives `['b', 'c', 'a']`.
- The root sync effect records its child names after every apply. After the `Loading` data resolves there is exactly one apply, `['model', 'sibling']`.
- The function-keyed `For` case asserts the exact log `name c`, `dispose b`, `name a2`, `remove b from root`, `add c to root`.
- `syncChildren(parent, resolved: Accessor<unknown>)` is the one signature. `Attach` moved to `core/types.ts` and `create-component.ts` re-exports it.
- `tsdown.config.ts` comment names `ThreeContext` and `ThreeInternalsContext`.
- Todos added: `Errored` fallback and reset, resolved order after a reorder, and four `Instances` behavior lines.
