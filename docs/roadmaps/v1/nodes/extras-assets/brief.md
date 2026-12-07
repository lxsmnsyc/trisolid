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

`useGLTF` (with optional Draco and Meshopt decoders from `three/addons`) and `useTexture` (single, list or record of URLs, color space set for color maps) built on `useLoader`, with `preload`.
