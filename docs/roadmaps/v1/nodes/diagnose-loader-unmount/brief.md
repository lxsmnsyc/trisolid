---
id: diagnose-loader-unmount
title: Failed load after an unmounted in-flight load never reaches Errored
status: active
priority: must
type: diagnose
milestone: '0.1'
size: S
risk: medium
added: 2026-12-08
owns:
  - packages/trisolid/test/loader/**
depends_on: []
---

# Failed load after an unmounted in-flight load never reaches Errored

## Goal

Find the cause, with the root-cause skill. Observed in examples/basic: when an earlier test unmounted a scene while `useLoader(triangle)` was still loading, a later test's failed load of the same asset never reached `<Errored>`, and the `<Loading>` fallback stayed. Alone, the same test passes. `useLoader.clear(triangle)` between tests did not help. Suspects: the shared in-flight cache entry outliving its first owner, the rejection being observed only by a disposed memo, or Solid 2.0 async memo behavior after dispose.

## Acceptance

- [ ] A minimal failing test in `packages/trisolid/test/loader/`.
- [ ] `outcome.md` names the cause at file and line, with fix options and their cost.
