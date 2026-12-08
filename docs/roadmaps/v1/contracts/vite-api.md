---
name: vite-api
version: 2
status: frozen
audience: public
approved: 2026-12-08
defined_by: vite-plugin
---

# Contract: vite-api

## Purpose

The `trisolid/vite` plugin and the `trisolid/vite-env` types: import a 3D asset as a ready-to-load `Asset` handle.

## Design

- **Usage**:

  ```ts
  // vite.config.ts
  import solid from '@solidjs/vite-plugin';
  import trisolid from 'trisolid/vite';
  export default { plugins: [solid(), trisolid()] };
  ```

  ```ts
  // src/vite-env.d.ts
  /// <reference types="trisolid/vite-env" />
  ```

  ```tsx
  import robot from './robot.glb?three'; // Asset<GLTF>
  import floor from './floor.jpg?three'; // Asset<Texture>

  const gltf = useLoader(robot); // or useGLTF(robot)
  useLoader.preload(robot);
  ```

- **Follows**: Vite's own `?url` and `?raw` queries. `?three` compiles to `export default asset(Loader, url)`, where `url` comes from Vite's asset pipeline (hashing, `base`, a build error on a missing file).
- **Why each part**:
  - The `?three` query: opt-in per import, so plain `./robot.glb` imports and `?url` keep working.
  - The extension table:
    - `.glb` and `.gltf` use `GLTFLoader`.
    - `.png`, `.jpg`, `.jpeg` and `.webp` use `TextureLoader`.
    - `.hdr` uses `HDRLoader`, because `RGBELoader` is deprecated since r180.
    - `.exr` uses `EXRLoader`.
    - `.obj` uses `OBJLoader`.
    - `.fbx` uses `FBXLoader`.
  - `loaders` option: add or replace extensions (`{ '.ktx2': { from: 'three/addons/loaders/KTX2Loader.js', name: 'KTX2Loader' } }`).
  - `query` option: rename `three` if it clashes with another plugin.
  - HMR: a changed asset file clears its cache entry, and the update propagates to the modules that import it, so they re-import the new handle and the scene reloads the asset. Without an HMR boundary above it (such as solid-refresh), the page reloads.
  - `trisolid/vite-env`: declares `*.glb?three` as `Asset<GLTF>` and so on, so imports are typed.
- **Left out**:
  - Draco and KTX2 in the default table, because they need decoder setup through `extend`. Use `useGLTF(asset, { draco })`, or add a custom loader entry.
  - Any transform of the asset itself (compression, resizing).
  - Bundlers other than Vite. `asset()` works with any bundler's URL import.

## Interface

```ts
// src/vite/index.ts (Node build, .js, no three or solid-js at runtime)
import type { Plugin } from 'vite';

export interface LoaderEntry {
  from: string; // module to import the loader class from
  name: string; // export name of the loader class
}
export interface TrisolidViteOptions {
  query?: string; // default 'three'
  loaders?: Record<string, LoaderEntry>; // keys are extensions with the dot
}
export default function trisolid(options?: TrisolidViteOptions): Plugin;
```

```ts
// vite-env.d.ts
declare module '*.glb?three' {
  const asset: import('trisolid').Asset<import('three/addons/loaders/GLTFLoader.js').GLTF>;
  export default asset;
}
// ... one block per default extension
```

## Behavior

- A `?three` import of an extension the table does not list fails the build with `trisolid/vite: no loader for <ext>`.
- The emitted module imports `asset` from `trisolid` and the loader class from its `from` module. In production it has no other side effects. In dev it also imports `useLoader` and registers the HMR handlers above.
- `vite` is an optional peer dependency, used for types only.

## Contract tests

`packages/trisolid/test/contract/vite.test.ts`: transform output for each default extension, a custom `loaders` entry, a renamed `query`, an unknown extension error, and a Vite build of a fixture that imports `?three` and gets a hashed URL.

## Changes

- v1: design draft for approval.
- v2: dev output carries the HMR block, and an asset change propagates to its importers. Accepted 2026-12-08 from the vite-plugin review.
