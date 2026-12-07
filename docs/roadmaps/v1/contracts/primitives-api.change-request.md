# Change request: primitives-api v1 to v2

- From node: core-contract
- Status: accepted

## Problem

`PropValue` rejects the contract's own usage `<MeshStandardMaterial color="orange" />` and `color={color()}`.

- `PropValue<V> = V | (V extends { set(...args: infer A): any } ? A : never)` accepts the instance or the whole argument tuple of `.set()`.
- In `@types/three` 0.187, `Color.set` is `set(...args: [color: ColorRepresentation] | [r: number, g: number, b: number]): this`.
- So `PropValue<Color>` is `Color | [ColorRepresentation] | [number, number, number]`. A bare `ColorRepresentation` (`'orange'`, `0xff0000`) is not in it.
- Evidence: `test/contract/primitives.test.tsx` "rejects a color string, against the contract usage" needs `// @ts-expect-error` on `<MeshStandardMaterial color="orange" />`. `tsc` reports `Type 'string' is not assignable to type 'PropValue<Color> | undefined'`. `color={0xff0000}` fails the same way.
- The same gap holds for numbers on `Vector3` props other than `scale` (`up={1}`), although `applyProp` sets them with `.setScalar()`.

The runtime side is in `core-api`: `applyProp` has no rule for a non-array, non-number value on a target with `.set()`. `'orange'` falls through to assignment and replaces the `Color` with a string. See `contracts/core-api.change-request.md`, item 3.

## Proposed change

In `src/primitives/create-component.ts`, replace `PropValue` with:

```ts
type SetArgs<V> = V extends { set(...args: infer A): any } ? A : never;
/** The argument of a one-argument `.set()` overload, such as `ColorRepresentation`. */
type SingleArg<A> = A extends [infer S] ? S : never;
type Scalar<V> = V extends { setScalar(scalar: number): any } ? number : never;
/** A tuple, or the single argument, is accepted wherever the property has `.set()`. A number is accepted wherever it has `.setScalar()`. */
type PropValue<V> = V | SetArgs<V> | SingleArg<SetArgs<V>> | Scalar<V>;
```

Checked with `expectTypeOf` against `@types/three` 0.187 in a scratch file:

- `'orange'` and `number` extend `PropValue<Color>`.
- `[number, number, number]` and `number` extend `PropValue<Vector3>`. `string` does not.
- `number` does not extend `PropValue<Euler>`.

`ThreeProps`, `WritableProps` and every exported name stay the same.

## Affected nodes

- `create-component`: implements the types and must set string and number colors with `.set(value)`.
- `primitives-catalog`, `instances`: use `ThreeProps`.
- `example-basic`, `readme`: use `color="..."` in examples.
- `core-contract` (done): `test/contract/primitives.test.tsx` holds the `@ts-expect-error` test to drop when this is applied.

## Workaround in place

None. The contract type is in source unchanged. The type test documents the gap, and its `@ts-expect-error` fails as unused once the change is applied, so the test must be updated with it.

## Decision

Accepted 2026-12-07; three peer set to >=0.187.0.
