---
title: How trisolid works
description: Why a trisolid scene needs no renderer, and what each prop and child does at runtime.
type: concept
requires: [first-scene.md]
---

trisolid has no custom renderer. A scene is plain Solid components that return Three.js objects, the way Solid's DOM layer returns elements. This page gives the model that lets you predict what your code does. Read [the first scene](first-scene.md) first.

## Components return objects

`<Mesh>` returns a `THREE.Mesh`, as `<div>` returns an `HTMLDivElement`. The component runs once. Nothing about the scene is rebuilt when a signal changes.

```tsx
import { BoxGeometry, Mesh, MeshStandardMaterial } from 'trisolid';

const mesh = (
  <Mesh position={[0, 1, 0]}>
    <BoxGeometry />
    <MeshStandardMaterial color="orange" />
  </Mesh>
);
```

## Each prop is its own effect

Every prop has its own render effect. The effect reads `props.x`, sets the value on the object and calls `invalidate()`. So a signal read in one prop reruns that one effect.

```tsx
import { createSignal } from 'solid-js';
import { BoxGeometry, Mesh, MeshStandardMaterial } from 'trisolid';

const [hovered, setHovered] = createSignal(false);

<Mesh onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}>
  <BoxGeometry />
  <MeshStandardMaterial color={hovered() ? 'hotpink' : 'orange'} />
</Mesh>;
```

When `hovered` changes, one effect sets `material.color`. The mesh, the geometry and the component functions do not run again.

Animation works the same way. `rotation={[0, time(), 0]}` reads `useTime()`, so one effect runs per frame, for that prop only.

Read props only in JSX, memos and effects, never in a component body. A body read does not update. In the dev build, a body read of a pending async value throws `PENDING_ASYNC_UNTRACKED_READ`.

## Parents sync their children

`Canvas` and every object component resolve their `children` and keep the result in sync with the parent:

- Objects that appear are added.
- Objects that go are removed.
- The rest stay in place.
- A reorder moves objects, as `insert` moves DOM nodes.

Geometries and materials attach to their parent's `geometry` and `material` instead. Other objects use `attach`.

## Control flow works unchanged

`<Show>`, `<For>`, `<Loading>` and `<Errored>` pass on the objects their children return, and the parent attaches them like any others. A `<Loading>` fallback is added to the scene and swapped for the content when it is ready.

## Frames and invalidation

The canvas runs one loop. Each frame updates the timer, then `useTime` accessors, then `useFrame` callbacks, then renders. With `frameloop="demand"`, a prop change calls `invalidate()` and asks for a frame. A mounted `useTime()` keeps a `demand` canvas rendering every frame, and it stops when the last one unmounts.

## Limits of the model

- The tree is client-only. There is no server rendering of a canvas.
- Objects you create yourself need `Primitive` to join the tree.
- A property changed outside a prop needs a manual `invalidate()` in `demand` mode.

## Related

- [Primitives and props](primitives-and-props.md) covers props, `args` and `attach`.
- [Canvas and the frame loop](canvas-and-frame-loop.md) covers the loop.
- [Comparison](comparison.md) sets this model beside React Three Fiber and solid-three.
