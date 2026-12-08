---
title: Primitives and props
description: Build objects from components, set their props, nest values and wrap objects you already have.
type: guide
requires: [first-scene.md]
---

Every 3D component takes the writable properties of its Three.js class as props. This guide covers how a prop reaches the object, nested values, `args`, `attach`, `Primitive` and `createComponent`. Read [the first scene](first-scene.md) first.

## Compose objects

1. Return an object component such as `Mesh`.
2. Put a geometry and a material inside it. They attach to the parent's `geometry` and `material`.
3. Set props. Each prop is bound on its own, and a change calls `invalidate()`:

   ```tsx
   import {
     DirectionalLight,
     Mesh,
     MeshStandardMaterial,
     PerspectiveCamera,
     SphereGeometry,
   } from 'trisolid';

   <>
     <PerspectiveCamera makeDefault position={[0, 2, 6]} fov={45} />
     <DirectionalLight castShadow position={[5, 5, 5]} />
     <Mesh castShadow scale={2}>
       <SphereGeometry args={[1, 32, 32]} />
       <MeshStandardMaterial color="orange" roughness={0.4} />
     </Mesh>
   </>;
   ```

4. Pass a shared geometry or material as a prop when several meshes use it:

   ```tsx
   import * as THREE from 'three';
   import { Mesh } from 'trisolid';

   const sharedBox = new THREE.BoxGeometry(1, 1, 1);
   const sharedMaterial = new THREE.MeshStandardMaterial({ color: 'orange' });

   <Mesh geometry={sharedBox} material={sharedMaterial} position={[2, 0, 0]} />;
   ```

A geometry or material passed as a prop wins over a child in the same slot while the prop is set.

## How a value is set

| Value                                     | Target             | Result              |
| ----------------------------------------- | ------------------ | ------------------- |
| An array, such as `position={[0, 1, 0]}`  | has `.set()`       | `.set(...value)`    |
| A number, such as `scale={2}`             | has `.setScalar()` | `.setScalar(value)` |
| An instance of the target's class         | has `.set()`       | `.copy(value)`      |
| Any other value, such as `color="orange"` | has `.set()`       | `.set(value)`       |
| Anything else                             | any                | assigned            |

A prop that becomes `undefined` keeps its last value.

## Nest a value

A value that is itself an object can be set as a plain object. trisolid sets each field in turn:

```tsx
import { DirectionalLight } from 'trisolid';

<DirectionalLight
  castShadow
  position={[5, 5, 5]}
  shadow={{ mapSize: [2048, 2048], bias: -0.001 }}
/>;
```

## Rebuild with args

`args` holds the constructor arguments. A change builds a new object, which the component returns in place of the old one. The parent swaps them, and the old one is disposed.

```tsx
import { createSignal } from 'solid-js';
import { BoxGeometry, Mesh, MeshStandardMaterial } from 'trisolid';

const [size, setSize] = createSignal(1);

<Mesh onClick={() => setSize((value) => value + 0.5)}>
  <BoxGeometry args={[size(), size(), size()]} />
  <MeshStandardMaterial />
</Mesh>;
```

## Attach to a slot

`attach` says where a geometry, material or other non-`Object3D` goes on its parent. Geometries default to `geometry` and materials to `material`.

1. Use a dotted path for nested slots. `attributes.position` calls `setAttribute`:

   ```tsx
   import { BufferAttribute, BufferGeometry, Points, PointsMaterial } from 'trisolid';

   const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);

   <Points>
     <BufferGeometry>
       <BufferAttribute attach="attributes.position" args={[positions, 3]} />
     </BufferGeometry>
     <PointsMaterial size={0.05} />
   </Points>;
   ```

2. Pass a function `(parent, self) => detach` for any other case. It returns the step that undoes the attach.

## Wrap an object you already have

1. Create or load the object.
2. Pass it to `Primitive`. It gets the same props, events and children as a built-in component. trisolid never disposes it:

   ```tsx
   import * as THREE from 'three';
   import { BoxGeometry, Mesh, MeshStandardMaterial, Primitive } from 'trisolid';

   const helper = new THREE.GridHelper(10, 10);

   <Primitive object={helper} position={[0, -1, 0]}>
     <Mesh>
       <BoxGeometry />
       <MeshStandardMaterial color="orange" />
     </Mesh>
   </Primitive>;
   ```

3. Use the object's own fields as props. `Primitive` is generic over its object, and `ref` receives the same type:

   ```tsx
   import * as THREE from 'three';
   import { Primitive } from 'trisolid';

   const spot = new THREE.SpotLight('white', 2);

   <Primitive
     object={spot}
     angle={0.3}
     penumbra={0.5}
     intensity={2}
     ref={(light) => console.log(light.angle)}
   />;
   ```

## Make a component for any class

`createComponent(Class)` returns a component with props typed from the class:

```tsx
import * as THREE from 'three';
import { createComponent } from 'trisolid';

const AxesHelper = createComponent(THREE.AxesHelper);
const Fog = createComponent(THREE.Fog);

<>
  <AxesHelper args={[2]} position={[0, 0.01, 0]} />
  <Fog attach="fog" args={['white', 5, 20]} />
</>;
```

## Keep or dispose resources

trisolid disposes only what it created. When a component unmounts, its created resources with a `dispose()` method are disposed, unless you set `dispose={false}`.

trisolid never disposes:

- the `object` of a `Primitive`
- a geometry or material passed as a prop
- a renderer from a `gl` factory, a `scene` prop, or a camera instance passed to `Canvas`

`makeDefault` on `PerspectiveCamera` and `OrthographicCamera` makes the canvas render with that camera. The previous camera comes back when it unmounts.

## Related

- [Components and Primitive](api-components.md) lists every exported component.
- [How trisolid works](how-it-works.md) explains attach and child sync.
- [Instancing](instancing.md) for many copies of one mesh.
