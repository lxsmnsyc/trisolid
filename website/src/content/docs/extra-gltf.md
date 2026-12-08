---
title: glTF models
description: Load glTF and GLB models with Draco and Meshopt decoders using useGLTF.
type: guide
requires: [loading-assets.md]
---

`useGLTF(input, options?)` from `trisolid/extras/gltf` is `useLoader(GLTFLoader, input)` with decoder setup. `input` is a URL, an `Asset`, a list of either, or an accessor of these. A list returns a list of results.

## Load a model

1. Import `useGLTF` from the extra.
2. Pass a URL, and the folder of the Draco decoder files if the model is compressed.
3. Read the accessor and hand `scene` to `Primitive`. Wrap the component in `<Loading>`:

   ```tsx
   import { Primitive } from 'trisolid';
   import { useGLTF } from 'trisolid/extras/gltf';

   function Robot() {
     const gltf = useGLTF('/robot.glb', { draco: '/draco/' });
     return <Primitive object={gltf().scene} />;
   }
   ```

## Options

- **`draco`**: the folder of the Draco decoder files, which your app serves. It must end in `/`. There is no CDN default.
- **`meshopt`**: `true` turns on the Meshopt decoder. It loads on the first compressed buffer.

`useGLTF.preload(input, options?)` and `useGLTF.clear(input)` work like `useLoader`'s.

## Limits

- The options do not apply to an `Asset`, because that would give it a cache entry apart from the same `Asset` passed to `useLoader`. trisolid warns in the dev build. Put the setup in the `extend` argument of `asset()`.
- One `DRACOLoader` per decoder path is shared and never disposed.
- `useGLTF.clear(input)` takes no options and drops the URL for every option set.

## Related

- [Loading assets](loading-assets.md) covers `Loading`, `Errored` and the cache.
- [Extras reference](api-extras.md) lists the signatures.
