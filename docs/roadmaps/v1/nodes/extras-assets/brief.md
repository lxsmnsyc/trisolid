---
id: extras-assets
title: useGLTF and useTexture
status: todo
priority: could
type: feature
outline: true
milestone: '0.2'
size: M
risk: low
owns: []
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
