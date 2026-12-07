# Outcome: readme

## Built

- `packages/trisolid/README.md`: the package README. Sections: pre-release notice (0.x, not published), install, first scene, how the tree works, props (setting rules, `args`, `attach`, `dispose`, `makeDefault`, `ref`, disposal), animation (`useTime`, `useFrame`, frame loop order), `useThree`, pointer events and `useEvents`, `useLoader` and `asset`, `createComponent` and `Primitive`, `Instances`, `trisolid/testing`, "Coming from React Three Fiber" (the R3F starter Box in trisolid and an idiom table), the component list, and the hooks and types list.
- `README.md`: the repo README. Points to the package README, lists the repo layout and the check commands.
- `packages/trisolid/test/readme/readme.test.tsx`: one compile-only `it` per README sample. Each sample sits in a function that is never called, so the stub runtime never runs. `tsc --noEmit` in `packages/trisolid` checks them. The file imports from `../../src/index` and `../../src/testing/index`, because `trisolid` resolves to `dist`, which does not exist before a build.

## Deviations

- Nested object props (`shadow={{ mapSize: [2048, 2048], bias: -0.001 }}`, in the core-api and primitives-api Design sections) do not type-check against `ThreeProps` in `src/primitives/create-component.ts`. `PropValue<LightShadow>` accepts only a `LightShadow` instance, so `tsc` reports `Type 'number[]' is missing the following properties from type 'Vector2'`. The README leaves nested object props out, and has no sample for them. The `create-component` node or the orchestrator should widen `PropValue` for non-settable object targets, then add the sample back.
- `<For each={items()}>{(item) => <Instance position={item().position} />}</For>` from the primitives-api Design does not type-check in Solid 2.0.5. The default (keyed) `For` passes the item as a plain value, and only `keyed={false}` passes an accessor. The README uses `item.position`.
- The core-api usage puts `useTime` animation inside `<Canvas frameloop="demand">`. In `demand` mode time advances only on rendered frames and `useTime` requests no frames, so that scene would not spin. The README sample drops `frameloop="demand"`.
- The primitives-api usage `<Primitive object={rig} target={[0, 1, 0]}>` does not type-check: `Primitive` props are `{ object: Object3D } & Object3DProps`, which has no `target`. The README shows `Primitive` with `Object3DProps` only.
- The test file disables four lint rules (`explicit-function-return-type`, `strict-void-return`, `no-confusing-void-expression`, `no-console`) at the top, with a comment. The samples are user-facing and match the README, including the given R3F Box, whose `onClick={() => setActive(...)}` returns a value.

## Stubs left

- The samples are not run. They need the `core-runtime`, `events`, `create-component`, `primitives-catalog`, `instances`, `use-loader` and `testing` nodes. Once those land, the `testing` sample (`Box` spins and scales on click) can run as a real test.

## Gotchas

- A change to any exported name or prop type can break `test/readme/readme.test.tsx`. Update the README sample with it.
- The README states runtime behavior from the frozen contracts (disposal, event rules, frame order). If an implementing node deviates, the README needs the same change.

## Proposed learnings

- Copy each README sample into `test/readme/readme.test.tsx` | samples that are not compiled drift from the types | `packages/trisolid` | yes, `tsc --noEmit` covers it
- Contract usage blocks are not type-checked when the contract is written | three usage examples in core-api and primitives-api do not compile | `docs/roadmaps/v1/contracts` | yes, a contract node can copy its usage into a compile-only test

## Verification

- `pnpm --filter trisolid exec tsc --noEmit`: passes.
- `pnpm lint`: passes (exit 0, only the existing `no-explicit-any` warnings in `src`).
- `pnpm format:check`: passes.
- `pnpm --filter trisolid exec vitest run test/readme`: 16 tests pass (compile-only bodies).
- `check_prose.py` on both READMEs: ok.

## Size

- Estimated S, actual S.
- Risk estimated low, measured low.
