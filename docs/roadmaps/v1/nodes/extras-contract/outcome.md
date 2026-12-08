# Outcome: extras-contract

## Built

- Stubs in `packages/trisolid/src/extras/`, one per extra, with the extras-api v3 Interface. Each body throws `trisolid: not implemented: <name>`. `useGLTF.preload`, `useGLTF.clear`, `useTexture.preload` and `useTexture.clear` throw too.

  | File                        | Exports                                                     |
  | --------------------------- | ----------------------------------------------------------- |
  | `gltf.ts`                   | `useGLTF`, `GLTFOptions`                                    |
  | `texture.ts`                | `useTexture`, `TextureOptions`                              |
  | `orbit-controls.tsx`        | `OrbitControls`, `useOrbitControls`, `OrbitControlsProps`   |
  | `pointer-lock-controls.tsx` | `PointerLockControls`, `usePointerLockControls`, `...Props` |
  | `environment.tsx`           | `Environment`, `EnvironmentProps`                           |
  | `html.tsx`                  | `Html`, `HtmlProps`                                         |
  | `center.tsx`                | `Center`, `CenterProps`, `CenterHandle`                     |
  | `bounds.tsx`                | `Bounds`, `useBounds`, `BoundsProps`, `BoundsApi`           |

- `packages/trisolid/tsdown.config.ts`: the entry `'extras/*': 'src/extras/*'` in the same build as `index` and `testing/index`. `three` and every `three/...` subpath are in `deps.neverBundle`.
- `packages/trisolid/package.json`: `"./extras/*"` with `types` (`./dist/extras/*.d.ts`), `solid` and `default` (`./dist/extras/*.jsx`).
- `packages/trisolid/test/contract/extras/<name>.test.tsx`, 8 files. Each has type tests of the Interface that run under `tsc` (with `@ts-expect-error` cases) and one `it.todo` per Design and Behavior line for that extra. 75 todos in all.
- `packages/trisolid/test/extras/shared-context.test.ts` has two tests:
  - A build test. It builds into a temp `node_modules/trisolid/dist` with a copy of `package.json`. It checks that only one emitted `.jsx` file, `extras/` included, contains `trisolid.ThreeContext`. Then it bundles an app that imports `trisolid` and every extra through the export map, and finds the context name exactly once.
  - A source scan. Each file in `src/extras/` imports only `../core/`, `../events/`, `../loader/`, `../primitives/`, `../not-implemented`, `three`, `three/addons/...`, `solid-js` and `@solidjs/web`. A `trisolid` import fails it.
- `packages/trisolid/src/loader/use-loader.ts`: `Asset.extend` uses method syntax, as loader-api v3 says, so `Asset<T>` is covariant. `test/contract/types.test.ts` pins the new shape.
- `.gitignore`: `.extras-test-*`, the temp folders of the build test.

### Core internals for the feature nodes

Import them through relative paths, never through `trisolid`.

| Need                                  | Import                                                                      | Notes                                                                                                                                        |
| ------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Bind props one at a time              | `bindProps(target, props, skip)` from `../core/bind-props`                  | Reads the key set once. Calls `invalidate()` after each apply. Calls `useEvents` for an `Object3D`. Put your own keys in `skip` (see below). |
| Set one value with the `.set()` rules | `setProp(target, key, value)` from `../core/bind-props`                     | For a prop you bind yourself, such as `target` on the controls.                                                                              |
| Sync children into a group            | `syncInstanceChildren(object, props)` from `../primitives/create-component` | Wraps `syncChildren(parent, children(() => props.children))` from `../core/sync-children`, plus the prop-over-child slot rule.               |
| Events on an `Object3D`               | `useEvents(object, props)` from `../events/use-events`                      | `bindProps` already calls it. Do not call it twice.                                                                                          |
| Canvas state                          | `useThree()` or `findThree()` from `../core/use-three`                      | `useThree` throws outside `<Canvas>`. `findThree` returns `undefined`. Fields are reactive.                                                  |
| Per-frame work                        | `useFrame(callback, priority)` from `../core/loop`                          | Priority above 0 stops the canvas from rendering by itself.                                                                                  |
| Re-render in `demand` mode            | `useThree().invalidate(frames?)`, or `invalidate()` from `../core/loop`     | The exported one calls every mounted canvas. Prefer the canvas one.                                                                          |
| Default camera                        | `useThree().camera`, and `ThreeInternalsContext` from `../core/context`     | Read `camera` in a tracked scope to rebuild on change. `setDefaultCamera` is on `ThreeInternals`.                                            |
| Loading                               | `useLoader` and `asset` from `../loader/use-loader` and `../loader/asset`   | `useLoader(Loader, input, extend)` or `useLoader(asset)`. The cache key is the `Loader` class plus the `extend` function.                    |
| Prop types                            | `WritableProps`, `PropValue` from `../primitives/create-component`          | Exported for the controls props. Not in the public barrel.                                                                                   |
| Stub error                            | `throwNotImplemented(name)` from `../not-implemented`                       | Remove it from your file once the extra works. The node that removes the last call deletes `src/not-implemented.ts`.                         |

Per node:

