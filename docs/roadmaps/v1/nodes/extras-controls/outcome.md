# Outcome: extras-controls

## Built

- `packages/trisolid/src/extras/orbit-controls.tsx`: `useOrbitControls`, `OrbitControls`, `OrbitControlsProps`.
  - A `createMemo` builds `new OrbitControls(camera)` from `useThree().camera`, so a new default camera rebuilds it.
  - `bindProps(instance, props, skip)` binds every other prop one at a time. `target` has its own render effect: `setProp`, then `update()` so the camera turns to the target, then `invalidate()`.
  - `change` calls `useThree().invalidate()` and `onChange`. `start` and `end` call `onStart` and `onEnd`. The handlers get a DOM `Event` with the three event's `type`.
  - `useFrame` calls `update(delta)` only while `enableDamping` or `autoRotate` is on.
  - A `createEffect` connects the controls to the canvas after mount and disposes them in its cleanup.
- `packages/trisolid/src/extras/pointer-lock-controls.tsx`: `usePointerLockControls`, `PointerLockControls`, `PointerLockControlsProps`.
  - The same memo, effect and `bindProps` shape. `change` calls `invalidate()` and `onChange`. `lock` and `unlock` call `onLock` and `onUnlock`.
  - `selector` that is invalid or matches nothing warns in dev (`trisolid: ...`) and locks nothing.
  - A second effect adds a `click` listener that calls `lock()`. It is on the canvas, or on `document.querySelector(selector)` when `selector` is set. It follows `selector` and the rebuilt instance.
- Tests: every `it.todo` in `test/contract/extras/orbit-controls.test.tsx` (11 behaviors) and `test/contract/extras/pointer-lock-controls.test.tsx` (8 behaviors) is a real test, plus a `demand` mode block (4 tests) and a rebuild-then-click test.
  - `demand` tests use `mountWithLoop` and `stubAnimationFrames` from `test/core/frame-queue.tsx`, on the rAF loop. A real `WheelEvent` on the canvas drives the change.
  - Pointer lock tests stub `HTMLElement.prototype.requestPointerLock` and `document.pointerLockElement`.

### For extras-layout: moving an OrbitControls target from Bounds

- Take the instance from `useOrbitControls(props)` (an accessor) or from the `ref` prop. Read the accessor when you move the target, not once. The instance is replaced when the default camera changes, and a ref call happens again for each new instance.
- Write `controls.target.copy(center)`, then call `controls.update()`. `update()` points the camera at the new target and emits `change`, which invalidates the canvas. Without `update()`, the camera keeps its old direction until the next damping or auto-rotate frame.
- A reactive `target` prop on the same controls writes over your value when that prop changes. Bounds sets the target once on fit, so the prop wins only if the app changes it later.
- `controls.domElement` is `null` until the first flush after mount. The target and `update()` do not need it.

## Deviations

- The controls are built with `new OrbitControls(camera)` and connected to the canvas in a `createEffect`, not built with the canvas as the second argument. Reason: `Canvas` builds the canvas before it is attached, and three reads `domElement.ownerDocument` once, when it connects. In jsdom the canvas is in another `ownerDocument` at that time, so the `pointerlockchange` listeners went to the wrong document and `lock` never fired. The same can happen in a browser when the wrapper comes from a template. `ref` runs inside that effect, right after `connect`, so `domElement` is set in `ref`.
- Disposal runs in the connect effect's cleanup, not in `onCleanup` inside the memo. `dispose()` reads `domElement.ownerDocument` and throws on controls that were never connected.
- `target` is not bound by `bindProps` (it is in `skip`), so the camera turns when it changes. `update()` runs only when `target` is defined, and its `change` event invalidates the canvas.
- `ref` is in `skip`. The connect effect calls it once per instance, after `connect`.

## Stubs left

- None in this node. `src/not-implemented.ts` stays, because the other extras still call it.

## Gotchas

- Do not pass the canvas to a three controls constructor inside `Canvas` children. Connect it in an effect.
- `OrbitControls.update()` does not emit `change` when nothing moved. Damping settles and the canvas stops asking for frames, which is what the `demand` tests check.
- `autoRotate` in `demand` mode keeps drawing every frame, because each `update()` moves the camera and emits `change`.
- With `strict-void-return` on, type a mock as `vi.fn<() => void>()` before passing it as a handler.
- `Obj` in `test/core/obj.tsx` is a plain `Object3D`. It is enough to check that the controls add nothing to the scene.

## Proposed learnings

- Connect three controls in an effect after mount, not in their constructor | `ownerDocument` is read once at connect and the canvas is not yet in the document while `Canvas` builds | `packages/trisolid/src/extras` | yes (the lock test)
- Type mocks passed as handlers with an explicit signature | `strict-void-return` rejects a bare `vi.fn()` | `packages/trisolid/test` | yes (lint)

## Verification

In `packages/trisolid` unless noted. The machine had a load average of 45 during the last runs.

- `pnpm build`: passes.
- `tsc --noEmit`: no errors.
- `rtk proxy pnpm lint` (repo root): no errors. The output ends with the existing `no-explicit-any` warnings.
- `pnpm format:check` (repo root): all matched files use the correct format.
- `pnpm test`: the first run, before the connect change, passed: 42 files, 454 tests, 56 todo. After the format pass, two runs gave 4 or 5 failures in `test/core/sync-children-timing.test.tsx` and `test/events` (oracle test). These are timeouts of 6 to 25 seconds in files this node does not touch. The contract and extras tests pass.
- Mutations, each caught and restored:
  - no `invalidate()` in the `change` handler: 3 tests fail.
  - `update()` every frame: 1 test fails.
  - no `dispose()`: 2 tests fail.

## Size

- Estimated M, actual M.
- Risk estimated low, measured low. The `ownerDocument` problem was the one surprise.
