---
id: extras-controls
title: OrbitControls and PointerLockControls
status: active
priority: could
type: feature
milestone: '0.2'
size: M
risk: low
owns:
  - packages/trisolid/src/extras/orbit-controls.tsx
  - packages/trisolid/src/extras/pointer-lock-controls.tsx
  - packages/trisolid/test/contract/extras/orbit-controls.test.tsx
  - packages/trisolid/test/contract/extras/pointer-lock-controls.test.tsx
  - packages/trisolid/test/extras/controls/**
depends_on:
  - on: extras-contract
    kind: contract
    via: extras-api
  - on: primitives-catalog
    kind: behavior
    via: primitives-api
---

# OrbitControls and PointerLockControls

## Goal

Hooks and components wrapping `three/addons` controls, bound to the default camera and canvas, calling `invalidate` on change, with `makeDefault`.

## Acceptance

- [ ] Every `it.todo` in the controls contract tests is a real test.
- [ ] `invalidate` on change and `update()` only while damping or auto-rotate is on are tested in `demand` mode.
- [ ] Fast check passes: `pnpm --filter trisolid test && pnpm --filter trisolid typecheck`
