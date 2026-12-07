# Outcome: core-contract

## Built

Every type and signature of `core-api`, `events-api`, `primitives-api`, `loader-api` and `testing-api` is in source with stub bodies. `src/index.ts` is final for 0.1: no other node edits it.

### Module layout

Paths are under `packages/trisolid/`. The owner is the node that edits the module from now on.

| Module                               | Holds                                                                                                                                                           | Owner                        |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `src/index.ts`                       | the public barrel                                                                                                                                               | frozen                       |
| `src/core/types.ts`                  | `Vector3Tuple`, `EulerTuple`, `Vector3Like`, `EulerLike`, `ScaleLike`, `Frameloop`, `Size`, `ThreeState`, `FrameCallback`, `CanvasProps`, `Object3DProps`       | frozen                       |
| `src/core/context.ts`                | `ParentContext`, `ThreeContext`, `ThreeInternals`, `ThreeInternalsContext`, `CanvasTestHooks`, `CanvasTestContext`                                              | frozen                       |
| `src/events/types.ts`                | `ThreeEvent`, `EventProps`                                                                                                                                      | frozen                       |
| `src/core/canvas.tsx`                | `Canvas`                                                                                                                                                        | `core-runtime`               |
| `src/core/loop.ts`                   | `useFrame`, `invalidate`                                                                                                                                        | `core-runtime`               |
| `src/core/use-three.ts`              | `useThree`, `useParent`                                                                                                                                         | `core-runtime`               |
| `src/core/object3d.ts`               | `useObject3D`                                                                                                                                                   | `core-runtime`               |
| `src/core/apply-prop.ts`             | `applyProp`                                                                                                                                                     | `core-runtime`               |
| `src/events/use-events.ts`           | `useEvents` (no-op stub)                                                                                                                                        | `events`                     |
| `src/events/connect.ts`              | `connectEvents` (stub returns a no-op disconnect)                                                                                                               | `events`                     |
| `src/events/registry.ts`             | empty module                                                                                                                                                    | `events`                     |
| `src/primitives/create-component.ts` | `createComponent`, `ThreeProps`, `Attach`                                                                                                                       | `create-component`           |
| `src/primitives/catalog.ts`          | every `createComponent(THREE.X)` export, re-exports `cameras.tsx` and `primitive.tsx`                                                                           | `primitives-catalog`         |
| `src/primitives/cameras.tsx`         | `PerspectiveCamera`, `OrthographicCamera`                                                                                                                       | `primitives-catalog`         |
| `src/primitives/primitive.tsx`       | `Primitive`                                                                                                                                                     | `primitives-catalog`         |
| `src/primitives/instances.tsx`       | `Instances`, `Instance`                                                                                                                                         | `instances`                  |
| `src/loader/use-loader.ts`           | `useLoader`, `UseLoader`, `LoaderLike`, `LoaderClass`, `Asset`, and the module-only `Result` and `Input`                                                        | `use-loader`                 |
| `src/loader/asset.ts`                | `asset`                                                                                                                                                         | `use-loader`                 |
| `src/testing/index.ts`               | re-exports only                                                                                                                                                 | frozen                       |
| `src/testing/fake-renderer.ts`       | `createFakeRenderer`, `FakeRenderer`                                                                                                                            | `testing`                    |
| `src/testing/render-canvas.tsx`      | `renderCanvas`, `cleanup`, `RenderCanvasOptions`, `CanvasView`                                                                                                  | `testing`                    |
| `src/testing/pointer.ts`             | `firePointer`, `click`, `PointerTarget`, `PointerEventType`                                                                                                     | `testing`                    |
| `src/not-implemented.ts`             | `throwNotImplemented(name)`, used by the stubs                                                                                                                  | any node; delete when unused |
| `test/helpers/fake-renderer.ts`      | working `createFakeRenderer(canvas?)`. Its `FakeRenderer` extends the public one with test-only `renderCalls`, `setSizeCalls`, `setPixelRatioCalls`, `disposed` | `testing`                    |
| `test/helpers/fake-renderer.test.ts` | tests `render`, `renderCount`, `setSize`, `setPixelRatio`, `dispose`                                                                                            | `testing`                    |
| `test/helpers/render-canvas.tsx`     | working `renderCanvas` and `cleanup` on the real `Canvas`. Throws until `core-runtime` lands                                                                    | `testing`                    |
| `test/contract/core.test.tsx`        | `it.todo` for core-api                                                                                                                                          | `core-runtime`               |
| `test/contract/events.test.tsx`      | `it.todo` for events-api                                                                                                                                        | `events`                     |
| `test/contract/primitives.test.tsx`  | 11 passing `ThreeProps` type tests, `it.todo` for attach, `args`, dash paths and dispose                                                                        | `create-component`           |
| `test/contract/catalog.test.tsx`     | `it.todo` for catalog classes, `makeDefault` cameras and `Primitive`                                                                                            | `primitives-catalog`         |
| `test/contract/instances.test.tsx`   | `it.todo` for `Instances` and `Instance`                                                                                                                        | `instances`                  |
| `test/contract/loader.test.tsx`      | `it.todo` for loader-api                                                                                                                                        | `use-loader`                 |
| `test/contract/testing.test.tsx`     | `it.todo` for testing-api                                                                                                                                       | `testing`                    |
| `test/contract/types.test.ts`        | `expectTypeOf` checks of every Interface block in core-api, events-api, loader-api and testing-api                                                              | frozen                       |
| `test/contract/barrel.test.ts`       | compares the sorted runtime exports of both entries with exact lists                                                                                            | frozen                       |

