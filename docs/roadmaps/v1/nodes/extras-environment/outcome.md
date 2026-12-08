# Outcome: extras-environment

## Built

- `packages/trisolid/src/extras/environment.tsx`: `Environment` and `EnvironmentProps` as in extras-api v4. Nothing else is exported.
- Loading goes through `useLoader` in the handle form with the accessor of an `Asset`, so a changed `files` prop loads the new file.
  - A string ending in `.exr` (case-insensitive, query and hash ignored) uses `EXRLoader`. Any other string uses `HDRLoader`.
  - An `Asset` is used as given.
  - Six URLs go to a small private class, `CubeFacesLoader`. Its `loadAsync(key)` splits the joined key (separator `\n`) and calls `CubeTextureLoader.load` once with all six URLs. It does not extend three's `Loader`, so the URL check in `assert-request-url.ts` skips it.
- One `createRenderEffect` per prop. A pending texture holds the nearest `<Loading>` through the render effect, so no extra memo is needed.
  - The texture effect sets `scene.environment`.
  - The background effect sets `scene.background` to the texture while `background` is true, and to the value from before the first `Environment` otherwise.
  - `blur` sets `backgroundBlurriness`. `intensity` sets `environmentIntensity` and `backgroundIntensity`.
  - A prop set to `undefined` leaves the last value on the scene.
- Stack per scene, in a `WeakMap<Scene, { base, entries }>`. The first entry saves the scene values as `base`. Only the top entry (the last mounted) writes to the scene. When any entry unmounts, `applyStack` writes the new top entry, or `base` when none is left, and the stack is dropped.
- Disposal. A module-level `WeakMap<Texture, number>` counts the `Environment` components that hold each texture, across scenes. The last one to unmount or to switch `files` calls `useLoader.clear(asset)` and then `texture.dispose()`. A swap writes the new texture to the scene before the old one is released.
- `packages/trisolid/test/contract/extras/environment.test.tsx`: the 4 type tests stay, and the 11 `it.todo` lines are now 17 real tests (21 in the file). `src/not-implemented.ts` is untouched.

### PMREM choice

The component does not run `PMREMGenerator`. It sets `texture.mapping = EquirectangularReflectionMapping` on a flat texture, and the renderer does the rest.

- three 0.187 `WebGLEnvironments.getPMREM` (`src/renderers/webgl/WebGLEnvironments.js`) converts an equirect or cube texture to a PMREM target the first time the scene draws it. It caches the target per texture in a `WeakMap`, so the work runs once per loaded texture.
- It builds the target for `scene.environment` on any `MeshStandardMaterial`. For `scene.background` it builds one when `backgroundBlurriness > 0`, and otherwise draws the plain cube conversion.
- It frees the target only on the texture's `dispose` event. That is why the component disposes the texture on last use (see Disposal above).
- A `CubeTexture` from `CubeTextureLoader` already has `CubeReflectionMapping`, so it needs nothing. The `UVMapping` check keeps any mapping the loader already set.
- The fake renderer has no GL context, so a component-owned `PMREMGenerator` would need a mock that tests nothing real. The mapping and disposal paths are tested directly.

## Deviations

- No `PMREMGenerator` call and no PMREM target owned by the component. The renderer builds it, and the component frees it by disposing the texture. The observable result matches extras-api v4.
- Tests use `https://example.test/...` URLs. `assertRequestUrl` rejects a relative URL in Node, because `new Request('/x')` cannot parse it.
- The stack and the `intensity` rule that earlier drafts listed as deviations are now in extras-api v4.

## Stubs left

- None in this node. `src/not-implemented.ts` stays for the other extras.

## Gotchas

- Inside `<Canvas>`, a `<Loading>` fallback must be a three object (`<Group name="wait" />`), because children attach to the scene and not the DOM.
- `useLoader` caches per loader class and URL, so tests give each case its own URL.
- Stub three loaders in tests with `vi.spyOn(HDRLoader.prototype, 'loadAsync')`. Restore with `vi.restoreAllMocks()` in `afterEach`.
- A disposed texture leaves the loader cache. Anyone who read the same file through `useLoader` outside `Environment` keeps a disposed texture, and the next read loads it again.

## Proposed learnings

- Dispose a three texture when its last holder unmounts, after clearing its loader cache entry | three frees PMREM and cube targets only on the texture's `dispose` event | `packages/trisolid/src/extras` | yes (a `dispose` spy)

## Verification

- `pnpm build`: passes.
- `pnpm test`: `packages/trisolid` 42 files pass, 445 tests pass, 64 todo. `examples/basic` 3 files, 6 tests pass.
- `tsc --noEmit` in `packages/trisolid`: no errors.
- `rtk proxy pnpm lint`: 0 errors, 54 warnings (all `no-explicit-any` in files this node did not touch).
- `pnpm format:check`: all matched files use the correct format.
- Mutation checks on `src/extras/environment.tsx`, each run against the environment test file and each caught. Removing the background restore, removing the mapping assignment, removing the `backgroundIntensity` write, making the background effect ignore `props.background`, making `.exr` detection always false, and passing only the first cube face. The seventh mutation, changing the blur fallback to `0`, was equivalent because the default is `0`. The test now sets `blur` to `undefined` and expects `0`.

## Size

- Estimated M, actual S. The renderer's own PMREM cache removed the generator, the mock and the dispose step.
- Risk estimated low, measured low. The one surprise was that effects do not suspend `<Loading>`.
