---
id: extras-controls
title: OrbitControls and PointerLockControls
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

# OrbitControls and PointerLockControls

## Goal

Hooks and components wrapping `three/addons` controls, bound to the default camera and canvas, calling `invalidate` on change, with `makeDefault`.
