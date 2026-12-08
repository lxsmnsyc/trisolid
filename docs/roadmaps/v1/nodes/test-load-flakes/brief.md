---
id: test-load-flakes
title: Make the timing-sensitive tests pass under machine load
status: active
priority: should
type: fix
milestone: '0.2'
size: S
risk: low
added: 2026-12-08
owns:
  - packages/trisolid/test/core/sync-children-timing.test.tsx
  - packages/trisolid/test/events/hover-model.test.tsx
  - packages/trisolid/test/contract/catalog.test.tsx
  - packages/trisolid/vitest.config.ts
depends_on: []
---

# Make the timing-sensitive tests pass under machine load

## Goal

`test/core/sync-children-timing.test.tsx`, `test/events/hover-model.test.tsx` (fast-check model) and `test/contract/catalog.test.tsx` time out at 5000 ms when the machine load average is above about 20, so the full `pnpm test` fails during parallel work. Find out per test why it is slow (real timers, too many fast-check runs, a full catalog loop with many renders) and fix the cause: fake timers, fewer or bounded runs, shared setup, or a per-test timeout where the work is honestly large. Do not raise the global timeout to hide it.

## Acceptance

- [ ] The three files pass under load: run them while `yes > /dev/null` runs on every core (stop it after), 3 runs in a row.
- [ ] They still fail when the behavior they cover breaks (one mutation each).
- [ ] Full `pnpm test` passes.
