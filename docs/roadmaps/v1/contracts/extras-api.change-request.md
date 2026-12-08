# Change request: extras-api v2 to v3

- From node: extras-contract
- Status: open

## Problem

1. `Asset<T>` from loader-api is invariant in `T`. `Loader` reads `T` and `extend` takes a loader of `T` as a parameter. So `Asset<Texture>` in the Interface rejects the assets the loaders make:
   - `useTexture(asset(TextureLoader, '/floor.jpg'))`: `asset` returns `Asset<Texture<HTMLImageElement>>`. `tsc` reports `No overload matches this call` (TS2769).
   - `<Environment files={asset(HDRLoader, '/studio.hdr')} />`: `HDRLoader` and `EXRLoader` extend `DataTextureLoader`, so `asset` returns `Asset<DataTexture>`. `tsc` reports `Type 'Asset<DataTexture>' is not assignable to type ... Asset<Texture<unknown, TextureEventMap>>` (TS2322).
2. `CubeTextureLoader` is `Loader<CubeTexture, readonly string[]>`. Its `loadAsync` takes a list, not a string, so it is not a `LoaderLike` and no `Asset` of it exists. The Design line "or an `Asset` of any of these" can only hold for `.hdr` and `.exr`.
3. The Design line for `Center` says "`ref` exposes `recenter()`". The Interface gives `ref` the `Group` (from `Object3DProps<Group>`) and puts `recenter()` on a separate `handle` prop. The stubs and contract tests follow the Interface.
4. The Contract tests section names one file, `test/contract/extras.test.tsx`. The brief and the owned paths of the feature nodes use one file per extra, `test/contract/extras/<name>.test.tsx`. The stubs follow the brief.

## Proposed change

Preferred, a loader-api change: declare `extend` with method syntax, `extend?(loader: LoaderLike<T>): void`. TypeScript checks method parameters bivariantly, so `Asset<DataTexture>` and `Asset<Texture<HTMLImageElement>>` then assign to `Asset<Texture>`, and the extras Interface works as written.

Without the loader-api change, change the extras Interface:

```ts
// src/extras/texture.ts: every `Asset<Texture>` becomes `Asset<Texture<any>>`.
// src/extras/environment.tsx
export interface EnvironmentProps {
  files: string | Asset<DataTexture> | readonly [string, string, string, string, string, string];
  // The other props are unchanged.
}
```

Text fixes:

- Environment: "or an `Asset` of an `.hdr` or `.exr` loader".
- Center: "`handle` exposes `recenter()`".
- Contract tests: "`packages/trisolid/test/contract/extras/<name>.test.tsx`, one per extra".

## Affected nodes

- `extras-assets` (`useTexture`)
- `extras-environment` (`Environment`)
- `extras-layout` (`Center` text only)
- `use-loader` is done. The preferred fix changes `packages/trisolid/src/loader/use-loader.ts`, which a later node or the orchestrator would own.

## Workaround in place

- `packages/trisolid/src/extras/texture.ts` uses `Asset<Texture<any>>` in place of `Asset<Texture>`, with a file-level `no-explicit-any` disable.
- `packages/trisolid/src/extras/environment.tsx` uses `Asset<DataTexture>` in place of `Asset<Texture>`.
- The type tests in `test/contract/extras/texture.test.tsx` and `environment.test.tsx` pass `asset(TextureLoader, ...)` and `asset(HDRLoader, ...)`, so either fix keeps them green.

## Decision
