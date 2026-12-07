---
name: loader-api
version: 1
status: draft
audience: public
approved:
defined_by: core-contract
---

# Contract: loader-api

## Purpose

Loading assets through any Three loader as async reactive values that work with `<Loading>`. Used by `use-loader` and the 0.2 extras (`useGLTF`, `useTexture`, `Environment`).

## Design

- **Usage**:

  ```tsx
  import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

  function Model(props: { url: string }) {
    const gltf = useLoader(GLTFLoader, () => props.url);
    return <Primitive object={gltf().scene} />;
  }

  <Canvas>
    <Loading fallback={<Placeholder />}>
      <Model url="/robot.glb" />
    </Loading>
  </Canvas>;

  const textures = useLoader(TextureLoader, ['/albedo.png', '/normal.png']);
  useLoader.preload(GLTFLoader, '/robot.glb');
  ```

- **Follows**: React Three Fiber's `useLoader`, including `preload` and `clear`. Differs: it returns an accessor backed by an async memo, so Solid 2.0's `<Loading>` handles the pending state, instead of a suspense cache that throws promises.
- **Why each part**:
  - `Loader`: any class with `loadAsync`, so every `three/addons` loader works without wrappers.
  - `input`: a URL, a URL list, or an accessor of either, so changing the URL loads the new asset.
  - `extend`: configures the loader before loading (Draco decoder path, KTX2 transcoder).
  - The accessor: reading it inside a `<Loading>` boundary shows the fallback until the asset arrives, the Solid 2.0 way.
  - `preload`: starts a download before the component mounts.
  - `clear`: drops a cache entry so the next read loads it again.
- **Left out**:
  - Progress callbacks. Add with a separate `useProgress` when a loading screen needs it.
  - Disposal of loaded assets. The cache keeps them for reuse, and `clear` hands them back to the user.

## Interface

```ts
// src/loader/use-loader.ts
import type { Accessor } from 'solid-js';

export interface LoaderLike<T> {
  loadAsync(url: string, onProgress?: (event: ProgressEvent) => void): Promise<T>;
}
export type LoaderClass<T> = new (...args: any[]) => LoaderLike<T>;
type Result<L> = L extends LoaderClass<infer T> ? T : never;
type Input = string | string[];

export interface UseLoader {
  <L extends LoaderClass<any>, I extends Input>(
    Loader: L,
    input: I | Accessor<I>,
    extend?: (loader: InstanceType<L>) => void,
  ): Accessor<I extends string[] ? Result<L>[] : Result<L>>;
  preload<L extends LoaderClass<any>>(Loader: L, input: Input, extend?: (loader: InstanceType<L>) => void): void;
  clear<L extends LoaderClass<any>>(Loader: L, input: Input): void;
}

/** Built as `Object.assign(function useLoader() {...}, { preload, clear })`, no namespace merge. */
export const useLoader: UseLoader;
```

## Behavior

- One loader instance per `Loader` class and `extend` function, shared across calls.
- Results are cached per `Loader` class and URL. Two components asking for the same URL share one request and one result.
- A failed load is not cached. The error reaches the nearest `<Errored>` boundary.
- `useLoader` works outside a `Canvas`. It needs no `useThree`.

## Stub

`core-contract` writes `src/loader/use-loader.ts` with the types and a throwing body.

## Contract tests

`packages/trisolid/test/contract/loader.test.tsx`: a fake loader class with a controllable promise. Checks the `<Loading>` fallback then content, cache sharing, URL change, `preload`, `clear`, and errors reaching `<Errored>`.

## Changes

- v1: initial.
