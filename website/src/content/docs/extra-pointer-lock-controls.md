---
title: Pointer lock controls
description: Lock the pointer for first-person cameras with PointerLockControls.
type: guide
requires: [canvas-and-frame-loop.md]
---

`<PointerLockControls>` from `trisolid/extras/pointer-lock-controls` locks the pointer when the user clicks an element, for first-person cameras. The component renders nothing.

## Add controls

1. Add an element the user clicks to start, such as `<button id="start">`.
2. Put `PointerLockControls` inside `Canvas`, with `selector` set to that element. The default is the canvas.
3. React to `onLock`, `onUnlock` and `onChange`:

   ```tsx
   import { Canvas } from 'trisolid';
   import { PointerLockControls } from 'trisolid/extras/pointer-lock-controls';

   <Canvas>
     <PointerLockControls
       selector="#start"
       onLock={() => console.log('locked')}
       onUnlock={() => console.log('unlocked')}
     />
   </Canvas>;
   ```

`ref` gives the instance. `usePointerLockControls(props)` returns an accessor of the instance.

## Limits

- It adds no movement. Move the camera yourself, for example in `useFrame`.
- A `selector` that is invalid or matches nothing locks nothing, and warns in the dev build.

## Related

- [Canvas and the frame loop](canvas-and-frame-loop.md) covers `useFrame`.
- [Extras reference](api-extras.md) lists the signatures.
