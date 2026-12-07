---
id: create-component
title: createComponent, attach, args and disposal
status: active
priority: must
type: feature
story:
early: false
outline: false
milestone: 0.1
target:
ship: auto
land: auto
size: M
risk: medium
spike: false
hypothesis:
verify:
exclusive: []
fulfilled_by:
gate: false
added:
spent:
owns:
  - packages/trisolid/test/contract/primitives.test.tsx
  - packages/trisolid/src/primitives/create-component.ts
  - packages/trisolid/test/primitives/create-component*
shared: []
reserves: []
provides: []
depends_on:
  - on: contract-v4
    kind: contract
    via: primitives-api
  - on: core-runtime
    kind: hard
    why: it builds on bindProps and syncChildren, and the tests mount a real Canvas
---

# createComponent, attach, args and disposal

## Goal

Implement `createComponent(Class)` on primitives-api v3: build the instance from `args` in a memo and return it (a change returns a new instance and disposes the old one after the swap), bind every other prop with `bindProps`, sync children with `syncChildren`, record `attach` in the internal attach `WeakMap`, dispose created resources unless `dispose={false}`.

## Context

- Contract: `primitives-api`.

## Acceptance

- [ ] The attach (defaults, dotted paths, function form), args rebuild, nested object prop and dispose cases in `test/contract/primitives.test.tsx` pass.
- [ ] The type tests listed in the primitives-api Contract tests section pass (`expectTypeOf` or `// @ts-expect-error`).
- [ ] Fast check passes: `pnpm --filter trisolid test && pnpm --filter trisolid typecheck`

## Sizing

M: one central module, typing is the hard part.

## Notes for the worker

- primitives-api v4 changed `PropValue` (adds `NestedProps`). Update the type in `create-component.ts` and add type tests: `shadow={{ mapSize: [2048, 2048], bias: -0.001 }}` compiles, `shadow={{ nope: 1 }}` does not.

- Reapply all props after a rebuild; make sure effects do not leak per rebuild.
