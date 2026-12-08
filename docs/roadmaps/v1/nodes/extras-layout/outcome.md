# Outcome: extras-layout

## Built

- `packages/trisolid/src/extras/center.tsx`: `Center`, `CenterProps`, `CenterHandle`.
  - Returns an outer `Group` with one inner `Group`. The resolved children sync into the inner group through `syncInstanceChildren`. Props bind on the outer group with `bindProps`.
  - It resolves the children once with `children()` and passes that accessor to the sync, so the sync and the measure read the same value. A `createEffect` keyed on the resolved children measures after the sync.
  - It measures the inner group in the local space of the outer group (the outer `matrixWorld` is set to identity during the measure and restored), so the group's own position, rotation and scale do not change the offset.
  - Center re-measures when its children or any side or disable flag change.
  - Side flags follow drei: `top` puts the box above the origin (lowest `y` at 0), `bottom` below, `left` left of it (highest `x` at 0), `right` right of it, `front` at `+z` (lowest `z` at 0), `back` at `-z`. `disable*` leaves that axis offset at 0.
  - `onCentered` gets a copy of the measured box, in the local space of the `Center` and before the offset. An empty box does not call it and leaves the offset at 0.
  - `handle` is called once with `{ recenter }`.
  - On unmount the offset is reset and the inner group is removed.
- `packages/trisolid/src/extras/bounds.tsx`: `Bounds`, `useBounds`, `BoundsProps`, `BoundsApi`.
  - Returns one `Group` that holds the children. A context provider wraps the children, so `useBounds()` works inside them and throws `trisolid: useBounds must be used inside <Bounds>` outside.
  - Two effects. The first, keyed on the resolved children, only calls `refresh()`, so a dolly by the user stays when a child is added. The second, created after it, runs on mount and when `margin`, `clip`, `controls` or the default camera change. It calls `fit()` unless `fit={false}`. `observe` adds an effect on the canvas size that calls `fit()` on a change, not on its first run.
  - `refresh(object?)` stores the world-space box of `object` or of the group. `fit()` fits to the stored box.
  - Fit math uses the bounding sphere of the box, with radius `r`. The camera keeps its direction from the box center.
    - Perspective: `distance = r * margin / sin(min(vfov/2, hfov/2))`, with `hfov/2 = atan(tan(vfov/2) * aspect)`.
    - Orthographic: `zoom = min(right - left, top - bottom) / (2 * r * margin)`, camera at `r * (1 + margin)` from the center.
    - `clip`: `near = max(distance - r, r / 1000)`, `far = distance + r`.
    - Without `controls` the camera calls `lookAt(center)`. With `controls`, `target` is set to the center and `update()` is called.
  - A module-level `WeakMap<Camera, { pose, count }>` holds one pose per camera: position, quaternion, `near`, `far`, `zoom` and the target of each controls object that a fit moved. The count is the number of `Bounds` holding the camera. The first fit saves the pose, and the last unmount restores it, in either order. A new default camera releases the old one.
- Tests:
  - `packages/trisolid/test/contract/extras/center.test.tsx`: 20 runtime tests added, no `it.todo` left.
  - `packages/trisolid/test/contract/extras/bounds.test.tsx`: 27 runtime tests added, no `it.todo` left. It covers a perspective camera on wide and tall canvases, an orthographic camera, `observe`, `clip`, `controls`, `useBounds`, children change, no animation and the restore, a setting change per prop, two `Bounds` on one camera in both unmount orders, and the restore of a rotated or zoomed camera.
  - `packages/trisolid/test/extras/layout/center.property.test.tsx`: a fast-check property. For random boxes, side flags, disable flags and group position, scale and rotation, the box in the local space of the `Center` ends at the place the flags name, and a disabled axis keeps its place (100 runs, epsilon 1e-4 for float32 vertices).

## Deviations

- `Bounds` restores the camera quaternion and `zoom` too. The contract names position, `near`, `far` and target. A fit turns the camera and an orthographic fit changes `zoom`, so the restore needs both.
- `Bounds` fits the bounding sphere of the box, not its axis-aligned extent. The fit is the same from any direction, and the box always lies inside the view. A cube looks smaller than with a tight box fit.
- `onCentered` reports the box before the offset. The contract does not say which.
- `refresh(object?)` returns `void` as the contract says, so drei's `refresh(obj).fit()` chain does not exist. Call `refresh(obj)` then `fit()`.
- A change of children refreshes the box only. The camera moves on mount, on a change of `margin`, `clip`, `controls` or the camera, on an `observe` resize and on `fit()`.

## Stubs left

- `src/not-implemented.ts` stays. `extras-assets`, `extras-controls`, `extras-environment` and `extras-html` still call it. The node that removes the last call deletes it.

## Gotchas

- Do not read `props.children` twice in a component body. The compiled getter builds the elements again each time. Resolve once with `children()` and pass a wrapper `{ get children() { return resolved(); } }` to `syncInstanceChildren`.
- Read `useThree().camera` inside `untrack` in a callback. A bare read in an effect callback logs `STRICT_READ_UNTRACKED`.
- The `OrbitControls` constructor calls `update()`, which changes a camera position by float error. A test that compares the restored position must take its start value after the constructor.
- A user effect (`createEffect` apply) runs after the render effect that syncs the children, so the measure sees the synced objects.
- `Ref<T>` from `solid-js` is a function, an array or `undefined`. `Reflect.apply` calls it without a cast, since `typeof ref === 'function'` leaves `T & Function`.
- `oxfmt` and `oxlint` here reject `=> (x = y)` in a callback typed `void` (`strict-void-return`). Use a block body.
- macOS `sed -E` does not read `\w`. Use python for regex edits.
- The full `pnpm test` run fails `test/events/hover-model.test.tsx` (timeout) or `test/core/sync-children-timing.test.tsx` while other workers load the machine. Both pass alone.

## Proposed learnings

- Resolve `props.children` once with `children()` and share the accessor | reading `props.children` twice builds the JSX twice | `packages/trisolid/src` | no
- Measure in an effect keyed on the resolved children, never in `useFrame` | the box changes only when children change | `packages/trisolid/src/extras` | yes (the "not on every render" tests)

## Verification

- Mutations, each caught and restored:
  - `disableX` ignored: 2 tests fail (the axis test and the property).
  - Measure effect not keyed on the children: 1 test fails.
  - Bounds restore removed on unmount: 1 test fails.
  - `outer.matrixWorld.identity()` removed in `Center`: the scaled and rotated parent test fails.
  - Restore of quaternion or zoom removed, or the camera count ignored: the rotation, zoom and two-`Bounds` tests fail.
  - `min(vertical, horizontal)` replaced by `vertical`: 2 tests fail.
- `pnpm build` in `packages/trisolid`: passes, 41 files.
- `pnpm test` in `packages/trisolid`: 43 files. Last run: 42 pass, 1 fails (`hover-model.test.tsx`, a timeout under load). 457 tests pass, 56 todo (other nodes). The hover and timing tests pass when run alone.
- `tsc --noEmit` in `packages/trisolid`: no errors.
- `rtk proxy pnpm lint`: exit 0, only the existing `no-explicit-any` warnings.
- `pnpm format:check`: all matched files use the correct format.

## Size

- Estimated M, actual M.
- Risk estimated low, measured low.
