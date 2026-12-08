---
title: Pointer events
description: React to clicks, hover and drags on 3D objects with event props.
type: guide
requires: [first-scene.md]
---

Object components take pointer event props. trisolid raycasts once per DOM event, and only against objects that have at least one handler or sit under an object that has one. A handler on a `Group` gets hits on the meshes inside it. Read [the first scene](first-scene.md) first.

:::demo pointer-events
Hover a shape to light it up and click it to select it. A click on empty space clears the selection.
:::

## Select an object

1. Add `onClick` to the object.
2. Call `event.stopPropagation()` so objects behind it do not react too.
3. Set `onPointerMissed` on `Canvas` to clear the selection when a click hits nothing:

   ```tsx
   import { createSignal } from 'solid-js';
   import { AmbientLight, BoxGeometry, Canvas, Mesh, MeshStandardMaterial } from 'trisolid';

   function Selectable(props: { onSelect: () => void }) {
     return (
       <Mesh
         onClick={(event) => {
           event.stopPropagation();
           props.onSelect();
         }}
       >
         <BoxGeometry />
         <MeshStandardMaterial color="orange" />
       </Mesh>
     );
   }

   function Scene() {
     const [selected, setSelected] = createSignal(false);
     return (
       <Canvas onPointerMissed={() => setSelected(false)}>
         <Selectable onSelect={() => setSelected(true)} />
         <AmbientLight intensity={selected() ? 1 : 0.3} />
       </Canvas>
     );
   }
   ```

## Highlight on hover

Use `onPointerEnter` and `onPointerLeave`. They do not bubble, which suits highlight state. Bind the state to a prop:

```tsx
import { createSignal } from 'solid-js';
import { BoxGeometry, Mesh, MeshStandardMaterial } from 'trisolid';

function Hoverable() {
  const [hovered, setHovered] = createSignal(false);
  return (
    <Mesh onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}>
      <BoxGeometry />
      <MeshStandardMaterial color={hovered() ? 'hotpink' : 'orange'} />
    </Mesh>
  );
}
```

When a hovered object is removed, `onPointerOut` and then `onPointerLeave` fire for it, so hover state does not stay stuck.

## Handle events on an object you created

`useEvents(object, handlers)` registers the same handlers without a component:

```tsx
import * as THREE from 'three';
import { Primitive, useEvents } from 'trisolid';

function Marker() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.1), new THREE.MeshBasicMaterial());
  useEvents(mesh, { onClick: (event) => console.log('hit at', event.point) });
  return <Primitive object={mesh} />;
}
```

## The event props

- **`onClick`, `onDoubleClick`, `onContextMenu`**: `onClick` fires only when `pointerdown` and `pointerup` hit the same object and the pointer moved less than 3 CSS pixels.
- **`onPointerDown`, `onPointerUp`, `onPointerMove`**: for dragging and custom gestures.
- **`onPointerOver`, `onPointerOut`**: hover that bubbles.
- **`onPointerEnter`, `onPointerLeave`**: hover that does not bubble. Leave fires for every hovered object when the pointer leaves the canvas.
- **`onWheel`**: the wheel event on an object.

Hits are sorted nearest first, and each hit bubbles up through the ancestors that have handlers. `event.stopPropagation()` stops the bubbling and the farther hits.

## Limits

- No `setPointerCapture`. Use the DOM pointer capture on the canvas for drags.
- No custom raycasters or event sources.
- No `onPointerCancel` and no `onLostPointerCapture`.
- `useEvents` with a plain object tracks only the handler keys it has when called.

## Related

- [Events reference](api-events.md) lists the event object.
- [Instancing](instancing.md) routes events to single instances.
- [Test pointer events](testing.md) with `click` and `firePointer`.
