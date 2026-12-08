---
id: testing-frame-pending
title: Let tests check demand-mode frame scheduling
status: todo
priority: could
type: feature
milestone: '0.2'
size: S
outline: true
added: 2026-12-08
depends_on: []
---

# Let tests check demand-mode frame scheduling

`advance` always draws, so a test cannot check that `invalidate()` or a prop change asked a `demand` canvas for a frame (testing-api v2). Design a small addition, such as `view.framePending()`, as a public contract change for the user to approve.
