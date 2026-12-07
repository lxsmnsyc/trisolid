---
name: core-api
version: 7
status: frozen
audience: public
approved: 2026-12-08
defined_by: contract-v4
---

# Contract: core-api

## Purpose

The scene tree, the canvas, the frame loop and the hook every object component is built on. Used by `core-runtime`, `events`, `create-component`, `primitives-catalog` and `instances`.

## Design

- **Usage**:

  ```tsx
  <Canvas camera={{ position: [0, 2, 5], fov: 50 }} frameloop="demand">
    <Spinner speed={1}>
      <Mesh position={[0, 1, 0]}>
        <BoxGeometry args={[1, 1, 1]} />
        <MeshStandardMaterial color="orange" />
      </Mesh>
    </Spinner>
  </Canvas>;

  function Spinner(props: { speed: number; children?: JSX.Element }) {
    const time = useTime();
    return <Group rotation={[0, time() * props.speed, 0]}>{props.children}</Group>;
  }

  function Info() {
    const three = useThree();
    createEffect(
      () => three.size.width,
      (width) => console.log('canvas width', width),
    );
    return null;
  }

  // escape hatch for heavy imperative work
  function Particles(props: { geometry: BufferGeometry }) {
    useFrame((_state, delta) => {
      stepSimulation(props.geometry, delta);
    });
    return <Points geometry={props.geometry} />;
  }
  ```

- **Follows**: Solid's DOM layer, not React Three Fiber's reconciler. A component returns its three object the way a DOM component returns its element, and a parent keeps its children in sync with what its `children` resolve to, the way `insert` keeps DOM children in sync. Each prop is its own binding, like a DOM attribute. Feature names (`Canvas`, `useThree`, `useFrame`, `invalidate`, `frameloop`) come from R3F so they are familiar.
- **Why each part**:
  - `Canvas`: the only DOM. Owns the renderer, scene, default camera, resize handling and the loop, and syncs its resolved children into the scene.
  - `Canvas.camera`: options for the default `PerspectiveCamera`, or a camera instance.
  - `Canvas.gl`: renderer options, or a factory. The factory is how tests pass a fake renderer, and how users configure a renderer we do not wrap.
  - `Canvas.frameloop`: `always` for games, `demand` so static scenes do not burn battery, `never` for manual control.
  - `Canvas.dpr`: pixel ratio, clamped to a range (`[1, 2]` by default) to cap fill cost on high DPI screens.
  - `Canvas.shadows`: turns on `renderer.shadowMap`. Common enough that a prop beats a factory.
  - `Canvas.scene`: pass an existing `Scene`, for example one loaded from a file.
  - `Canvas.onCreated`: runs once with the state, for setup that needs the renderer.
  - `Canvas.onPointerMissed`: see events-api. Declared here because `CanvasProps` lives here.
  - `Canvas.class`, `Canvas.style`: size and place the wrapper div, which fills its parent.
  - `useThree()`: reads renderer, scene, camera, size and the loop controls anywhere under `Canvas`. Each field is reactive on its own.
  - `useTime()`: elapsed seconds as an accessor, updated once per rendered frame. Animation becomes a binding (`rotation={[0, time(), 0]}`), so only the props that read it update each frame. Canvas time by default, so separate components stay in sync.
  - `useTime({ from: 'mount' })`: seconds since the calling component mounted, for animations that should start at zero when they appear.
  - `useFrame(callback, priority)`: escape hatch for work that should not go through reactivity, such as stepping thousands of particles. `priority` orders callbacks. A callback with priority above 0 takes over rendering, so effect composers can render the frame themselves.
  - `invalidate(frames)`: requests a frame in `demand` mode. Prop bindings call it automatically.
  - `ThreeState.timer`, `dpr`, `advance`: the frame timer, the clamped pixel ratio, and a manual frame step for `frameloop="never"` and tests.
  - `Object3DProps`: the common props every object component accepts. Each is bound on its own.
- **Left out**:
  - `ParentContext`, `useParent`, `useObject3D` and `applyProp` from v3. Objects attach because they are returned, not through context. To give props and children to an object you created, use `<Primitive object={x}>` (primitives-api).
  - Dash paths (`shadow-mapSize`). Nested values are plain nested objects instead (primitives-api).
  - `setCamera` on the state. Cameras become default through `<PerspectiveCamera makeDefault>`.
  - Selectors in `useThree`. Solid tracks property reads, so selectors add nothing.
  - Color management switches. Pass them through `gl` or `onCreated`.
  - Pointer-event props here. They are in events-api, and `Object3DProps` extends `EventProps` from it.

