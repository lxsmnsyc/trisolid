# Outcome: create-component

## Built

- `packages/trisolid/src/primitives/create-component.ts`: `createComponent(Class)`, the v4 types with `NestedProps`, and the internal `syncInstanceChildren(instance, props)`.
- `packages/trisolid/test/contract/primitives.test.tsx`: every `it.todo` is a real test, 16 runtime tests plus 18 type tests (2 new for `NestedProps`). Tests for `makeDefault`, `Instance` and `Primitive` are not in this file's todo list and belong to later nodes.

How the component works:

- A `createMemo` builds the instance with `Reflect.construct(Class, args ?? [])`. It reads `props.args` and `props.attach` tracked, and nothing else. A change of either returns a new instance.
- Inside the memo, untracked: `setAttach(instance, attach)`, `bindProps(instance, props, {args, attach, dispose})`, `syncInstanceChildren(instance, props)`. The memo owns those effects, so a rebuild disposes them.
- A `createEffect` on the memo returns the disposal as its cleanup. It runs after the parent's render effect swapped the instances, and on owner disposal. It calls `dispose()` when the instance has one, unless `props.dispose === false` at that moment.
- The component returns the memo accessor cast to `JSX.Element`, as `Show` does.

## Deviations

- `ThreeProps` omits the `Object3DProps` keys only for `Object3D` instances. v4 omitted them for every class, which removed `name`, `visible` and `userData` from materials and geometries. The change is accepted in primitives-api v5.
- `attach` is reactive by rebuild: a change makes a new instance. The parent only attaches a child it has not seen, so there is no other way to move it. A rebuild re-uploads a geometry, loses any mutations made to the old instance and calls `ref` again.
- The prop-wins rule covers only the `geometry` and `material` slots, so a child with `attach="name"` is never hidden by an unrelated prop.

## Stubs left

- `Primitive`, `PerspectiveCamera`, `OrthographicCamera`, `Instances` and `Instance` still throw (`primitives-catalog` and `instances`).

## Gotchas

For `primitives-catalog` and `instances`:

- Reuse `syncInstanceChildren(object, props)` (export from `create-component.ts`) instead of calling `syncChildren` yourself. It also applies the rule that a geometry or material prop wins over a child of the same slot.
- Build any instance inside a `createMemo` that owns its effects if it can be replaced. `bindProps` and `syncChildren` effects follow the owner they are created in.
- Put your own keys in the `bindProps` skip set: `object` (`Primitive`), `makeDefault`, `limit`, `range`. `createComponent` skips `args`, `attach`, `dispose`.
- `Primitive` must not dispose its object and must not use the dispose effect. A `Primitive` whose `object` prop changes should return the new object from a memo, the same way.
- `makeDefault`: call `setDefaultCamera` in the body and `onCleanup` the returned step. A camera made by `createComponent` rebuilds when `args` change, so call it inside the memo or a render effect that depends on the instance.
- `Instance` holds an `Object3D` that is never in the scene. `createComponent(Object3D)` plus `Instances` reading it works, but `Instance` must not rely on the parent sync.
- A `ref` function is called once per instance, so a rebuild calls it again with the new instance.
- Disposal reads `props.dispose` when the cleanup runs, so `dispose` can change at any time before it.
- A component disposed before its first flush never runs its disposal effect. An `onCleanup` disposes every instance not yet disposed, and a test pins it (the leak was real: the test fails without it). Instances replaced twice before one flush are disposed at unmount.
- A shell hook rewrites `pnpm lint` to `rtk lint`, an ESLint wrapper, which prints `ESLint output (JSON parse failed ...)`. Run `rtk proxy pnpm lint`.
- Spying `dispose` in tests: assign the spy in the `ref`, which runs before the effect reads `dispose`.

## Proposed learnings

- Build a replaceable instance in a `createMemo` and dispose it from a `createEffect` cleanup | the memo owns the effects, and the effect phase runs after the parent swap | `packages/trisolid/src/primitives` | yes
- Use `Reflect.construct` for classes typed as abstract | oxlint rejects the casts to a concrete constructor | `packages/trisolid/src` | yes (lint)

## Verification

- `pnpm --filter trisolid test`: 17 files pass, 4 skipped. 255 tests pass, 41 todo (other nodes).
- `tsc --noEmit` in `packages/trisolid`: no errors. The `@ts-expect-error` lines of the type tests all fire.
- `rtk proxy pnpm lint`: 0 errors, only the existing `no-explicit-any` warnings.
- `pnpm format:check`: passes after the review round. It failed on the first commit, on the change-request file.
- `pnpm build`: passes.
- Mutations, each caught and restored: prop-over-child filter removed (2 tests fail), disposal effect off (2), `dispose={false}` ignored (1).

## Size

- Estimated M, actual M.
- Risk estimated medium, measured medium. The contract type needed one fix, and the ordering of disposal after the swap relies on effect-phase ordering, which one test pins.
