# Outcome: core-runtime

## Built

The core-api v6 runtime. Every core stub is implemented, and every `it.todo` in `test/contract/core.test.tsx` is a real test. The review round's 8 fixes are in.

| Module                                        | Exports                                                                           |
| --------------------------------------------- | --------------------------------------------------------------------------------- |
| `packages/trisolid/src/core/canvas.tsx`       | `Canvas`                                                                          |
| `packages/trisolid/src/core/loop.ts`          | `useFrame`, `invalidate`, internal `createFrameLoop`, `useFrameLoop`, `FrameLoop` |
| `packages/trisolid/src/core/use-three.ts`     | `useThree`, internal `useCanvasContext`, `findThree`                              |
| `packages/trisolid/src/core/use-time.ts`      | `useTime`, `UseTimeOptions`                                                       |
| `packages/trisolid/src/core/bind-props.ts`    | internal `setProp`, `bindProps`                                                   |
| `packages/trisolid/src/core/sync-children.ts` | internal `syncChildren`, `setAttach`, `getAttach`                                 |

`src/core/context.ts` is unchanged.

Tests:

- `test/contract/core.test.tsx`: 54 tests.
- `test/core/canvas.test.tsx`: 12 tests. The created renderer, the `ResizeObserver` size, the rAF loop, recovery after a throw, and the manual step.
- `test/core/bind-props.test.ts`: 7 fast-check properties and 2 `useEvents` call-site tests.
- `test/core/sync-children.test.tsx`: 1 fast-check model test and 5 attach tests.
- `test/core/sync-children-timing.test.tsx`: 4 timing tests. Each runs 1,000 single-item changes on a list of 1,000 and prints the time.

Test helpers:

- `test/core/obj.tsx`: `Obj`, `TestMesh`, `TestGeometry` and `TestMaterial`, built the way create-component should build its components.
- `test/core/frame-queue.tsx`: `stubAnimationFrames()` and `mountWithLoop()`, to drive the real rAF loop by hand.

### What later nodes need

**`bindProps(target: object, props: object, skip: ReadonlySet<string>): void`**

- Call it in the component body, inside a `Canvas`. It reads the key set of `props` once, untracked. A key added later by a dynamic spread is not bound as a prop.
- Each key not in `skip` gets its own `createRenderEffect`. The compute reads `props[key]`. The apply calls `setProp(target, key, value)`, then the canvas `invalidate()`. With nothing pending, the first apply runs during the call.
- `children` is never bound. Pass `children` to `syncChildren` yourself.
- Event keys (`onClick`, `onDoubleClick`, `onContextMenu`, `onPointerDown`, `onPointerUp`, `onPointerMove`, `onPointerOver`, `onPointerOut`, `onPointerEnter`, `onPointerLeave`, `onWheel`) are never set as properties.
- For `events`: when `target` is an `Object3D`, `bindProps` always calls `useEvents(target, props)` once, even with no event key. `useEvents` must read the handlers from `props` when an event fires, not when it is called. A handler added later through a spread then still works. With the no-op stub, this changes only the call site.
- `ref`: a function `ref` is called once with `target`, after the first applies. Put `ref` in `skip` to handle it yourself.
- create-component must put its own keys in `skip`: `args`, `attach`, `dispose`, `object` (`Primitive`), `makeDefault`, and `limit` and `range` (`Instances`).
- Outside a `Canvas` it still binds, with no `invalidate`.

**`setProp(target: object, key: string, value: unknown): void`**

- `undefined` does nothing. Then, when `target[key]` is an object that is not `value`:
  - it has `.set()` and `value` is a class instance of another class (a `Texture` where a `Color` is): `value` is assigned.
  - it has `.set()`: an array calls `.set(...value)`. A number calls `.setScalar(value)` if present, except on a `Color`, where it calls `.set(value)` as hex. An instance of the target's class calls `.copy(value)`. Anything else calls `.set(value)`.
  - it has no `.set()` and `value` is a plain object: each key goes through `setProp` on `target[key]`, recursively.
- Otherwise `target[key] = value`. A geometry or material value is assigned, never copied.
- A nested plain object merges per key. `shadow={{ mapSize: [1024, 1024], bias: -0.001 }}` followed by `shadow={{ mapSize: [512, 512] }}` leaves `bias` at `-0.001`. Keys dropped from the object keep their old values, the same as a prop that becomes `undefined`.

**`syncChildren(parent: object, resolved: Accessor<unknown>): void`**

- Call `syncChildren(object, children(() => props.children))` in the component body.
- One render effect. The compute flattens `resolved()` and drops `null`, `undefined` and booleans. The apply:
  - detaches the attached values that went, then attaches the new ones. Kept values are left alone.
  - removes the `Object3D`s that went, adds the new ones, then puts all synced `Object3D`s in resolved order in the slots they hold in `parent.children`. Objects the sync does not own keep their places.
  - calls the canvas `invalidate()`.
