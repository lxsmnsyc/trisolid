---
name: loader-api
version: 3
status: frozen
audience: public
approved: 2026-12-07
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

  // asset handles: a loader and a URL in one value, usable from any module
  import robotUrl from './robot.glb?url'; // plain Vite URL import
  export const robot = asset(GLTFLoader, robotUrl);

  const gltf = useLoader(robot);
  useLoader.preload(robot);
  ```

- **Follows**: React Three Fiber's `useLoader`, including `preload` and `clear`. Differs: it returns an accessor backed by an async memo, so Solid 2.0's `<Loading>` handles the pending state, instead of a suspense cache that throws promises.
- **Why each part**:
  - `Loader`: any class with `loadAsync`, so every `three/addons` loader works without wrappers.
  - `input`: a URL, a URL list, or an accessor of either, so changing the URL loads the new asset.
  - `extend`: configures the loader before loading (Draco decoder path, KTX2 transcoder).
  - The accessor: reading it inside a `<Loading>` boundary shows the fallback until the asset arrives, the Solid 2.0 way.
  - `preload`: starts a download before the component mounts.
  - `clear`: drops a cache entry so the next read loads it again.
  - `asset(Loader, url, extend?)`: binds a loader to a URL so a module can export a ready-to-load value. It is the runtime half of the 0.2 Vite plugin (`import robot from './robot.glb?three'` compiles to an `asset()` call), and works with any bundler's URL imports without the plugin.
  - Handle overloads of `useLoader`, `preload` and `clear`: take an `Asset` or a list of them instead of a loader and URL.
- **Left out**:
  - Progress callbacks. Add with a separate `useProgress` when a loading screen needs it.
  - Disposal of loaded assets. The cache keeps them for reuse, and `clear` hands them back to the user.
  - Top-level `await` loading in modules. It blocks the module graph and skips `<Loading>`.
  - The Vite plugin. It is the `vite-plugin` node in 0.2.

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

export interface Asset<T> {
  readonly url: string;
  readonly Loader: LoaderClass<T>;
  /** Method syntax, so `Asset<T>` is covariant in `T` (`Asset<DataTexture>` is an `Asset<Texture>`). */
  extend?(loader: LoaderLike<T>): void;
}
export function asset<L extends LoaderClass<any>>(
  Loader: L,
  url: string,
  extend?: (loader: InstanceType<L>) => void,
): Asset<Result<L>>;

export interface UseLoader {
  <T>(input: Asset<T> | Accessor<Asset<T>>): Accessor<T>;
  <T>(input: Asset<T>[] | Accessor<Asset<T>[]>): Accessor<T[]>;
  <L extends LoaderClass<any>, I extends Input>(
    Loader: L,
    input: I | Accessor<I>,
    extend?: (loader: InstanceType<L>) => void,
  ): Accessor<I extends string[] ? Result<L>[] : Result<L>>;
  preload<L extends LoaderClass<any>>(Loader: L, input: Input, extend?: (loader: InstanceType<L>) => void): void;
  clear<L extends LoaderClass<any>>(Loader: L, input: Input): void;
  preload(input: Asset<any> | Asset<any>[]): void;
  clear(input: Asset<any> | Asset<any>[]): void;
}

/** Built as `Object.assign(function useLoader() {...}, { preload, clear })`, no namespace merge. */
export const useLoader: UseLoader;
```

## Behavior

- One loader instance per `Loader` class and `extend` function, shared across calls. `asset()` with the same three arguments shares the same cache entry as the loader-and-URL form.
- Results are cached per `Loader` class and URL. Two components asking for the same URL share one request and one result.
- A failed load is not cached. The error reaches the nearest `<Errored>` boundary.
- `useLoader` works outside a `Canvas`. It needs no `useThree`.
- Call `useLoader` in a component body or hook, never inside a JSX prop or another tracked read: each read there creates a new load.
- Known limit (three 0.187 workaround): three's `FileLoader` marks a URL as loading before it builds its `Request`, so a `Request` that throws leaves the URL stuck and later loads never settle. For three `Loader` instances other than the image loaders (`ImageLoader`, `TextureLoader`, `CubeTextureLoader`, `ImageBitmapLoader`), `useLoader` builds the same `Request` first and rejects early if it throws. A custom loader that reads relative file paths in Node should not extend three's `Loader`. Remove the check once three builds the `Request` before marking the URL.

## Stub

`core-contract` writes `src/loader/use-loader.ts` with the types and a throwing body.

## Contract tests

`packages/trisolid/test/contract/loader.test.tsx`: a fake loader class with a controllable promise. Checks the `<Loading>` fallback then content, cache sharing (also between a handle and the loader-and-URL form), URL change, `preload`, `clear`, and errors reaching `<Errored>`.

## Changes

- v1: initial, with asset handles (added before approval, 2026-12-07).
- v2: useLoader call-site rule; known limit and early rejection for the three FileLoader stale-entry bug. 2026-12-08.
- v3: `Asset.extend` uses method syntax so `Asset<T>` is covariant. Accepted 2026-12-08 from the extras-contract change request.
