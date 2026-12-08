---
name: extras-api
version: 4
status: frozen
audience: public
approved: 2026-12-08
defined_by: extras-contract
---

# Contract: extras-api

## Purpose

The `trisolid/extras/*` subpath modules: assets, controls, environment, HTML overlays and layout. Each extra is its own subpath, imports only `trisolid` internals and `three/addons`, and follows core's rules: components return their object, each prop is its own binding, animation reads `useTime()`.

## Design

- **Usage**:

  ```tsx
  import { useGLTF } from 'trisolid/extras/gltf';
  import { useTexture } from 'trisolid/extras/texture';
  import { OrbitControls } from 'trisolid/extras/orbit-controls';
  import { Environment } from 'trisolid/extras/environment';
  import { Html } from 'trisolid/extras/html';
  import { Center } from 'trisolid/extras/center';
  import { Bounds } from 'trisolid/extras/bounds';

  function Robot() {
    const gltf = useGLTF('/robot.glb', { draco: '/draco/' });
    return <Primitive object={gltf().scene} />;
  }

  function Floor() {
    const textures = useTexture({ map: '/floor.jpg', normalMap: '/floor-normal.jpg' });
    return (
      <Mesh rotation={[-Math.PI / 2, 0, 0]}>
        <PlaneGeometry args={[10, 10]} />
        <MeshStandardMaterial {...textures()} />
      </Mesh>
    );
  }

  <Canvas>
    <OrbitControls enableDamping target={[0, 1, 0]} />
    <Loading fallback={null}>
      <Environment files="/studio.hdr" background blur={0.2} />
      <Bounds margin={1.2}>
        <Center>
          <Robot />
        </Center>
      </Bounds>
      <Floor />
    </Loading>
    <Mesh position={[0, 2, 0]}>
      <SphereGeometry />
      <Html center>
        <p>Label</p>
      </Html>
    </Mesh>
  </Canvas>;
  ```

- **Follows**: drei's `useGLTF`, `useTexture`, `OrbitControls`, `PointerLockControls`, `Environment`, `Html`, `Center` and `Bounds`. Differs where Solid has a better tool: assets are `useLoader` accessors under `<Loading>`, props bind one at a time, and `Center` and `Bounds` recompute when their resolved children change instead of on every render.

