---
id: contract-v4
title: Move the frozen code to core-api v4 and primitives-api v3
status: active
priority: must
type: contract
story:
early: false
outline: false
milestone: '0.1'
target:
ship: auto
land: auto
size: M
risk: medium
spike: false
hypothesis:
verify: pnpm --filter trisolid test && pnpm --filter trisolid typecheck
exclusive: []
fulfilled_by:
gate: false
added: 2026-12-08
spent:
owns:
  - packages/trisolid/src/**
  - packages/trisolid/test/contract/**
  - packages/trisolid/test/spike/**
shared: []
reserves: []
provides: ['core-api', 'primitives-api']
depends_on:
  - on: core-contract
    kind: hard
    why: it rewrites the types, stubs and barrel core-contract wrote
---

# Move the frozen code to core-api v4 and primitives-api v3

## Goal

Bring the source written by `core-contract` in line with core-api v4 and primitives-api v3, the Solid-native tree: components return their objects, parents sync resolved children, one render effect per prop, `useTime`. Before that, prove the returned-object tree works under Solid 2.0.5.

## Context

- Contracts: `core-api` v4 and `primitives-api` v3 (approved). The Changes sections list what moved.
- `nodes/core-contract/outcome.md` has the current module layout. `reviews/spike-scene-tree-outcome.md` still holds for effect kinds, body reads and dev/prod differences. Its attach rules are replaced.

## Acceptance

- [ ] `test/spike/returned-tree.test.tsx` proves, with plain `Object3D`s and a minimal `syncChildren(parent, resolved)` written in the test: `Show`, `For` and keyed `For` add, remove and keep objects; a `<Loading>` fallback object is attached while a prop bound by a render effect is pending, then swapped for the configured content in one update; nothing pending means the object is configured before its parent attaches it; cleanup order. Run it under `createRoot` and under `render()`. If a case fails, stop and report it before changing source.
- [ ] Barrel: `ParentContext`, `useParent`, `useObject3D` and `applyProp` are gone, `useTime` and `UseTimeOptions` are exported. `barrel.test.ts` and `types.test.ts` match the new Interface blocks.
- [ ] Module layout: `core/object3d.ts` and `core/apply-prop.ts` are replaced by `core/bind-props.ts` (per-prop render effects and the setting rules) and `core/sync-children.ts` (resolve children, add and remove, attach slots), plus `core/use-time.ts`. Each is a stub owned by `core-runtime`. Contract todos are updated (no dash paths, nested object props, dotted `attach`, `args` rebuild swapping the returned object, `useTime` both modes).
- [ ] Fast check passes: `pnpm --filter trisolid test && pnpm --filter trisolid typecheck`

## Sizing

M: many files, little logic, plus one spike test file.

## Notes for the worker

- Components return their instance cast with `as unknown as JSX.Element` inside the library only.
