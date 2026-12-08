---
title: Instancing
description: Draw many copies of one mesh as a single InstancedMesh.
type: guide
requires: [primitives-and-props.md]
---

`Instances` draws many copies of one mesh as a single `InstancedMesh`. Each `Instance` child is one copy, with its own transform and color props and its own event handlers. Read [primitives and props](primitives-and-props.md) first.

## Draw a list of copies

1. Put a geometry and a material inside `Instances`.
2. Add one `Instance` per copy. Use `<For>` for a list:

   ```tsx
   import { For, createSignal } from 'solid-js';
   import { BoxGeometry, Instance, Instances, MeshStandardMaterial } from 'trisolid';
   import type { Vector3Tuple } from 'trisolid';

   const [items] = createSignal<{ position: Vector3Tuple; color: string }[]>([
     { position: [0, 0, 0], color: 'orange' },
     { position: [2, 0, 0], color: 'hotpink' },
   ]);

   <Instances limit={1000}>
     <BoxGeometry />
     <MeshStandardMaterial />
     <For each={items()}>{(item) => <Instance position={item.position} color={item.color} />}</For>
   </Instances>;
   ```

3. Set `limit` above the largest count you expect. It is the buffer size, fixed when the mesh is created, and it defaults to 1000.

## React to a single copy

Give an `Instance` event props. The event has an `instanceId`, and `eventObject` is the `InstancedMesh`:

```tsx
import { createSignal } from 'solid-js';
import { Instance } from 'trisolid';

function Tile() {
  const [hovered, setHovered] = createSignal(false);
  return (
    <Instance
      color={hovered() ? 'hotpink' : 'orange'}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
    />
  );
}
```

## Hide the tail

Set `range` to draw the first N instances. This hides the tail without rebuilding anything.

## Limits

- An `Instance` past `limit` gets no slot, and trisolid warns once per mesh in the dev build.
- Each `Instance` must be a direct child of `Instances`, not inside a `Group`. Control flow such as `<For>` and `<Show>` is fine.

## Related

- [Components reference](api-components.md) lists `Instances` and `Instance`.
- [Pointer events](pointer-events.md) for the event props.
