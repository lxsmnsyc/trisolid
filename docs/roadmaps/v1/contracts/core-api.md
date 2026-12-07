---
name: core-api
version: 3
status: frozen
audience: public
approved: 2026-12-07
defined_by: core-contract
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
    const group = useObject3D(() => new Group(), props);
    useFrame((_state, delta) => {
      group.rotation.y += delta * props.speed;
    });
    return <ParentContext value={group}>{props.children}</ParentContext>;
  }

  function Info() {
    const three = useThree();
    createEffect(
      () => three.size.width,
      (width) => console.log('canvas width', width),
    );
    return null;
  }
  ```

- **Follows**: React Three Fiber's `Canvas`, `useThree`, `useFrame`, `invalidate` and `frameloop`. Differs: no reconciler. The tree comes from `ParentContext`, not from JSX return values, and `useThree()` returns a reactive object, not a selector hook.
- **Why each part**:
  - `Canvas`: the only DOM. Owns the renderer, scene, default camera, resize handling and the loop.
  - `Canvas.camera`: options for the default `PerspectiveCamera`, or a camera instance.
  - `Canvas.gl`: renderer options, or a factory. The factory is how tests pass a fake renderer, and how users configure a renderer we do not wrap.
  - `Canvas.frameloop`: `always` for games, `demand` so static scenes do not burn battery, `never` for manual control.
  - `Canvas.dpr`: pixel ratio, clamped to a range (`[1, 2]` by default) to cap fill cost on high DPI screens.
  - `Canvas.shadows`: turns on `renderer.shadowMap`. Common enough that a prop beats a factory.
  - `Canvas.scene`: pass an existing `Scene`, for example one loaded from a file.
  - `Canvas.onCreated`: runs once with the state, for setup that needs the renderer.
  - `Canvas.onPointerMissed`: see events-api. Declared here because `CanvasProps` lives here.
  - `Canvas.class`, `Canvas.style`: size and place the wrapper div, which fills its parent.
  - `ThreeState.timer`: elapsed time for animations driven by `useFrame`. `THREE.Timer`, since `Clock` is deprecated.
  - `ThreeState.dpr`: the pixel ratio in use after clamping, for render targets sized to the canvas.
  - `ThreeState.advance`: renders one frame on demand, for `frameloop="never"` and for tests.
  - `useThree()`: reads renderer, scene, camera, size and the loop controls anywhere under `Canvas`.
  - `useFrame(callback, priority)`: per-frame work that mutates objects directly, outside reactivity. `priority` orders callbacks. A callback with priority above 0 takes over rendering, so effect composers can render the frame themselves.
  - `invalidate(frames)`: requests a frame in `demand` mode. Prop effects call it automatically.
  - `ParentContext`: the `Object3D` new children attach to. Exported so custom components can provide it.
  - `useParent()`: reads it with an error that names trisolid instead of Solid's `ContextNotFoundError`.
  - `applyProp`: the setter every component uses, exported so custom hooks set values the same way.
  - `useObject3D(create, props)`: creates an object once, adds it to the parent, applies the reactive common props, forwards `ref`, removes it on cleanup.
  - `Object3DProps`: the common props every object component accepts.
- **Left out**:
  - `setCamera` on the state. Cameras become default through `<PerspectiveCamera makeDefault>` (primitives-api), which uses an internal setter.
  - Selectors in `useThree`. Solid tracks property reads, so selectors add nothing.
  - `flat`, `linear`, `legacy` color management switches. Pass them through `gl` or `onCreated`.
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
export const ParentContext: Context<Object3D>; // no default: reading it outside a provider throws
export function useParent(): Object3D; // throws outside a Canvas
export function useObject3D<T extends Object3D>(create: () => T, props: Object3DProps<T>): T;
/**
 * Sets one property the way props are set. A dash in `key` walks nested objects (`shadow-mapSize`).
 * Target property has `.set()` and value is an array: `.set(...value)`.
 * Target property has `.set()` and value is a number: `.setScalar(value)` when it exists, else `.set(value)`.
 * Target property has `.copy()` and value is an instance of the same class: `.copy(value)`.
 * Target property has `.set()` and value is anything else (`color="orange"`): `.set(value)`.
 * Otherwise: assignment.
 */
export function applyProp(target: object, key: string, value: unknown): void;
```

