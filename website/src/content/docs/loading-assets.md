---
title: Loading assets
description: Load models, textures and other files with useLoader, asset, Loading and Errored.
type: guide
requires: [first-scene.md]
---

`useLoader` loads a file with any Three.js loader that has `loadAsync`, including every loader in `three/addons`. It returns an accessor, and reading it inside `<Loading>` shows the fallback until the asset arrives. Read [the first scene](first-scene.md) first.

## Load a model

1. Call `useLoader(Loader, url)` once in the component body.
2. Read the accessor in JSX and hand the result to `Primitive`.
3. Wrap the component in `<Loading>` with a three object as the fallback. It is added to the scene and swapped for the content when ready:

   ```tsx
   import { Loading } from 'solid-js';
   import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
   import { BoxGeometry, Canvas, Mesh, MeshBasicMaterial, Primitive, useLoader } from 'trisolid';

   function Model(props: { url: string }) {
     const gltf = useLoader(GLTFLoader, () => props.url);
     return <Primitive object={gltf().scene} />;
   }

   <Canvas>
     <Loading
       fallback={
         <Mesh>
           <BoxGeometry />
           <MeshBasicMaterial wireframe />
         </Mesh>
       }
     >
       <Model url="/robot.glb" />
     </Loading>
   </Canvas>;
   ```

## Catch a failed load

A failed load is not cached, and the error reaches the nearest `<Errored>`. Without one, the error halts reactivity.

1. Wrap `<Loading>` in `<Errored>`.
2. Give it a three object as the fallback:

   ```tsx
   import { Errored, Loading } from 'solid-js';
   import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
   import { BoxGeometry, Mesh, MeshBasicMaterial, Primitive, useLoader } from 'trisolid';

   function Robot() {
     const gltf = useLoader(GLTFLoader, '/robot.glb');
     return <Primitive object={gltf().scene} />;
   }

   <Errored
     fallback={
       <Mesh>
         <BoxGeometry />
         <MeshBasicMaterial color="red" wireframe />
       </Mesh>
     }
   >
     <Loading>
       <Robot />
     </Loading>
   </Errored>;
   ```

## Share a loader and a URL

`asset(Loader, url, extend?)` puts a loader and a URL in one value. A module can export it, and any component can load it. A handle shares its cache entry with the loader-and-URL form.

1. Export the handle from a module.
2. Pass it to `useLoader`.
3. Preload it before a component asks:

   ```tsx
   import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
   import { asset, Primitive, useLoader } from 'trisolid';

   const robot = asset(GLTFLoader, '/robot.glb');

   function Robot() {
     const gltf = useLoader(robot);
     return <Primitive object={gltf().scene} />;
   }

   useLoader.preload(robot);
   ```

To get handles from imports such as `import robot from './robot.glb?three'`, use [the Vite plugin](vite-plugin.md).

## Load several files

A list of URLs returns a list of results. Add a third argument `(loader) => void` to configure the loader before it loads, such as a Draco decoder path.

```tsx
import * as THREE from 'three';
import { BoxGeometry, Mesh, MeshStandardMaterial, useLoader } from 'trisolid';

function Textured() {
  const textures = useLoader(THREE.TextureLoader, ['/albedo.png', '/normal.png']);
  return (
    <Mesh>
      <BoxGeometry />
      <MeshStandardMaterial map={textures()[0]} normalMap={textures()[1]} />
    </Mesh>
  );
}
```

## Cache and reload

- Results are cached per loader class and URL, so two components that ask for the same URL share one request.
- `useLoader.preload(Loader, url)` starts a download before any component asks.
- `useLoader.clear(Loader, url)` drops a cache entry, so the next read loads the file again.
- A changed URL, passed as an accessor, loads the new asset.
- trisolid does not dispose loaded assets.

## Limits

- Call `useLoader` once in a component body. A call inside a JSX prop makes a new async memo on each read.
- A relative URL needs a loader that uses three's `FileLoader` or a plain class with `loadAsync`. A custom subclass of `Loader` that does not use `FileLoader` rejects a relative URL with `Failed to parse URL`.
- `useLoader` works outside a canvas. It does not need `useThree`.

## Related

- [Loading reference](api-loading.md) lists the signatures.
- [The glTF extra](extra-gltf.md) adds decoder setup.
- [The Vite plugin](vite-plugin.md) turns imports into handles.
