# Outcome: e2e-webgl

## Built

- `e2e/`, a private workspace package named `e2e`, added to `pnpm-workspace.yaml`. It has `@playwright/test` 1.65.2 (latest from `npm view`), `playwright.config.ts`, `tests/smoke.spec.ts`, a `tsconfig.json` with a `typecheck` script, and a `.gitignore` for `test-results/` and `playwright-report/`.
- The config builds `trisolid` and `examples/basic`, then serves the build with `vite preview` on port 4173 through `webServer`. It runs headless Chromium at 1280x720 with `--use-angle=swiftshader`, `--enable-unsafe-swiftshader` and `--ignore-gpu-blocklist`.
- Root script `e2e`: `pnpm --filter e2e test`. It is not part of `pnpm test`, which filters to `packages/*` and `examples/*`.
- `tests/smoke.spec.ts` is one test with these checks:
  - No `console` error and no page error.
  - One `<canvas>`, and `getContext('webgl2')` returns a live context. It returns null if the renderer made another type, so this proves a WebGL 2 context.
  - `/triangle.gltf` answers 200. A canvas screenshot, decoded in the page, holds more than one color and no strong red pixel (the red error fallback).
  - With animate on, a later canvas screenshot differs from the first.
  - After the animate checkbox is unchecked, two canvas screenshots 300 ms apart are byte-identical.
  - With animation off, the pointer moves to the computed Box center (so hover is already applied), then a click changes the canvas screenshot.

## Proof

Not a fix node.

## Deviations

- The review round also edited `packages/trisolid/test/primitives/catalog-bundle.test.ts`, `packages/trisolid/test/testing/dist.test.ts` and the root `README.md`, as allowed.
- The test reads pixels from `canvas.screenshot()` and compares bytes. It does not read example state, so `examples/basic` is unchanged.
- "glTF loads" is the 200 response, light blue triangle pixels at the canvas center, and no red fallback pixels.
- The Box center is computed from the camera (`position [0, 0, 7]`, fov 50) and the viewport. A change to the example camera or Box position breaks the click check.
- It is one `test()`, so the page loads once.

## Stubs left

- None.

## Gotchas

- `catalog-bundle.test.ts` and `dist.test.ts` now build `trisolid` into their own temp `--out-dir`, so they no longer clean the shared `dist`. `dist.test.ts` aliases `trisolid/testing` to the temp build and checks that the export map points at `./dist/testing/index.jsx`, instead of resolving through `dist`. The e2e build and `pnpm test` ran at the same time once, and both passed. The example's own `pretest` and `prebuild` still run `tsdown` into the shared `dist`, so two of those at once could still collide.
- The click check assumes the Box position and camera in `examples/basic/src/Scene.tsx`. The glTF check waits for light blue pixels at the canvas center.
- The Playwright browser is not installed by `pnpm install`. Run `pnpm --filter e2e exec playwright install chromium` once.

## Proposed learnings

- A test that builds `trisolid` writes to its own temp `--out-dir` | the build cleans the output folder | `packages/trisolid/test` | no

## Verification

- `pnpm --filter e2e test`: passed 1 of 1, run twice in a row after the last edit.
- `pnpm --filter e2e test` and `pnpm test` at the same time, once: both passed.
- `pnpm test`: passed (`trisolid` 32 files, 380 passed and 1 expected fail; the example 3 files and 5 tests).
- `rtk proxy pnpm lint`: no errors, only the existing `no-explicit-any` warnings in `packages/trisolid`.
- `pnpm format:check`: passed.
- `pnpm --filter e2e typecheck` and `pnpm --filter trisolid typecheck`: passed.

## Size

- Estimated M, actual S. One test file and a config.
- Risk estimated low, measured low. No flake in 4 runs of the test.