- **The extras and why each part exists**:
  - `trisolid/extras/gltf`: `useGLTF(input, options?)` returns `Accessor<GLTF>`. `input` is a URL, an `Asset`, a list of either, or an accessor of these, the same as `useLoader`. `options.draco` is the path to the Draco decoder files, which the app serves itself (no CDN default). `options.meshopt` turns on the Meshopt decoder from `three/addons/libs`. `useGLTF.preload` and `useGLTF.clear` mirror `useLoader`.
  - `trisolid/extras/texture`: `useTexture(input, options?)`. A URL or a list returns `Accessor<Texture>` or `Accessor<Texture[]>`, with `options.colorSpace` defaulting to `SRGBColorSpace`, since a single texture is most often a color map. A record returns `Accessor<Record<key, Texture>>` with the color space set per key: `map`, `emissiveMap`, `specularColorMap` and `sheenColorMap` get sRGB, every other key stays linear. The record keys match material props, so `{...textures()}` spreads onto a material. `useTexture.preload` and `useTexture.clear`.
  - `trisolid/extras/orbit-controls`: `<OrbitControls>` and `useOrbitControls(props)`. Controls the default camera on the canvas element, rebuilt when the default camera changes. Every writable field of `OrbitControls` is a prop, bound one at a time (`target={[0, 1, 0]}`, `enableDamping`). It calls `invalidate()` on `change`, so it works in `demand` mode, and calls `update()` each frame only while damping or auto-rotate is on. `onChange`, `onStart`, `onEnd` props. `ref` gives the instance. The component renders nothing.
  - `trisolid/extras/pointer-lock-controls`: `<PointerLockControls>` and `usePointerLockControls(props)`. `selector` names the element whose click locks the pointer (default: the canvas). `onLock`, `onUnlock`, `onChange`. The component renders nothing.
  - `trisolid/extras/environment`: `<Environment>`. `files` is an `.hdr` (`HDRLoader`), an `.exr` (`EXRLoader`), a list of six image URLs (`CubeTextureLoader`), or an `Asset` of an `.hdr` or `.exr` file. It sets `scene.environment` through PMREM, and `scene.background` when `background` is set, with `blur` and `intensity` bound per prop (`intensity` sets both `environmentIntensity` and `backgroundIntensity`). Several `Environment` components on one scene form a stack: the last mounted one wins, and unmounting any of them applies the next one down, or the values from before the first. A texture is disposed, and dropped from the loader cache, when the last `Environment` using it unmounts or switches `files`, which frees its PMREM target. Loading goes through `useLoader`, so it waits under `<Loading>`. No presets, because they need a CDN.
  - `trisolid/extras/html`: `<Html>` returns an `Object3D` anchor, so it attaches like any child. Its children render into an overlay element next to the canvas through a portal. Each frame the anchor's world position is projected to screen space and written to the overlay's transform. `center` centers the content on the point, `distanceFactor` scales it with distance, `occlude` hides it when a raycast from the camera hits another object first, and `zIndexRange` orders overlapping labels by depth. Projection runs in `useFrame`, because it depends on the camera every frame.
  - `trisolid/extras/center`: `<Center>` returns a `Group`. After its children sync, it measures their bounding box and offsets an inner group so the box is centered on the origin. `top`, `bottom`, `left`, `right`, `front`, `back` align to that side instead, and `disableX`, `disableY`, `disableZ` skip an axis. It measures again when the resolved children change. `onCentered` reports the box. `handle` exposes `recenter()` for changes it cannot see, such as a geometry edited in place.
  - `trisolid/extras/bounds`: `<Bounds>` returns a `Group`. On mount it moves the default camera so the bounding box of its children fills the view with `margin` (default `1.2`). `fit` (default on) fits on mount, `observe` fits again on resize, and `clip` sets the camera's `near` and `far` to the box. `controls` takes an `OrbitControls` instance and moves its target to the box center. `useBounds()` inside it returns `{ refresh(object?), fit() }`. The move is instant; no animation in 0.2.
- **Left out**:
  - Presets for `Environment`, decoder CDNs and Draco by default: they need network downloads.
  - Animated `Bounds` transitions, `TransformControls` and the other controls: later, on request.
  - `Html` with `transform` (CSS 3D matrix mode): later. The 0.2 `Html` is screen-space only.
  - Text, which needs troika.
  - A shared `useThree().controls` slot: `Bounds` takes the controls instance as a prop instead, so core stays unchanged.

## Interface

