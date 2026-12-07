---
id: readme-v2
title: README samples for nested props, generic Primitive and demand-mode time
status: active
priority: should
type: docs
milestone: '0.1'
size: S
risk: low
added: 2026-12-08
owns:
  - packages/trisolid/README.md
  - packages/trisolid/test/readme/**
depends_on:
  - on: create-component
    kind: hard
    why: the nested prop type ships there
  - on: primitives-catalog
    kind: hard
    why: the generic Primitive type ships there
---

# README samples for nested props, generic Primitive and demand-mode time

## Goal

Add back the README samples the `readme` node left out because the types did not support them yet: nested object props (`shadow={{ mapSize: [2048, 2048] }}`), `<Primitive object={x}>` with the object's own fields, and `frameloop="demand"` with a `useTime` animation (core-api v5). Each sample gets a compile-only copy in `test/readme/`.

## Acceptance

- [ ] The three samples are in the README and type-check through `test/readme/`.
- [ ] Fast check passes: `pnpm --filter trisolid test && pnpm --filter trisolid typecheck`
