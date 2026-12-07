---
id: core-contract
title: Freeze the public types, stubs, barrel and test helpers
status: done
priority: must
type: contract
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
  - packages/trisolid/package.json
  - packages/trisolid/tsdown.config.ts
  - pnpm-lock.yaml
  - packages/trisolid/src/**
  - packages/trisolid/test/helpers/**
  - packages/trisolid/test/contract/**
shared: []
reserves: []
provides: ['core-api', 'events-api', 'primitives-api', 'loader-api', 'testing-api']
depends_on:
  - on: spike-scene-tree
    kind: hard
    why: the spike can change how ParentContext, Canvas children and Loading work, which changes the types
---

# Freeze the public types, stubs, barrel and test helpers

## Goal

Write every type and signature from the four contracts into source, with stub bodies, the full `src/index.ts` barrel, the fake renderer and the contract tests as `it.todo`. After this node no other node edits `src/index.ts` or the type files.

## Context

- Contracts: `core-api`, `events-api`, `primitives-api`, `loader-api` in `docs/roadmaps/v1/contracts/`.
- Spike outcome: `reviews/spike-scene-tree-outcome.md`.

## Acceptance

- [ ] Every export listed in the four contracts is exported from `src/index.ts` with its contract type.
- [ ] Every module in the layout below exists with its contract signatures. Ownership of each moves to the node named next to it once this node is done.
- [ ] `package.json` exports `.` and `./testing`, and `tsdown.config.ts` builds `src/index.ts` and `src/testing/index.ts` in one build. `src/testing/index.ts` re-exports the stubs from `testing-api`.
- [ ] `fast-check` is added to the package's devDependencies (the only dependency change before `example-basic`).
- [ ] Stubs throw `trisolid: not implemented: <name>` when called or rendered, not when imported.
- [ ] `test/helpers/fake-renderer.ts` and `test/helpers/render-canvas.tsx` (mounts a `Canvas` with the fake renderer in jsdom and returns the state).
- [ ] Contract tests written as `it.todo` with descriptive names in `test/contract/`.
- [ ] Fast check passes: `pnpm --filter trisolid test && pnpm --filter trisolid typecheck`

## Sizing

M: many small type files, no logic, but every later node builds on it.

## Notes for the worker

- Layout (module: owner after this node). `src/index.ts` re-exports the public names from these and is never edited again in 0.1.
  - `core/types.ts`, `core/context.ts`, `events/types.ts`: frozen here.
  - `core/canvas.tsx`, `core/loop.ts`, `core/use-three.ts`, `core/object3d.ts`, `core/apply-prop.ts`: `core-runtime`.
  - `events/use-events.ts`, `events/connect.ts`, `events/registry.ts`: `events`. These stubs are no-ops, not throwing (events-api Stub).
  - `primitives/create-component.ts`: `create-component`.
  - `primitives/catalog.ts` (re-exports `cameras.tsx` and `primitive.tsx`): `primitives-catalog`.
  - `primitives/instances.tsx`: `instances`.
  - `loader/use-loader.ts`, `loader/asset.ts`: `use-loader`.
  - `testing/index.ts`, `testing/fake-renderer.ts`, `testing/render-canvas.tsx`, `testing/pointer.ts`: `testing`. Until then `test/helpers/` holds the internal versions the contract tests use.
- `test/helpers/render-canvas.tsx` mounts the real `Canvas` with the fake renderer, so it works once `core-runtime` lands. Contract tests that need it stay `it.todo` until then.
- No changesets before the first publish (repo-setup: the first release has none).
- Types must match the contracts exactly. A needed change goes in a change request.
