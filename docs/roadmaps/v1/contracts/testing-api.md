---
name: testing-api
version: 3
status: frozen
audience: public
approved: 2026-12-07
defined_by: core-contract
---

# Contract: testing-api

## Purpose

The `trisolid/testing` subpath: run trisolid scenes in jsdom (vitest, jest) with no WebGL, step frames by hand, and send pointer events at points in the scene. Used by trisolid's own tests and by users testing their components. Implemented by `testing`.

## Design

- **Usage**:

  ```tsx
  import { cleanup, click, renderCanvas } from 'trisolid/testing';

  afterEach(cleanup);

  it('spins and toggles on click', () => {
    const view = renderCanvas(
      () => (
        <Spinner speed={1}>
          <Box />
        </Spinner>
      ),
      {
        width: 800,
        height: 600,
        camera: { position: [0, 0, 5] },
      },
    );

    view.advance(10, 1 / 60); // ten frames of 1/60 s
    expect(view.scene.getObjectByName('box')!.rotation.y).toBeCloseTo(10 / 60);

    click(view, [0, 0, 0]); // pointer at the world origin
    expect(view.renderer.renderCount).toBe(10); // firePointer and click draw no frame
  });
  ```

- **Follows**: `@solidjs/testing-library`'s `render` and `cleanup` shape, and R3F's `@react-three/test-renderer` (`advanceFrames`, `fireEvent`). Differs: it mounts the real `Canvas` with a fake renderer instead of a separate test renderer, so tests run the same code users ship.
- **Why each part**:
  - `renderCanvas(scene, options)`: mounts `<Canvas gl={fakeRenderer}>` into a detached container with a fixed size. jsdom has no layout and no `ResizeObserver`, so the size must come from the test.
  - `options.width`, `options.height`: the canvas size, which sets camera aspect and pointer projection. Default 800 by 600.
  - `options` rest: any `CanvasProps` except `children` and `gl`, so tests cover `frameloop`, `camera`, `dpr` and `onPointerMissed`.
  - `view.state` and the shortcuts `view.scene`, `view.camera`: what assertions read.
  - `view.renderer`: the fake renderer, whose `renderCount` shows how many frames were drawn. `advance` always draws a frame, whatever `frameloop` is, so `renderCount` counts `advance` steps; it does not show whether a `demand` canvas scheduled a frame.
  - `view.advance(frames, delta)`: runs the frame loop by hand with a fixed delta, so animation tests are exact.
  - `view.framePending()`: whether the real loop would draw on its next tick. Always `true` for `frameloop="always"`, always `false` for `"never"`. For `"demand"` it is `true` while a frame is requested (by `invalidate()`, a bound prop change, or a mounted `useTime()`) and not yet drawn. `advance` uses up one pending frame per step. Use it to test demand scheduling, which `renderCount` cannot show.
  - `view.resize(width, height)`: tests resize handling and camera aspect.
  - `view.unmount()` and `cleanup()`: unmount one view, or every view, after each test.
  - `firePointer(view, type, at)`: dispatches a DOM pointer or mouse event on the canvas, at a world point (projected through the camera) or at normalized device coordinates. It goes through the real event code.
  - `click(view, at)`: `pointerdown`, `pointerup` and `click` at one point, the common case.
  - `createFakeRenderer()`: the renderer alone, for tests that build their own `Canvas`.
- **Left out**:
  - Pixel output or snapshots. There is no GL context, so there are no pixels. Use the browser for those.
  - A `screen` or query API. Objects are found with three's own `getObjectByName`.
  - Fake timers. `advance` drives the loop. The `requestAnimationFrame` loop is paused while a view is mounted by `renderCanvas`.

## Interface

```ts
// src/testing/index.ts
import type { JSX } from '@solidjs/web';
import type { Camera, Scene, WebGLRenderer } from 'three';
import type { CanvasProps, ThreeState, Vector3Like } from '../core/types';

export interface FakeRenderer extends WebGLRenderer {
  readonly renderCount: number;
}
export function createFakeRenderer(): FakeRenderer;

export interface RenderCanvasOptions extends Omit<CanvasProps, 'children' | 'gl'> {
  width?: number;
  height?: number;
}

export interface CanvasView {
  readonly state: ThreeState;
  readonly scene: Scene;
  readonly camera: Camera;
  readonly renderer: FakeRenderer;
  readonly container: HTMLElement;
  advance(frames?: number, delta?: number): void; // defaults: 1 frame, 1/60 s
  framePending(): boolean;
  resize(width: number, height: number): void;
  unmount(): void;
}

export function renderCanvas(scene: () => JSX.Element, options?: RenderCanvasOptions): CanvasView;
export function cleanup(): void;

/** A world point, or normalized device coordinates in [-1, 1]. */
export type PointerTarget = Vector3Like | { ndc: [x: number, y: number] };
export type PointerEventType =
  | 'pointerdown'
  | 'pointerup'
  | 'pointermove'
  | 'pointerleave'
  | 'click'
  | 'dblclick'
  | 'contextmenu'
  | 'wheel';

export function firePointer(view: CanvasView, type: PointerEventType, at: PointerTarget): void;
export function click(view: CanvasView, at: PointerTarget): void;
```

## Behavior

- `renderCanvas` gives the `Canvas` wrapper a fixed size through an internal size source in `core/context.ts`, not a global `ResizeObserver` stub, so it never leaks into other tests.
- `advance` calls the same frame step the real loop calls, with the given delta, and `state.timer` advances by the same total.
- `firePointer` sets `clientX` and `clientY` from the projected point and the fixed canvas rect, and dispatches on the `<canvas>`, so `connectEvents` handles it as in a browser.
- Works only in a DOM environment (jsdom, happy-dom). It imports no test framework.

## Stub

`core-contract` writes `src/testing/*.ts` with these signatures and throwing bodies, and the internal size source in `core/context.ts`.

## Contract tests

`packages/trisolid/test/contract/testing.test.tsx`: mount and unmount, `advance` with a `useFrame` callback, `renderCount` in demand mode, `resize` and camera aspect, `click` on a mesh at the origin reaching its `onClick`, `cleanup` unmounting every view.

## Changes

- v1: initial.
- v2: usage example counts 10 renders; `advance` always draws, so `renderCount` does not test demand scheduling. Fixes from the testing review, 2026-12-08.
- v3: `view.framePending()` for demand-mode scheduling. Approved 2026-12-08.