- `extras-assets`: `useGLTF` calls `useLoader(GLTFLoader, input, extend)`. The `extend` function must be stable per option set, for example a `Map` from the `draco` path to one function, or each call makes its own loader and cache entry. `useTexture` with a record loads each value through `useLoader` and sets `colorSpace` per key. The loader-api call-site rule applies to the record too. Read the record's keys once in the body and call `useLoader` there, with one list input or one call per key in a fixed order. Never call `useLoader` inside the accessor or a memo that reruns, since each call there starts a new load. Callers likewise call `useTexture` in the body and spread `textures()` in JSX.
- `extras-controls`: build the controls in a `createMemo` that reads `useThree().camera` and `useThree().canvas`, and dispose in `onCleanup` inside it. Bind props with `bindProps(controls, props, skip)`, with `onChange`, `onStart`, `onEnd`, `onLock`, `onUnlock`, `selector` and `ref` in `skip`. `bindProps` calls `useEvents` only for an `Object3D`, so the controls are safe. Call `update()` from `useFrame` only while `enableDamping` or `autoRotate` is on.
- `extras-environment`: six cube faces cannot go through `useLoader(CubeTextureLoader, [six urls])`. A `string[]` input to `useLoader` loads each URL as its own texture, so that call would make six textures. Call the cube loader's `loadAsync` with the list itself, for example from a small loader class whose `loadAsync(url)` splits a joined key, or from a `createMemo(async ...)` of its own. Read `useThree().scene` and the renderer for `PMREMGenerator`. Save the old `environment` and `background` before writing, and put them back in `onCleanup`.
- `extras-html`: return the anchor the way `Primitive` does (`src/primitives/primitive.tsx`): a memo of the `Object3D`, cast to `JSX.Element`. Project in `useFrame`. Mount the overlay with `render` or `Portal` from `@solidjs/web` next to `useThree().canvas`.
- `extras-layout`: build the outer and inner `Group` like `createComponent` does, and call `syncInstanceChildren(inner, props)`. Measure in an effect that runs after the sync, keyed on the resolved children.

## Deviations

- `packages/trisolid/src/primitives/create-component.ts`: `WritableProps` and `PropValue` are now exported. Only the `export` keyword changed. They are not added to `src/index.ts`.
- `packages/trisolid/src/loader/use-loader.ts` has one `unbound-method` disable where the handle form reads `handle.extend`. Method syntax makes the lint flag the read. `extend` never reads `this`.
- No changeset. `.changeset/` is outside the owned paths, and the stubs only throw.

## Stubs left

- All 8 extras throw. `extras-assets` replaces `gltf.ts` and `texture.ts`, `extras-controls` the two controls, `extras-environment` `environment.tsx`, `extras-html` `html.tsx`, `extras-layout` `center.tsx` and `bounds.tsx`.

## Gotchas

- Import the three addon classes from `three/addons/...` with the `.js` suffix, for example `three/addons/controls/OrbitControls.js` and `three/addons/loaders/HDRLoader.js`. `HDRLoader` replaces `RGBELoader` in three 0.187.
- The three class and the component share a name. Import the class as `OrbitControls as OrbitControlsImpl`, as the stubs do.
- `CubeTextureLoader.loadAsync` takes a list of URLs, so it does not fit `LoaderLike`, and no `Asset` of it exists.
- The stubs import nothing from core, so the build has no `use-three` chunk today and `extras/*.jsx` import only the `not-implemented` chunk. The first real extra that imports core splits the core modules it uses out of `index.jsx` into a shared chunk. Measured with a `findThree` import in three stubs: a `use-three` chunk of 2.09 kB, 0.82 kB gzip, holding `use-three.ts` and `context.ts`. The orchestrator's estimate was about 430 B gzip. The code is not duplicated, because `index.jsx` imports the same chunk.
- A new extra needs no build change. The glob picks up any file in `src/extras/`, so do not put helpers there. Put shared helpers in core, or check the emitted entries first if you add a subfolder. A subfolder was not tried.
- The shared-context test fails if an extra imports `trisolid`, or anything outside the allowed list, or if the build emits the context twice.
- The type test that spreads `useTexture({...})()` in JSX only type-checks. Real code calls `useTexture` in the body.
- `Ref<T>` from `solid-js` 2.0 allows `undefined` and arrays of refs. Handle both when calling a ref.
- `expectTypeOf(hook.preload)` trips the `unbound-method` lint. The gltf and texture tests disable it at the top of the file.
- Run lint as `rtk proxy pnpm lint`. The plain `pnpm lint` is rewritten to an ESLint wrapper.

## Proposed learnings

- Extras import core through relative paths only | a `trisolid` import would bundle a second `ThreeContext` | `packages/trisolid/src/extras` | yes (`test/extras/shared-context.test.ts`)
- Put only entry modules in `src/extras/` | the tsdown glob turns every file there into a public subpath | `packages/trisolid/src/extras` | no

## Verification

- `pnpm build`: passes. The entries list holds `src/extras/*` (8 files), and `dist/extras/<name>.{jsx,d.ts}` are emitted.
- `pnpm test` in `packages/trisolid`: 42 files pass. 432 tests pass, 75 todo.
- `tsc --noEmit` in `packages/trisolid`: no errors.
- `rtk proxy pnpm lint`: exit 0, 0 errors. 54 warnings, all `no-explicit-any` in files this node did not touch.
- `pnpm format:check`: all matched files use the correct format.

## Size

- Estimated S, actual S.
- Risk estimated low, measured low. The one surprise was the `Asset<T>` variance, fixed by loader-api v3.
