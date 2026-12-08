---
title: Testing
description: 'The trisolid/testing exports: renderCanvas, the view, pointer helpers and the fake renderer.'
type: reference
---

Everything here is exported from `trisolid/testing`.

## `renderCanvas`

```ts nocheck
function renderCanvas(scene: () => JSX.Element, options?: RenderCanvasOptions): CanvasView;

interface RenderCanvasOptions extends Omit<CanvasProps, 'children' | 'gl'> {
  width?: number;
  height?: number;
}
```

Mounts a `Canvas` with a fake renderer at a fixed size. `width` and `height` default to 800 and 600.

## `CanvasView`

```ts nocheck
interface CanvasView {
  readonly state: ThreeState;
  readonly scene: Scene;
  readonly camera: Camera;
  readonly renderer: FakeRenderer;
  readonly container: HTMLElement;
  advance(frames?: number, delta?: number): void;
  framePending(): boolean;
  resize(width: number, height: number): void;
  unmount(): void;
}
```

- `advance` defaults to 1 frame of 1/60 s and always draws.
- `framePending()` tells whether the real loop would draw on its next tick. Use it to test `frameloop="demand"`.

## `firePointer` and `click`

```ts nocheck
type PointerTarget = Vector3Like | { ndc: [x: number, y: number] };
type PointerEventType =
  | 'pointerdown'
  | 'pointerup'
  | 'pointermove'
  | 'pointerleave'
  | 'click'
  | 'dblclick'
  | 'contextmenu'
  | 'wheel';

function firePointer(view: CanvasView, type: PointerEventType, at: PointerTarget): void;
function click(view: CanvasView, at: PointerTarget): void;
```

Send an event at a world point or at normalized device coordinates in `[-1, 1]`. They go through the real event code.

```tsx
import { Mesh } from 'trisolid';
import { click, firePointer, renderCanvas } from 'trisolid/testing';

const view = renderCanvas(() => <Mesh onClick={() => console.log('clicked')} />);
firePointer(view, 'pointermove', [0, 0, 0]);
click(view, { ndc: [0, 0] });
```

## `cleanup`

```ts nocheck
function cleanup(): void;
```

Unmounts every view. Call it after each test.

## `createFakeRenderer`

```ts nocheck
function createFakeRenderer(): FakeRenderer;
```

A `WebGLRenderer` look-alike with a `renderCount`. Pass it as `<Canvas gl={() => renderer}>`.

## Related

- [Testing](testing.md) is the guide.
