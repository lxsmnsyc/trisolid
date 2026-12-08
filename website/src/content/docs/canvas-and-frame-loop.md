---
title: Canvas and the frame loop
description: Configure the canvas, animate with useTime, and render only on demand.
type: guide
requires: [first-scene.md]
---

`Canvas` owns the renderer, the scene, the default camera and the frame loop. This guide sets it up, animates a scene and stops it from rendering when nothing changes. Read [the first scene](first-scene.md) first.

:::demo demand-mode
The canvas uses `frameloop="demand"`. Click the box and the counter goes up by one frame. Start the animation and it counts every frame until you stop it.
:::

## Set up the canvas

1. Give the parent element a size. `Canvas` fills it.
2. Set the camera with options, or pass a `Camera` instance:

   ```tsx
   import { Canvas } from 'trisolid';

   <Canvas camera={{ position: [0, 2, 5], fov: 50, lookAt: [0, 0, 0] }} dpr={[1, 2]} shadows />;
   ```

3. Turn on shadows with `shadows`, and set the renderer with `gl` when you need options:

   ```tsx
   import { Canvas } from 'trisolid';

   <Canvas gl={{ alpha: true, antialias: false }} />;
   ```

4. Run setup that needs the renderer in `onCreated`, which runs once with the canvas state:

   ```tsx
   import { Canvas } from 'trisolid';

   <Canvas onCreated={(state) => state.renderer.setClearColor('#101014')} />;
   ```

## Animate with useTime

1. Call `useTime()` in a component. It returns the canvas time in seconds as an accessor, updated once per rendered frame.
2. Read it in a prop. Only the props that read it update each frame:

   ```tsx
   import type { JSX } from '@solidjs/web';
   import { Group, useTime } from 'trisolid';

   function Spinner(props: { speed: number; children?: JSX.Element }) {
     const time = useTime();
     return <Group rotation={[0, time() * props.speed, 0]}>{props.children}</Group>;
   }
   ```

3. Pass `{ from: 'mount' }` for seconds since the component mounted, for an animation that starts at zero:

   ```tsx
   import type { JSX } from '@solidjs/web';
   import { Group, useTime } from 'trisolid';

   function PopIn(props: { children?: JSX.Element }) {
     const time = useTime({ from: 'mount' });
     return <Group scale={Math.min(time() * 2, 1)}>{props.children}</Group>;
   }
   ```

Every `useTime()` in a canvas reads the same timer, so separate components stay in sync. Read props in JSX, memos and effects, never in the component body. A body read does not update.

## Render only on demand

1. Set `frameloop="demand"`. The canvas then renders only after a change.
2. Change props as usual. A prop change calls `invalidate()` for you.
3. Call `invalidate()` yourself only after you change an object outside props:

   ```tsx
   import { Canvas, Mesh, BoxGeometry, MeshStandardMaterial, invalidate } from 'trisolid';
   import { Mesh as ThreeMesh } from 'three';

   function nudge(mesh: ThreeMesh) {
     mesh.position.x += 1;
     invalidate();
   }

   <Canvas frameloop="demand" onCreated={() => invalidate(2)}>
     <Mesh ref={nudge}>
       <BoxGeometry />
       <MeshStandardMaterial />
     </Mesh>
   </Canvas>;
   ```

4. Mount `useTime()` only where you animate. While any component that called `useTime()` is mounted, a `demand` canvas renders every frame. When the last one unmounts, the canvas goes back to waiting for `invalidate()`.

`frameloop="never"` renders only when you call `advance()` from `useThree()`.

## Run work every frame

`useFrame(callback, priority)` is an escape hatch for work that should not go through reactivity, such as updating thousands of vertices. The callback gets the canvas state and the frame delta in seconds, and it is removed when its component unmounts.

```tsx
import type { BufferGeometry } from 'three';
import { Points, useFrame } from 'trisolid';

function Rain(props: { geometry: BufferGeometry }) {
  useFrame((_state, delta) => {
    const position = props.geometry.getAttribute('position');
    for (let index = 0; index < position.count; index++) {
      position.setY(index, position.getY(index) - delta);
    }
    position.needsUpdate = true;
  });
  return <Points geometry={props.geometry} />;
}
```

Each frame runs in this order:

1. The timer updates.
2. `useTime` accessors update.
3. `useFrame` callbacks run, in ascending `priority`.
4. The canvas renders, unless a callback has a priority above 0. A callback above 0 takes over rendering, so it can render the frame itself.

## Read the canvas state

`useThree()` returns the state of the nearest `Canvas`. Each field is reactive on its own, so an effect that reads `size.width` reruns only when the width changes.

```tsx
import { createEffect } from 'solid-js';
import { useThree } from 'trisolid';

function CanvasWidth() {
  const three = useThree();
  createEffect(
    () => three.size.width,
    (width) => console.log('canvas width', width),
  );
  return null;
}
```

`useThree`, `useTime` and `useFrame` throw `trisolid: <name> must be used inside <Canvas>` outside a `Canvas`.

## Related

- [Canvas, hooks and types](api-core.md) lists every prop and field.
- [Test a demand canvas](testing.md) with `framePending()`.
- [How trisolid works](how-it-works.md) explains why a prop change touches one property.
