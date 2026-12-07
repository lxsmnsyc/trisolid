---
name: primitives-api
version: 2
status: frozen
audience: public
approved: 2026-12-07
defined_by: core-contract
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

  // any Three class, typed from the class
  const Points = createComponent(THREE.Points);
  const PointsMaterial = createComponent(THREE.PointsMaterial);
  <Points>
    <BufferGeometry>
      <BufferAttribute attach="attributes-position" args={[positions, 3]} />
    </BufferGeometry>
    <PointsMaterial size={0.05} />
  </Points>

  <Instances limit={1000}>
    <BoxGeometry />
    <MeshStandardMaterial />
    <For each={items()}>{(item) => <Instance position={item().position} color={item().color} />}</For>
  </Instances>
  ```

- **Follows**: React Three Fiber's intrinsic elements (`args`, `attach`, dash paths such as `attributes-position`) and drei's `Instances`, `PerspectiveCamera makeDefault` and `Primitive`. Differs: components are imported, not global JSX tags, and the long tail comes from `createComponent(Class)` instead of `extend`.
- **Why each part**:
  - `createComponent(Class)`: one factory covers every Three class, typed from the instance, so the library does not hand-write hundreds of components.
  - `args`: constructor arguments. Changing them rebuilds the object, as constructors are the only way to set some values (geometry sizes).
  - Other props: any writable instance property, set with `applyProp` (`.set()` for tuples, `.copy()` for instances). Dash paths set nested values (`shadow-mapSize={[1024, 1024]}`).
  - `attach`: where a non-`Object3D` goes on its parent. Defaults: geometries to `geometry`, materials to `material`, `BufferAttribute` needs it set. A function form handles custom cases and returns the detach step.
  - `dispose={false}`: keeps trisolid from disposing a created resource, for sharing it beyond the component's life.
  - `makeDefault` on cameras: the camera `useThree().camera` returns and the canvas renders with, restored when it unmounts.
  - `Attach` function form: for targets a string path cannot express (pushing into an array, a uniform). Returns the detach step so cleanup undoes it.
  - `Primitive`: places an object the user created or loaded. Never disposed.
  - `LineLoop`: one of the four line and point objects three.js has. Cheap to list next to `Line` and `LineSegments`.
  - Geometry and material list: every built-in geometry and material class in `three` 0.187 that needs no `three/addons` setup.
  - `Instances` / `Instance`: many copies of one mesh as an `InstancedMesh`, with per-instance transform and color props.
  - `Instances.limit`: buffer size, fixed at creation. `Instances.range`: how many to draw, for hiding the tail without rebuilding.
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
/** The instance, a `.set()` argument tuple, a single `.set()` argument, or a number where `.setScalar()` exists. */
type PropValue<V> = V | SetArgs<V> | SingleArg<SetArgs<V>> | Scalar<V>;

export type Attach<P = any, S = any> = string | ((parent: P, self: S) => () => void);

export type ThreeProps<C extends Constructor> = Omit<
  WritableProps<InstanceType<C>>,
  keyof Object3DProps<any>
> & {
  args?: ConstructorParameters<C>;
  attach?: Attach<any, InstanceType<C>>;
  dispose?: false;
  ref?: InstanceType<C> | ((value: InstanceType<C>) => void);
  children?: JSX.Element;
} & (InstanceType<C> extends Object3D ? Object3DProps<InstanceType<C>> : {});

export function createComponent<C extends Constructor>(Class: C): Component<ThreeProps<C>>;
```

Exports from `src/index.ts`:

- Objects: `Group`, `Mesh`, `Points`, `Line`, `LineSegments`, `LineLoop`, `Sprite`, `InstancedMesh`, `Primitive` (`{ object: Object3D } & Object3DProps`).
- Cameras: `PerspectiveCamera`, `OrthographicCamera`, both with `makeDefault?: boolean`. A default camera's aspect or frustum follows the canvas size.
- Lights: `AmbientLight`, `DirectionalLight`, `PointLight`, `SpotLight`, `HemisphereLight`.
- Geometries: `BufferGeometry`, `BoxGeometry`, `SphereGeometry`, `PlaneGeometry`, `CircleGeometry`, `RingGeometry`, `CylinderGeometry`, `ConeGeometry`, `CapsuleGeometry`, `TorusGeometry`, `TorusKnotGeometry`, `IcosahedronGeometry`, `OctahedronGeometry`, `TetrahedronGeometry`, `DodecahedronGeometry`, `LatheGeometry`, `ExtrudeGeometry`, `ShapeGeometry`, `TubeGeometry`, `EdgesGeometry`, `WireframeGeometry`, `BufferAttribute`.
- Materials: `MeshBasicMaterial`, `MeshStandardMaterial`, `MeshPhysicalMaterial`, `MeshLambertMaterial`, `MeshPhongMaterial`, `MeshToonMaterial`, `MeshNormalMaterial`, `MeshMatcapMaterial`, `MeshDepthMaterial`, `PointsMaterial`, `LineBasicMaterial`, `LineDashedMaterial`, `SpriteMaterial`, `ShadowMaterial`, `ShaderMaterial`, `RawShaderMaterial`.
- Instancing: `Instances` (`{ limit?: number; range?: number } & Object3DProps<InstancedMesh>`), `Instance` (`Object3DProps<Object3D> & { color?: ColorRepresentation }`).

## Behavior

- `Object3D` classes go through `useObject3D` and provide `ParentContext`. Other classes attach to the parent with `attach` and provide `ParentContext` too, so `BufferAttribute` can attach to `BufferGeometry`. They use the same binding as `useObject3D`: one render effect reads `args` and every prop, attaches on its first apply, and detaches in `onCleanup`.
- A rebuild from `args` detaches and disposes the old instance, builds the new one, reapplies every prop and reattaches.
- Created resources with a `dispose()` method are disposed on cleanup unless `dispose={false}`. `Primitive`'s object and objects passed as props are never disposed.
- A geometry or material passed as a prop (`<Mesh geometry={x}>`) wins over a child of the same slot only while it is set.
- `Instance` handlers: `Instances` registers one handler set on its `InstancedMesh` with `useEvents` and calls the handlers of the `Instance` whose index equals `event.instanceId`.

## Stub

`core-contract` writes `src/primitives/create-component.ts` with the types and a throwing body.

## Contract tests

`packages/trisolid/test/contract/primitives.test.tsx`: attach defaults, `args` rebuild and dispose, dash paths, `dispose={false}`, `makeDefault` camera swap and restore, `Instance` count and matrix updates, `Instance` click routing. Type tests: `<Mesh scale={2}>`, `<Mesh><BoxGeometry /></Mesh>` and `position={[0, 1, 0]}` compile; `<Mesh isMesh={false}>` and `<Mesh parent={x}>` do not.

## Changes

- v1: initial.
- v2: `PropValue` accepts a single `.set()` argument (`color="orange"`) and a number where `.setScalar()` exists. Approved 2026-12-07.
