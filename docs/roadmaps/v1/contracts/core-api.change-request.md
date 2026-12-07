# Change request: core-api v5 to v6

- From node: core-runtime
- Status: open

The previous request in this file (v2 to v3, accepted 2026-12-07) is in git history at `8d1644a`.

## Problem

Two setting rules in Behavior give wrong results on real three classes. Both are implemented with a local fix. The third item is about where the `useTime` signal lives.

1. **`.copy()` on any instance of the target's class writes into objects the user passed in.** The rule says "An instance of the target's class calls `.copy(value)`". `BufferGeometry` and `Material` have `copy()`. With `<Mesh geometry={a}>`, a later change to `geometry={b}` makes `mesh.geometry` equal to `a`, and `b` is an instance of `a`'s class. The rule calls `a.copy(b)`, which overwrites the user's geometry `a` with the data of `b`. primitives-api says objects passed as props are never modified or disposed.
2. **A number on a `Color` calls `setScalar`.** `Color` has `setScalar(scalar)` in three 0.187 (`src/math/Color.js`), which sets `r`, `g` and `b` to the same gray level. The rule "A number on a target with `.setScalar()` calls `.setScalar(value)`" turns `color={0xff0000}` into a gray of 16711680. React Three Fiber skips `setScalar` for colors for this reason.
3. **`ThreeInternals.time`.** The `core-runtime` brief asks to add a `time` field to `ThreeInternals`. `test/contract/types.test.ts` (frozen) pins `ThreeInternals` to exactly `{ setDefaultCamera(camera: Camera): () => void }`, so adding the field fails `tsc`.

## Proposed change

1. Behavior, setting a value: "An instance of the target's class calls `.copy(value)` when the target also has `.set()` (vectors, eulers, quaternions, colors, matrices). On other targets, such as a geometry or a material, the value is assigned."
2. Behavior, setting a value: "A number on a target with `.setScalar()` calls `.setScalar(value)`, except on a `Color`, where it calls `.set(value)` as a hex value."
3. No contract change. The `useTime` signal stays on the internal frame loop in `src/core/loop.ts`, read with `useFrameLoop(name)`. `ThreeInternals` keeps only `setDefaultCamera`. If the orchestrator prefers the field, `types.test.ts` must change with it.

## Affected nodes

- `create-component`: relies on the setting rules for every prop, `geometry` and `material` props included.
- `primitives-catalog`: color props on lights and materials.
- `instances`: `Instance` `color` prop.

## Workaround in place

- Items 1 and 2 are in `src/core/bind-props.ts` (`setProp`) and covered by `test/contract/core.test.tsx` and `test/core/bind-props.test.ts`.
- Item 3: `FrameLoop.time` and `FrameLoop.holdTime` in `src/core/loop.ts`.

## Decision
