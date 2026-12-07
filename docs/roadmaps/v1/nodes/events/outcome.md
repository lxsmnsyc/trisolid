# Outcome: events

## Built

The events-api v2 runtime, with the fixes from the review round. The `useEvents` and `connectEvents` stubs are replaced, and every `it.todo` in `test/contract/events.test.tsx` is a real test.

| Module                                       | Contents                                                                                                                    |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `packages/trisolid/src/events/registry.ts`   | per-canvas `EventRegistry`: handler sets, the `active` set, cached raycast roots, hover and target records, pressed objects |
| `packages/trisolid/src/events/use-events.ts` | `useEvents`                                                                                                                 |
| `packages/trisolid/src/events/connect.ts`    | `connectEvents`: canvas listeners, one raycast per DOM event, propagation                                                   |

Tests:

- `test/contract/events.test.tsx`: 15 tests.
- `test/events/hover-model.test.tsx`: fast-check model test against a plain oracle, 300 runs of up to 40 commands. The scene has overlapping boxes under a parent `Group`, boxes with no handlers whose hits target the group, an `InstancedMesh`, and a box that calls `stopPropagation` while a flag is on. Commands move to one of 7 positions, leave the canvas, remove or add back a box or the `InstancedMesh`, and flip the flag. After each command the over, out, enter and leave log must match the oracle. At the end every over has its out and every enter its leave.
- `test/events/move-timing.test.tsx`: 1,000 pointermoves over 500 meshes under one `Group` with `onClick`. Prints the time.
- `test/events/connect.test.tsx`: 11 tests.
  - Down, up, double click, context menu and wheel handlers.
  - A click with no pointerdown before it.
  - Out, then leave, on removal while hovered.
  - A cursor set in enter is reset in leave when `<Show>` removes the hovered mesh.
  - Over and out on an ancestor with no flicker while the hits under it change.
  - `onPointerMissed` swapped on a mutable props object.
  - An object moved out from under another active object becomes a raycast root.
  - Leave behind `stopPropagation`.
  - Several `useEvents` calls on one object.
  - Listener removal on unmount.
  - `useEvents` outside a `Canvas`.
- Helpers: `test/events/pointer.ts` (`toClient`, `fire`, `click`) and `test/events/scene.tsx` (`Box`, `Group`, `InstancedBoxes`, `HookedBox`).

### Behavior

- **Registration.** `useEvents(object, handlers)` finds the canvas with `findThree()`. Outside a `Canvas` it does nothing. It adds `handlers` to the object's list, and `onCleanup` removes it. Several calls on one object each keep their own set, called in registration order.
- **Active set.** One `createRenderEffect` per `useEvents` call tracks all 11 event keys of `handlers`. The object is in `registry.active` while at least one of its sets has a handler. A handler added or removed later through props moves it in or out. Mutating a plain handler object does not: a plain object that starts with no handler is never raycast.
- **Reading handlers.** Each handler is read from its set when the event fires. Swapping one function for another needs nothing else.
- **Raycast.** One `intersectObjects` call per DOM event, recursive, sorted nearest first. Roots are the active objects with no active ancestor, filtered to those under `state.scene`. Descendants of an active object are raycast too, so a `Group` with `onClick` gets hits on its child meshes.
- **Root cache.** `registry.roots` holds the active objects with no active ancestor. It is cleared when the active set changes and on `added` or `removed` of any active object.
- **Matrices.** Only the camera's world matrix is updated per event. Object world matrices come from the last frame (`WebGLRenderer.render` updates them), so a raycast matches what was drawn.
- **Pointer.** NDC from `clientX - rect.left` over `state.size.width`, and the same for y. A size of 0 gives no hits.
- **Propagation.** Hits nearest first. Each hit walks from `hit.object` up through `parent`, calling the objects in `active`. Each object is called once per DOM event, at its nearest hit. For an `InstancedMesh` the key includes `instanceId`, so each instance counts on its own. `stopPropagation()` stops the walk and every farther hit.
- **Click.** `pointerdown` records the client position and every object it reached. `click` calls `onClick` only on objects reached by both the pointerdown and the click, and only when the distance from the pointerdown position is under 3 CSS pixels. A click with no pointerdown before it calls nothing.
- **Missed.** `onPointerMissed(nativeEvent)` is called on a click under 3 pixels that reaches no active object. A drag of 3 pixels or more never calls it. `props.onPointerMissed` is read at click time.
- **Target.** The target of a hit is the nearest active object on its path, keyed with `instanceId` when the target is the hit `InstancedMesh`. Several hits can share one target, for example two meshes with no handlers under one `Group` with handlers.
- **Hover, on `pointermove`.**
  1. Out, then leave, for records the pointer is no longer over at all.
  2. Walk the hits nearest first. Every hit records its target. A new target fires over on itself and each active ancestor, and the target record keeps that list as its path.
  3. Each active object on the hit's path, once per move: enter when it is not hovered yet, then move.
  4. When a handler stopped the walk, out and leave for the records behind the stop point.
