# Outcome: instances

## Built

- `packages/trisolid/src/primitives/instances.tsx`: `Instances`, `Instance` and the exported `findInstanceHandlers(instances, instanceId)`.
- `packages/trisolid/test/contract/instances.test.tsx`: 10 tests. Every `it.todo` is a real test, the click one included.
- `packages/trisolid/test/primitives/instances.test.tsx`: 15 tests. Routing, handler getters, per-instance `onClick`, and a fast-check model test.
- `packages/trisolid/test/primitives/instances-batch.test.tsx`: 2 tests. Write batching and bounding sphere.
- `packages/trisolid/test/primitives/instances-events.test.tsx`: 7 tests on a real `Canvas` with the real `events` runtime and the helpers of `test/events`. Click routing, `instanceId` and `object` on the event, `stopPropagation` in an `Instance` handler, a handler added later, a missed click calling `onPointerMissed`, press on one instance and release on another, and a press ray that reaches two instances.

How it works:

- `Instance` returns a plain `Object3D` and records it in a module `WeakMap` with its props, color, mesh state and index. It binds each non-event prop with its own `createRenderEffect` (`setProp`, then queue the matrix). A separate effect handles `color` and queues the color. It does not use `bindProps`, so it never calls `useEvents`.
- `Instances` builds `new InstancedMesh(undefined, undefined, limit)`. `limit` is read once, default 1000. It resolves `props.children` once, splits the result into `Instance` objects and the rest, and passes the rest (geometry, material, other objects) to `syncInstanceChildren`.
- Index: a render effect over the `Instance` list sets each record's slot. It queues only records that are new or whose index changed, and drops records that went. Removed instances lose their mesh state, so they stop writing.
- `count` has its own render effect: `min(instances, limit, range)`. It writes nothing else.
- Writes are batched per mesh. A prop effect only queues its record and bumps a signal. One render effect then runs `flushDirty`: one `updateMatrix` plus `setMatrixAt` per queued record, `setColorAt` for queued colors, then one `needsUpdate` per buffer, one `boundingSphere = null` and one `invalidate`. The list effect runs the same flush directly.
- Updates run on change, not in `useFrame`.
- Instances past `limit` get no slot. A dev warning shows once per mesh.
- Events: `Instances` passes `bindProps` a merged props object with 11 getters. A getter returns its router only while `Instances` or some `Instance` has a function for that name, so a mesh with no listener is not raycast and `onPointerMissed` still fires. The set of active names is a memo over the `Instance` list and their props, so `useEvents` tracking sees changes.
- A router finds the `Instance` at `event.instanceId` and calls its handler. It then calls the handler of `Instances` itself, unless the `Instance` handler called `stopPropagation()`.
- `Instance.onClick` runs only when the pointerdown reached that instance. The `onPointerDown` getter turns on while any `Instance` has `onClick`. The router collects every `instanceId` of one pointerdown (one native event), because a ray through the side of a box reaches the next instance too and the registry calls the handler once per instance.

## Timing

`test/primitives/instances-batch.test.tsx`: 1,000 instances whose position, rotation and scale all read one signal, 10 changes with a `flush()` each. It prints the time with `--silent=false`.

| Build                                        | Time for 10 changes (ms) |
| -------------------------------------------- | ------------------------ |
| Before (one matrix write per prop effect)    | 48.1, 49.7, 49.9         |
| After (one batched write per mesh and flush) | 35.2, 40.4               |

- Before: 3 `updateMatrix` calls per instance per change and 3 `instanceMatrix.version` bumps.
- After: 1 `updateMatrix` per instance and 1 version bump per change, which the test pins.
- Most of the remaining time is the 3,000 prop effects that re-run (Solid prints `HUGE_FAN_OUT` for this on purpose).

## Deviations

- None for the pointer tests: the end-to-end tests run on `events` (rebased on `batch/v1` 8b27c22). The mocked `useEvents` tests stay for the getters and the router details.
- `Instance` skips `bindProps` and sets props itself, so an unreachable object is never registered for raycasting. The prop semantics are `setProp`'s, the same as `bindProps`.
- `Instances` does not support `dispose={false}`. It always disposes its own `InstancedMesh` on cleanup. The contract has no such prop on `Instances`.
- The router wraps `event.stopPropagation` while the `Instance` handler runs, and puts it back after. This is how `Instances` honors the stop without a flag on `ThreeEvent`.
- Rebased on primitives-api v6 (`limit` default 1000, one warning per mesh, `Instance` as a direct child). No change request.

## Stubs left

- None.

## Gotchas

- Nested `Instance`: an `Instance` inside a `Group` or any other component is not a direct child. `Instances` finds `Instance` objects only in its own resolved children, so a nested one is added to the mesh as a plain child (the sync adds any `Object3D`) and draws nothing. Contract v6 says so.
- Lazy bounding sphere: `InstancedMesh.raycast` calls `computeBoundingSphere` when `boundingSphere` is `null`. Every matrix flush sets it to `null`, so the first raycast after a change costs O(count). A scene that moves instances on every frame pays that on each pointer event.
- Hover keyed by `instanceId`: the registry tracks hover per object, and `Instances` only routes the id of each event. If instances reorder or one unmounts while the pointer is over it, `onPointerOut` and `onPointerLeave` can go to the instance that now holds that index, or never fire. Nothing re-sends them on reorder.
- `BufferAttribute.needsUpdate` is a setter only: it bumps `version`. Reading it returns `undefined`. Tests compare `version`.
- The registry's own `onClick` rule needs only the mesh to be reached by the pointerdown. `Instances` adds the per-instance rule on top, so the handler of `Instances` itself still gets a click that moved between two instances, and an `Instance` handler does not.
- Tests that move instances must call `scene.updateMatrixWorld()` before firing (`test/events/pointer.ts` `fire` does).
- Writing slot `i` for every instance on each list change is O(n) only for instances whose index changed. A single insert near the front still rewrites all slots after it.
- A flaky failure of `advances the timer by the time between frames` (`test/core`) showed once while a mutation was applied. It passed on every other run.

## Proposed learnings

- Resolve children once and split the result, never call `children()` twice on the same JSX | each call creates the child components again | `packages/trisolid/src/primitives` | no
- Mock `../events/use-events` to capture the handlers a component registers | tests then do not depend on the events implementation | `packages/trisolid/test` | no
- Queue writes in a per-mesh set and flush in one render effect | many prop effects then cost one buffer update | `packages/trisolid/src/primitives` | yes (version bump test)

## Verification

- `pnpm --filter trisolid test`: 28 files pass, 1 skipped. 354 tests pass, 10 todo (other nodes).
- `tsc --noEmit` in `packages/trisolid`: no errors.
- `rtk proxy pnpm lint`: 0 errors. The warnings are the existing `no-explicit-any` ones.
- `pnpm format:check`: passes.
- `pnpm build`: passes.
- Mutations, each caught and restored:
  - First round: `record.index` not updated on reorder (2 tests), `findInstanceHandlers` ignoring `instanceId` (4), `count` ignoring `range` (1).
  - Review round: handler getters always return the router (3 tests), list effect writes only on new state and not on index change (2), bounding sphere not cleared (2), click check removed (1).

## Size

- Estimated M, actual M.
- Risk estimated medium, measured medium. The end-to-end click is untested until `events` lands.
