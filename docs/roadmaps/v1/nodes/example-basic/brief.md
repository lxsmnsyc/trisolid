---
id: example-basic
title: Basic example app with a browser smoke test
status: active
priority: should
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
  - examples/basic/**
  - pnpm-lock.yaml
shared: []
reserves: []
provides: []
depends_on:
  - on: core-runtime
    kind: hard
    why: the browser smoke test needs the real implementation, not stubs
  - on: events
    kind: hard
    why: the browser smoke test needs the real implementation, not stubs
  - on: primitives-catalog
    kind: hard
    why: the browser smoke test needs the real implementation, not stubs
  - on: use-loader
    kind: hard
    why: the browser smoke test needs the real implementation, not stubs
---

# Basic example app with a browser smoke test

## Goal

A Vite app in `examples/basic` showing a lit spinning mesh you can click and hover, a camera with `makeDefault`, and a model loaded with `useLoader(GLTFLoader)` behind `<Loading>`. A Playwright test opens it in Chromium with real WebGL and checks it renders and reacts to a click.

## Context

- Use `@solidjs/vite-plugin`. Use a small glTF shipped in the example (generated or CC0; note the license).

## Acceptance

- [ ] `pnpm --filter @examples/basic test` passes headless.
- [ ] The app builds with `pnpm --filter @examples/basic build`.

## Sizing

M: new package, Playwright setup.

## Notes for the worker

- Adding Playwright changes the lockfile; this node is the only one adding dependencies in its wave.
