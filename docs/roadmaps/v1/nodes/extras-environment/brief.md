---
id: extras-environment
title: Environment
status: active
priority: could
type: feature
milestone: '0.2'
size: M
risk: low
owns:
  - packages/trisolid/src/extras/environment.tsx
  - packages/trisolid/test/contract/extras/environment.test.tsx
  - packages/trisolid/test/extras/environment/**
depends_on:
  - on: extras-contract
    kind: contract
    via: extras-api
  - on: primitives-catalog
    kind: behavior
    via: primitives-api
  - on: use-loader
    kind: behavior
    via: loader-api
---

# Environment

## Goal

Scene environment and background from an HDR or EXR file (`RGBELoader`, `EXRLoader`) through PMREM, or from a cube of six images. No bundled presets, since those need downloads from a CDN.

## Acceptance

- [ ] Every `it.todo` in the environment contract test is a real test.
- [ ] Restoring `scene.environment` and `scene.background` on unmount is tested.
- [ ] Fast check passes: `pnpm --filter trisolid test && pnpm --filter trisolid typecheck`
