# Outcome: extras-html

## Built

- `packages/trisolid/src/extras/html.tsx`: `Html` and `HtmlProps`, as extras-api v3.
  - `Html` returns an `Object3D` anchor. `bindProps` binds the Object3D props, with `center`, `distanceFactor`, `occlude`, `zIndexRange`, `class` and `style` in `skip`.
  - The children render through `Portal` (`@solidjs/web`) into a `div` whose parent is the canvas wrapper. The wrapper is `position: relative; overflow: hidden`, so the label is clipped to the canvas.
  - One `useFrame` callback projects the anchor and writes `visibility`, `transform` and `zIndex` of the overlay. It writes nothing when `hidden`, `x`, `y`, `scale`, `zIndex` and `center` match the last write.
  - Transform: `translate(Xpx, Ypx)`, then `scale(s)` when not 1, then `translate(-50%, -50%)` with `center`. The scale comes before the shift so `-50%` is half the scaled box.
  - Hidden (`visibility: hidden`) when the point is behind the camera or outside the clip depth, or when `occlude` finds a blocker.
  - `distanceFactor`: the same as drei 10.7.9. Perspective gives `distanceFactor / (2 * tan(fov / 2) * distance)`, orthographic gives `distanceFactor * camera.zoom`.
  - `occlude`: a `Raycaster` from the camera to the anchor, limited to the anchor distance. A hit closer than the anchor by more than 1e-3 hides it. The raycast runs every rendered frame, so a moving occluder is seen. The cost is one whole-scene raycast per `occlude` label for each rendered frame. One `updateMatrixWorld` per frame serves all labels. The raycast covers the whole scene, and invisible meshes still occlude. The anchor and its ancestors are ignored, so `<Mesh><Html occlude/></Mesh>` stays visible.
  - A change of `center`, `distanceFactor`, `occlude` or `zIndexRange` calls `invalidate()`, so `demand` mode redraws.
  - `visibility`, `transform` and `z-index` in a user `style` are overwritten. Without `zIndexRange` no z-index is written.
  - `zIndexRange` `[a, b]`: `round(lerp(a, b, (distance - near) / (far - near)))`, clamped. The nearest depth gets `a`. With `[100, 0]` a nearer label sits above a farther one.
  - Unmount: the portal's cleanup removes the overlay and its markers from the wrapper.
- `packages/trisolid/test/contract/extras/html.test.tsx`: all 10 `it.todo` are real tests. The file has 20 tests: 4 type tests, 16 behavior tests.

## Deviations

- The overlay div is not exposed to props such as `data-*`. Tests find it through `class`.
- The ancestor exclusion in `occlude`, the `zIndexRange` clamp, the `zIndexRange` mapping and the orthographic rule fill gaps in extras-api v3, which gives none of them. No contract change is needed.
- `src/not-implemented.ts` is kept: other extras still import it. `html.tsx` no longer does.
- No changeset. `.changeset/` is outside the owned paths.

## Stubs left

- None in this node.

## Gotchas

- `Portal` mounts its children straight into `mount` with no wrapper element, and defaults to `document.body` when `mount` is missing. The wrapper of the canvas is not known in the component body, so `Html` waits on a signal set in `onSettled` (with a retry in the frame callback) and renders the portal inside `<Show when={host()}>`.
- The component returns the anchor, not the portal. The `Show` is created and discarded: its memo is owned by the component. Returning it would put text markers into the scene sync, which warns in dev.
- The wrapper is read once in `onSettled`. There is no retry in the frame callback.
- jsdom serializes style numbers to 3 decimals, so tests compare pixel positions to 2 decimals.
- The first frame after mount writes the transform. Until then the overlay is `visibility: hidden`, so there is no flash at 0,0.
- In `demand` mode the overlay moves only on rendered frames. A camera move or resize that invalidates the canvas is enough.
- Occlusion calls `scene.updateMatrixWorld()` each frame, because a frame callback runs before the render updates the matrices. Only labels with `occlude` pay for it, and each raycast walks the whole scene.

## Proposed learnings

- A component that mounts DOM through `Portal` into the canvas wrapper reads the wrapper after mount, in `onSettled` | the wrapper does not exist when the body runs | `packages/trisolid/src/extras` | no
- Frame callbacks that write DOM compare with the last written values first | an unchanged frame must not touch the style | `packages/trisolid/src/extras` | yes (count the writes with a setter spy, as the html test does)

## Verification

- Mutations, each caught by the tests and restored:
  - `occlude` never hides: the occlude test fails.
  - the unchanged-frame check removed, the distance scale inverted, and the y axis flipped, together: 4 tests fail (projection, write-only-on-change, `distanceFactor`, scale order).
- `pnpm build`: passes. `dist/extras/html.jsx` is 4.26 kB, 1.74 kB gzip.
- `pnpm test` in `packages/trisolid`: all files pass, 449 tests pass, 65 todo (other nodes). This includes the shared-context build test.
- `tsc --noEmit` in `packages/trisolid`: no errors.
- `rtk proxy pnpm lint`: no errors. The warnings are `no-explicit-any` in files this node did not touch.
- `pnpm format:check`: all matched files use the correct format.

## Size

- Estimated M, actual M.
- Risk estimated low, measured low. The only surprise was `Portal` having no wrapper element and no way to wait for its mount point.
