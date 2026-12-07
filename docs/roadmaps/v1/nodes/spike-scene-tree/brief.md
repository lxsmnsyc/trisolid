---
id: spike-scene-tree
title: Prove the context-built scene tree on Solid 2.0
status: active
priority: must
type: spike
story:
early: false
outline: false
milestone: 0.1
target:
ship: auto
land: auto
size: S
risk: low
spike: true
hypothesis:
verify: 
exclusive: []
fulfilled_by:
gate: true
added:
spent:
owns:
  - packages/trisolid/test/spike/**
shared: []
reserves: []
provides: []
depends_on: []
---

# Prove the context-built scene tree on Solid 2.0

## Goal

Answer, with passing tests, whether a scene tree built through context works on Solid 2.0.5 when component results are never inserted into the DOM. The answer decides details of `core-api`.

## Context

- Design: components return nothing, read the parent `Object3D` from a context, `parent.add(self)` on creation, `parent.remove(self)` in `onCleanup`, and provide themselves as the context for their children. A root component evaluates `props.children` inside the providers and discards the result.
- Solid types: `packages/trisolid/node_modules/solid-js/types`, `@solidjs/signals` under `node_modules/.pnpm`.

## Acceptance

- [ ] Tests in `test/spike/` show, with plain `Object3D`s and no renderer: children attach to the right parent; `<Show>`, `<For>` and keyed lists add and remove objects; cleanup runs child before parent; a component reading an async memo inside `<Loading>` attaches only after it resolves, and the fallback (also a 3D component) is attached and removed.
- [ ] Split `createEffect(compute, apply)` timing is recorded: does apply run before the first `requestAnimationFrame`? Does `createRenderEffect` behave differently here?
- [ ] `outcome.md` answers each question and lists any change `core-api` needs.
- [ ] Fast check passes: `pnpm --filter trisolid test && pnpm --filter trisolid typecheck`

## Sizing

S: one test folder, known question, no shared code.

## Notes for the worker

- Does `<Loading>` need its children inserted into the DOM to resolve? This is the riskiest question. If it does, say what the root must do instead (for example insert into a detached fragment).
- Does `children()` from `solid-js` help or hurt here, given it resolves results?
- Spike code is thrown away after the outcome. Do not build library code.
