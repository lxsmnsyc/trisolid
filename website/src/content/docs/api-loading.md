---
title: Loading
description: useLoader, asset and the Asset, LoaderClass and LoaderLike types.
type: reference
---

Exported from `trisolid`: `useLoader`, `asset` and the types `Asset`, `LoaderClass`, `LoaderLike` and `UseLoader`.

## `useLoader`

```ts nocheck
useLoader<T>(input: Asset<T> | Accessor<Asset<T>>): Accessor<T>;
useLoader<T>(input: Asset<T>[] | Accessor<Asset<T>[]>): Accessor<T[]>;
useLoader<L extends LoaderClass<any>, I extends string | string[]>(
  Loader: L,
  input: I | Accessor<I>,
  extend?: (loader: InstanceType<L>) => void,
): Accessor<I extends string[] ? Result<L>[] : Result<L>>;
```

Loads with a loader that has `loadAsync` and returns an accessor. Reading it inside `<Loading>` shows the fallback until the asset arrives. A failed load is not cached, and the error reaches the nearest `<Errored>`. Results are cached per loader class and URL. It works outside a canvas.

| Parameter | Type                                | What it does                            |
| --------- | ----------------------------------- | --------------------------------------- |
| `Loader`  | a loader class                      | The loader to construct.                |
| `input`   | `string`, `string[]` or an accessor | The URL or URLs. A list returns a list. |
| `extend`  | `(loader) => void`                  | Configures the loader before it loads.  |

```tsx
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Primitive, useLoader } from 'trisolid';

function Model() {
  const gltf = useLoader(GLTFLoader, '/robot.glb');
  return <Primitive object={gltf().scene} />;
}
```

### `useLoader.preload`

```ts nocheck
useLoader.preload(Loader, input, extend?): void;
useLoader.preload(input: Asset<any> | Asset<any>[]): void;
```

Starts a download before any component asks.

### `useLoader.clear`

```ts nocheck
useLoader.clear(Loader, input): void;
useLoader.clear(input: Asset<any> | Asset<any>[]): void;
```

Drops a cache entry, so the next read loads the file again. trisolid does not dispose loaded assets.

## `asset`

```ts nocheck
function asset<L extends LoaderClass<any>>(
  Loader: L,
  url: string,
  extend?: (loader: InstanceType<L>) => void,
): Asset<Result<L>>;
```

Puts a loader and a URL in one value. A handle shares its cache entry with the loader-and-URL form.

## Types

```ts nocheck
interface LoaderLike<T> {
  loadAsync(url: string, onProgress?: (event: ProgressEvent) => void): Promise<T>;
}
type LoaderClass<T> = new (...args: any[]) => LoaderLike<T>;
interface Asset<T> {
  readonly url: string;
  readonly Loader: LoaderClass<T>;
  extend?(loader: LoaderLike<T>): void;
}
```

## Notes

- Call `useLoader` once in a component body, not inside a JSX prop.
- A relative URL with a custom subclass of three's `Loader` that does not use `FileLoader` rejects with `Failed to parse URL`.

## Related

- [Loading assets](loading-assets.md) is the guide.
- [The Vite plugin](vite-plugin.md) creates handles from imports.
