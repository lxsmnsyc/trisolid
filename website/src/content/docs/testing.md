---
title: Testing
description: Test scenes in jsdom or happy-dom with a fake renderer and no WebGL.
type: guide
requires: [first-scene.md]
---

`trisolid/testing` runs scenes in jsdom or happy-dom with a fake renderer, so tests need no WebGL. It imports no test framework, so it works with vitest, jest or another runner. Read [the first scene](first-scene.md) first.

## Write a test

1. Run the tests in a DOM environment (`jsdom` or `happy-dom`) with the Solid plugin, so the JSX compiles. With vitest, that is `environment: 'jsdom'` and `plugins: [solid()]`.
2. Call `cleanup` after each test.
3. Mount the scene with `renderCanvas`, step frames with `advance`, and send pointer events with `click`:

   ```tsx
   import { createSignal } from 'solid-js';
   import { afterEach, expect, it } from 'vitest';
   import { BoxGeometry, Mesh, MeshStandardMaterial, useTime } from 'trisolid';
   import { cleanup, click, renderCanvas } from 'trisolid/testing';

   function Box(props: { name: string }) {
     const time = useTime();
     const [active, setActive] = createSignal(false);
     return (
       <Mesh
         name={props.name}
         rotation={[time(), 0, 0]}
         scale={active() ? 1.5 : 1}
         onClick={() => setActive((value) => !value)}
       >
         <BoxGeometry args={[1, 1, 1]} />
         <MeshStandardMaterial />
       </Mesh>
     );
   }

   afterEach(cleanup);

   it('spins and grows on click', () => {
     const view = renderCanvas(() => <Box name="box" />, {
       camera: { position: [0, 0, 5] },
     });

     view.advance(60, 1 / 60); // 60 frames of 1/60 s
     const box = view.scene.getObjectByName('box')!;
     expect(box.rotation.x).toBeCloseTo(1);

     click(view, [0, 0, 0]); // pointer at the world origin
     expect(box.scale.x).toBe(1.5);
   });
   ```

## Test a demand canvas

`advance` always draws. To test `frameloop="demand"`, use `view.framePending()`. It tells whether the real loop would draw on its next tick:

```tsx
import { expect } from 'vitest';
import { Mesh, invalidate } from 'trisolid';
import { renderCanvas } from 'trisolid/testing';

const view = renderCanvas(() => <Mesh />, { frameloop: 'demand' });
view.advance(); // draws the first frame
expect(view.framePending()).toBe(false);

invalidate();
expect(view.framePending()).toBe(true);
```

## What the helpers do

- **`renderCanvas(scene, options)`** mounts a `Canvas` with a fake renderer at a fixed size. `options` takes `width` and `height` (default 800 by 600) and any `Canvas` prop except `children` and `gl`.
- **The view** has `state`, `scene`, `camera`, `renderer` (with a `renderCount`), `container`, `advance(frames, delta)`, `framePending()`, `resize(width, height)` and `unmount()`.
- **`firePointer(view, type, at)` and `click(view, at)`** send pointer events at a world point or at `{ ndc: [x, y] }`. They go through the real event code.
- **`cleanup()`** unmounts every view.
- **`createFakeRenderer()`** is the fake renderer alone, to pass as `<Canvas gl={() => renderer}>`.

## Limits

There are no pixels to compare. Test rendered output in a real browser.

## Related

- [Testing reference](api-testing.md) lists the signatures.
- [Canvas and the frame loop](canvas-and-frame-loop.md) explains `demand` mode.
- [Pointer events](pointer-events.md) for the events `click` sends.
