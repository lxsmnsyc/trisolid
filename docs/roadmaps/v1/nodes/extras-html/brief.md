---
id: extras-html
title: Html
status: active
priority: could
type: feature
milestone: '0.2'
size: M
risk: low
owns:
  - packages/trisolid/src/extras/html.tsx
  - packages/trisolid/test/contract/extras/html.test.tsx
  - packages/trisolid/test/extras/html/**
depends_on:
  - on: extras-contract
    kind: contract
    via: extras-api
  - on: primitives-catalog
    kind: behavior
    via: primitives-api
---

# Html

## Goal

DOM content pinned to a 3D point: a portal into an overlay next to the canvas, positioned each frame by projecting the parent world position, with optional occlusion and distance scaling.

## Acceptance

- [ ] Every `it.todo` in the html contract test is a real test.
- [ ] Projection, `center`, `occlude` and overlay removal on unmount are tested.
- [ ] Fast check passes: `pnpm --filter trisolid test && pnpm --filter trisolid typecheck`