## Interface

```ts
// src/core/types.ts
import type { JSX } from '@solidjs/web';
import type { Accessor } from 'solid-js';
import type {
  Camera,
  Timer,
  Euler,
  Object3D,
  OrthographicCamera,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Vector3,
  WebGLRenderer,
  WebGLRendererParameters,
} from 'three';
import type { EventProps } from '../events/types';

export type Vector3Tuple = [x: number, y: number, z: number];
export type EulerTuple = [x: number, y: number, z: number, order?: Euler['order']];
export type Vector3Like = Vector3 | Vector3Tuple;
export type EulerLike = Euler | EulerTuple;
/** A number sets all three axes. */
export type ScaleLike = Vector3Like | number;

export type Frameloop = 'always' | 'demand' | 'never';

export interface Size {
  width: number;
  height: number;
}

/** Fields are reactive: reading one in a tracking scope subscribes to it. */
export interface ThreeState {
  readonly canvas: HTMLCanvasElement;
  readonly renderer: WebGLRenderer;
  readonly scene: Scene;
  readonly camera: Camera;
  readonly size: Size;
  readonly dpr: number;
  readonly timer: Timer;
  readonly frameloop: Frameloop;
  invalidate(frames?: number): void;
  /** Renders one frame now, whatever the frameloop. */
  advance(timestamp?: number): void;
}

export type FrameCallback = (state: ThreeState, delta: number, frame?: XRFrame) => void;

export interface CanvasProps {
  children?: JSX.Element;
  camera?:
    | (Partial<Pick<PerspectiveCamera, 'fov' | 'near' | 'far' | 'zoom'>> & {
        position?: Vector3Like;
        rotation?: EulerLike;
        lookAt?: Vector3Like;
      })
    | Camera;
  gl?: WebGLRendererParameters | ((canvas: HTMLCanvasElement) => WebGLRenderer);
  frameloop?: Frameloop;
  dpr?: number | [min: number, max: number];
  shadows?: boolean;
  scene?: Scene;
  onCreated?: (state: ThreeState) => void;
  onPointerMissed?: (event: MouseEvent) => void;
  class?: string;
  style?: JSX.CSSProperties | string;
}

export interface Object3DProps<T extends Object3D> extends EventProps {
  position?: Vector3Like;
  rotation?: EulerLike;
  quaternion?: Quaternion;
  scale?: ScaleLike;
  visible?: boolean;
  name?: string;
  renderOrder?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
  frustumCulled?: boolean;
  userData?: Record<string, unknown>;
  ref?: T | ((value: T) => void);
  children?: JSX.Element;
}
```

```ts
// src/core/*.ts, exported from src/index.ts
export function Canvas(props: CanvasProps): JSX.Element;
export function useThree(): ThreeState;
export function useFrame(callback: FrameCallback, priority?: number): void;
export function invalidate(frames?: number): void; // invalidates every mounted Canvas
/** Elapsed seconds of the canvas timer, updated once per rendered frame. */
export interface UseTimeOptions {
  /** `canvas` (default): seconds since the canvas started. `mount`: seconds since the caller mounted. */
  from?: 'canvas' | 'mount';
}
export function useTime(options?: UseTimeOptions): Accessor<number>;
```

## Internal interface

Not exported from `src/index.ts`. Nodes use these through their module paths.

```ts
// src/core/context.ts
export const ThreeContext: Context<ThreeState>;
/** Sets the camera the canvas renders with. Returns a function that restores the previous one. */
export interface ThreeInternals { setDefaultCamera(camera: Camera): () => void }
export const ThreeInternalsContext: Context<ThreeInternals | null>; // null outside a Canvas
/** Size and frame-step hooks for `trisolid/testing`. When provided, `Canvas` uses this size instead of a `ResizeObserver` and pauses its `requestAnimationFrame` loop. */
export interface CanvasTestHooks { size: Size; onReady(step: (delta: number) => void): void }
export const CanvasTestContext: Context<CanvasTestHooks | null>; // default null

// src/events/connect.ts (implemented by `events`, called by `Canvas`)
export function connectEvents(state: ThreeState, props: Pick<CanvasProps, 'onPointerMissed'>): () => void; // returns disconnect
```

## Behavior

