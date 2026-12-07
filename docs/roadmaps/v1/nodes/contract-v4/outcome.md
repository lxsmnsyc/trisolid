# Outcome: contract-v4

## Built

The returned-object tree works on Solid 2.0.5. Every case in the spike passes under `createRoot` and under `render()`. The source now matches core-api v4 and primitives-api v3 with stub bodies.

### Returned-tree spike

`packages/trisolid/test/spike/returned-tree.test.tsx` uses plain `Object3D`s, an `Obj` component that binds `name` with its own `createRenderEffect` and returns its object, and a minimal `syncChildren(parent, resolved)` copied from the shape of `insert` in `@solidjs/web`. Each case runs under `createRoot` and under `render()` through a `FakeCanvas` that renders `<div />`. 14 tests, 14 pass.

| Case                                | Result | Evidence                                                                                                                                                                                                                                                                                                      |
| ----------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Configured before attach            | pass   | Log `name a`, `name a1`, `add a1 to a`, `add a to root`. Under `render()` the container holds only `<div></div>`.                                                                                                                                                                                             |
| Prop change keeps the object        | pass   | Changing `name` logs only `name b`. The root still holds the same object.                                                                                                                                                                                                                                     |
| `Show` add and remove               | pass   | Off logs `name off`, `dispose on1`, `dispose on`, `remove on1 from on`, `remove on from root`, `add off to root`. On again restores `['static', 'on']`.                                                                                                                                                       |
| `For` keyed by reference            | pass   | `[a, b]` to `[b, c, a]` logs only `name c`, `add c to root`, and the root children are `['b', 'c', 'a']` with the `a` and `b` objects kept. `[c]` disposes and removes `a` and `b`.                                                                                                                           |
| `For` keyed by a function           | pass   | Exact log `name c`, `dispose b`, `name a2`, `remove b from root`, `add c to root`. No `dispose a` and no `add a2 to root`: the keyed object stays and only its prop changes.                                                                                                                                  |
| `Loading` with a pending bound prop | pass   | While pending the root holds `['fallback']`. After the data resolves the root sync effect applies exactly once, with children `['model', 'sibling']`, so no `[]` or `['model']` state is seen. Log `dispose fallback`, `name model`, `remove fallback from root`, `add model to root`, `add sibling to root`. |
| Cleanup order on dispose            | pass   | `dispose a1`, `dispose a`, `remove a1 from a`, `remove a from root`. Owner cleanups run child first, then `syncChildren` cleanups take objects off their parents.                                                                                                                                             |

No dev warnings appear in the run. The log orders were recorded from the first run: my guessed orders differed, the behavior did not.

### Module layout

Paths are under `packages/trisolid/`. The owner is the node that edits the module from now on. Rows not listed are unchanged from `nodes/core-contract/outcome.md`.

| Module                               | Holds                                                                                                                                                         | Owner                                |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `src/index.ts`                       | the public barrel, now with `useTime` and `UseTimeOptions`, without `ParentContext`, `useParent`, `useObject3D`, `applyProp`                                  | frozen                               |
| `src/core/types.ts`                  | contract types, plus `Attach`, moved here so core does not import primitives                                                                                  | frozen                               |
| `src/core/context.ts`                | `ThreeContext`, `ThreeInternals`, `ThreeInternalsContext`, `CanvasTestHooks`, `CanvasTestContext`                                                             | frozen                               |
| `src/core/canvas.tsx`                | `Canvas`                                                                                                                                                      | `core-runtime`                       |
| `src/core/loop.ts`                   | `useFrame`, `invalidate`                                                                                                                                      | `core-runtime`                       |
| `src/core/use-three.ts`              | `useThree`                                                                                                                                                    | `core-runtime`                       |
| `src/core/use-time.ts`               | `useTime`, `UseTimeOptions`                                                                                                                                   | `core-runtime`                       |
| `src/core/bind-props.ts`             | `setProp(target, key, value)` with the setting rules, `bindProps(target, props, skip)` with one render effect per prop                                        | `core-runtime`                       |
| `src/core/sync-children.ts`          | `syncChildren(parent, resolved: Accessor<unknown>)`, where the caller resolves with `children()`, `setAttach(child, attach)`, `getAttach(child)`              | `core-runtime`                       |
| `src/primitives/create-component.ts` | `createComponent`, `ThreeProps`, re-export of `Attach` from `core/types.ts`                                                                                   | `create-component`                   |
| `src/primitives/primitive.tsx`       | `Primitive` (doc: returns the object, with props, events and children)                                                                                        | `primitives-catalog`                 |
| `src/primitives/instances.tsx`       | `Instances`, `Instance` (doc: `Instance` returns an `Object3D` never added to the scene)                                                                      | `instances`                          |
| `test/spike/returned-tree.test.tsx`  | the returned-tree proof above                                                                                                                                 | frozen, reference for `core-runtime` |
| `test/contract/core.test.tsx`        | todos for the returned tree (resolved order included), prop bindings, setting rules, `Loading`, `Errored`, `useTime` both modes, context errors, Canvas, loop | `core-runtime`                       |
| `test/contract/primitives.test.tsx`  | type tests, todos for dotted `attach`, `args` rebuild swapping the returned object, nested object props, no dash paths                                        | `create-component`                   |
| `test/contract/instances.test.tsx`   | todos, now with indices in resolved order, per-instance render effects, `count`, `Instance` never in the scene                                                | `instances`                          |
| `test/contract/catalog.test.tsx`     | todos, `Primitive` row now says it returns its object and syncs children                                                                                      | `primitives-catalog`                 |
| `test/contract/types.test.ts`        | checks `useTime` and `UseTimeOptions`, drops the removed names                                                                                                | frozen                               |
| `test/contract/barrel.test.ts`       | core list is `Canvas`, `useThree`, `useFrame`, `invalidate`, `useTime`                                                                                        | frozen                               |

