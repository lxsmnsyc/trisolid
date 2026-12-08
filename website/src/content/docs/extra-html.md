---
title: HTML overlays
description: Pin DOM content to a point in the scene with Html.
type: guide
requires: [primitives-and-props.md]
---

`<Html>` from `trisolid/extras/html` pins DOM content to a point in the scene. It returns an anchor object that attaches like any child, and its children render in an overlay next to the canvas. Each frame it projects the anchor to screen space and writes the overlay's transform.

:::demo html-label
The label follows the sphere as the box orbits, and hides behind the larger sphere because `occlude` is on.
:::

## Add a label

1. Put `Html` inside the object it follows. It takes the `Object3D` props, such as `position`.
2. Put DOM children inside it. Style the overlay with `class` and `style`:

   ```tsx
   import { Mesh, SphereGeometry } from 'trisolid';
   import { Html } from 'trisolid/extras/html';

   <Mesh position={[0, 2, 0]}>
     <SphereGeometry />
     <Html center distanceFactor={10} occlude zIndexRange={[100, 0]}>
       <p>Label</p>
     </Html>
   </Mesh>;
   ```

## Options

- **`center`**: centers the content on the point.
- **`distanceFactor`**: scales the content with distance.
- **`occlude`**: hides the content when another object is between the camera and the anchor.
- **`zIndexRange`**: `[near, far]` z-index values, mapped by depth. With `[100, 0]` a nearer label sits above a farther one.

## Limits

- `occlude` costs one raycast against the whole scene per label for each rendered frame. Invisible meshes still occlude. The anchor and its ancestors do not.
- The overlay is clipped to the canvas. Content is screen-space only, with no CSS 3D transform.
- `visibility`, `transform` and `z-index` in `style` are overwritten.
- With `frameloop="demand"`, the overlay moves only on rendered frames.

## Related

- [Extras reference](api-extras.md) lists the props.
- [Primitives and props](primitives-and-props.md) covers `Object3D` props.
