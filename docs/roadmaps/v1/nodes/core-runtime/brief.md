---
id: core-runtime
title: Canvas, frame loop, useThree, useObject3D and applyProp
status: todo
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
  - packages/trisolid/test/contract/core.test.tsx
  - packages/trisolid/src/core/canvas.tsx
  - packages/trisolid/src/core/loop.ts
  - packages/trisolid/src/core/use-three.ts
  - packages/trisolid/src/core/object3d.ts
  - packages/trisolid/src/core/apply-prop.ts
  - packages/trisolid/test/core/**
shared: []
reserves: []
provides: []
depends_on:
  - on: core-contract
    kind: contract
    via: core-api
---

# Canvas, frame loop, useThree, useObject3D and applyProp

## Goal

Implement the runtime of `core-api`: `Canvas` (wrapper div, renderer and default camera, `ResizeObserver` sizing with clamped DPR, three frameloop modes, disposal), `useThree`, `useFrame` (priority order and render takeover), `invalidate`, `useParent`, the internal `ThreeInternalsContext.setDefaultCamera`, `useObject3D` (create once, attach, reactive common props, `ref`, detach on cleanup) and `applyProp`.

## Context

- Contract: `core-api`, including its Internal interface and Behavior sections.
- Spike outcome: `nodes/spike-scene-tree/outcome.md` decides the effect kind used for props and how `Canvas` evaluates children.
- `Canvas` calls `connectEvents(state, props)` from `src/events/connect.ts`; `useObject3D` passes event props to `useEvents` from `src/events/use-events.ts`. Both are no-op stubs until `events` lands.

## Acceptance

- [ ] The `core.test.tsx` contract tests pass (turn their `it.todo` into tests).
- [ ] Property tests with fast-check for `applyProp`: any tuple, number or instance value leaves the target equal to the input; dash paths reach nested values.
- [ ] `CanvasTestContext` (core-api Internal interface) replaces `ResizeObserver` sizing and the rAF loop when provided.
- [ ] Unmount stops the loop and disposes only what `Canvas` created.
- [ ] Fast check passes: `pnpm --filter trisolid test && pnpm --filter trisolid typecheck`

## Sizing

L: one high (blast radius: every other node builds on it). Merged from two nodes because `useObject3D` cannot be tested without a real `Canvas`.

## Notes for the worker

- Canvas tests use `test/helpers/fake-renderer.ts`, which records `setSize`, `setPixelRatio` and `dispose` calls beyond the public `FakeRenderer`. Do not edit `test/helpers/`; it belongs to `testing`.

- Read props only in the compute half of an effect. Never write to Three objects in compute.
- `ThreeState` is reactive: back `size`, `dpr`, `camera`, `frameloop` with signals or a store.
- Use `requestAnimationFrame`; tests use `advance()` or fake timers.
