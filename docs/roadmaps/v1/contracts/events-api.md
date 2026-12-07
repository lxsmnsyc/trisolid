---
name: events-api
version: 2
status: frozen
audience: public
approved: 2026-12-07
defined_by: core-contract
---

# Contract: events-api

## Purpose

Pointer events on 3D objects through raycasting. Used by `core-runtime` (forwards event props, calls `connectEvents`), `instances` (routes by `instanceId`) and `events` (implements it).

## Design

- **Usage**:

  ```tsx
  <Mesh
    onClick={(event) => {
      event.stopPropagation();
      setActive((value) => !value);
    }}
    onPointerEnter={() => setHovered(true)}
    onPointerLeave={() => setHovered(false)}
  >
    ...
  </Mesh>;

  // hook form, for objects created without a component
  useEvents(mesh, { onClick: () => console.log('hit', mesh.name) });

  <Canvas onPointerMissed={() => setSelected(undefined)}>...</Canvas>;
  ```

- **Follows**: React Three Fiber's event props and event object, which follow DOM pointer events. Same propagation: hits are sorted nearest first, each hit bubbles up through ancestors that have handlers, and `stopPropagation()` stops both the bubbling and the farther hits.
- **Why each part**:
  - `onClick`, `onDoubleClick`, `onContextMenu`: the common selection gestures.
  - `onPointerDown`, `onPointerUp`, `onPointerMove`: dragging and custom gestures.
  - `onPointerOver`, `onPointerOut`: hover that bubbles, as in the DOM.
  - `onPointerEnter`, `onPointerLeave`: hover that does not bubble, the usual choice for highlight state.
  - `onWheel`: zoom or scroll on an object.
  - `Canvas.onPointerMissed`: a click that hit no object with handlers, for clearing selection.
  - `ThreeEvent.object` and `eventObject`: the object hit, and the object whose handler runs, which differ while bubbling.
  - `point`, `distance`, `face`, `uv`, `instanceId`: what the intersection gives, for placing things and for instanced meshes.
  - `intersections`: every hit, for handlers that need more than the nearest.
  - `stopPropagation()`: stops occluded objects from also reacting.
  - `useEvents(object, handlers)`: same thing without a component.
- **Left out**:
  - `setPointerCapture`. Dragging can use the DOM pointer capture on the canvas for now.
  - Custom raycasters and event sources (`eventSource`, `eventPrefix`). Add when a use case shows up.
  - `onPointerCancel` and `onLostPointerCapture`. Follow pointer capture.
  - Raycasting objects without handlers. Only registered objects are tested, which keeps raycasting cheap.

## Interface

```ts
// src/events/types.ts
import type { Camera, Face, Intersection, Object3D, Ray, Vector2, Vector3 } from 'three';

export interface ThreeEvent<E extends Event> {
  nativeEvent: E;
  object: Object3D;
  eventObject: Object3D;
  point: Vector3;
  distance: number;
  face?: Face | null;
  uv?: Vector2;
  instanceId?: number;
  intersections: Intersection[];
  ray: Ray;
  camera: Camera;
  /** Pointer position in normalized device coordinates. */
  pointer: Vector2;
  stopPropagation(): void;
}

export interface EventProps {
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

// src/events/use-events.ts, exported from src/index.ts
export function useEvents(object: Object3D, handlers: EventProps): void;

// `onPointerMissed` is declared on CanvasProps in core-api.
// `connectEvents` is in core-api's internal interface.
```

## Behavior

- Handlers are read when the event fires, so swapping a handler prop needs no re-registration.
- An object is raycast while it, or an ancestor, has at least one handler, so `<Group onClick>` gets hits on its meshes. Registration ends when the owner is disposed.
- When a hovered object's handlers are removed (its owner is disposed), `onPointerOut` and then `onPointerLeave` fire for it first, so hover state set in handlers does not stay stuck.
- `useEvents` with a plain object (not a props object) tracks only the keys it has when called. A handler added later to that plain object is not raycast.
- `onClick` fires only when pointerdown and pointerup hit the same object and the pointer moved less than 3 CSS pixels.
- Enter and leave are computed on each `pointermove` from the set of hovered objects, and leave fires for every hovered object when the pointer leaves the canvas.
- Raycasting runs once per DOM event, not per frame.
- For an `InstancedMesh`, `instanceId` is set from the intersection. `eventObject` is the `InstancedMesh`. Per-instance routing is done by `Instances` on top of `useEvents` (primitives-api), not by the registry.

## Stub

`core-contract` writes `src/events/types.ts` complete, `src/events/use-events.ts` as a stub that registers nothing, and `src/events/connect.ts` as a stub that returns a no-op disconnect. The stubs do not throw, so `core-runtime` can run before `events` lands.

## Contract tests

`packages/trisolid/test/contract/events.test.tsx`: dispatch synthetic pointer events on the canvas with a fixed camera and a known mesh, check hit order, bubbling, `stopPropagation`, enter and leave, `onPointerMissed`, and `instanceId` on an `InstancedMesh` hit.

## Changes

- v1: initial.
- v2: descendants of a handler object are raycast; removal of a hovered object fires out then leave; plain-object limit stated. Accepted 2026-12-08 as fixes found in the events review.
