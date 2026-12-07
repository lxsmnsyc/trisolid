---
id: extras-layout
title: Center and Bounds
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

# Center and Bounds

## Goal

`Center` moves its children so their bounding box is centered. `Bounds` fits the camera to its children on mount or on demand.
