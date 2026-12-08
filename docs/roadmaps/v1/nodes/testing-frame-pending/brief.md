---
id: testing-frame-pending
title: Let tests check demand-mode frame scheduling
status: active
priority: could
type: feature
milestone: '0.2'
size: S
risk: low
owns:
  - packages/trisolid/src/testing/**
  - packages/trisolid/src/core/loop.ts
  - packages/trisolid/test/contract/testing.test.tsx
  - packages/trisolid/test/testing/**
  - packages/trisolid/README.md
added: 2026-12-08
depends_on: []
---

# Let tests check demand-mode frame scheduling

## Goal

Build `view.framePending()` from testing-api v3. Expose the loop's existing `shouldTick` state (src/core/loop.ts) through the internal frame loop handle, not through a new public core API.

## Acceptance

- [ ] Contract tests: `always` is true, `never` is false; `demand` is false when idle, true after `invalidate()`, after a bound prop change, and while `useTime()` is mounted; `advance()` clears it.
- [ ] A README line under the testing section shows it.
- [ ] `pnpm --filter trisolid test` and typecheck pass.