- **Over and out.** Out fires on exactly the path the matching over reached, so they always pair. An ancestor gets over and out only when a target under it appears or goes. A `Group` over two meshes with no handlers sees no out and over while the pointer moves from both meshes to one of them. Out and leave cannot be stopped.
- **Canvas leave.** `pointerleave` fires out for every target record and leave for every hovered record, then clears both.
- **Removal while hovered: out, then leave.** When the owner of the last handler set of an object is disposed, out and leave fire before its handlers are removed. They use the stored hit and the last `pointermove` as `nativeEvent`, with empty `intersections`.
  - Out fires for every target record whose path holds the object, on that whole path.
  - Leave fires for every hovered record of the object or of a descendant.
  - An ancestor hovered through the object keeps its hover record. It gets its leave on the next move, unless another hit still reaches it.
- **Other events.** `pointerup`, `dblclick`, `contextmenu` and `wheel` call `onPointerUp`, `onDoubleClick`, `onContextMenu` and `onWheel` through the same propagation. The `wheel` listener is passive.
- **Disconnect.** Removes the 8 listeners and clears the hover, target and pressed records. Owners disposed after the disconnect fire no out or leave.
- **Per-event cost.** The `ThreeEvent` is built only when an object has a handler for that key. The sets the walk uses are reused across events. A handler that dispatches another DOM event on the canvas from inside a handler is not supported.

### What `instances` needs

- Call `useEvents(instancedMesh, handlers)` once, or let `bindProps` do it. Route by `event.instanceId`. `event.object` and `event.eventObject` are both the `InstancedMesh`.
- Enter and leave are per instance on the `InstancedMesh` itself: moving from instance 0 to instance 1 fires `onPointerLeave` with `instanceId` 0, then `onPointerEnter` with `instanceId` 1. Over and out follow the same rule. An ancestor of the `InstancedMesh` is entered once, with no per-instance split, but gets over and out per instance.
- Each instance counts as its own object for propagation, so two hits on two instances call the handler twice, nearest first.
- `onClick` on an `InstancedMesh` requires the pointerdown to have reached the mesh, not the same instance. A press on instance 0 and a release on instance 1 under 3 pixels apart calls `onClick` with `instanceId` 1. Instances can compare the down instance itself if it needs the stricter rule.
- The mesh needs a correct `boundingSphere` (`computeBoundingSphere()` after setting matrices). three raycasts an `InstancedMesh` against it first.

### What `testing` needs (`firePointer`)

- Dispatch on `view.state.canvas`. Use `PointerEvent` for `pointer*`, `WheelEvent` for `wheel`, and `MouseEvent` for `click`, `dblclick` and `contextmenu`.
- Set `clientX` and `clientY` from NDC: `clientX = (x + 1) / 2 * size.width`, `clientY = (1 - y) / 2 * size.height`. jsdom reports a zero rect, and `connectEvents` reads `state.size`. For a world point, `new Vector3(...p).project(camera)` after `camera.updateWorldMatrix(true, false)`.
- `click(view, at)` must send `pointerdown` first. A `click` with no `pointerdown` calls no `onClick`.
- `pointerleave` takes any position. Nothing is raycast.
- Send a `pointermove` before a `click` in tests that depend on hover. Hover state changes only on `pointermove`, never on `pointerdown` or `click`.
- Removing a hovered object now fires `onPointerOut` and then `onPointerLeave` for it, during the flush that disposes its owner.
- Update the scene's world matrices before dispatching: `connectEvents` no longer does, and the fake renderer does not. `test/events/pointer.ts` calls `view.scene.updateMatrixWorld()` in `fire`. Making the fake renderer's `render` call `scene.updateMatrixWorld()` would also work.
- `test/events/pointer.ts` has a working version (`toClient`, `fire`, `click`).

