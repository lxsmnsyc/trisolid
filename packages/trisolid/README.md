# trisolid

Three.js components and hooks for Solid 2.0, built on Solid's own fine-grained reactivity.

> [!NOTE]
> trisolid is pre-release (0.x) and not yet published to npm. The API below is the planned 0.1 API and can change before the first release.

A trisolid component returns its Three.js object, the way a Solid DOM component returns its element. Each prop is its own binding, so a signal that changes updates one property on one object. Animation is a binding too: read `useTime()` in a prop.

```tsx
function SpinningBox() {
  const time = useTime();
  return (
    <Mesh rotation={[0, time(), 0]}>
      <BoxGeometry args={[1, 1, 1]} />
      <MeshStandardMaterial color="orange" />
    </Mesh>
  );
}
```

## Contents

- [Install](#install)
- [First scene](#first-scene)
- [How the tree works](#how-the-tree-works)
- [Props](#props)
- [Animation](#animation)
- [Reading the canvas state](#reading-the-canvas-state)
- [Pointer events](#pointer-events)
- [Loading assets](#loading-assets)
- [Any Three.js class](#any-threejs-class)
- [Instancing](#instancing)
- [Testing](#testing)
- [Coming from React Three Fiber](#coming-from-react-three-fiber)
- [Components](#components)
- [Hooks and functions](#hooks-and-functions)

## Install

trisolid needs Solid 2.0 and `three` 0.187 or later. It is client-only and renders with `WebGLRenderer`.

```sh
npm install trisolid three solid-js @solidjs/web
```

```sh
npm install -D @types/three
```

The package ships untransformed JSX through the `solid` export condition, so your Solid build compiles it with your app.

## First scene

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
    <Canvas camera={{ position: [0, 2, 5], fov: 50 }}>
      <AmbientLight intensity={0.3} />
      <DirectionalLight position={[5, 5, 5]} />
      <SpinningBox />
    </Canvas>
  ),
  document.getElementById('app')!,
);
```

`Canvas` creates the renderer, the scene, a default `PerspectiveCamera`, resize handling and the frame loop. Its props:

| Prop              | Type                                                                                          | What it does                                                                                             |
| ----------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `camera`          | camera options (`fov`, `near`, `far`, `zoom`, `position`, `rotation`, `lookAt`) or a `Camera` | Sets up the default camera, or replaces it.                                                              |
| `gl`              | `WebGLRendererParameters` or `(canvas) => WebGLRenderer`                                      | Renderer options, or a factory for a renderer you configure yourself.                                    |
| `frameloop`       | `'always'`, `'demand'` or `'never'`                                                           | `always` renders every frame. `demand` renders only after a change. `never` renders only on `advance()`. |
| `dpr`             | `number` or `[min, max]`                                                                      | Pixel ratio, clamped to the range. Default `[1, 2]`.                                                     |
| `shadows`         | `boolean`                                                                                     | Turns on `renderer.shadowMap`.                                                                           |
| `scene`           | `Scene`                                                                                       | Uses an existing scene instead of a new one.                                                             |
| `onCreated`       | `(state: ThreeState) => void`                                                                 | Runs once with the canvas state, for setup that needs the renderer.                                      |
| `onPointerMissed` | `(event: MouseEvent) => void`                                                                 | Runs on a click that hit no object with handlers.                                                        |
| `class`, `style`  | `string`, `JSX.CSSProperties` or `string`                                                     | Size and place the wrapper `<div>`.                                                                      |

## How the tree works

trisolid has no custom renderer. It follows Solid's DOM layer:

- **Components return objects.** `<Mesh>` returns a `THREE.Mesh`, as `<div>` returns an `HTMLDivElement`.
- **Parents sync their children.** `Canvas` and every object component resolve their `children` and keep the result in sync. Objects that appear are added, objects that go are removed, and the rest stay in place. A reorder moves objects, as `insert` moves DOM nodes.
- **Geometries and materials attach to their parent.** A geometry child goes to the parent's `geometry`, and a material child goes to its `material`. See [Props](#props) for `attach`.
- **Control flow works unchanged.** `<Show>`, `<For>`, `<Loading>` and `<Errored>` pass on the objects their children return, and the parent attaches them like any others. A `<Loading>` fallback is added to the scene and swapped for the content when it is ready.

So you compose 3D components the same way you compose DOM components:

```tsx
function Spinner(props: { speed: number; children?: JSX.Element }) {
  const time = useTime();
  return <Group rotation={[0, time() * props.speed, 0]}>{props.children}</Group>;
}

<Canvas camera={{ position: [0, 2, 5], fov: 50 }}>
  <Spinner speed={1}>
    <Mesh position={[0, 1, 0]}>
      <BoxGeometry args={[1, 1, 1]} />
      <MeshStandardMaterial color="orange" />
    </Mesh>
  </Spinner>
</Canvas>;
```

Read props only inside JSX, memos and effects, never in the component body. A body read does not update, and in the dev build a body read of a pending async value throws `PENDING_ASYNC_UNTRACKED_READ`.

## Props

Every writable property of the Three.js object is a prop, typed from the class. Each prop is bound on its own, and a change calls `invalidate()` for you.

```tsx
const sharedBox = new THREE.BoxGeometry(1, 1, 1);
const sharedMaterial = new THREE.MeshStandardMaterial({ color: 'orange' });
const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);

<>
  <PerspectiveCamera makeDefault position={[0, 2, 6]} fov={45} />
  <DirectionalLight castShadow position={[5, 5, 5]} />
  <Mesh castShadow scale={2}>
    <SphereGeometry args={[1, 32, 32]} />
    <MeshStandardMaterial color="orange" roughness={0.4} />
  </Mesh>
  <Mesh geometry={sharedBox} material={sharedMaterial} position={[2, 0, 0]} />
  <Points>
    <BufferGeometry>
      <BufferAttribute attach="attributes.position" args={[positions, 3]} />
    </BufferGeometry>
    <PointsMaterial size={0.05} />
  </Points>
</>;
```

How a value is set on the object:

| Value                                     | Target             | Result              |
| ----------------------------------------- | ------------------ | ------------------- |
| An array, such as `position={[0, 1, 0]}`  | has `.set()`       | `.set(...value)`    |
| A number, such as `scale={2}`             | has `.setScalar()` | `.setScalar(value)` |
| An instance of the target's class         | any                | `.copy(value)`      |
| Any other value, such as `color="orange"` | has `.set()`       | `.set(value)`       |
| Anything else                             | any                | assigned            |

A prop that becomes `undefined` keeps its last value.

A value that is itself an object can be set as a plain object, and trisolid sets each field in turn:

```tsx
<DirectionalLight
  castShadow
  position={[5, 5, 5]}
  shadow={{ mapSize: [2048, 2048], bias: -0.001 }}
/>
```

The props trisolid adds:

- **`args`**: constructor arguments. A change builds a new object, which the component returns in place of the old one. The parent swaps them, and the old one is disposed.
- **`attach`**: where a geometry, material or other non-`Object3D` goes on its parent. Geometries default to `geometry` and materials to `material`. A dotted path reaches nested slots: `attributes.position` calls `setAttribute`. A function `(parent, self) => detach` handles any other case and returns the step that undoes it.
- **`dispose={false}`**: keeps trisolid from disposing a resource it created, so you can use it after the component unmounts.
- **`makeDefault`** on `PerspectiveCamera` and `OrthographicCamera`: the canvas renders with this camera, and the previous camera comes back when it unmounts. A default camera's aspect or frustum follows the canvas size.
- **`ref`**: an object or a callback that receives the Three.js object.

A geometry or material passed as a prop wins over a child in the same slot while the prop is set.

### Disposal

trisolid disposes only what it created. When a component unmounts, its created resources with a `dispose()` method are disposed, unless `dispose={false}`. `Canvas` disposes its renderer and its default camera's resources when it unmounts.

trisolid never disposes objects you pass in:

- the `object` of `<Primitive>`
- a geometry or material passed as a prop, such as `geometry={x}`
- a renderer from a `gl` factory, a `scene` prop, or a camera instance passed to `Canvas`

## Animation

### `useTime`

`useTime()` returns the canvas time in seconds as an accessor. It updates once per rendered frame. Read it in a prop, and only the props that read it update each frame.

```tsx
function Spinner(props: { speed: number; children?: JSX.Element }) {
  const time = useTime();
  return <Group rotation={[0, time() * props.speed, 0]}>{props.children}</Group>;
}
```

Every `useTime()` in a canvas reads the same timer, so separate components stay in sync. Pass `{ from: 'mount' }` for seconds since the calling component mounted, for an animation that starts at zero when the component appears:

```tsx
function PopIn(props: { children?: JSX.Element }) {
  const time = useTime({ from: 'mount' });
  return <Group scale={Math.min(time() * 2, 1)}>{props.children}</Group>;
}
```

### `useFrame`

`useFrame(callback, priority)` is an escape hatch for work that should not go through reactivity, such as updating thousands of vertices. The callback receives the canvas state and the frame delta in seconds. It is removed when its component unmounts.

```tsx
import type { BufferGeometry } from 'three';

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

Callbacks run in ascending `priority`. A callback with a priority above 0 takes over rendering: the canvas no longer renders the frame, so the callback can render it itself.

### The frame loop

Each frame runs in this order:

1. The timer updates.
2. `useTime` accessors update.
3. `useFrame` callbacks run.
4. The canvas renders, unless a callback has a priority above 0.

With `frameloop="demand"`, the canvas renders only after `invalidate()`. Prop changes call `invalidate()` for you, so call it yourself only after changing an object outside props. `invalidate(frames)` imported from `trisolid` invalidates every mounted canvas.

A mounted `useTime()` keeps a `demand` canvas rendering every frame, so an animation that reads time still runs. When the last component that called `useTime()` unmounts, the canvas goes back to rendering only after `invalidate()`:

```tsx
<Canvas frameloop="demand">
  <SpinningBox />
  <Mesh position={[2, 0, 0]}>
    <BoxGeometry />
    <MeshStandardMaterial color="hotpink" />
  </Mesh>
</Canvas>
```

Here `SpinningBox` is the component from the top of this page. Without it, the canvas would draw one frame and then wait.

## Reading the canvas state

`useThree()` returns the state of the nearest `Canvas`. Each field is reactive on its own, so an effect that reads `size.width` reruns only when the width changes.

```tsx
function CanvasWidth() {
  const three = useThree();
  createEffect(
    () => three.size.width,
    (width) => console.log('canvas width', width),
  );
  return null;
}
```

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

`useThree`, `useTime` and `useFrame` throw `trisolid: <name> must be used inside <Canvas>` when called outside a `Canvas`.

## Pointer events

Object components take pointer event props. trisolid raycasts once per DOM event, and only against objects that have at least one handler or sit under an object that has one. A handler on a `Group` gets hits on the meshes inside it.

```tsx
function Selectable(props: { onSelect: () => void }) {
  return (
    <Mesh
      onClick={(event) => {
        event.stopPropagation();
        props.onSelect();
      }}
    >
      <BoxGeometry />
      <MeshStandardMaterial color="orange" />
    </Mesh>
  );
}

function Scene() {
  const [selected, setSelected] = createSignal(false);
  return (
    <Canvas onPointerMissed={() => setSelected(false)}>
      <Selectable onSelect={() => setSelected(true)} />
      <AmbientLight intensity={selected() ? 1 : 0.3} />
    </Canvas>
  );
}
```

The props:

- **`onClick`, `onDoubleClick`, `onContextMenu`**: `onClick` fires only when `pointerdown` and `pointerup` hit the same object and the pointer moved less than 3 CSS pixels.
- **`onPointerDown`, `onPointerUp`, `onPointerMove`**: for dragging and custom gestures.
- **`onPointerOver`, `onPointerOut`**: hover that bubbles.
- **`onPointerEnter`, `onPointerLeave`**: hover that does not bubble. Leave fires for every hovered object when the pointer leaves the canvas.
- **`onWheel`**: the wheel event on an object.

Hits are sorted nearest first, and each hit bubbles up through the ancestors that have handlers. `event.stopPropagation()` stops the bubbling and the farther hits. The event also has `object` (the object hit), `eventObject` (the object whose handler runs), `point`, `distance`, `face`, `uv`, `instanceId`, `intersections`, `ray`, `camera`, `pointer` and `nativeEvent`.

When a hovered object is removed, `onPointerOut` and then `onPointerLeave` fire for it, so hover state set in a handler does not stay stuck.

For an object you created yourself, `useEvents(object, handlers)` registers the same handlers without a component:

```tsx
function Marker() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.1), new THREE.MeshBasicMaterial());
  useEvents(mesh, { onClick: (event) => console.log('hit at', event.point) });
  return <Primitive object={mesh} />;
}
```

## Loading assets

`useLoader(Loader, url)` loads a file with any Three.js loader that has `loadAsync`, including every loader in `three/addons`. It returns an accessor. Reading it inside `<Loading>` shows the fallback until the asset arrives.

```tsx
import { Loading } from 'solid-js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BoxGeometry, Canvas, Mesh, MeshBasicMaterial, Primitive, useLoader } from 'trisolid';

function Model(props: { url: string }) {
  const gltf = useLoader(GLTFLoader, () => props.url);
  return <Primitive object={gltf().scene} />;
}

<Canvas>
  <Loading
    fallback={
      <Mesh>
        <BoxGeometry />
        <MeshBasicMaterial wireframe />
      </Mesh>
    }
  >
    <Model url="/robot.glb" />
  </Loading>
</Canvas>;
```

- **URL**: a string, a list of strings, or an accessor of either. A changed URL loads the new asset.
- **List**: a list of URLs returns a list of results.
- **`extend`**: a third argument `(loader) => void` configures the loader before it loads, such as a Draco decoder path.
- **Cache**: results are cached per loader class and URL, so two components that ask for the same URL share one request.
- **Errors**: a failed load is not cached, and the error reaches the nearest `<Errored>`. A failed load needs an `<Errored>` boundary, or the error halts reactivity.
- **Outside a canvas**: `useLoader` works anywhere. It does not need `useThree`.

```tsx
function Textured() {
  const textures = useLoader(THREE.TextureLoader, ['/albedo.png', '/normal.png']);
  return (
    <Mesh>
      <BoxGeometry />
      <MeshStandardMaterial map={textures()[0]} normalMap={textures()[1]} />
    </Mesh>
  );
}

useLoader.preload(GLTFLoader, '/robot.glb');
```

`useLoader.preload(Loader, url)` starts a download before any component asks for it. `useLoader.clear(Loader, url)` drops a cache entry, so the next read loads the file again. trisolid does not dispose loaded assets.

### Asset handles

`asset(Loader, url, extend?)` puts a loader and a URL in one value. A module can export it, and any component can load it. A handle shares its cache entry with the loader-and-URL form.

```tsx
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { asset, Primitive, useLoader } from 'trisolid';

const robot = asset(GLTFLoader, '/robot.glb');

function Robot() {
  const gltf = useLoader(robot);
  return <Primitive object={gltf().scene} />;
}

useLoader.preload(robot);
```

`useLoader`, `preload` and `clear` also take a list of handles.

## Any Three.js class

trisolid exports components for the common classes. See [Components](#components). `createComponent(Class)` makes a component for any other class, with props typed from the class:

```tsx
import * as THREE from 'three';
import { createComponent } from 'trisolid';

const AxesHelper = createComponent(THREE.AxesHelper);
const Fog = createComponent(THREE.Fog);

<>
  <AxesHelper args={[2]} position={[0, 0.01, 0]} />
  <Fog attach="fog" args={['white', 5, 20]} />
</>;
```

`<Primitive object={x}>` gives an object you created or loaded the same props, events and children as a built-in component. trisolid never disposes it.

```tsx
const helper = new THREE.GridHelper(10, 10);

<Primitive object={helper} position={[0, -1, 0]}>
  <Mesh>
    <BoxGeometry />
    <MeshStandardMaterial color="orange" />
  </Mesh>
</Primitive>;
```

`Primitive` is generic over its object, so the props are the object's own fields, and `ref` receives the same type:

```tsx
const spot = new THREE.SpotLight('white', 2);

<Primitive
  object={spot}
  angle={0.3}
  penumbra={0.5}
  intensity={2}
  ref={(light) => console.log(light.angle)}
/>;
```

## Instancing

`Instances` draws many copies of one mesh as a single `InstancedMesh`. Each `Instance` child is one copy, with its own transform and color props and its own event handlers.

```tsx
const [items] = createSignal<{ position: Vector3Tuple; color: string }[]>([
  { position: [0, 0, 0], color: 'orange' },
  { position: [2, 0, 0], color: 'hotpink' },
]);

<Instances limit={1000}>
  <BoxGeometry />
  <MeshStandardMaterial />
  <For each={items()}>{(item) => <Instance position={item.position} color={item.color} />}</For>
</Instances>;
```

- **`limit`**: the buffer size, fixed when the mesh is created. Default 1000. An `Instance` past the limit gets no slot, and trisolid warns once per mesh in the dev build.
- **`range`**: how many instances to draw, to hide the tail without rebuilding.
- **Direct children**: each `Instance` must be a direct child of `Instances`, not inside a `Group`. Control flow such as `<For>` and `<Show>` is fine.

## Testing

`trisolid/testing` runs scenes in jsdom or happy-dom with a fake renderer, so tests need no WebGL. It imports no test framework, so it works with vitest, jest or another runner.

```tsx
import { afterEach, expect, it } from 'vitest';
import { cleanup, click, renderCanvas } from 'trisolid/testing';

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

`Box` is the component from [Coming from React Three Fiber](#coming-from-react-three-fiber).

- **`renderCanvas(scene, options)`**: mounts a `Canvas` with a fake renderer at a fixed size. `options` takes `width` and `height` (default 800 by 600) and any `Canvas` prop except `children` and `gl`.
- **The view**: `state`, `scene`, `camera`, `renderer` (with a `renderCount`), `container`, `advance(frames, delta)`, `resize(width, height)` and `unmount()`.
- **`firePointer(view, type, at)`** and **`click(view, at)`**: send pointer events at a world point or at `{ ndc: [x, y] }`. They go through the real event code.
- **`cleanup()`**: unmounts every view.
- **`createFakeRenderer()`**: the fake renderer alone, to pass as `<Canvas gl={() => renderer}>`.

There are no pixels to compare. Test rendered output in a real browser.

## Coming from React Three Fiber

trisolid takes its feature names from React Three Fiber (`Canvas`, `useThree`, `useFrame`, `invalidate`, `frameloop`), but it is not a port. Solid runs a component once, and each prop updates on its own, so per-frame animation is a prop binding instead of a `useFrame` mutation.

Here is the React Three Fiber starter box in trisolid:

```tsx
import type { ComponentProps } from 'solid-js';
import { createSignal } from 'solid-js';
import { BoxGeometry, Mesh, MeshStandardMaterial, useTime } from 'trisolid';

function Box(props: ComponentProps<typeof Mesh>) {
  const time = useTime();
  const [hovered, setHovered] = createSignal(false);
  const [active, setActive] = createSignal(false);
  return (
    <Mesh
      {...props}
      rotation={[time(), 0, 0]}
      scale={active() ? 1.5 : 1}
      onClick={() => setActive((value) => !value)}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
    >
      <BoxGeometry args={[1, 1, 1]} />
      <MeshStandardMaterial color={hovered() ? 'hotpink' : 'orange'} />
    </Mesh>
  );
}
```

| React Three Fiber                         | trisolid                                                   |
| ----------------------------------------- | ---------------------------------------------------------- |
| `<mesh>`, `<boxGeometry>` global JSX tags | Imported components: `Mesh`, `BoxGeometry`                 |
| `extend({ OrbitControls })`               | `createComponent(Class)`                                   |
| `useRef` plus `useFrame` to rotate a mesh | `rotation={[time(), 0, 0]}` with `useTime()`               |
| `useFrame`                                | `useFrame`, for work that should not go through reactivity |
| `useThree((state) => state.size)`         | `useThree().size`. Fields are reactive, so no selector     |
| `<primitive object={x} />`                | `<Primitive object={x} />`                                 |
| `useLoader` with `<Suspense>`             | `useLoader` with `<Loading>`, returning an accessor        |
| `<Suspense fallback>`, error boundaries   | `<Loading fallback>`, `<Errored>`                          |
| `ref` on a tag                            | `ref` prop, an object or a callback                        |
| drei `<Instances>`, `<Instance>`          | `Instances`, `Instance`                                    |
| `@react-three/test-renderer`              | `trisolid/testing`                                         |

What trisolid leaves out: a custom renderer, `setPointerCapture`, custom raycasters and event sources, `onPointerCancel` and `onLostPointerCapture`.

## Components

All components are exported from `trisolid`.

| Group      | Components                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Canvas     | `Canvas`                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Objects    | `Group`, `Mesh`, `Points`, `Line`, `LineSegments`, `LineLoop`, `Sprite`, `InstancedMesh`, `Primitive`                                                                                                                                                                                                                                                                                                                       |
| Cameras    | `PerspectiveCamera`, `OrthographicCamera`                                                                                                                                                                                                                                                                                                                                                                                   |
| Lights     | `AmbientLight`, `DirectionalLight`, `PointLight`, `SpotLight`, `HemisphereLight`                                                                                                                                                                                                                                                                                                                                            |
| Geometries | `BufferGeometry`, `BoxGeometry`, `SphereGeometry`, `PlaneGeometry`, `CircleGeometry`, `RingGeometry`, `CylinderGeometry`, `ConeGeometry`, `CapsuleGeometry`, `TorusGeometry`, `TorusKnotGeometry`, `IcosahedronGeometry`, `OctahedronGeometry`, `TetrahedronGeometry`, `DodecahedronGeometry`, `LatheGeometry`, `ExtrudeGeometry`, `ShapeGeometry`, `TubeGeometry`, `EdgesGeometry`, `WireframeGeometry`, `BufferAttribute` |
| Materials  | `MeshBasicMaterial`, `MeshStandardMaterial`, `MeshPhysicalMaterial`, `MeshLambertMaterial`, `MeshPhongMaterial`, `MeshToonMaterial`, `MeshNormalMaterial`, `MeshMatcapMaterial`, `MeshDepthMaterial`, `PointsMaterial`, `LineBasicMaterial`, `LineDashedMaterial`, `SpriteMaterial`, `ShadowMaterial`, `ShaderMaterial`, `RawShaderMaterial`                                                                                |
| Instancing | `Instances`, `Instance`                                                                                                                                                                                                                                                                                                                                                                                                     |

Use `createComponent` for any class not listed, such as helpers.

## Hooks and functions

| Name                            | What it does                                                           |
| ------------------------------- | ---------------------------------------------------------------------- |
| `useTime(options?)`             | Elapsed seconds as an accessor. `{ from: 'mount' }` counts from mount. |
| `useFrame(callback, priority?)` | Runs a callback every frame, outside reactivity.                       |
| `useThree()`                    | The state of the nearest `Canvas`.                                     |
| `invalidate(frames?)`           | Requests frames on every mounted canvas in `demand` mode.              |
| `useEvents(object, handlers)`   | Pointer event handlers for an object created without a component.      |
| `useLoader(...)`                | Loads assets as an accessor. Has `preload` and `clear`.                |
| `asset(Loader, url, extend?)`   | A loader and a URL in one value.                                       |
| `createComponent(Class)`        | A component for any Three.js class.                                    |

Types: `CanvasProps`, `ThreeState`, `Size`, `Frameloop`, `FrameCallback`, `UseTimeOptions`, `Object3DProps`, `ThreeProps`, `Attach`, `EventProps`, `ThreeEvent`, `Asset`, `LoaderClass`, `LoaderLike`, `UseLoader`, `Vector3Tuple`, `Vector3Like`, `EulerTuple`, `EulerLike`, `ScaleLike`.

## License

MIT
