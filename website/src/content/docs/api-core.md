---
title: Canvas, hooks and types
description: The Canvas component, useThree, useTime, useFrame, invalidate and the core types, from the trisolid entry.
type: reference
---

Everything here is exported from `trisolid`. Entries are in the order of the entry file: `Canvas`, `invalidate`, `useFrame`, `useThree`, `useTime`, then types.

## `Canvas`

```ts nocheck
function Canvas(props: CanvasProps): JSX.Element;
```

Renders a `<div>` that fills its parent and holds the `<canvas>`. It creates the renderer, the scene, a default `PerspectiveCamera`, resize handling and the frame loop, and it syncs its children into the scene.

| Prop              | Type                                                                                          | Default    | What it does                                                                                             |
| ----------------- | --------------------------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------- |
| `camera`          | camera options (`fov`, `near`, `far`, `zoom`, `position`, `rotation`, `lookAt`) or a `Camera` |            | Sets up the default camera, or replaces it.                                                              |
| `gl`              | `WebGLRendererParameters` or `(canvas) => WebGLRenderer`                                      |            | Renderer options, or a factory for a renderer you configure yourself.                                    |
| `frameloop`       | `'always'`, `'demand'` or `'never'`                                                           | `'always'` | `always` renders every frame. `demand` renders only after a change. `never` renders only on `advance()`. |
| `dpr`             | `number` or `[min, max]`                                                                      | `[1, 2]`   | Pixel ratio, clamped to the range.                                                                       |
| `shadows`         | `boolean`                                                                                     |            | Turns on `renderer.shadowMap`.                                                                           |
| `scene`           | `Scene`                                                                                       |            | Uses an existing scene instead of a new one.                                                             |
| `onCreated`       | `(state: ThreeState) => void`                                                                 |            | Runs once with the canvas state, for setup that needs the renderer.                                      |
| `onPointerMissed` | `(event: MouseEvent) => void`                                                                 |            | Runs on a click that hit no object with handlers.                                                        |
| `class`, `style`  | `string`, `JSX.CSSProperties` or `string`                                                     |            | Size and place the wrapper `<div>`.                                                                      |

On unmount, `Canvas` disposes its renderer and its default camera's resources. It does not dispose a renderer from a `gl` factory, a `scene` prop or a camera instance.

```tsx
import { Canvas } from 'trisolid';

<Canvas camera={{ position: [0, 2, 5], fov: 50 }} frameloop="demand" shadows />;
```

See [Canvas and the frame loop](canvas-and-frame-loop.md).

## `invalidate`

```ts nocheck
function invalidate(frames?: number): void;
```

Requests frames on every mounted canvas in `demand` mode. Prop changes call it for you. Call it after you change an object outside props.

## `useFrame`

```ts nocheck
function useFrame(callback: FrameCallback, priority?: number): void;
```

Runs `callback(state, delta, frame?)` every frame, outside reactivity. `delta` is in seconds. The callback is removed when its owner is disposed. Callbacks run in ascending `priority`, and a callback with a priority above 0 takes over rendering.

Throws `trisolid: useFrame must be used inside <Canvas>` outside a `Canvas`.

## `useThree`

```ts nocheck
function useThree(): ThreeState;
```

Returns the state of the nearest `Canvas`. Each field is reactive on its own.

| Field        | Type                                | Holds                                                |
| ------------ | ----------------------------------- | ---------------------------------------------------- |
| `canvas`     | `HTMLCanvasElement`                 | The canvas element.                                  |
| `renderer`   | `WebGLRenderer`                     | The renderer.                                        |
| `scene`      | `Scene`                             | The scene.                                           |
| `camera`     | `Camera`                            | The camera the canvas renders with.                  |
| `size`       | `{ width, height }`                 | The canvas size.                                     |
| `dpr`        | `number`                            | The clamped pixel ratio.                             |
| `timer`      | `Timer`                             | The frame timer.                                     |
| `frameloop`  | `'always'`, `'demand'` or `'never'` | The current frame loop mode.                         |
| `invalidate` | `(frames?: number) => void`         | Requests frames on this canvas in `demand` mode.     |
| `advance`    | `(timestamp?: number) => void`      | Renders one frame now, whatever the frame loop mode. |

Throws `trisolid: useThree must be used inside <Canvas>` outside a `Canvas`.

## `useTime`

```ts nocheck
function useTime(options?: UseTimeOptions): Accessor<number>;

interface UseTimeOptions {
  from?: 'canvas' | 'mount';
}
```

Returns elapsed seconds as an accessor, updated once per rendered frame. `from: 'canvas'` (default) counts from when the canvas started, and every call shares one timer. `from: 'mount'` counts from when the calling component mounted. While any component that called `useTime()` is mounted, a `demand` canvas renders every frame.

Throws `trisolid: useTime must be used inside <Canvas>` outside a `Canvas`.

```tsx
import { Mesh, useTime } from 'trisolid';

function Spinning() {
  const time = useTime();
  return <Mesh rotation={[0, time(), 0]} />;
}
```

## Types

```ts nocheck
type Vector3Tuple = [x: number, y: number, z: number];
type EulerTuple = [x: number, y: number, z: number, order?: Euler['order']];
type Vector3Like = Vector3 | Vector3Tuple;
type EulerLike = Euler | EulerTuple;
/** A number sets all three axes. */
type ScaleLike = Vector3Like | number;
type Frameloop = 'always' | 'demand' | 'never';
interface Size {
  width: number;
  height: number;
}
type FrameCallback = (state: ThreeState, delta: number, frame?: XRFrame) => void;
```

`CanvasProps`, `ThreeState` and `Object3DProps<T>` are the prop and state shapes above. `Object3DProps` holds the props every object component takes: `position`, `rotation`, `quaternion`, `scale`, `visible`, `name`, `renderOrder`, `castShadow`, `receiveShadow`, `frustumCulled`, `userData`, `ref`, `children` and the event props.

## Related

- [Canvas and the frame loop](canvas-and-frame-loop.md) is the guide that uses these.
- [Components reference](api-components.md) lists the object components.
