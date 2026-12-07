# Outcome: readme-v2

## Built

- `packages/trisolid/README.md`: three samples added back. Nested object props (`shadow={{ mapSize: [2048, 2048], bias: -0.001 }}`, in Props), `<Primitive>` with the object's own fields and a typed `ref` (in Any Three.js class), and `<Canvas frameloop="demand">` with a `useTime` animation plus the core-api v5 rule (in the frame loop section).
- README lines fixed against the contracts: the demand-mode sentence that said `useTime` requests no frames (core-api v5), raycasting now covers objects under a handler object and a `Group` handler gets hits on its meshes (events-api v2), removal of a hovered object fires `onPointerOut` then `onPointerLeave` (events-api v2), `Instances` `limit` default 1000 with one dev warning per mesh, and `Instance` must be a direct child (primitives-api v6).
- `packages/trisolid/test/readme/readme.test.tsx`: three compile-only tests for the new samples. The `Primitive` test also checks that `ref` receives `THREE.SpotLight`.

## Deviations

- The `Primitive` sample uses a `SpotLight` with its own fields as props (`angle`, `penumbra`, `intensity`) and a `ref` that only shows the `SpotLight` type. It does not use the contract's `target={[0, 1, 0]}` example.

## Stubs left

- None. The samples stay compile-only.

## Gotchas

- The demand sample refers to `SpinningBox` from the top of the README, and the test copy defines it inline.

## Proposed learnings

- None.

## Verification

- `pnpm --filter trisolid exec tsc --noEmit`: passes.
- `pnpm --filter trisolid test`: 20 files passed, 3 skipped. 294 tests passed, 35 todo.
- `rtk proxy pnpm lint`: exit 0, only the existing `no-explicit-any` warnings in `src`.
- `pnpm format:check`: passes (after `oxfmt` on the README).
- `check_prose.py` on the README: ok.

## Size

- Estimated S, actual S.
- Risk estimated low, measured low.
