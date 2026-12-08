---
id: extras-layout
title: Center and Bounds
status: active
priority: could
type: feature
milestone: '0.2'
size: M
risk: low
owns:
  - packages/trisolid/src/extras/center.tsx
  - packages/trisolid/src/extras/bounds.tsx
  - packages/trisolid/test/contract/extras/center.test.tsx
  - packages/trisolid/test/contract/extras/bounds.test.tsx
  - packages/trisolid/test/extras/layout/**
depends_on:
  - on: extras-contract
    kind: contract
    via: extras-api
  - on: primitives-catalog
    kind: behavior
    via: primitives-api
---

# Center and Bounds

## Goal

`Center` moves its children so their bounding box is centered. `Bounds` fits the camera to its children on mount or on demand.

## Acceptance

- [ ] Every `it.todo` in the center and bounds contract tests is a real test.
- [ ] Recentering when the resolved children change, and camera fit with `margin` and `clip`, are tested.
- [ ] Fast check passes: `pnpm --filter trisolid test && pnpm --filter trisolid typecheck`
