---
id: testing
title: trisolid/testing
status: active
priority: should
type: feature
story:
early: false
outline: false
milestone: '0.1'
target:
ship: auto
land: auto
size: M
risk: low
spike: false
hypothesis:
verify: pnpm --filter trisolid test && pnpm --filter trisolid typecheck
exclusive: []
fulfilled_by:
gate: false
added: 2026-12-07
spent:
owns:
  - packages/trisolid/test/contract/testing.test.tsx
  - packages/trisolid/src/testing/**
  - packages/trisolid/test/testing/**
  - packages/trisolid/test/helpers/**
shared: []
reserves: []
provides: []
depends_on:
  - on: core-contract
    kind: contract
    via: testing-api
  - on: core-runtime
    kind: hard
    why: renderCanvas mounts the real Canvas and drives its frame step
  - on: events
    kind: hard
    why: firePointer and click are tested by reaching onClick through the real event code
---

# trisolid/testing

## Goal

Implement the `trisolid/testing` subpath from `testing-api`: `createFakeRenderer`, `renderCanvas` with a fixed size and a manual frame step, `cleanup`, `firePointer` and `click`. Then point `test/helpers/` at it, so trisolid's own tests use the public helpers.

## Context

- Contract: `testing-api`. Internal size source and frame step: core-api's Internal interface and the `core-runtime` outcome.

## Acceptance

- [ ] `test/contract/testing.test.tsx` passes.
- [ ] `test/helpers/` re-exports from `src/testing`. Test-only extras (call records such as `setSizeCalls`, `disposed`) stay in `test/helpers` as an extension of the public `FakeRenderer`, not in `src/testing`. The whole suite still passes.
- [ ] Fast check passes: `pnpm --filter trisolid test && pnpm --filter trisolid typecheck`

## Sizing

M: four small modules; projection math for pointer targets.

## Notes for the worker

- Import no test framework in `src/testing`.
