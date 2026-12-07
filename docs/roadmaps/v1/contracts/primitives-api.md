---
name: primitives-api
version: 6
status: frozen
audience: public
approved: 2026-12-08
defined_by: contract-v4
---

# Contract: primitives-api

## Purpose

The ready-made components and the generic factory they are made with. Used by `create-component`, `primitives-catalog` and `instances`.

## Design

- **Usage**:

  ```tsx
  <PerspectiveCamera makeDefault position={[0, 2, 6]} fov={45} />
  <AmbientLight intensity={0.3} />
  <DirectionalLight position={[5, 5, 5]} castShadow />

  <Mesh castShadow>
    <SphereGeometry args={[1, 32, 32]} />
    <MeshStandardMaterial color={color()} roughness={0.4} />
  </Mesh>

  <Mesh geometry={sharedBox} material={sharedMaterial} />

  <Primitive object={gltf().scene} position={[2, 0, 0]} />

  <DirectionalLight castShadow shadow={{ mapSize: [2048, 2048], bias: -0.001 }} />

  // an object you built yourself still gets reactive props and children
  const rig = new CameraRig();
  <Primitive object={rig} target={[0, 1, 0]}>
    <Mesh />
  </Primitive>

  // any Three class, typed from the class
  const Points = createComponent(THREE.Points);
  const PointsMaterial = createComponent(THREE.PointsMaterial);
  <Points>
    <BufferGeometry>
      <BufferAttribute attach="attributes.position" args={[positions, 3]} />
    </BufferGeometry>
    <PointsMaterial size={0.05} />
  </Points>

  <Instances limit={1000}>
    <BoxGeometry />
    <MeshStandardMaterial />
    <For each={items()}>{(item) => <Instance position={item.position} color={item.color} />}</For>
  </Instances>
  ```

- **Follows**: Solid's DOM layer for how the tree is built: each component returns its object and its parent attaches what its children resolve to (core-api). Feature set from R3F and drei (`args`, `attach`, `Instances`, `makeDefault`, `Primitive`). Differs from R3F: components are imported, not global JSX tags, each prop is its own binding, nested values are plain objects instead of dash paths, and the long tail comes from `createComponent(Class)` instead of `extend`.
- **Why each part**:
  - `createComponent(Class)`: one factory covers every Three class, typed from the instance, so the library does not hand-write hundreds of components.
  - `args`: constructor arguments. Changing them builds a new object, which the component returns in place of the old one, so the parent swaps it like a DOM node. Constructors are the only way to set some values (geometry sizes).
  - Other props: any writable instance property, each bound on its own with core-api's setting rules. Nested values are plain objects (`shadow={{ mapSize: [1024, 1024] }}`), bound one key at a time.
  - `attach`: where a non-`Object3D` goes on its parent when the parent syncs its children. Defaults: geometries to `geometry`, materials to `material`. A dotted path reaches nested slots (`attributes.position` calls `setAttribute`). A function form handles custom cases and returns the detach step.
  - `dispose={false}`: keeps trisolid from disposing a created resource, for sharing it beyond the component's life.
  - `makeDefault` on cameras: the camera `useThree().camera` returns and the canvas renders with, restored when it unmounts.
  - `Attach` function form: for targets a string path cannot express (pushing into an array, a uniform). Returns the detach step so cleanup undoes it.
  - `Primitive`: gives an object the user created or loaded the same props, events and children as a built-in component. Never disposed. This replaces a public `useObject3D` hook.
  - `LineLoop`: one of the four line and point objects three.js has. Cheap to list next to `Line` and `LineSegments`.
  - Geometry and material list: every built-in geometry and material class in `three` 0.187 that needs no `three/addons` setup.
  - `Instances` / `Instance`: many copies of one mesh as an `InstancedMesh`, with per-instance transform and color props.
  - `Instances.limit`: buffer size, fixed at creation, default 1000. Instances past it get no slot and one dev warning per mesh. `Instance` must be a direct child of `Instances` (not inside a `Group`). `Instances.range`: how many to draw, for hiding the tail without rebuilding.