## Deviations

- `onClick` is the only event with the same-object and distance rule, as the contract says. `onDoubleClick` and `onContextMenu` fire on any hit.
- The `onPointerMissed` swap test is in `test/events/connect.test.tsx` and calls `connectEvents` directly. `test/helpers/render-canvas.tsx` copies options with an object rest, so a getter there is read once.
- The timing test is `test/events/move-timing.test.tsx`, not a file under `packages/trisolid/benchmarks`. `benchmarks/` is outside the owned paths.
- No changeset. `.changeset/` is outside the owned paths and the package is unreleased.

## Stubs left

- None in `src/events`. `src/testing/pointer.ts` still throws: the `testing` node replaces it.

## Gotchas

- `bindProps` registers every `Object3D` component, so each one has a handler set and one render effect from `useEvents`, even with no handler.
- A plain handler object passed to `useEvents` is read once for the active check (events-api v2 states this). Adding the first handler to it later does nothing. Pass a Solid props object, or start with the handler set.
- The root cache listens for `added` and `removed` on active objects only. Moving an object with no handler that sits between two active objects does not clear it. The inner active object can then stay covered or uncovered until the next change to the active set.
- A ray through the exact center of a `BoxGeometry` face hits both triangles of that face. Tests that count intersections should click off center.
- The fake renderer does not update world matrices, and `connectEvents` does not either. A test that moves an object must call `scene.updateMatrixWorld()` before the next pointer event.

## Proposed learnings

- Click off the center of a box face in raycast tests | the center lies on the edge of two triangles and gives 2 hits | `packages/trisolid/test` | no
- Type handler mocks as `vi.fn<() => void>()` | oxlint `strict-void-return` rejects a bare `vi.fn()` as a void handler | `packages/trisolid/test` | yes (lint)

## Verification

- `pnpm --filter trisolid test`: 21 files pass, 3 skipped (todo only). 283 tests pass, 26 todo (other nodes).
- `tsc --noEmit` in `packages/trisolid`: no errors.
- `rtk proxy pnpm lint`: exit 0, 0 errors. Warnings are the existing `no-explicit-any` in contract types and the loader.
- `pnpm format:check`: passes.
- `pnpm build`: passes.
- Mutations, each caught and restored: no ancestor skip in the raycast roots (1 test fails), no pressed check on click (1), `>` for the click distance (1), no leave before the move walk (4), no leave after a stopped walk (2), an untracked active check (1), no cleanup in `useEvents` (4).
- Review round mutations, each caught and restored:
  - targets keyed by the hit object instead of the nearest active object (the old flicker): the probe test and the model test fail.
  - no `registry.release` (removal drops silently): 3 tests fail, the model test included.
  - no leave after a stopped walk: 2.
  - no root cache clear on `changeActive`: 1.
  - no `added` and `removed` listeners: 1.

### Pointermove timing

`test/events/move-timing.test.tsx`, run 7 times each with `npx vitest run test/events/move-timing.test.tsx --silent=false` in `packages/trisolid`, same machine. The events are dispatched straight on the canvas. The "before" run puts the first-round `src/events` files back with the same test.

| Case                                             | Before, median | After, median |
| ------------------------------------------------ | -------------- | ------------- |
| 1,000 pointermoves, 500 meshes under one `Group` | 153.6 ms       | 46.4 ms       |

- Most of the gain is the dropped `updateWorldMatrix(true, true)` on each root, which walked all 500 meshes per event.
- The rest is the root cache, the reused sets and the lazy `ThreeEvent`.

## Size

- Estimated L, actual M. The propagation rules took most of the time. The core runtime needed no change.
- Risk estimated medium, measured medium. The review found over and out flicker and silent removal, both now fixed and covered by the model test. `instances` builds on the per-instance keys.
