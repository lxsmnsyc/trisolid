---
title: Extras
description: Signatures of every export in trisolid/extras/*.
type: reference
---

Each extra is its own subpath. Entries are in the order of the extras table.

## `trisolid/extras/gltf`

```ts nocheck
interface GLTFOptions { draco?: string; meshopt?: boolean }
const useGLTF: {
  (input: string | Asset<GLTF> | Accessor<string | Asset<GLTF>>, options?: GLTFOptions): Accessor<GLTF>;
  (input: (string | Asset<GLTF>)[] | Accessor<(string | Asset<GLTF>)[]>, options?: GLTFOptions): Accessor<GLTF[]>;
  preload(input: string | Asset<GLTF> | (string | Asset<GLTF>)[], options?: GLTFOptions): void;
  clear(input: string | Asset<GLTF> | (string | Asset<GLTF>)[]): void;
};
```

See [glTF models](extra-gltf.md).

## `trisolid/extras/texture`

```ts nocheck
interface TextureOptions { colorSpace?: ColorSpace }
const useTexture: {
  (input: string | Asset<Texture> | Accessor<string | Asset<Texture>>, options?: TextureOptions): Accessor<Texture>;
  (input: (string | Asset<Texture>)[] | Accessor<(string | Asset<Texture>)[]>, options?: TextureOptions): Accessor<Texture[]>;
  <K extends string>(input: Record<K, string | Asset<Texture>>): Accessor<Record<K, Texture>>;
  preload(input: string | string[] | Record<string, string>): void;
  clear(input: string | string[] | Record<string, string>): void;
};
```

See [Textures](extra-texture.md).

## `trisolid/extras/orbit-controls`

```ts nocheck
type OrbitControlsProps = Partial<WritableProps<OrbitControls>> & {
  target?: PropValue<Vector3>;
  onChange?: (event: Event) => void;
  onStart?: (event: Event) => void;
  onEnd?: (event: Event) => void;
  ref?: Ref<OrbitControls>;
};
function OrbitControls(props: OrbitControlsProps): JSX.Element;
function useOrbitControls(props: OrbitControlsProps): Accessor<OrbitControls | undefined>;
```

See [Orbit controls](extra-orbit-controls.md).

## `trisolid/extras/pointer-lock-controls`

```ts nocheck
type PointerLockControlsProps = Partial<WritableProps<PointerLockControls>> & {
  selector?: string;
  onLock?: () => void;
  onUnlock?: () => void;
  onChange?: () => void;
  ref?: Ref<PointerLockControls>;
};
function PointerLockControls(props: PointerLockControlsProps): JSX.Element;
function usePointerLockControls(
  props: PointerLockControlsProps,
): Accessor<PointerLockControls | undefined>;
```

See [Pointer lock controls](extra-pointer-lock-controls.md).

## `trisolid/extras/environment`

```ts nocheck
interface EnvironmentProps {
  files: string | Asset<Texture> | readonly [string, string, string, string, string, string];
  background?: boolean;
  blur?: number;
  intensity?: number;
}
function Environment(props: EnvironmentProps): JSX.Element;
```

See [Environment](extra-environment.md).

## `trisolid/extras/html`

```ts nocheck
type HtmlProps = Object3DProps<Object3D> & {
  center?: boolean;
  distanceFactor?: number;
  occlude?: boolean;
  zIndexRange?: [number, number];
  class?: string;
  style?: JSX.CSSProperties;
  children?: JSX.Element;
};
function Html(props: HtmlProps): JSX.Element;
```

See [HTML overlays](extra-html.md).

## `trisolid/extras/center`

```ts nocheck
interface CenterHandle {
  recenter(): void;
}
type CenterProps = Object3DProps<Group> & {
  top?: boolean;
  bottom?: boolean;
  left?: boolean;
  right?: boolean;
  front?: boolean;
  back?: boolean;
  disableX?: boolean;
  disableY?: boolean;
  disableZ?: boolean;
  onCentered?: (box: Box3) => void;
  handle?: Ref<CenterHandle>;
  children?: JSX.Element;
};
function Center(props: CenterProps): JSX.Element;
```

See [Center](extra-center.md).

## `trisolid/extras/bounds`

```ts nocheck
interface BoundsApi {
  refresh(object?: Object3D): void;
  fit(): void;
}
type BoundsProps = Object3DProps<Group> & {
  fit?: boolean;
  observe?: boolean;
  clip?: boolean;
  margin?: number;
  controls?: OrbitControls;
  children?: JSX.Element;
};
function Bounds(props: BoundsProps): JSX.Element;
function useBounds(): BoundsApi;
```

See [Bounds](extra-bounds.md).

## Related

- [Loading reference](api-loading.md) covers the `Asset` type the extras accept.