- `Canvas` renders a `<div>` (fills its parent, `position: relative`) holding the `<canvas>`. Size comes from a `ResizeObserver` on the div, or from `CanvasTestContext` in tests.
- Tree: every 3D component returns its three object. `JSX.Element` in Solid 2.0.5 accepts non-function objects, so no cast is needed. `Canvas` and every object component resolve their `children` with `children()` and keep the result in sync with a render effect: objects that appear are added, objects that go are removed, and the rest are left in place. `Object3D` results go into `object.children` in the resolved order, so a reorder moves them as `insert` moves DOM nodes. Other results (geometry, material, attribute) go into their attach slot (primitives-api). This is the same contract as `insert` for DOM nodes, so `<Show>`, `<For>`, `<Loading>` and `<Errored>` work unchanged: a fallback is returned and attached like any other object, and swapped out when the content is ready.
- Values that are not three objects (`null`, `undefined`, booleans) are skipped. A DOM node or string in a 3D tree gets a dev warning and is skipped.
- Props: each prop has its own `createRenderEffect`. Compute reads `props.x`. Apply sets the value on the object (rules below) and calls `invalidate()`. A pending value in a compute makes the nearest `<Loading>` pending, so the content (and the object) is withheld until it lands. With nothing pending, the first apply runs synchronously at creation, so a returned object is configured before its parent attaches it.
- Setting a value: an array on a target with `.set()` calls `.set(...value)`. A number on a `Color` calls `.set(value)` as hex. A number on any other target with `.setScalar()` calls `.setScalar(value)`. An instance of the target's class calls `.copy(value)` only when the target also has `.set()` (vectors, eulers, quaternions, colors, matrices); resources such as geometries and materials are assigned. Any other value on a target with `.set()` calls `.set(value)` (`color="orange"`). A plain object on a target that is an object (not settable) sets each key with these same rules, one level per key (`shadow={{ mapSize: [1024, 1024] }}`). Anything else is assigned. A prop that becomes `undefined` is left at its last value.
- Hooks and components never read a prop in their body. Props are read only in a memo or effect compute. In the dev build, a body read of a pending value throws `PENDING_ASYNC_UNTRACKED_READ`. In the production build it suspends silently. The rule keeps both builds the same.
- `useThree`, `useTime` and `useFrame` throw `trisolid: <name> must be used inside <Canvas>` outside a `Canvas`.
- Frame step: `timer.update()`, then the `useTime` signal is set and flushed, then `useFrame` callbacks run in ascending priority, then the canvas renders unless a registered callback has priority above 0. In `demand` mode, while at least one owner that called `useTime()` is mounted, the canvas renders every frame. When the last one is disposed, it goes back to rendering only after `invalidate`.
- `useFrame` callbacks are removed when their owner is disposed.
- `Canvas` disposes the renderer and the default camera's resources on unmount. It does not dispose a renderer from a `gl` factory, a `scene` prop or a camera instance.
- `frameloop="demand"`: renders only after `invalidate`. `"never"`: renders only on `advance`.

## Stub

`core-contract` writes the implementing modules (see the layout in the `core-contract` brief) with these signatures. Bodies throw `new Error('trisolid: not implemented: <name>')` when called. `test/helpers/fake-renderer.ts` exports `createFakeRenderer()`, a `WebGLRenderer` look-alike that counts `render` calls and records `setSize` and `setPixelRatio`.

## Contract tests

`packages/trisolid/test/contract/core.test.tsx`: returned-object sync under `Show`, `For` and keyed `For` (add, remove, keep), a `<Loading>` fallback swapped for content,, context errors outside `Canvas`, `useFrame` ordering and removal, demand-mode invalidation after a prop change, a prop change never detaching the object, and a pending prop inside `<Loading>` showing the fallback then revealing the configured object with its siblings in one update. Skipped (`it.todo`) until the implementing nodes land.

## Changes

- v1: initial.
- v2: object binding from the `spike-scene-tree` outcome: one render effect per object, attach once, no prop reads in a body, `Canvas` reads its children with `children()`. Needs approval again.
- v3: `ThreeState.timer: Timer` replaces `clock: Clock`; `applyProp` sets other values on `.set()` targets with `.set(value)`; `CanvasTestContext` defaults to `null`. Approved 2026-12-07.
- v4: Solid-native tree. Components return their objects and parents sync resolved children. One render effect per prop. `useTime` added, with `from: 'mount'`. `ParentContext`, `useParent`, `useObject3D`, `applyProp` and dash paths removed. Approved 2026-12-08.
- v5: a mounted `useTime()` keeps `demand` mode rendering every frame. Approved 2026-12-08.
- v6: `.copy()` only on value types with `.set()`; a number on a `Color` is a hex `.set()`. Approved 2026-12-08.
- v7 (internal only): `ThreeInternalsContext` defaults to `null`, so hooks detect a missing Canvas without catching errors.
