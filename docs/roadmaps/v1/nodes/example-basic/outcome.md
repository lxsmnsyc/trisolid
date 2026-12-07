# Outcome: example-basic

## Built

- `examples/basic`, package `@examples/basic`, a Vite app that depends on `trisolid` with `workspace:*` and uses Solid 2.0 through `@solidjs/vite-plugin`. `predev`, `prebuild` and `pretest` build `trisolid` first, and the root `build` and `test` scripts include `examples/*`. `pnpm -r` builds `trisolid` before the example.
- `src/Box.tsx`: the README Box. Hover turns it pink, click scales it, `useTime()` spins it. With `animate` off it renders a still copy, so no `useTime` reader stays mounted.
- `src/Scene.tsx`: a `PerspectiveCamera` with `makeDefault`, `AmbientLight`, `DirectionalLight` and `PointLight`, plus the parts below. Its `animate` prop switches the `useTime` readers.
- `src/Balls.tsx`: a `For` list of spheres. A click removes one.
- `src/Field.tsx`: an `<Instances>` grid of 64 `<Instance>` boxes. Each reads `useTime()` for a wave while `animate` is on.
- `src/Model.tsx` and `public/triangle.gltf`: `useLoader(asset(GLTFLoader, ...))` inside `<Loading>` (wireframe box fallback) inside `<Errored>` (red wireframe box fallback). The glTF is a one-triangle file written by hand for this example. It has no third-party license.
- `src/App.tsx`: the `Canvas` with `frameloop="demand"` and an `animate` checkbox. With it off, the canvas idles.
- `test/app.test.tsx`: box spin, hover (hotpink and back), click, ball removal, the default camera, and one `InstancedMesh` with count 64.
- `test/model-error.test.tsx`: the red fallback is in the scene after the load fails in jsdom.
- `test/idle.test.tsx`: with a stubbed `requestAnimationFrame`, the canvas draws every frame while animated and draws nothing in 10 frames once `animate` is off.

Changes outside `examples/basic`, allowed for the review round:

- `packages/trisolid/src/testing/pointer.ts`: `firePointer` calls `flush()` after it dispatches, so `click` applies state changes at once. Tests: `test/testing/pointer-flush.test.tsx` (`always` and `demand`).
- `packages/trisolid/test/readme/readme.test.tsx`: the README "Testing" sample now runs.
- `packages/trisolid/README.md`: one sentence in the `useLoader` section says a failed load needs an `<Errored>` boundary.
- `package.json`: root `build` and `test` include `examples/*`.
- `oxlint.config.ts`: an `examples/**` override turns off `import/prefer-default-export`, `strict-void-return` and `explicit-function-return-type`.

## Proof

Not a fix node.

## Deviations

- The brief asks for a Playwright test in Chromium with real WebGL. I wrote vitest and jsdom tests with `trisolid/testing` instead, as the task said. No Playwright dependency was added.
- The workspace file already includes `examples/*`, so it was not edited.
- The review round edited files outside the brief's owned paths, as listed under Built.

## Stubs left

- None.

## Gotchas

- `trisolid` exports `dist/index.jsx`, so the example needs a built `trisolid`. The `pre*` scripts do that. `pnpm test` builds `trisolid` twice, once for its own dist test and once for the example's `pretest`.
- The model-error test has its own file. In the same file as tests that unmount a scene while the model is still loading, the failed load never reached `<Errored>` and the `Loading` fallback stayed. Run alone, the test passed. Clearing the loader cache between tests did not help. I did not find the cause.
- The brief's Playwright step is not done. A later node that adds Playwright owns the lockfile change.

## API friction

- `click` and `firePointer` did not apply state changes until the next flush, so a test needed `view.advance()` after each click. Fixed in `pointer.ts`.
- The README Testing sample was only type-checked and never ran. It runs now.
- A failed `useLoader` halts reactivity unless an `<Errored>` boundary is above it. The README now says so. The `fallback` of `<Errored>` takes an element or a function `(error, reset)`, and an element works.
- The `Instance` `position` prop takes a tuple, so a per-frame wave builds a new array each frame. A `Vector3` passed in would avoid the allocation but is not the documented path.
- `ComponentProps<typeof Mesh>` spread onto `Mesh` works for `name` and `position`, but the README never says which props a wrapper must pass through.
- Every mounted `useTime()` keeps a `demand` canvas drawing, so a demo that wants to idle must unmount the readers. The example does it with an `animate` switch that renders a still copy of each part.
- The README `For` example reads `item.position` without an accessor. That matches the default keyed `For` in solid-js 2.0.5, which passes the value and an index accessor. It reads as a 1.x habit.
- `JSX` comes from `@solidjs/web`, not `solid-js`. The README samples never show this import.
- The repo lint rules make the README handlers (`onClick={() => setActive(...)}`) fail. The example turns them off for `examples/**`.

## Proposed learnings

- Build `packages/trisolid` before any example or consumer package | the package resolves to `dist` | examples | no
- Wrap every `useLoader` consumer in `<Errored>` | a failed load halts reactivity otherwise | examples | no

## Verification

- `pnpm build`: passed. `trisolid` built first, then the example (one chunk of 693.73 kB, no size warning).
- `pnpm test`: passed. `trisolid` 31 files and 376 tests, the example 3 files and 5 tests.
- `pnpm --filter trisolid typecheck` (`tsc --noEmit`): passed.
- `pnpm --filter @examples/basic typecheck`: passed.
- `rtk proxy pnpm lint`: no errors. It prints existing `no-explicit-any` warnings in `packages/trisolid`.
- `pnpm format:check`: passed.

## Size

- Estimated M, actual M.
- Risk estimated low, measured low.
