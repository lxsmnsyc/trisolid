---
title: Bounds
description: Move the camera so its children fill the view with Bounds.
type: guide
requires: [extra-center.md]
---

`<Bounds>` from `trisolid/extras/bounds` returns a `Group`. On mount it moves the default camera so its children fill the view, with `margin` as the room around them (default `1.2`).

:::demo bounds
Click "Add" to put another sphere farther out, then "Fit" to move the camera so every sphere is in view.
:::

## Fit the camera

1. Wrap the content in `Bounds`.
2. Set `margin`, `clip` and `observe` as needed.
3. Call `useBounds()` in a child to refit later:

   ```tsx
   import { BoxGeometry, Mesh, MeshStandardMaterial, SphereGeometry } from 'trisolid';
   import { Bounds, useBounds } from 'trisolid/extras/bounds';
   import { Center } from 'trisolid/extras/center';

   function FitOnDoubleClick() {
     const bounds = useBounds();
     return (
       <Mesh onDoubleClick={() => bounds.fit()}>
         <SphereGeometry />
         <MeshStandardMaterial />
       </Mesh>
     );
   }

   <Bounds margin={1.2} clip observe>
     <Center>
       <Mesh>
         <BoxGeometry />
         <MeshStandardMaterial />
       </Mesh>
     </Center>
     <FitOnDoubleClick />
   </Bounds>;
   ```

## Options

- **`fit`**: fits on mount. Default on.
- **`observe`**: fits again when the canvas resizes.
- **`clip`**: sets the camera's `near` and `far` to the box.
- **`controls`**: an `OrbitControls` instance. Its target moves to the box center.
- **`useBounds()`**: inside `Bounds`, returns `{ refresh(object?), fit() }`. `refresh` stores a new box, and `fit` moves the camera to it.

## Limits

- It fits the bounding sphere of the box, not its axis-aligned extent, so a cube looks smaller than with a tight fit. The fit is the same from any direction.
- The move is instant. There is no animation.
- A change of children refreshes the box only. The camera moves again on mount, on a change of `margin`, `clip`, `controls` or the camera, on a resize with `observe`, and on `fit()`.
- `refresh(object)` returns nothing, so call `refresh(object)` and then `fit()`.
- When the last `Bounds` on a camera unmounts, the camera goes back to its pose from before the first fit.
- `useBounds()` throws outside `<Bounds>`.

## Related

- [Center](extra-center.md) centers content on the origin.
- [Orbit controls](extra-orbit-controls.md) pairs with `controls`.
- [Extras reference](api-extras.md) lists the props.
