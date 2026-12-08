---
title: Components
description: Every object component, Primitive, createComponent, Instances and the props trisolid adds.
type: reference
---

All components are exported from `trisolid`. Groups follow the entry file.

## Catalog

| Group      | Components                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Canvas     | `Canvas`                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Objects    | `Group`, `Mesh`, `Points`, `Line`, `LineSegments`, `LineLoop`, `Sprite`, `InstancedMesh`, `Primitive`                                                                                                                                                                                                                                                                                                                       |
| Cameras    | `PerspectiveCamera`, `OrthographicCamera`                                                                                                                                                                                                                                                                                                                                                                                   |
| Lights     | `AmbientLight`, `DirectionalLight`, `PointLight`, `SpotLight`, `HemisphereLight`                                                                                                                                                                                                                                                                                                                                            |
| Geometries | `BufferGeometry`, `BoxGeometry`, `SphereGeometry`, `PlaneGeometry`, `CircleGeometry`, `RingGeometry`, `CylinderGeometry`, `ConeGeometry`, `CapsuleGeometry`, `TorusGeometry`, `TorusKnotGeometry`, `IcosahedronGeometry`, `OctahedronGeometry`, `TetrahedronGeometry`, `DodecahedronGeometry`, `LatheGeometry`, `ExtrudeGeometry`, `ShapeGeometry`, `TubeGeometry`, `EdgesGeometry`, `WireframeGeometry`, `BufferAttribute` |
| Materials  | `MeshBasicMaterial`, `MeshStandardMaterial`, `MeshPhysicalMaterial`, `MeshLambertMaterial`, `MeshPhongMaterial`, `MeshToonMaterial`, `MeshNormalMaterial`, `MeshMatcapMaterial`, `MeshDepthMaterial`, `PointsMaterial`, `LineBasicMaterial`, `LineDashedMaterial`, `SpriteMaterial`, `ShadowMaterial`, `ShaderMaterial`, `RawShaderMaterial`                                                                                |
| Instancing | `Instances`, `Instance`                                                                                                                                                                                                                                                                                                                                                                                                     |

Use `createComponent` for any class not listed, such as helpers.

## Props every object component takes

Every writable, non-function property of the Three.js class is a prop, typed from the class. Properties trisolid manages itself (`children`, `parent`, `id`, `uuid`, `type`, `matrixWorld`, `modelViewMatrix`, `normalMatrix`) and type guards that start with `is` are not props.

The props trisolid adds:

| Prop          | Type                                       | What it does                                                                          |
| ------------- | ------------------------------------------ | ------------------------------------------------------------------------------------- |
| `args`        | the constructor's parameters               | Constructor arguments. A change builds a new object.                                  |
| `attach`      | `string` or `(parent, self) => () => void` | Where a non-`Object3D` goes on its parent. A dotted path reaches nested slots.        |
| `dispose`     | `false`                                    | Keeps trisolid from disposing a resource it created.                                  |
| `ref`         | the object or `(value) => void`            | Receives the Three.js object.                                                         |
| `makeDefault` | `boolean`                                  | On `PerspectiveCamera` and `OrthographicCamera`: the canvas renders with this camera. |

Value rules are in [Primitives and props](primitives-and-props.md#how-a-value-is-set).

## `createComponent`

```ts nocheck
function createComponent<C extends Constructor>(Class: C): Component<ThreeProps<C>>;
```

Returns a component for any Three.js class, with props typed from the class.

```tsx
import * as THREE from 'three';
import { createComponent } from 'trisolid';

const AxesHelper = createComponent(THREE.AxesHelper);

<AxesHelper args={[2]} />;
```

## `Primitive`

```ts nocheck
function Primitive<T extends Object3D>(props: { object: T } & ...): JSX.Element;
```

Gives an object you created or loaded the same props, events and children as a built-in component. It is generic over its object, so the props are the object's own fields. trisolid never disposes `object`.

## `Instances` and `Instance`

```ts nocheck
function Instances(
  props: { limit?: number; range?: number } & Object3DProps<InstancedMesh>,
): JSX.Element;
function Instance(props: Object3DProps<Object3D> & { color?: ColorRepresentation }): JSX.Element;
```

| Prop    | Default | What it does                                     |
| ------- | ------- | ------------------------------------------------ |
| `limit` | `1000`  | The buffer size, fixed when the mesh is created. |
| `range` | all     | How many instances to draw.                      |

See [Instancing](instancing.md).

## Types

`ThreeProps<C>` is the prop type of a component made for class `C`. `Attach<P, S>` is the type of `attach`.

## Related

- [Primitives and props](primitives-and-props.md) is the guide.
- [Instancing](instancing.md) is the guide for `Instances`.
