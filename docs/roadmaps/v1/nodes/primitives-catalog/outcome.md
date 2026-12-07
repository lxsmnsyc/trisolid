# Outcome: primitives-catalog

## Built

- `packages/trisolid/src/primitives/catalog.ts`: unchanged. It already exports the 51 contract names, each `/* @__PURE__ */ createComponent(THREE.<Class>)`.
- `packages/trisolid/src/primitives/cameras.tsx`: `PerspectiveCamera` and `OrthographicCamera` with `makeDefault`.
  - Each wraps a `createComponent` base and records the instance through its own `ref`. The user's `ref` is still called once per instance.
  - An effect calls `setDefaultCamera(instance)` while `makeDefault` is true and returns the restore step as its cleanup. Toggling the prop, unmounting and rebuilding on `args` all go through it.
  - `Canvas` fits aspect or frustum, so the cameras add no size code.
  - Outside a `Canvas`, `makeDefault` throws `trisolid: makeDefault must be used inside <Canvas>`. `ThreeInternalsContext` now has a `null` default (`Context<ThreeInternals | null>`), so the camera reads it with a null check. `types.test.ts` is updated to match.
  - A rebuilt camera takes the stack slot of the old one. `src/core/context.ts` gains `registerCameraReplacer` and `replaceDefaultCamera` (internal, a `WeakMap` keyed by the restore step), and `src/core/canvas.tsx` keeps `{ camera }` entries in its stack. `ThreeInternals` and `types.test.ts` are unchanged.
- `packages/trisolid/src/primitives/primitive.tsx`: generic `Primitive<T extends Object3D>` and the exported type `PrimitiveProps<T>`. A memo on `object` binds props and syncs children, returns the object, and never disposes it. A new `object` swaps the returned one and disposes the old one's effects only.
- `packages/trisolid/test/contract/catalog.test.tsx`: every `it.todo` is a real test, 12 tests.
- `packages/trisolid/test/primitives/catalog-types.test.tsx`: 12 type tests, including `<Primitive object={new OrbitTarget()} target={[0, 1, 0]} />` and `ref` typed as `OrbitTarget`.
- `packages/trisolid/test/primitives/catalog-bundle.test.ts`: 3 tests. A minified Vite (Rolldown) bundle of an app that imports `Canvas` and `Mesh` has no `TorusKnotGeometry`. A control bundle that imports it does. A source check requires `/* @__PURE__ */` on all 53 top-level `createComponent` calls.

## Deviations

- The review round edited `src/core/canvas.tsx` and `src/core/context.ts` (camera stack only), with the coordinator's approval.
- `catalog.ts` needed no edit, so the catalog work is the tests and the check of the list.
- `PrimitiveProps` is derived from `ThreeProps`, not from `WritableProps` as the contract text reads, because `WritableProps` is not exported and `create-component.ts` is not owned here. The resulting props are the same set: writable fields minus the `Object3DProps` keys, plus `Object3DProps<T>`, plus `ref` and `children`.
- The bundle size test does not assert that the unannotated call is kept. Rolldown infers that `createComponent` has no side effects, so the annotation matters only for other bundlers. The source check covers the annotation.

## Stubs left

- `Instances` and `Instance` still throw (`instances` node).

## Gotchas

- Three 0.187 `Object3D` has `dispose()`. A subclass that overrides it needs `override`.
- `WebGLRenderer` inside `Canvas` mentions material class names, so a bundle assertion on `MeshPhysicalMaterial` fails. Use geometry names.
- A camera with `makeDefault` is only the state camera after the effect phase, so tests read `state.camera` after `flush()`. `renderCanvas` flushes once, so a camera mounted at the start is already default when it returns.

## Proposed learnings

- Test tree-shaking with a bundle that imports one name and a control that imports another | the control proves the check can find the name | `packages/trisolid/test` | yes
- Check `/* @__PURE__ */` by reading the source as well as bundling | Rolldown drops side-effect-free calls without it | `packages/trisolid/src/primitives` | yes

## Verification

- `pnpm --filter trisolid test`: 20 files pass, 3 skipped. 282 tests pass, 35 todo (other nodes).
- `tsc --noEmit` in `packages/trisolid`: no errors. All `@ts-expect-error` lines fire.
- `rtk proxy pnpm lint`: exit 0, 0 errors, 55 warnings. One is mine: `no-explicit-any` in `primitive.tsx` for the abstract constructor type. The rest were there before.
- `pnpm format:check`: all matched files use the correct format.
- `pnpm build`: passes.
- Mutations, each caught and restored:
  - `setDefaultCamera` not called: 6 tests fail.
  - `Primitive` disposes its object on cleanup: 1 test fails.
  - Annotation removed and `createComponent` made impure: the pure-annotation test and the bundle test fail.

## Size

- Estimated M, actual M.
- Risk estimated low, measured low. The cameras rely on `ownedWrite` signals and effect ordering, and tests pin the swap, restore and stack cases.