```ts
// src/extras/gltf.ts
export interface GLTFOptions {
  draco?: string;
  meshopt?: boolean;
}
export const useGLTF: {
  (input: string | Asset<GLTF> | Accessor<string | Asset<GLTF>>, options?: GLTFOptions): Accessor<GLTF>;
  (input: (string | Asset<GLTF>)[] | Accessor<(string | Asset<GLTF>)[]>, options?: GLTFOptions): Accessor<GLTF[]>;
  preload(input: string | Asset<GLTF> | (string | Asset<GLTF>)[], options?: GLTFOptions): void;
  clear(input: string | Asset<GLTF> | (string | Asset<GLTF>)[]): void;
};

// src/extras/texture.ts
export interface TextureOptions {
  colorSpace?: ColorSpace;
}
export const useTexture: {
  (input: string | Asset<Texture> | Accessor<string | Asset<Texture>>, options?: TextureOptions): Accessor<Texture>;
  (input: (string | Asset<Texture>)[] | Accessor<(string | Asset<Texture>)[]>, options?: TextureOptions): Accessor<Texture[]>;
  <K extends string>(input: Record<K, string | Asset<Texture>>): Accessor<Record<K, Texture>>;
  preload(input: string | string[] | Record<string, string>): void;
  clear(input: string | string[] | Record<string, string>): void;
};

// src/extras/orbit-controls.tsx
export type OrbitControlsProps = Partial<WritableProps<OrbitControls>> & {
  target?: PropValue<Vector3>;
  onChange?: (event: Event) => void;
  onStart?: (event: Event) => void;
  onEnd?: (event: Event) => void;
  ref?: Ref<OrbitControls>;
};
export function useOrbitControls(props: OrbitControlsProps): Accessor<OrbitControls | undefined>;
export function OrbitControls(props: OrbitControlsProps): JSX.Element;

// src/extras/pointer-lock-controls.tsx
export type PointerLockControlsProps = Partial<WritableProps<PointerLockControls>> & {
  selector?: string;
  onLock?: () => void;
  onUnlock?: () => void;
  onChange?: () => void;
  ref?: Ref<PointerLockControls>;
};
export function usePointerLockControls(props: PointerLockControlsProps): Accessor<PointerLockControls | undefined>;
export function PointerLockControls(props: PointerLockControlsProps): JSX.Element;

// src/extras/environment.tsx
export interface EnvironmentProps {
  files: string | Asset<Texture> | readonly [string, string, string, string, string, string];
  background?: boolean;
  blur?: number;
  intensity?: number;
}
export function Environment(props: EnvironmentProps): JSX.Element;

// src/extras/html.tsx
export type HtmlProps = Object3DProps<Object3D> & {
  center?: boolean;
  distanceFactor?: number;
  occlude?: boolean;
  zIndexRange?: [number, number];
  class?: string;
  style?: JSX.CSSProperties;
  children?: JSX.Element;
};
export function Html(props: HtmlProps): JSX.Element;

// src/extras/center.tsx
export interface CenterHandle {
  recenter(): void;
}
export type CenterProps = Object3DProps<Group> & {
  top?: boolean; bottom?: boolean; left?: boolean; right?: boolean; front?: boolean; back?: boolean;
  disableX?: boolean; disableY?: boolean; disableZ?: boolean;
  onCentered?: (box: Box3) => void;
  handle?: Ref<CenterHandle>;
  children?: JSX.Element;
};
export function Center(props: CenterProps): JSX.Element;

// src/extras/bounds.tsx
export interface BoundsApi {
  refresh(object?: Object3D): void;
  fit(): void;
}
export type BoundsProps = Object3DProps<Group> & {
  fit?: boolean;
  observe?: boolean;
  clip?: boolean;
  margin?: number;
  controls?: OrbitControls;
  children?: JSX.Element;
};
export function Bounds(props: BoundsProps): JSX.Element;
export function useBounds(): BoundsApi;
```

## Behavior

- Each subpath is its own tsdown entry. Extras reach core through relative imports, so the build emits one shared chunk and `ThreeContext` exists once across `trisolid` and every extra.
- Controls and `Environment` render nothing and are not part of the scene tree. `Html`, `Center` and `Bounds` return objects and attach like any child.
- Every extra restores what it changed when unmounted: controls are disposed, `Environment` restores `scene.environment` and `scene.background`, `Html` removes its overlay element.
- Asset extras go through `useLoader`, so caching, `<Loading>`, `<Errored>` and the loader-api v2 limits apply unchanged.

## Stub

`extras-contract` writes each `src/extras/*.ts(x)` with the types and a throwing body, the tsdown entries and the `./extras/*` export.

## Contract tests

`packages/trisolid/test/contract/extras/<name>.test.tsx`, one file per extra: one `it.todo` per Design and Behavior line and type tests of the Interface. `test/extras/shared-context.test.ts`: a build test that two extras entries and the main entry share one `ThreeContext`.

## Changes

- v1: placeholder.
- v2: full design draft for approval.
- v3: text fixes from the extras-contract change request (cube files take no `Asset`, Center uses `handle`, one contract test file per extra). `Asset<Texture>` works through loader-api v3.
- v4: Environment stack per scene, texture disposal on last use, `intensity` sets both intensities. Accepted 2026-12-08 from the extras-environment review.
