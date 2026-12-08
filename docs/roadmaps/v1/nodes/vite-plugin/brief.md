---
id: vite-plugin
title: trisolid/vite asset imports
status: active
priority: could
type: feature
milestone: '0.2'
size: M
risk: low
owns:
  - packages/trisolid/package.json
  - packages/trisolid/src/vite/**
  - packages/trisolid/vite-env.d.ts
  - packages/trisolid/tsdown.vite.config.ts
  - packages/trisolid/test/contract/vite.test.ts
  - packages/trisolid/test/vite/**
depends_on:
  - on: use-loader
    kind: behavior
    via: loader-api
  - on: extras-contract
    kind: contract
    via: extras-api
---

# trisolid/vite asset imports

## Goal

A Vite plugin at the `trisolid/vite` subpath that rewrites `import x from './file.ext?three'` into `export default asset(Loader, "<emitted url>")`, choosing the loader from the extension: `.glb`/`.gltf` to `GLTFLoader`, `.png`/`.jpg`/`.jpeg`/`.webp` to `TextureLoader`, `.hdr` to `RGBELoader`, `.exr` to `EXRLoader`, `.obj` to `OBJLoader`, `.fbx` to `FBXLoader`. It ships `trisolid/vite-env.d.ts`, which declares each `*.ext?three` module as `Asset<T>`. The URL goes through Vite's asset pipeline (hashing, `base`, build failure on missing files), and HMR reloads a changed asset by clearing its cache entry. The plugin is a plain object, and `vite` is an optional peer dependency used for types only. It owns `package.json` (`./vite` and `./vite-env` exports, optional `vite` peer) and a second tsdown config, `tsdown.vite.config.ts`, that targets Node and emits `.js`. It needs a public design (the query name, the extension table, and options for adding extensions) approved before building. Draco and KTX2 are not in the table, since they need decoder setup through `extend`.

## Acceptance

- [ ] vite-api v1 is built: transform for each default extension, `loaders` and `query` options, unknown-extension error, HMR cache clear.
- [ ] A Vite build of a fixture with a `?three` import emits a hashed URL.
- [ ] The Node build pulls in no `three` or `solid-js` at runtime.
- [ ] Fast check passes: `pnpm --filter trisolid test && pnpm --filter trisolid typecheck`
