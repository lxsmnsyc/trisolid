---
id: extras-html
title: Html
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
---

# Html

## Goal

DOM content pinned to a 3D point: a portal into an overlay next to the canvas, positioned each frame by projecting the parent world position, with optional occlusion and distance scaling.
