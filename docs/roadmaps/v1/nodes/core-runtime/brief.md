---
id: core-runtime
title: Canvas, frame loop, useThree, useTime, prop bindings and child sync
status: active
priority: must
type: feature
story:
early: false
outline: false
milestone: '0.1'
target:
ship: auto
land: auto
size: L
risk: medium
spike: false
hypothesis:
verify: pnpm --filter trisolid test && pnpm --filter trisolid typecheck
exclusive: []
fulfilled_by:
gate: false
added:
spent:
owns:
  - packages/trisolid/src/core/context.ts
  - packages/trisolid/test/contract/core.test.tsx
  - packages/trisolid/src/core/canvas.tsx
  - packages/trisolid/src/core/loop.ts
  - packages/trisolid/src/core/use-three.ts
  - packages/trisolid/src/core/use-time.ts
  - packages/trisolid/src/core/bind-props.ts
  - packages/trisolid/src/core/sync-children.ts
  - packages/trisolid/test/core/**
shared: []
reserves: []
provides: []
depends_on:
  - on: contract-v4
    kind: contract
    via: core-api
---

# Canvas, frame loop, useThree, useTime, prop bindings and child sync

## Goal

Implement the runtime of core-api v4: `Canvas` (wrapper div, renderer and default camera, sizing with clamped DPR, the three frameloop modes, disposal, syncing its resolved children into the scene), `useThree`, `useTime` (canvas and mount modes), `useFrame` (priority order and render takeover), `invalidate`, the internal `setDefaultCamera` and `CanvasTestContext`, `bindProps` (one render effect per prop, the setting rules, nested object props, `invalidate` after each apply) and `syncChildren` (resolve children, add and remove `Object3D`s, put other instances in their attach slot).

## Context

- Contract: `core-api` v4 (Behavior is the spec). `primitives-api` v3 for attach slots and dotted paths, which `syncChildren` reads from the internal attach `WeakMap`.
- `nodes/contract-v4/outcome.md`: the returned-tree test results and the module layout.
- `bindProps` passes event props to `useEvents` from `src/events/use-events.ts`; `Canvas` calls `connectEvents`. Both are no-op stubs until `events` lands.

## Acceptance

- [ ] The `core.test.tsx` contract tests pass (turn their `it.todo` into tests).
- [ ] Property tests with fast-check for the setting rules in `bindProps`: any tuple, number, string color or instance value leaves the target equal to the input; nested object props reach nested values.
- [ ] A model test with fast-check for `syncChildren`: random sequences of add, remove and reorder leave `object.children` holding exactly the resolved set.
- [ ] `CanvasTestContext` (core-api Internal interface) replaces `ResizeObserver` sizing and the rAF loop when provided.
- [ ] Unmount stops the loop and disposes only what `Canvas` created.
- [ ] Fast check passes: `pnpm --filter trisolid test && pnpm --filter trisolid typecheck`

## Sizing

L: one high (blast radius: every other node builds on it).

## Notes for the worker

- `useTime` needs a per-canvas time signal that `ThreeInternals` does not have yet. Add the field to `ThreeInternals` in `core/context.ts` (internal, not public) and record it in the outcome. This node may edit `core/context.ts` for that field only.
- Components return their object directly: `JSX.Element` in Solid 2.0.5 accepts non-function objects, so no cast is needed.

- Canvas tests use `test/helpers/fake-renderer.ts`, which records `setSize`, `setPixelRatio` and `dispose` calls beyond the public `FakeRenderer`. Do not edit `test/helpers/`; it belongs to `testing`.

- Read props only in the compute half of an effect. Never write to Three objects in compute.
- `ThreeState` is reactive: back `size`, `dpr`, `camera`, `frameloop` with signals or a store.
- Use `requestAnimationFrame`; tests use `advance()` or fake timers.
