---
title: Center
description: Center a group of objects on the origin, or align it to a side, with Center.
type: guide
requires: [primitives-and-props.md]
---

`<Center>` from `trisolid/extras/center` returns a `Group`. After its children sync, it measures their bounding box and offsets an inner group so the box is centered on the origin. Read [primitives and props](primitives-and-props.md) first.

## Center a model

1. Wrap the model in `Center`.
2. Pick an alignment. `top`, `bottom`, `left`, `right`, `front` and `back` align to that side instead of the middle. `disableX`, `disableY` and `disableZ` skip an axis.
3. Read the box in `onCentered` if you need it. It gets a copy of the box, before the offset:

   ```tsx
   import { Primitive } from 'trisolid';
   import { Center } from 'trisolid/extras/center';
   import { useGLTF } from 'trisolid/extras/gltf';

   function Robot() {
     const gltf = useGLTF('/robot.glb');
     return <Primitive object={gltf().scene} />;
   }

   <Center top onCentered={(box) => console.log(box.min, box.max)}>
     <Robot />
   </Center>;
   ```

`Center` measures again when the resolved children or a flag change.

## Measure again after an edit

`Center` cannot see a change made in place, such as a geometry edited after mount. Get `recenter()` from the `handle` prop and call it:

```tsx
import type { CenterHandle } from 'trisolid/extras/center';
import { Center } from 'trisolid/extras/center';
import { Group } from 'trisolid';

let center: CenterHandle | undefined;

<Center handle={(handle) => (center = handle)}>
  <Group />
</Center>;

center?.recenter();
```

## Limits

- An empty box leaves the offset at 0 and does not call `onCentered`.

## Related

- [Bounds](extra-bounds.md) fits the camera to the same content.
- [Extras reference](api-extras.md) lists the props.
