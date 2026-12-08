---
id: extras-contract
title: Design trisolid/extras and its subpath exports
status: active
priority: could
type: feature
milestone: '0.2'
size: S
risk: low
owns:
  - packages/trisolid/package.json
  - packages/trisolid/tsdown.config.ts
  - packages/trisolid/src/extras/**
  - packages/trisolid/test/contract/extras/**
  - packages/trisolid/test/extras/shared-context.test.ts
provides: [extras-api]
depends_on:
  - on: contract-v4
    kind: contract
    via: core-api
---

# Design trisolid/extras and its subpath exports

## Goal

Write the `extras-api` public contract (usage, props and behavior of each extra) and set up per-item subpath exports in the same browser build as the main entry (see Package layout in GOAL.md): `package.json` `"./extras/*"` and a tsdown entry glob over `src/extras/*.ts`, so each extra is its own entry with no shared barrel. Only `three/addons` may be imported. Extras import core through relative paths (`../core/context`) so tsdown emits one shared chunk and `ThreeContext` exists once. A test checks that two extras entries and the main entry share one context.

## Acceptance

- [ ] Each extra in extras-api v2 has a typed stub at `src/extras/<name>.ts(x)` that throws `trisolid: not implemented: <name>`.
- [ ] `package.json` exports `./extras/*` (types, solid, default) and tsdown has one entry per extra, sharing one chunk with the main entry.
- [ ] `test/contract/extras/<name>.test.tsx` per extra, one `it.todo` per Design and Behavior line, plus type tests of the Interface.
- [ ] A build test proves two extras entries and the main entry share one `ThreeContext`.
- [ ] Fast check passes: `pnpm --filter trisolid test && pnpm --filter trisolid typecheck`
