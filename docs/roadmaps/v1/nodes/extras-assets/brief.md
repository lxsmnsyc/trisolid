---
id: extras-assets
title: useGLTF and useTexture
status: active
priority: could
type: feature
milestone: '0.2'
size: M
risk: low
owns:
  - packages/trisolid/src/extras/gltf.ts
  - packages/trisolid/src/extras/texture.ts
  - packages/trisolid/test/contract/extras/gltf.test.tsx
  - packages/trisolid/test/contract/extras/texture.test.tsx
  - packages/trisolid/test/extras/assets/**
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

# useGLTF and useTexture

## Goal

`useGLTF` and `useTexture` as thin wrappers over `useLoader` that accept a URL or an `Asset`. `useGLTF` sets up the optional Draco and Meshopt decoders from `three/addons`; `useTexture` takes a single value, a list or a record, and sets the color space for color maps. Both have `preload`.

## Acceptance

- [ ] Every `it.todo` in the gltf and texture contract tests is a real test.
- [ ] Color space per record key and the single and list default are tested.
- [ ] Fast check passes: `pnpm --filter trisolid test && pnpm --filter trisolid typecheck`
