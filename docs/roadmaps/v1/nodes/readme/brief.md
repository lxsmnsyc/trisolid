---
id: readme
title: README for the package and the repo
status: todo
priority: should
type: docs
story:
early: false
outline: false
milestone: 0.1
target:
ship: auto
land: auto
size: S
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
  - packages/trisolid/README.md
  - README.md
  - packages/trisolid/test/readme/**
shared: []
reserves: []
provides: []
depends_on:
  - on: core-contract
    kind: contract
    via: core-api
  - on: core-contract
    kind: contract
    via: events-api
  - on: core-contract
    kind: contract
    via: primitives-api
  - on: core-contract
    kind: contract
    via: loader-api
---

# README for the package and the repo

## Goal

Write the package README: what trisolid is, install, the first scene, how hooks and components relate, events, loading, and the list of components. Root README points to it.

## Context

- Contracts are the source. Load the plain-writing and docs-site skills.

## Acceptance

- [ ] Every code sample uses only exported names and type-checks (copy them into a test file under `test/readme/` with `// @ts-check`-style compile test).

## Sizing

S: one document from frozen contracts.

## Notes for the worker

- No benchmark claims.
