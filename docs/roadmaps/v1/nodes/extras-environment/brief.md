---
id: extras-environment
title: Environment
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

# Environment

## Goal

Scene environment and background from an HDR or EXR file (`RGBELoader`, `EXRLoader`) through PMREM, or from a cube of six images. No bundled presets, since those need downloads from a CDN.