## Internal interface

Not exported from `src/index.ts`. Nodes use these through their module paths.

```ts
// src/core/context.ts
export const ThreeContext: Context<ThreeState>;
/** Sets the camera the canvas renders with. Returns a function that restores the previous one. */
export interface ThreeInternals { setDefaultCamera(camera: Camera): () => void }
export const ThreeInternalsContext: Context<ThreeInternals>;
/** Size and frame-step hooks for `trisolid/testing`. When provided, `Canvas` uses this size instead of a `ResizeObserver` and pauses its `requestAnimationFrame` loop. */
export interface CanvasTestHooks { size: Size; onReady(step: (delta: number) => void): void }
export const CanvasTestContext: Context<CanvasTestHooks | null>; // default null

// src/events/connect.ts (implemented by `events`, called by `Canvas`)
export function connectEvents(state: ThreeState, props: Pick<CanvasProps, 'onPointerMissed'>): () => void; // returns disconnect
```

## Behavior

- `Canvas` renders a `<div>` (fills its parent, `position: relative`) holding the `<canvas>`. Size comes from a `ResizeObserver` on the div.
- `Canvas` evaluates its children inside `ThreeContext` and `ParentContext = scene`. It reads the result with `children()` in a `createRenderEffect` compute and drops the value, never inserting it. A result left unread would create nothing. A child that resolves to a DOM node gets a dev warning.
- `useThree`, `useFrame`, `useParent` and `useObject3D` throw `trisolid: <name> must be used inside <Canvas>` outside a `Canvas`.
- `useFrame` callbacks are removed when their owner is disposed. They run in ascending priority order, then the canvas renders, unless any registered callback has priority above 0.
- `useObject3D`: `create` runs once, untracked. One `createRenderEffect` per object:
  - Compute: reads every common prop. A pending value there makes the nearest `<Loading>` show its fallback and holds the apply.
  - Apply: sets only the props whose value changed since the last run, with `applyProp`, then calls `invalidate()`. On its first run it also adds the object to the parent.
  - The object is removed from the parent in an `onCleanup` on the owner, not in a cleanup returned from the apply, so a prop change never detaches it. Child cleanups run before the parent's.
  - With nothing pending, the first apply runs synchronously at creation, so the object is configured before any frame. Under a pending boundary the object stays out of the scene until every prop it reads has landed, and it appears in the same update as its siblings.
  - A prop that becomes `undefined` is left at its last value.
- Hooks and components never read a prop in their body, `create` included. Props are read only in a memo or effect compute. In the dev build, a body read of a pending value throws `PENDING_ASYNC_UNTRACKED_READ`, and without `<Errored>` it halts reactivity. In the production build it suspends silently. The rule keeps both builds the same.
- 3D components return `null`. Custom components provide their object with `<ParentContext value={object}>`.
- `Canvas` disposes the renderer and the default camera's resources on unmount. It does not dispose a renderer from a `gl` factory, a `scene` prop or a camera instance.
- `frameloop="demand"`: renders only after `invalidate`. `"never"`: renders only on `advance`.

## Stub

`core-contract` writes the implementing modules (see the layout in the `core-contract` brief) with these signatures. Bodies throw `new Error('trisolid: not implemented: <name>')` when called. `test/helpers/fake-renderer.ts` exports `createFakeRenderer()`, a `WebGLRenderer` look-alike that counts `render` calls and records `setSize` and `setPixelRatio`.

## Contract tests

`packages/trisolid/test/contract/core.test.tsx`: tree attach and detach order, context errors outside `Canvas`, `useFrame` ordering and removal, demand-mode invalidation after a prop change, a prop change never detaching the object, and a pending prop inside `<Loading>` showing the fallback then revealing the configured object with its siblings in one update. Skipped (`it.todo`) until the implementing nodes land.

## Changes

- v1: initial.
- v2: object binding from the `spike-scene-tree` outcome: one render effect per object, attach once, no prop reads in a body, `Canvas` reads its children with `children()`. Needs approval again.
- v3: `ThreeState.timer: Timer` replaces `clock: Clock`; `applyProp` sets other values on `.set()` targets with `.set(value)`; `CanvasTestContext` defaults to `null`. Approved 2026-12-07.
