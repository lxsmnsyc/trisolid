---
id: instances
title: Instances and Instance
status: todo
priority: should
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
  - packages/trisolid/test/contract/instances.test.tsx
  - packages/trisolid/src/primitives/instances.tsx
  - packages/trisolid/test/primitives/instances*
shared: []
reserves: []
provides: []
depends_on:
  - on: core-contract
    kind: contract
    via: primitives-api
  - on: core-contract
    kind: contract
    via: events-api
  - on: create-component
    kind: hard
    why: Instances is an InstancedMesh built with createComponent and tested in a real Canvas
---

# Instances and Instance

## Goal

Implement `Instances` (an `InstancedMesh` with `limit` and `range`) and `Instance` (a virtual `Object3D` whose matrix and color are written into the instance buffers, with events forwarded by `instanceId`).

## Context

- Contract: `primitives-api`. Prior art: drei `Instances`.

## Acceptance

- [ ] Mounting and unmounting `Instance` inside `<For>` keeps `count` and matrices right (model test with fast-check over add, remove and move).
- [ ] A click on an instance calls only that `Instance`'s `onClick` (synthetic events once `events` lands; until then test the routing function directly).
- [ ] Fast check passes: `pnpm --filter trisolid test && pnpm --filter trisolid typecheck`

## Sizing

M: one module, buffer bookkeeping needs a model test.

## Notes for the worker

- Update matrices in a `useFrame` pass or on change, not both; note which in the outcome.
