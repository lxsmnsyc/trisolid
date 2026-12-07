# Log: primitives-catalog

- `catalog.ts` already held all 51 `createComponent` exports with `/* @__PURE__ */` from the contract stub. Compared the list with primitives-api v5 name by name. No change needed.
- Cameras: wrap `createComponent(THREE.PerspectiveCamera)` and `createComponent(THREE.OrthographicCamera)`. The wrapper passes its own `ref`, which stores the instance in a signal (`ownedWrite`), and an effect calls `setDefaultCamera` while `makeDefault` is true. The effect cleanup is the restore step. A rebuilt camera (new `args`) swaps through the same effect.
- The canvas already fits aspect and frustum on every camera or size change (core-runtime), so the cameras do nothing for that.
- `Primitive`: a memo on `props.object` runs `bindProps` and `syncInstanceChildren` untracked and returns the object. No dispose effect.
- `PrimitiveProps<T>` is `{ object: T } & Omit<ThreeProps<abstract new (...args: any[]) => T>, 'args' | 'attach' | 'dispose'>`. `WritableProps` is not exported from `create-component.ts`, so the type goes through `ThreeProps`. T infers from `object`, and the type tests pass.
- The bundle test uses the Vite `build` API (Rolldown) with `@solidjs/vite-plugin` on `src/index.ts`. Rolldown dropped `TorusKnotGeometry` even without `@__PURE__`, because it infers that `createComponent` has no side effects. So a second test reads `catalog.ts` and `cameras.tsx` and checks that each top-level `createComponent` line has the annotation. The bundle test fails when `createComponent` gains a side effect and the annotation is missing.
- Three 0.187 `Object3D` has a `dispose()` method, so `createComponent` disposes `Object3D` instances too. `Primitive` never does.
- A bundle assertion on `MeshPhysicalMaterial` failed: `WebGLRenderer` inside `Canvas` references that name. The test uses geometry names instead.
