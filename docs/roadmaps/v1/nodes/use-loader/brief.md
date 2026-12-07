---
id: use-loader
title: useLoader on async memos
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
risk: low
spike: false
hypothesis:
verify:
exclusive: []
fulfilled_by:
gate: false
added:
spent:
owns:
  - packages/trisolid/test/contract/loader.test.tsx
  - packages/trisolid/src/loader/use-loader.ts
  - packages/trisolid/src/loader/asset.ts
  - packages/trisolid/test/loader/**
shared: []
reserves: []
provides: []
depends_on:
  - on: core-contract
    kind: contract
    via: loader-api
---

# useLoader on async memos

## Goal

Implement `asset()`, `useLoader` (loader-and-URL and handle forms), `useLoader.preload` and `useLoader.clear` with an async memo, a per-class and per-URL cache, shared loader instances, and errors that reach `<Errored>`.

## Context

- Contract: `loader-api`. Spike outcome tells how `<Loading>` behaves inside a `Canvas`.

## Acceptance

- [ ] `test/contract/loader.test.tsx` passes.
- [ ] Fast check passes: `pnpm --filter trisolid test && pnpm --filter trisolid typecheck`

## Sizing

M: small module, async edge cases.

## Notes for the worker

- Do not cache rejected promises.
