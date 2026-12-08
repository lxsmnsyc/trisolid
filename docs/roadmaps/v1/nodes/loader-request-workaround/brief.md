---
id: loader-request-workaround
title: Work around three's FileLoader stale entry after a sync Request throw
status: active
priority: must
type: fix
milestone: '0.1'
size: S
risk: medium
added: 2026-12-08
owns:
  - packages/trisolid/src/loader/**
  - packages/trisolid/test/loader/**
  - examples/basic/test/model-error.test.tsx
depends_on:
  - on: diagnose-loader-unmount
    kind: hard
    why: the diagnosis names the cause
---

# Work around three's FileLoader stale entry

## Goal

three 0.187 `FileLoader.load` sets `loading[url] = []` before `new Request(url)`. When `new Request` throws synchronously (a relative URL in Node or jsdom, a malformed URL anywhere), the entry is never deleted, so every later load of that URL never settles. Not filed upstream (checked 2026-12-08; #28582 is a different symptom); the user chose not to file. Work around it in `useLoader` so the second load rejects and reaches `<Errored>`.

## Acceptance

- [ ] The `it.fails` test in `test/loader/failed-load-retry.test.tsx` passes as a normal test.
- [ ] No false rejection: a custom `loadAsync` loader with a relative path, a `TextureLoader`, and a loader with `setPath` keep working.
- [ ] The workaround is one isolated function with a comment naming the three.js lines, so it can be removed when three fixes it.
- [ ] examples/basic error test can fail the load through a real jsdom fetch again, or documents why the mock stays.
