---
title: The Vite plugin
description: Import models and textures as modules with the ?three query.
type: guide
requires: [loading-assets.md]
---

`trisolid/vite` lets you import a 3D file as an `Asset`. It compiles `import robot from './robot.glb?three'` into `asset(GLTFLoader, url)`. The URL comes from Vite's asset pipeline, so it is hashed, follows `base`, and a missing file fails the build. Only imports with `?three` change, so `./robot.glb` and `?url` keep working.

## Add the plugin

1. Add it to `vite.config.ts`:

   ```ts
   import solid from '@solidjs/vite-plugin';
   import trisolid from 'trisolid/vite';
   import { defineConfig } from 'vite';

   export default defineConfig({ plugins: [solid(), trisolid()] });
   ```

2. Add this line to a `.d.ts` file in your app, such as `src/vite-env.d.ts`, for typed imports:

   ```ts ambient
   /// <reference types="trisolid/vite-env" />
   ```

3. Import the file and pass the handle to `useLoader`:

   ```tsx
   import { Primitive, useLoader } from 'trisolid';
   import robot from './robot.glb?three';

   function Robot() {
     const gltf = useLoader(robot);
     return <Primitive object={gltf().scene} />;
   }

   useLoader.preload(robot);
   ```

`vite` is an optional peer dependency (`>=6.0.0`), used for types only.

## Loaders by extension

| Extension                        | Loader          | Handle type          |
| -------------------------------- | --------------- | -------------------- |
| `.glb`, `.gltf`                  | `GLTFLoader`    | `Asset<GLTF>`        |
| `.png`, `.jpg`, `.jpeg`, `.webp` | `TextureLoader` | `Asset<Texture>`     |
| `.hdr`                           | `HDRLoader`     | `Asset<DataTexture>` |
| `.exr`                           | `EXRLoader`     | `Asset<DataTexture>` |
| `.obj`                           | `OBJLoader`     | `Asset<Group>`       |
| `.fbx`                           | `FBXLoader`     | `Asset<Group>`       |

Extensions match without regard to case. An import with an extension that is not in the table fails the build with `trisolid/vite: no loader for <ext>`.

## Add a custom loader

1. Set the `loaders` option. A key includes the dot, and a value names the module and the export of the loader class. The loader must work with no setup:

   ```ts
   import solid from '@solidjs/vite-plugin';
   import trisolid from 'trisolid/vite';
   import { defineConfig } from 'vite';

   export default defineConfig({
     plugins: [
       solid(),
       trisolid({
         loaders: { '.stl': { from: 'three/addons/loaders/STLLoader.js', name: 'STLLoader' } },
       }),
     ],
   });
   ```

2. Declare the type in your own `src/vite-env.d.ts`. A new extension has no type until you do:

   ```ts ambient
   declare module '*.stl?three' {
     const asset: import('trisolid').Asset<import('three').BufferGeometry>;
     export default asset;
   }
   ```

The `query` option renames `three`, if another plugin uses it.

## Hot reload

In dev, a changed asset file clears its cache entry, and the update goes on to the modules that import it. They import the new handle, and the scene loads the asset again. The URL stays the same, and the dev server makes the browser check the file again. With no HMR boundary above the importer, the page reloads. The production build has none of this code.

## Limits

- Public files do not work. `./robot.glb?three` must resolve to a file next to the importer or inside the project. Load a public file with a URL string.
- Draco and KTX2 are not in the table, because their loaders need decoder setup. Call `asset(GLTFLoader, url, extend)` yourself.
- The plugin does not change the asset, so there is no compression or resizing.
- Only Vite is supported. `asset()` itself works with the URL import of any bundler.
- Type-checking an app needs `trisolid` built, because `vite-env` imports its types.

## Related

- [Vite plugin reference](api-vite.md) lists the options.
- [Loading assets](loading-assets.md) covers `useLoader` and `asset`.
