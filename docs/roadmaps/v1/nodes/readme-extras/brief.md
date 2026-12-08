---
id: readme-extras
title: README section for trisolid/extras and trisolid/vite
status: active
priority: should
type: docs
milestone: '0.2'
size: S
risk: low
added: 2026-12-08
owns:
  - packages/trisolid/README.md
  - README.md
  - packages/trisolid/test/readme/**
depends_on:
  - on: extras-assets
    kind: hard
    why: documents shipped behavior
  - on: extras-controls
    kind: hard
    why: documents shipped behavior
  - on: extras-environment
    kind: hard
    why: documents shipped behavior
  - on: extras-html
    kind: hard
    why: documents shipped behavior
  - on: extras-layout
    kind: hard
    why: documents shipped behavior
  - on: vite-plugin
    kind: hard
    why: documents shipped behavior
---

# README section for trisolid/extras and trisolid/vite

## Goal

Add a README section per extras subpath (one short sample each, what it does, its limits from the node outcomes) and a `trisolid/vite` section (setup, `vite-env` types, custom `loaders` with the type augmentation, HMR). Each sample gets a compile-only copy in `test/readme/`. Follow extras-api v4 and vite-api v2.

## Acceptance

- [ ] Every extras subpath and the Vite plugin has a sample that type-checks through `test/readme/`.
- [ ] Limits listed: Html occlude cost, Bounds sphere fit, useGLTF options ignored for an Asset, Environment stack, public files not supported by `?three`.
- [ ] `pnpm --filter trisolid test` and typecheck pass.
