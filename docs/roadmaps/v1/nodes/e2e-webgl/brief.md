---
id: e2e-webgl
title: Playwright smoke test of examples/basic in Chromium with real WebGL
status: active
priority: must
type: test
milestone: '0.1'
size: M
risk: low
added: 2026-12-08
owns:
  - e2e/**
  - pnpm-lock.yaml
  - pnpm-workspace.yaml
  - package.json
depends_on:
  - on: example-basic
    kind: hard
    why: the test drives the example
---

# Playwright smoke test with real WebGL

## Goal

The unit tests use jsdom and a fake renderer, so nothing checks real WebGL. Add an `e2e/` workspace package (repo-setup convention) with Playwright in Chromium that serves the built examples/basic and checks it renders: WebGL context created, a non-blank frame, click on the Box changes its scale (read pixels or expose state), the glTF loads, no console errors.

## Acceptance

- [ ] `pnpm --filter e2e test` passes locally in headless Chromium.
- [ ] Root scripts have an `e2e` script; it is not part of `pnpm test`.
- [ ] No CI change (private repo, no remote).