### Package

- `package.json` exports `.` and `./testing`, each with `types`, `solid` and `default`. `fast-check` 4.11.0 is a devDependency. The `three` peer dependency is `>=0.187.0`, the first release this package is tested with, where `Timer` is in core.
- `tsdown.config.ts` builds `src/index.ts` and `src/testing/index.ts` in one build to `dist/index.jsx` and `dist/testing/index.jsx`. The 51 `createComponent` calls and the `Object.assign` that builds `useLoader` keep `/* @__PURE__ */` in `dist/index.jsx`.

### Type tests

`test/contract/primitives.test.tsx` "ThreeProps types" covers the contract list and more. They run under `pnpm --filter trisolid typecheck` against the stub `createComponent`:

- compile: `<Mesh scale={2}>`, `<Mesh position={[0, 1, 0]}>`, `<Mesh><BoxGeometry /></Mesh>`, `geometry` and `material` instances, `args` typed from the constructor, `ref` typed as `THREE.Group`, `makeDefault` on `PerspectiveCamera`, `Primitive` with `object`, `color="orange"`, `color={0xff0000}`, `color={[1, 0, 0]}`, a `Color` instance, `<Mesh up={1}>`.
- rejected (`@ts-expect-error`): `<Mesh isMesh={false}>`, `<Mesh parent={x}>`, `<BoxGeometry args={['1']}>`, `<Primitive>` without `object`, `<Mesh up="up">` (string on a `Vector3` prop), `<MeshStandardMaterial envMapRotation={1}>` (number on an `Euler` prop).

`test/contract/types.test.ts` compares each exported type and function of the core-api, events-api, loader-api and testing-api Interface blocks with a copy of the contract text, using `toEqualTypeOf`. A changed field or signature fails `typecheck`. I checked this by changing two expected types, which made `tsc` fail. It also calls every `UseLoader` overload inside a function that never runs.

Typecheck cost, `tsc --noEmit --extendedDiagnostics` in `packages/trisolid`:

| Measure                                            | Before  | After first commit | After review fixes |
| -------------------------------------------------- | ------- | ------------------ | ------------------ |
| Total time                                         | 0.139 s | 0.195 s            | 0.193 s            |
| Check time                                         | 0.038 s | 0.095 s            | 0.091 s            |
| Instantiations                                     | 28,500  | 232,809            | 278,022            |
| `pnpm --filter trisolid typecheck` wall time, warm | 0.25 s  | 0.28 s             | 0.35 s             |

## Deviations