- **Left out**:
  - Global JSX intrinsics (`<mesh>`). Those need a custom renderer.
  - Helpers (`AxesHelper` and others) as named exports. `createComponent` covers them.
  - Geometry and material classes beyond the list below. `createComponent` covers them.
  - `RectAreaLight`. It needs `RectAreaLightUniformsLib.init()` from `three/addons`, so it waits for the extras.

## Interface

```ts
// src/primitives/create-component.ts
import type { JSX } from '@solidjs/web';
import type { Component } from 'solid-js';
import type { ColorRepresentation, InstancedMesh, Object3D } from 'three';
import type { Object3DProps } from '../core/types';

type Constructor = abstract new (...args: any[]) => any;
type IsReadonly<T, K extends keyof T> =
  (<U>() => U extends { [Q in K]: T[K] } ? 1 : 2) extends <U>() => U extends {
    -readonly [Q in K]: T[K];
  }
    ? 1
    : 2
    ? false
    : true;
/** Keys trisolid manages itself, never settable as props. */
type ReservedKeys =
  | 'children'
  | 'parent'
  | 'id'
  | 'uuid'
  | 'type'
  | 'matrixWorld'
  | 'modelViewMatrix'
  | 'normalMatrix';
/** Writable, non-function, non-reserved instance properties. Keys starting with `is` (type guards) are dropped. */
type WritableProps<T> = {
  [
    K in keyof T as K extends ReservedKeys | `is${string}`
      ? never
      : T[K] extends (...args: any[]) => any
        ? never
        : IsReadonly<T, K> extends true
          ? never
          : K
  ]?: PropValue<T[K]>;
};
/** A tuple is accepted wherever the property has `.set()`. */
type SetArgs<V> = V extends { set(...args: infer A): any } ? A : never;
/** The argument of a one-argument `.set()` overload, such as `ColorRepresentation`. */
type SingleArg<A> = A extends [infer S] ? S : never;
type Scalar<V> = V extends { setScalar(scalar: number): any } ? number : never;
/** Writable fields of a nested object, set one key at a time (`shadow={{ mapSize: [1024, 1024] }}`). */
type NestedProps<V> = V extends object
  ? { [K in keyof WritableProps<V>]?: WritableProps<V>[K] }
  : never;
/** The instance, a `.set()` argument tuple, a single `.set()` argument, a number where `.setScalar()` exists, or a partial object of its writable fields. */
type PropValue<V> = V | SetArgs<V> | SingleArg<SetArgs<V>> | Scalar<V> | NestedProps<V>;

export type Attach<P = any, S = any> = string | ((parent: P, self: S) => () => void);

export type ThreeProps<C extends Constructor> = (InstanceType<C> extends Object3D
  ? Omit<WritableProps<InstanceType<C>>, keyof Object3DProps<any>>
  : WritableProps<InstanceType<C>>) & {
  args?: ConstructorParameters<C>;
  attach?: Attach<any, InstanceType<C>>;
  dispose?: false;
  ref?: InstanceType<C> | ((value: InstanceType<C>) => void);
  children?: JSX.Element;
} & (InstanceType<C> extends Object3D ? Object3DProps<InstanceType<C>> : {});

export function createComponent<C extends Constructor>(Class: C): Component<ThreeProps<C>>;
```

Exports from `src/index.ts`:

- Objects: `Group`, `Mesh`, `Points`, `Line`, `LineSegments`, `LineLoop`, `Sprite`, `InstancedMesh`, `Primitive` (generic: `<T extends Object3D>(props: { object: T } & Omit<WritableProps<T>, keyof Object3DProps<any>> & Object3DProps<T>)`, so `ref` and every writable field of the object are typed).
- Cameras: `PerspectiveCamera`, `OrthographicCamera`, both with `makeDefault?: boolean`. A default camera's aspect or frustum follows the canvas size.
- Lights: `AmbientLight`, `DirectionalLight`, `PointLight`, `SpotLight`, `HemisphereLight`.
- Geometries: `BufferGeometry`, `BoxGeometry`, `SphereGeometry`, `PlaneGeometry`, `CircleGeometry`, `RingGeometry`, `CylinderGeometry`, `ConeGeometry`, `CapsuleGeometry`, `TorusGeometry`, `TorusKnotGeometry`, `IcosahedronGeometry`, `OctahedronGeometry`, `TetrahedronGeometry`, `DodecahedronGeometry`, `LatheGeometry`, `ExtrudeGeometry`, `ShapeGeometry`, `TubeGeometry`, `EdgesGeometry`, `WireframeGeometry`, `BufferAttribute`.
- Materials: `MeshBasicMaterial`, `MeshStandardMaterial`, `MeshPhysicalMaterial`, `MeshLambertMaterial`, `MeshPhongMaterial`, `MeshToonMaterial`, `MeshNormalMaterial`, `MeshMatcapMaterial`, `MeshDepthMaterial`, `PointsMaterial`, `LineBasicMaterial`, `LineDashedMaterial`, `SpriteMaterial`, `ShadowMaterial`, `ShaderMaterial`, `RawShaderMaterial`.
- Instancing: `Instances` (`{ limit?: number; range?: number } & Object3DProps<InstancedMesh>`), `Instance` (`Object3DProps<Object3D> & { color?: ColorRepresentation }`).

## Behavior

- Every component returns its instance. `Object3D` instances also sync their resolved children (core-api). Other instances sync theirs into attach slots, so `BufferAttribute` reaches `BufferGeometry`.
- `attach` is recorded on the instance in an internal `WeakMap` when the child is created, and read by the parent when it syncs. The child never touches its parent.
- `args` is read in a memo. A change builds a new instance, binds its props, returns it, and disposes the old one after the parent has swapped them.
- Created resources with a `dispose()` method are disposed when their owner is disposed, unless `dispose={false}`. `Primitive`'s object and objects passed as props are never disposed.
- A geometry or material passed as a prop (`<Mesh geometry={x}>`) wins over a child of the same slot only while it is set.
- `Instance` returns a lightweight `Object3D` that is never added to the scene. `Instances` reads its resolved children, gives each an index in order, writes their matrices and colors into the instance buffers from per-instance render effects, and sets `count`.
- `Instance` handlers: `Instances` registers one handler set on its `InstancedMesh` with `useEvents` and calls the handlers of the `Instance` whose index equals `event.instanceId`.

## Stub

`core-contract` writes `src/primitives/create-component.ts` with the types and a throwing body.

## Contract tests

`packages/trisolid/test/contract/primitives.test.tsx`: attach defaults and dotted paths, `args` rebuild swapping the returned object, nested object props, `dispose={false}`, `makeDefault` camera swap and restore, `Instance` count and matrix updates, `Instance` click routing. Type tests: `<Mesh scale={2}>`, `<Mesh><BoxGeometry /></Mesh>` and `position={[0, 1, 0]}` compile; `<Mesh isMesh={false}>` and `<Mesh parent={x}>` do not.

## Changes

- v1: initial.
- v2: `PropValue` accepts a single `.set()` argument (`color="orange"`) and a number where `.setScalar()` exists. Approved 2026-12-07.
- v3: components return their instances and parents attach resolved children; nested object props replace dash paths; dotted `attach` paths; `Primitive` replaces a public `useObject3D`. Approved 2026-12-08.
- v4: nested object props are typed (`NestedProps`); `Primitive` is generic over its object. Approved 2026-12-08.
- v5: `Object3DProps` keys are omitted only for `Object3D` classes, so materials and geometries keep `name`, `visible` and `userData`. Accepted 2026-12-08 as a fix (restores approved usage).
- v6: `Instances.limit` defaults to 1000; `Instance` must be a direct child. Accepted 2026-12-08 from the instances review.
