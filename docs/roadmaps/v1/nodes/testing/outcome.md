# Outcome: testing

## Built

The `trisolid/testing` subpath from testing-api v1, as the contract states it.

| Module                                            | Exports                                                                                |
| ------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `packages/trisolid/src/testing/fake-renderer.ts`  | `createFakeRenderer`, `FakeRenderer`, internal `createFakeRendererFor(canvas?)`        |
| `packages/trisolid/src/testing/render-canvas.tsx` | `renderCanvas`, `cleanup`, `CanvasView`, `RenderCanvasOptions`, internal `mountCanvas` |
| `packages/trisolid/src/testing/pointer.ts`        | `firePointer`, `click`, `PointerTarget`, `PointerEventType`                            |

- The fake renderer's `render` calls `scene.updateMatrixWorld()`, as the real renderer does, then counts the call. `firePointer` also updates world matrices before it dispatches.
- `mountCanvas(scene, options, makeRenderer)` is the one mount path. `renderCanvas` passes the plain fake renderer. `CanvasView` has a defaulted type parameter for the renderer, so the public type matches the contract.
- `test/helpers/fake-renderer.ts` and `test/helpers/render-canvas.tsx` keep their exports. The helper `createFakeRenderer(canvas?)` builds the public renderer and records `renderCalls`, `setSizeCalls`, `setPixelRatioCalls` and `disposed` on top. The helper `renderCanvas` calls `mountCanvas` with it, and `cleanup` is the public one.
- `test/events/pointer.ts` is unchanged (client-point helpers that other tests use).
- `test/contract/testing.test.tsx`: 16 tests, no todo left. They import `trisolid/testing` through `src/testing`, and cover the contract items plus an exact off-axis projection, event classes, the stale-matrix opt-out, the zero-size throw, an unchanged `ResizeObserver` and the standalone `createFakeRenderer`.
- `test/testing/dist.test.ts`: builds with tsdown, then bundles an app that imports from `trisolid/testing` through the package export map, and checks the helpers are present and vitest is not.

## Deviations

- The contract's `createFakeRenderer()` has no argument. The internal `createFakeRendererFor(canvas?)` exists so `renderCanvas` can use the canvas `Canvas` creates as `domElement`. It is not exported from the entry.
- `CanvasView` is generic with a default (`CanvasView<R extends FakeRenderer = FakeRenderer>`), so test helpers can expose a richer renderer. The default is the contract type.
- The fake renderer updates world matrices in `render`, with the `WebGLRenderer` guards. The contract does not say it, but events-api needs fresh matrices.
- trisolid's own tests still use `test/helpers` for the recording renderer. They share the public code path through `mountCanvas`.

## Stubs left

- None in `src/testing`.

## Gotchas

- `advance` renders in every frameloop, so `renderCount` counts `advance` steps. Test `demand` and `never` scheduling on the rAF loop (`test/core/frame-queue.tsx`).
- `firePointer` of `pointerleave` ignores the position for hit testing. Hover changes only on `pointermove`: send one before a `click` in hover-dependent tests.
- A world point at the exact center of a box face gives two raycast hits.
- `firePointer` needs a non-zero `state.size`, and throws `trisolid: firePointer needs a non-zero canvas size` otherwise. It reads the size, not the element rect.
- Users must call `afterEach(cleanup)`. Nothing is unmounted or disposed on its own, so a test that skips it leaves views in `document.body`.
- Demand limit (testing-api v2): `advance` always draws, so `renderCount` counts `advance` steps. It cannot show whether a `demand` canvas scheduled a frame.
- Matrix updates follow `WebGLRenderer`: the scene is updated only when `scene.matrixWorldAutoUpdate` is true, and a parentless camera only when its own `matrixWorldAutoUpdate` is true. `firePointer` uses the same rule, so a scene that opts out is hit at its stale positions.

## Proposed learnings

- Build test helpers on the public testing API and extend, never copy | one code path serves users and the package tests | `packages/trisolid/test/helpers` | no

## Verification

- `pnpm --filter trisolid test`: after the rebase on `batch/v1`: 30 files pass, 374 tests pass.
- `pnpm exec tsc --noEmit -p packages/trisolid`: "TypeScript: No errors found".
- `rtk proxy pnpm lint`: first run had 4 errors in the new test file, fixed. After the fix `--quiet` shows no errors. Warnings are the existing `no-explicit-any` in `create-component.ts`, the loader and `core/types.ts`.
- `pnpm format:check`: "All matched files use the correct format."
- `pnpm build`: passes. It emits `dist/testing/index.jsx` and `dist/testing/index.d.ts`. `vitest` appears in no dist file.
- Mutations, each caught and restored:
  - `clientY` as `(1 + y)`: the NDC test fails.
  - `click` without `pointerdown`: the click test fails.
  - `advance` ignores `delta`: the useFrame and timer tests fail.

## Size

- Estimated M, actual S. The helper code already worked, so most of it moved.
- Risk estimated low, measured low.