- Applied the accepted change requests: core-api v3 (`ThreeState.timer: Timer`, the `applyProp` `.set(value)` rule, `CanvasTestContext` with a `null` default) and primitives-api v2 (`PropValue`). The `applyProp` rule is in its doc block and an `it.todo` in `core.test.tsx`. `core-runtime` implements it.
- `src/core/types.ts` drops the contract's unused imports `Accessor` and `OrthographicCamera`, which fail `noUnusedLocals`. No type changes.
- `UseLoader` lists `preload, preload, clear, clear` instead of `preload, clear, preload, clear`, for `adjacent-overload-signatures`. The order within each name is the same, so resolution is unchanged.
- The `testing-api` types live in the module that uses them (`fake-renderer.ts`, `render-canvas.tsx`, `pointer.ts`), and `src/testing/index.ts` only re-exports them, as ts-style asks.
- `asset` is in `src/loader/asset.ts` (brief layout) while its types stay in `use-loader.ts` (contract). `Result` and `Input` are exported from `use-loader.ts` for `asset.ts`, not from `src/index.ts`.
- `src/index.ts` also exports every public type of the interface blocks (`CanvasProps`, `ThreeState`, `ThreeProps`, `EventProps`, `Asset` and the rest). `VERSION` and `test/index.test.ts` are removed, because no contract names `VERSION`.
- `Primitive` props are `{ object: Object3D } & Object3DProps<Object3D>`. The contract writes `Object3DProps` with no argument. A generic `Primitive<T>` would type `ref` as the passed object, which the contract does not ask for.
- Lint disables on contract code, listed in `log.md`. 19 `no-explicit-any` warnings remain from the contract's own `any`.

## Stubs left

- `core-runtime`: `Canvas`, `useThree`, `useParent`, `useFrame`, `invalidate`, `useObject3D`, `applyProp` throw.
- `events`: `useEvents` and `connectEvents` are no-ops. `registry.ts` is empty.
- `create-component`: `createComponent` returns a component that throws when rendered. Calling `createComponent` itself does not throw, so the catalog imports.
- `primitives-catalog`: `PerspectiveCamera`, `OrthographicCamera`, `Primitive` throw.
- `instances`: `Instances`, `Instance` throw.
- `use-loader`: `useLoader`, `useLoader.preload`, `useLoader.clear`, `asset` throw.
- `testing`: every `src/testing` function throws. `test/helpers/` holds working versions.
- Every contract test except the type tests, `types.test.ts` and `barrel.test.ts` is `it.todo` (100 todos).

## Gotchas

- `createContext<T>()` with no default throws on read outside a provider. Use `null` as the empty value for optional contexts.
- `test/helpers/render-canvas.tsx` expects `Canvas` to call `CanvasTestHooks.onReady(step)` and `onCreated(state)` during `render()` plus one `flush()`, and to create the renderer through the `gl` factory with its own `<canvas>`. It throws a `renderCanvas:` error when either is missing.
- `CanvasTestHooks.size` is a store in the helper. `Canvas` must read `size.width` and `size.height` in a tracked scope to see `resize`.
- Rendering any catalog component before `create-component` lands throws `trisolid: not implemented: createComponent`, even for `<Mesh>`.
- `ThreeState.timer` is a `THREE.Timer`. Unlike `Clock`, it does not advance by itself: call `timer.update(timestamp)` once per frame before reading `getDelta()`.
- `barrel.test.ts` fails on any runtime export added to or removed from `src/index.ts` or `src/testing/index.ts`. A change request that adds an export must update its lists.
- `types.test.ts` fails when an accepted change request changes a contract type. Update the expected copy with the change.
- The build warns that the `tsgo` generator on TypeScript 7.0 is deprecated. It does not fail.

## Proposed learnings

- Use `null`, not `undefined`, as the empty value of an optional context | Solid 2.0 `useContext` throws for `undefined` | `packages/trisolid/src` | yes
- A stub that runs at module top level (`createComponent`) returns a value that throws later, never throws itself | the barrel must import before the node lands | `packages/trisolid/src` | yes

## Verification

- `pnpm --filter trisolid test`: 8 files pass, 6 skipped (todo only). 95 tests pass, 100 todo.
- `pnpm exec vitest run -c test/spike/vitest.prod.config.ts` in `packages/trisolid`: 3 tests pass.
- `pnpm --filter trisolid typecheck` and `pnpm typecheck`: pass.
- `pnpm lint`: passes, 19 warnings (`no-explicit-any` in contract types), 0 errors.
- `pnpm format:check`: passes.
- `pnpm build`: passes. `dist/index.jsx`, `dist/testing/index.jsx` and their `.d.ts` files. `dist/index.jsx` line 162 holds `const useLoader = /* @__PURE__ */ Object.assign(`.

## Size

- Estimated M, actual M.
- Risk estimated medium, measured medium. The types compile and the type tests pass. Two contract defects (color strings in `ThreeProps`, the deprecated `Clock`) were found and fixed through accepted change requests. `applyProp` and every stub are still unimplemented.
