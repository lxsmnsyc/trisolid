# Log: core-contract

## 2026-12-07

- Branch `feat/core-contract`, reset to `batch/v1` at `b66d582`. `src/index.ts` held only `VERSION` and `Vector3Tuple`, so the work did not exist yet.
- Baseline `tsc --noEmit --extendedDiagnostics` in `packages/trisolid`: total 0.139 s, check 0.038 s, 28,500 instantiations. `pnpm --filter trisolid typecheck` wall time 0.25 s warm, 1.81 s cold.
- Checked against installed types:
  - `solid-js` 2.0.5: `createContext<T>(defaultValue?, options?)`, `Context<T>`, `Component<P>` returns `solid-js` `Element`, `createStore` setter takes a draft function.
  - `@solidjs/signals` 2.0.5 `getContext`: throws `ContextNotFoundError` for any `undefined` value, provider or not. `CanvasTestContext: Context<CanvasTestHooks | undefined>` cannot work. Used `null` and wrote `contracts/core-api.change-request.md`.
  - `@solidjs/web` 2.0.5: `JSX.Element`, `JSX.CSSProperties`, `render(code, element)`.
  - `@types/three` 0.187: every class in the primitives list exists. `XRFrame` resolves through `@types/webxr`. `Clock` is deprecated, and `three` 0.187 warns in its constructor.
- `ThreeProps` probe: `<Mesh scale={2}>`, `position={[0, 1, 0]}`, geometry child, `geometry={x}`, `args`, `ref`, `up={[0, 1, 0]}` and dash paths compile. `isMesh` and `parent` are rejected. `color="orange"` and `color={0xff0000}` are rejected, because `Color.set` takes a union of tuples. Wrote `contracts/primitives-api.change-request.md` with a checked fix.
- `useLoader` and `asset` probe: loader-and-URL, URL accessor, URL list, `extend` typing, handle, handle list, handle accessor, `preload` and `clear` in both forms all infer the expected types. Probe file deleted.
- Stub probe (deleted after): every stub throws `trisolid: not implemented: <name>` on call, rendering a catalog component throws `trisolid: not implemented: createComponent`, `useEvents` and `connectEvents` do not throw, and importing both entries does not throw.
- Lint fixes that keep the contract types:
  - `UseLoader`: overloads regrouped by name (`preload`, `preload`, `clear`, `clear`). The order within each name is unchanged, so overload resolution is the same.
  - `// oxlint-disable-next-line` on contract code: `no-unnecessary-type-parameters` (`IsReadonly`, `clear<L>`), `no-empty-object-type` (`ThreeProps`), `no-deprecated` (`clock`), `prefer-arrow-callback` (`Object.assign(function useLoader ...)`), and `import/prefer-default-export` on the 8 single-export modules.
  - 18 `no-explicit-any` warnings stay. They are the contract's own `any`, and `unknown` would break constructor matching.
- Typecheck after: total 0.195 s, check 0.095 s, 232,809 instantiations. Wall time 0.28 s.

## 2026-12-07, review fixes

- Rebased on `batch/v1` at `d032e15` (docs only). No conflicts.
- Split `test/contract/primitives.test.tsx` by owner: catalog and `makeDefault` todos went to `catalog.test.tsx`, `Instance` todos to `instances.test.tsx`. The Primitive dispose todo moved to the catalog file. Its "objects passed as props" half stays in `primitives.test.tsx`.
- `test/helpers/fake-renderer.ts`: the helper `FakeRenderer` now extends the public `FakeRenderer` from `src/testing/fake-renderer.ts`. Added `test/helpers/fake-renderer.test.ts`.
- Added `test/contract/types.test.ts`. Mutation check: an extra `onExtra` field in the expected `EventProps` and a required `frames` in the expected `CanvasView.advance` both made `tsc` fail. Reverted.
- The `UseLoader` overload calls in `types.test.ts` sit in a function that never runs. A first version called a `{}` cast as `UseLoader` at runtime, which would throw.
- `barrel.test.ts` compares sorted `Object.keys` of both entries with exact lists.
- `/* @__PURE__ */` on the `Object.assign` that builds `useLoader`. It is in `dist/index.jsx` after `pnpm build`.
- Removed `VERSION` and `test/index.test.ts`.
- Typecheck after: total 0.193 s, check 0.091 s, 278,022 instantiations. Wall time 0.35 s warm.

## 2026-12-07, accepted change requests

- Rebased on `batch/v1` at `b4e0f38` (core-api v3, primitives-api v2, testing-api `state.timer`, GOAL three peer). No conflicts.
- `three` peer dependency set to `>=0.187.0`. The devDependencies are unchanged.
- `ThreeState.clock: Clock` replaced by `timer: Timer` in `src/core/types.ts` and `test/contract/types.test.ts`. The `no-deprecated` disable is gone. `testing.test.tsx` todo now names `state.timer`.
- `PropValue` replaced by the primitives-api v2 definition. The `@ts-expect-error` color test became positive tests. A string on `up` (`Vector3`) and a number on `envMapRotation` (`Euler`) are rejected.
- `applyProp` doc block has the v3 `.set(value)` rule. Added its `it.todo` to `core.test.tsx`.
- `CanvasTestContext` already had a `null` default. Only its comment changed.
- Both change requests marked accepted.
- The new `SetArgs` adds one `no-explicit-any` warning (19 in total).
