---
id: extras-contract
title: Design trisolid/extras and its subpath exports
status: todo
priority: could
type: feature
outline: true
milestone: '0.2'
size: S
risk: low
owns:
  - packages/trisolid/package.json
  - packages/trisolid/tsdown.config.ts
  - packages/trisolid/src/extras/**
  - docs/roadmaps/v1/contracts/extras-api.md
provides: [extras-api]
depends_on:
  - on: core-contract
    kind: contract
    via: core-api
---

# Design trisolid/extras and its subpath exports

## Goal

Write the `extras-api` public contract (usage, props and behavior of each extra) and set up per-item subpath exports in the same browser build as the main entry (see Package layout in GOAL.md): `package.json` `"./extras/*"` and a tsdown entry glob over `src/extras/*.ts`, so each extra is its own entry with no shared barrel. Only `three/addons` may be imported. Extras import core through relative paths (`../core/context`) so tsdown emits one shared chunk and `ParentContext` exists once. A test checks that two extras entries and the main entry share one context.
