---
id: events
title: Raycast pointer events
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
size: L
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
  - packages/trisolid/test/contract/events.test.tsx
  - packages/trisolid/src/events/use-events.ts
  - packages/trisolid/src/events/connect.ts
  - packages/trisolid/src/events/registry.ts
  - packages/trisolid/test/events/**
shared: []
reserves: []
provides: []
depends_on:
  - on: core-contract
    kind: contract
    via: events-api
  - on: core-runtime
    kind: hard
    why: tests mount a real Canvas and objects bound by bindProps; the stubs throw
---

# Raycast pointer events

## Goal

Implement the event registry, `useEvents`, `connectEvents` (pointer listeners on the canvas, one raycast per DOM event against registered objects only), bubbling through ancestors, `stopPropagation`, enter and leave tracking, click distance threshold and `onPointerMissed`.

## Context

- Contract: `events-api` (Behavior section is the spec).
- Prior art: React Three Fiber `events.ts` for propagation order.

## Acceptance

- [ ] `test/contract/events.test.tsx` passes with the fake renderer and synthetic pointer events in jsdom.
- [ ] A model test (fast-check) of hover state: random sequences of move, leave and object removal never leave a removed object hovered and fire enter and leave in pairs.
- [ ] An `InstancedMesh` hit carries `instanceId`.
- [ ] Fast check passes: `pnpm --filter trisolid test && pnpm --filter trisolid typecheck`

## Sizing

L: uncertainty medium (propagation rules), size medium, coupling medium.

## Notes for the worker

- `instanceId` comes from the intersection for `InstancedMesh`.
- Removing an object while hovered must fire `onPointerLeave` or drop it silently; pick one and write it in the outcome.