- One removed object goes through `parent.remove`. Several are removed in one compacting pass over `parent.children`, with the same `removed` event on each child and `childremoved` event on the parent.
- The ordering pass is skipped when `parent.children` already holds the synced objects in resolved order.
- The apply reuses its sets and arrays. Only the compute's flattened array is new on each run.
- In dev (`DEV` from `solid-js`), it warns and skips: a string, number or DOM node, an `Object3D` under a parent that is not an `Object3D`, and an object with no attach slot. The same object twice in one result is synced once.
- On owner disposal, every synced `Object3D` is removed from `parent`, and every detach step runs.

**Attach `WeakMap`**

- `setAttach(child, attach)` records `Attach` (`string | (parent, self) => detach`) in a module `WeakMap`. `undefined` deletes the entry. Call it in the child's body, before the child is returned.
- `getAttach(child)` returns the recorded value. Otherwise it returns `'geometry'` for a `BufferGeometry`, `'material'` for a `Material`, and `undefined` for anything else.
- A string path is split on `.`. The detach step puts the previous value back if the slot still holds the child. So `Mesh` gets its default geometry and material back.
- `attributes.<name>` on a `BufferGeometry` with a `BufferAttribute` or `InterleavedBufferAttribute` child calls `setAttribute(name, child)`. Detach restores the previous attribute or calls `deleteAttribute(name)`.
- The function form calls `attach(parent, child)` and keeps the returned step as the detach step.
- Prop and child in the same slot: today the later write wins. `<Mesh geometry={x}><BoxGeometry /></Mesh>` writes `mesh.geometry` from the prop binding and from the child attach. The child attach usually runs last, so the child wins. primitives-api says the prop wins while it is set. create-component owns that rule, for example by skipping the attach while the prop is set.

**Frame step** (`runFrame` in `loop.ts`)

1. `timer.update(timestamp)`. Timestamps never go back.
2. `publishTime`: the time signal is set to `timer.getElapsed()`, then `flush()`. `invalidate` calls during this flush are ignored, because the frame in progress covers them.
3. `useFrame` callbacks run in ascending priority, ties in registration order, with `(state, timer.getDelta())`.
4. `renderer.render(scene, camera)`, unless a registered callback has priority above 0.

- The frame iterates the live subscription array, with no copy per frame. A subscribe or unsubscribe during a frame copies the array once, and that frame keeps walking the array it started with. A callback removed during the frame is skipped.
- `always` ticks every rAF. `demand` ticks while `pendingFrames > 0` or a `useTime` caller is mounted (v5). Each tick uses up one pending frame. `never` ticks only on `state.advance()`.
- A throwing `useFrame` callback or `render` does not stop the rAF loop. `tick` schedules the next frame in a `finally`, then the error propagates.
- `invalidate(n)` sets the pending frames to `max(pending, n)`, at most 60. It does nothing outside `demand`.
- The exported `invalidate()` calls every mounted canvas.

**Manual step, for `testing`**

- With `CanvasTestContext`, `Canvas` passes `step(delta)` to `onReady`. No `requestAnimationFrame` is used.
- `step` always runs one frame at `lastTimestamp + delta * 1000`, whatever `frameloop` is, `never` included. It uses up one pending `demand` frame if there is one. testing-api's `view.advance(frames, delta)` relies on this: it renders `frames` times in every mode.
- So `renderCount` under `renderCanvas` counts `advance` steps, not `demand` scheduling. Tests of `demand` and `never` scheduling drive the rAF loop instead (`test/core/frame-queue.tsx`).
- The timer starts at elapsed 0, so `advance(n, d)` gives `timer.getElapsed() === n * d` up to float error.

**`ThreeInternals`** is unchanged: `setDefaultCamera(camera): () => void`.

- Cameras made default stack up. `setDefaultCamera` pushes the camera and makes it `state.camera`. The returned step removes that camera from wherever it sits in the stack and restores the top of the stack, or the canvas default camera.
- `Canvas` fits the aspect (`PerspectiveCamera`) or the frustum (`OrthographicCamera`, `±width/2`, `±height/2`) of whichever camera is current, on every size or camera change. A `makeDefault` camera component only needs to call `setDefaultCamera` and `onCleanup` the returned step.
- The `useTime` signal is not on `ThreeInternals`. It is `FrameLoop.time`, read with `useFrameLoop(name)` from `loop.ts`. `FrameLoop.holdTime()` marks a mounted `useTime` caller and returns its release step.

**For `testing`**

- `renderCanvas` in `test/helpers/render-canvas.tsx` works unchanged with this runtime. `src/testing/render-canvas.tsx` can copy its shape.
- `Canvas` reads `CanvasTestContext` once. `hooks.size` must be reactive (the helper uses a store), and `onReady` is called once during mount.
- `Canvas` calls `onCreated` in its body, after the children are created and before it returns.
- The renderer is asked for `setSize(width, height, false)`. The canvas element has CSS `display: block; width: 100%; height: 100%`.

### `syncChildren` timing

`test/core/sync-children-timing.test.tsx`, 1,000 single-item changes on a list of 1,000 children, with a `flush()` after each. Run 5 times each with `npx vitest run test/core/sync-children-timing.test.tsx --silent=false` in `packages/trisolid`, on the same machine, alternating builds. Median ms:

| Case                                        | Before | After |
| ------------------------------------------- | ------ | ----- |
| `For`, replace one item                     | 180    | 176   |
| `For`, append then remove one item          | 155    | 141   |
| `For`, move the last item to the front      | 160    | 151   |
| sync alone (signal of objects), replace one | 146    | 144   |

- The apply no longer allocates its sets and arrays on each run, and a batch removal is one pass.
- Time per change is still about 0.15 ms on 1,000 children. The cost is the O(n) passes the apply makes over the resolved list and `parent.children`, not the allocations. The sync-alone case changed within noise (about 2%).
- A faster sync needs fewer passes. For example, it could skip the kept-set rebuild when the resolved list is unchanged except for one slot. That is left for a perf pass with a profile.

## Deviations

- `ThreeInternals.time` is not added. The frozen `types.test.ts` pins `ThreeInternals`. The signal is on `FrameLoop` instead.
- The `useTime` demand rule follows core-api v5: a mounted `useTime` keeps `demand` mode rendering every frame.
- The setting rules follow core-api v6, plus the review round's rule: an instance of another class is assigned on a `.set()` target.
- The manual step renders whatever the frameloop. So the contract tests for `demand` scheduling, `never` mode, the exported `invalidate`, and the v5 `useTime` rule run on the rAF loop through `test/core/frame-queue.tsx`, not on `view.advance`.
- `Canvas` reads `gl`, `scene`, `camera` and `onCreated` once, untracked. The `camera` option, both the options object and an instance, is read once at mount, and later changes do nothing. `dpr`, `frameloop` and `shadows` are reactive.
- `Canvas` reads `getBoundingClientRect` for the first size only when the wrapper `isConnected`. Under `render()` the wrapper is not yet in the document while `Canvas` runs, so the first size comes from the `ResizeObserver`, and `size` is `0 x 0` until it reports.
- `useThree`, `useTime` and `useFrame` catch the `useContext` error and throw `trisolid: <name> must be used inside <Canvas>`.
- The commit subject is shorter than the brief's: the plain-writing hook rejects subjects over 72 characters. The brief's title is the first body line.
- No changeset. `.changeset/` is outside the owned paths and the package is unreleased.

## Stubs left

- `connectEvents` and `useEvents` are still the no-op stubs. `events` replaces them. `Canvas` calls `connectEvents(state, props)` once and its returned step on unmount. `bindProps` calls `useEvents(object, props)` for every `Object3D`.

## Gotchas

- `PerspectiveCamera` has no `dispose()` in three 0.187, so "disposes the default camera's resources" does nothing. Only the created renderer is disposed, plus `timer.dispose()`.
- The default camera is at `[0, 0, 5]` with `fov` 75, `near` 0.1, `far` 1000, unless the `camera` options say otherwise.
- `useTime` holds the loop while its owner lives. A component that calls `useTime` only to read the time once still keeps a `demand` canvas rendering every frame.
- Writes to the state signals use `ownedWrite: true`, so `setDefaultCamera` can be called in a component body.
- In jsdom, `timer.connect(document)` would zero every delta (`document.hidden` is true), so the timer is connected only without `CanvasTestContext`.
- `bindProps` takes the key set once. Spreading a changing object of props does not bind new non-event keys.
- `Errored` with an object fallback works. The test returns `<>{memo()}</>` from the throwing component, because `JSX.Element` excludes functions.
- vitest hides `console.info` from passing tests. Run the timing test with `--silent=false` to see the numbers.

## Proposed learnings

- Use `Reflect.get` and `Reflect.apply` for dynamic three properties and methods | oxlint `no-unsafe-*` rejects casts on `object` | `packages/trisolid/src/core` | yes (lint)
- Narrow `Object3D` with a type guard, not `instanceof` | `instanceof Object3D` gives `Object3D<any>`, which `no-unsafe-argument` rejects | `packages/trisolid/src` | yes (lint)
- Test frameloop scheduling through the rAF loop, not `view.advance` | the manual step renders in every mode | `packages/trisolid/test` | yes

## Verification

After the rebase on `batch/v1` (`c646fdc`, core-api v6):

- `pnpm --filter trisolid test`: 17 files pass, 4 skipped (todo only). 231 tests pass, 55 todo (other nodes).
- `tsc --noEmit` in `packages/trisolid`: no errors.
- `pnpm lint`: exit 0, 0 errors. Warnings are the existing `no-explicit-any` in contract types and the loader.
- `pnpm format:check`: passes.
- `pnpm build`: passes.
- Mutations, each caught and restored:
  - no `placeInOrder`: 3 tests fail.
  - no `settingTime` guard: 1.
  - unsorted `useFrame` subscriptions: 2.
  - no `Color` exclusion: 2.
  - no `timeHolders` in `shouldTick`: 1.
  - no `removed` skip in the frame: 1.
  - no `finally` in `tick`: 2.

## Size

- Estimated L, actual L.
- Risk estimated medium, measured medium. Every contract behavior is tested and the returned tree matches the spike. Two setting rules were wrong in the contract, and the `useTime` demand rule changed mid-node.
