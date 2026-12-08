---
title: Orbit controls
description: Orbit, pan and zoom the default camera with OrbitControls.
type: guide
requires: [canvas-and-frame-loop.md]
---

`<OrbitControls>` from `trisolid/extras/orbit-controls` controls the default camera with the canvas element, and is rebuilt when the default camera changes. The component renders nothing. Read [the canvas and frame loop guide](canvas-and-frame-loop.md) first.

:::demo orbit-controls
Drag to orbit, scroll to zoom. The canvas uses `frameloop="demand"` and renders only while the camera moves.
:::

## Add controls

1. Import `OrbitControls`.
2. Put it inside `Canvas`.
3. Set any writable field of three's `OrbitControls` as a prop. Each is bound one at a time:

   ```tsx
   import { Canvas } from 'trisolid';
   import { OrbitControls } from 'trisolid/extras/orbit-controls';

   <Canvas>
     <OrbitControls enableDamping target={[0, 1, 0]} onChange={() => console.log('moved')} />
   </Canvas>;
   ```

`onChange`, `onStart` and `onEnd` take the event, and `ref` gives the instance. `useOrbitControls(props)` does the same and returns an accessor of the instance.

It calls `invalidate()` on every `change`, so it works with `frameloop="demand"`. It calls `update()` each frame only while `enableDamping` or `autoRotate` is on.

## Limits

- With `frameloop="demand"`, `autoRotate` renders every frame.
- If you move `controls.target` yourself, call `controls.update()` after. A `target` prop that changes later writes over your value.

## Related

- [Bounds](extra-bounds.md) fits the camera to the scene and can move the controls' target.
- [Extras reference](api-extras.md) lists the signatures.
