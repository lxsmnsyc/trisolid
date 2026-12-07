---
id: primitives-catalog
title: Named object, camera, light, geometry and material components
status: active
priority: must
type: feature
story:
early: false
outline: false
milestone: 0.1
target:
ship: auto
land: auto
size: M
risk: low
spike: false
hypothesis:
verify:
exclusive: []
fulfilled_by:
gate: false
added:
spent:
owns:
  - packages/trisolid/test/contract/catalog.test.tsx
  - packages/trisolid/src/primitives/catalog.ts
  - packages/trisolid/src/primitives/cameras.tsx
  - packages/trisolid/src/primitives/primitive.tsx
  - packages/trisolid/test/primitives/catalog*
shared: []
reserves: []
provides: []
depends_on:
  - on: contract-v4
    kind: contract
    via: primitives-api
  - on: create-component
    kind: hard
    why: every named export is built with createComponent and must render in tests
---

# Named object, camera, light, geometry and material components

## Goal

Export every named component listed in `primitives-api` through `createComponent`, plus `Primitive` and `makeDefault` on cameras (default camera swap and restore, aspect or frustum follows canvas size).

## Context

- Contract: `primitives-api` export list. `makeDefault` uses `ThreeInternalsContext.setDefaultCamera` from core-api's Internal interface.

## Acceptance

- [ ] Every name in the contract export list is exported and renders under `Canvas`.
- [ ] Every top-level `createComponent(...)` call has `/* @__PURE__ */`. A test bundles an entry that imports only `Canvas` and `Mesh` (rolldown or tsdown in the test, minified) and asserts the output does not contain `TorusKnotGeometry`.
- [ ] `makeDefault` swap and restore test passes; `Primitive` never disposes its object.
- [ ] Fast check passes: `pnpm --filter trisolid test && pnpm --filter trisolid typecheck`

## Sizing

M: many one-line exports, cameras carry the logic.

## Notes for the worker

- primitives-api v4 makes `Primitive` generic over its object. Update `primitive.tsx` and add type tests: `<Primitive object={new OrbitTarget()} target={[0, 1, 0]} />` compiles for a class with a writable `target: Vector3`, and `ref` gets the object type.

- Keep the list exactly as the contract. Additions need a change request.
