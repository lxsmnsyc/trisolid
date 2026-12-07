---
id: create-component
title: createComponent, attach, args and disposal
status: todo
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
  - on: core-contract
    kind: contract
    via: primitives-api
  - on: core-runtime
    kind: hard
    why: Object3D classes go through useObject3D and the tests mount a real Canvas
---

# createComponent, attach, args and disposal

## Goal

Implement `createComponent(Class)`: `Object3D` classes go through `useObject3D`; other classes attach to the parent through `attach` (defaults for geometry and material, string paths, function form). Rebuild on `args` change, set every other prop with `applyProp`, dispose created resources unless `dispose={false}`, provide `ParentContext` for children.

## Context

- Contract: `primitives-api`.

## Acceptance

- [ ] The attach, args, dash path and dispose cases in `test/contract/primitives.test.tsx` pass.
- [ ] The type tests listed in the primitives-api Contract tests section pass (`expectTypeOf` or `// @ts-expect-error`).
- [ ] Fast check passes: `pnpm --filter trisolid test && pnpm --filter trisolid typecheck`

## Sizing

M: one central module, typing is the hard part.

## Notes for the worker

- Reapply all props after a rebuild; make sure effects do not leak per rebuild.
