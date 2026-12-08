---
title: Events
description: The event props, the ThreeEvent object and useEvents.
type: reference
---

Exported from `trisolid`: `useEvents`, and the types `EventProps` and `ThreeEvent`. `Canvas` also takes `onPointerMissed`.

## `useEvents`

```ts nocheck
function useEvents(object: Object3D, handlers: EventProps): void;
```

Registers pointer handlers for an object created without a component. Registration ends when the owner is disposed. A plain `handlers` object tracks only the keys it has when called.

```tsx
import * as THREE from 'three';
import { Primitive, useEvents } from 'trisolid';

function Marker() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.1), new THREE.MeshBasicMaterial());
  useEvents(mesh, { onClick: (event) => console.log('hit at', event.point) });
  return <Primitive object={mesh} />;
}
```

## `EventProps`

```ts nocheck
interface EventProps {
  onClick?: (event: ThreeEvent<MouseEvent>) => void;
  onDoubleClick?: (event: ThreeEvent<MouseEvent>) => void;
  onContextMenu?: (event: ThreeEvent<MouseEvent>) => void;
  onPointerDown?: (event: ThreeEvent<PointerEvent>) => void;
  onPointerUp?: (event: ThreeEvent<PointerEvent>) => void;
  onPointerMove?: (event: ThreeEvent<PointerEvent>) => void;
  onPointerOver?: (event: ThreeEvent<PointerEvent>) => void;
  onPointerOut?: (event: ThreeEvent<PointerEvent>) => void;
  onPointerEnter?: (event: ThreeEvent<PointerEvent>) => void;
  onPointerLeave?: (event: ThreeEvent<PointerEvent>) => void;
  onWheel?: (event: ThreeEvent<WheelEvent>) => void;
}
```

Every object component takes these. Handlers are read when the event fires, so swapping a handler needs no re-registration.

## `ThreeEvent`

| Field               | Type             | Holds                                         |
| ------------------- | ---------------- | --------------------------------------------- |
| `nativeEvent`       | the DOM event    | The event that caused this one.               |
| `object`            | `Object3D`       | The object hit.                               |
| `eventObject`       | `Object3D`       | The object whose handler runs.                |
| `point`             | `Vector3`        | The hit point in world space.                 |
| `distance`          | `number`         | The distance from the camera.                 |
| `face`              | `Face` or `null` | The face hit.                                 |
| `uv`                | `Vector2`        | The UV at the hit.                            |
| `instanceId`        | `number`         | The instance, for an `InstancedMesh` hit.     |
| `intersections`     | `Intersection[]` | Every hit.                                    |
| `ray`               | `Ray`            | The ray that was cast.                        |
| `camera`            | `Camera`         | The camera.                                   |
| `pointer`           | `Vector2`        | The pointer in normalized device coordinates. |
| `stopPropagation()` | method           | Stops bubbling and the farther hits.          |

## Rules

- `onClick` fires only when `pointerdown` and `pointerup` hit the same object and the pointer moved less than 3 CSS pixels.
- Raycasting runs once per DOM event, not per frame.
- An object is raycast while it, or an ancestor, has at least one handler.
- Leave fires for every hovered object when the pointer leaves the canvas.

## Related

- [Pointer events](pointer-events.md) is the guide.
- [Testing](testing.md) sends events in tests.
