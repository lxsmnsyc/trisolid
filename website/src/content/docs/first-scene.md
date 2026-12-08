---
title: First scene
description: Render a spinning box that reacts to the pointer, in one component.
type: tutorial
requires: [install.md]
---

This scene shows a box that spins and turns pink under the pointer. [Install](install.md) trisolid first.

:::demo first-scene
The scene above is the code in the Code tab. Move the pointer over the box.
:::

## Before you start

You need a Solid 2.0 app with trisolid installed, and an element with a size to hold the canvas.

## Write the scene

`Canvas` is the only component that renders DOM. It holds a `<canvas>` in a `<div>` that fills its parent, so give the parent a size. Everything inside `Canvas` is a 3D component.

```tsx
import { render } from '@solidjs/web';
import { createSignal } from 'solid-js';
import {
  AmbientLight,
  BoxGeometry,
  Canvas,
  DirectionalLight,
  Mesh,
  MeshStandardMaterial,
  useTime,
} from 'trisolid';

function SpinningBox() {
  const time = useTime();
  const [hovered, setHovered] = createSignal(false);
  return (
    <Mesh
      rotation={[0, time(), 0]}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
    >
      <BoxGeometry args={[1, 1, 1]} />
      <MeshStandardMaterial color={hovered() ? 'hotpink' : 'orange'} />
    </Mesh>
  );
}

render(
  () => (
    <Canvas camera={{ position: [0, 2, 5], fov: 50, lookAt: [0, 0, 0] }}>
      <AmbientLight intensity={0.3} />
      <DirectionalLight position={[5, 5, 5]} />
      <SpinningBox />
    </Canvas>
  ),
  document.getElementById('app')!,
);
```

## What each part does

1. `Canvas` creates the renderer, the scene, a default `PerspectiveCamera`, resize handling and the frame loop.
2. `<Mesh>` returns a `THREE.Mesh`. Its `BoxGeometry` and `MeshStandardMaterial` children attach to its `geometry` and `material`.
3. `rotation={[0, time(), 0]}` is one binding. `time()` updates once per frame, and only this prop runs again.
4. `color={hovered() ? 'hotpink' : 'orange'}` is another binding. A hover changes the color and nothing else.

Give the parent element a height, for example `#app { height: 100vh }`. A canvas in a parent with no height has no size.

## Next steps

- [Canvas and the frame loop](canvas-and-frame-loop.md) covers `frameloop`, `useTime` and `useFrame`.
- [Primitives and props](primitives-and-props.md) covers how a prop reaches the object.
- [How trisolid works](how-it-works.md) explains why the scene needs no renderer.