Removed: `src/core/object3d.ts`, `src/core/apply-prop.ts`. `tsdown.config.ts` now names `ThreeContext` and `ThreeInternalsContext` in its shared-chunk comment.

## Deviations

- Components need no cast. The brief says to return the instance with `as unknown as JSX.Element`. In Solid 2.0.5, `JSX.Element` includes `RenderedElement = object & { call?: never; apply?: never; bind?: never }` (`solid-js/types/types.d.ts`), so an `Object3D` is assignable and oxlint reports the cast as `no-unnecessary-type-assertion`. Return the object directly. core-api on `batch/v1` now says the same.
- The internal signatures of `bind-props.ts` and `sync-children.ts` are mine. No contract fixes them. `core-runtime` may change them.
- `Attach` moved from `src/primitives/create-component.ts` to `src/core/types.ts`. `create-component.ts` re-exports it, so the public type is unchanged.
- The old spike tests in `test/spike/` (with their own test-local `ParentContext`) stay. They still hold the effect-kind and body-read evidence.
- No changeset. `.changeset/` is outside the owned paths and the package is unreleased.

## Stubs left

- `core-runtime`: `Canvas`, `useThree`, `useTime`, `useFrame`, `invalidate`, `setProp`, `bindProps`, `syncChildren`, `setAttach`, `getAttach` throw.
- Other nodes: unchanged from `nodes/core-contract/outcome.md`.

## Gotchas

- Show builds its new branch (`name off`) before it disposes the old one. A dispose step must not assume the replacement does not exist yet.
- A `Loading` fallback's owner is disposed before the parent's reconcile removes its object, in the same flush. Disposing geometry there is safe, because no frame renders in between.
- Owner cleanups run before the `syncChildren` cleanup of the same owner. A component's `onCleanup` sees its children still attached.
- `syncChildren` in the spike takes every child off its parent on dispose, because the root can be a user `scene`. Nested parents repeat that work for a subtree that is going away. `core-runtime` can skip it for non-root parents if it measures a cost.
- `syncChildren` puts synced `Object3D`s in resolved order, in the slots they already hold in `parent.children`, so objects it does not own (for example in a user `scene`) keep their places. It writes `parent.children[slot]` directly, which fires no `added` or `removed` event for a move.
- `useTime` needs a per-canvas time signal. `ThreeInternals` holds only `setDefaultCamera`, so `core-runtime` must add the signal through a context it owns or a change request.

## Proposed learnings

- Return the three object from a component with no cast | Solid 2.0.5 `JSX.Element` accepts any non-callable object | `packages/trisolid/src` | yes (oxlint `no-unnecessary-type-assertion`)
- Resolve children in a render effect compute and reconcile in its apply, like `insert` | it is what makes `Loading`, `Show` and `For` swap objects in one flush | `packages/trisolid/src/core` | yes

## Verification

- `pnpm --filter trisolid test`: 11 files pass, 5 skipped (todo only). 130 tests pass, 107 todo.
- `pnpm exec vitest run test/spike/returned-tree.test.tsx`: 14 pass.
- `pnpm exec vitest run -c test/spike/vitest.prod.config.ts`: 3 pass.
- `tsc --noEmit` in `packages/trisolid`: passes.
- `pnpm lint`: exit 0, 0 errors. Warnings are `no-explicit-any` in contract types only.
- `pnpm format:check`: passes.
- `pnpm build`: passes. 51 `/* @__PURE__ */ createComponent` calls and `const useLoader = /* @__PURE__ */ Object.assign(` in `dist/index.jsx`.

## Size

- Estimated M, actual M.
- Risk estimated medium, measured low. Every spike case passed on the first behavior check and both contracts compiled as written. The remaining risk is in `core-runtime`, which implements the stubs.
