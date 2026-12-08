// The overloads give callers their types, and the implementation reads untyped input.
/* oxlint-disable typescript/no-unsafe-type-assertion */
import type { Accessor } from 'solid-js';
import { DEV } from 'solid-js';
import type { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { asset } from '../loader/asset';
import type { Asset } from '../loader/use-loader';
import { useLoader } from '../loader/use-loader';

export interface GLTFOptions {
  /**
   * Path to the Draco decoder files, served by the app. No CDN default. It must end in `/`.
   * One `DRACOLoader` per path is shared by every file and kept for the page's lifetime.
   */
  draco?: string;
  /** Turns on the Meshopt decoder from `three/addons/libs`, loaded on first use. */
  meshopt?: boolean;
}

type GLTFInput = string | Asset<GLTF>;

type Extend = (loader: GLTFLoader) => void;

// The decoder module compiles its wasm when it loads, so it loads on the first compressed
// buffer. `GLTFLoader` reads `supported` and `decodeGltfBufferAsync` at parse time.
const lazyMeshoptDecoder = {
  supported: true,
  decodeGltfBufferAsync: async (
    ...args: Parameters<typeof MeshoptDecoder.decodeGltfBufferAsync>
  ) => {
    const module = await import('three/addons/libs/meshopt_decoder.module.js');
    return module.MeshoptDecoder.decodeGltfBufferAsync(...args);
  },
} as unknown as typeof MeshoptDecoder;

// One decoder per path, shared by every option set and never disposed.
const dracoLoaders = new Map<string, DRACOLoader>();

function getDracoLoader(path: string): DRACOLoader {
  let dracoLoader = dracoLoaders.get(path);
  if (!dracoLoader) {
    dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(path);
    dracoLoaders.set(path, dracoLoader);
  }
  return dracoLoader;
}

// `useLoader` keys its cache by the `extend` function, so every option set needs one stable
// function. The map is keyed by the meshopt flag and the draco path.
const extendCache = new Map<string, Extend>();

/** Returns the same `extend` function for the same options, or `undefined` for none. */
function getExtend(options: GLTFOptions | undefined): Extend | undefined {
  const draco = options?.draco;
  const meshopt = options?.meshopt === true;
  if (draco === undefined && !meshopt) {
    return undefined;
  }

  // The first character is the flag, so no path can make two option sets share a key.
  const key = `${meshopt ? 1 : 0}${draco ?? ''}`;
  let extend = extendCache.get(key);
  if (!extend) {
    extend = (loader) => {
      if (draco !== undefined) {
        loader.setDRACOLoader(getDracoLoader(draco));
      }
      if (meshopt) {
        loader.setMeshoptDecoder(lazyMeshoptDecoder);
      }
    };
    extendCache.set(key, extend);
  }
  return extend;
}

/** A URL becomes a handle with the options' `extend`. An `Asset` keeps its own loader setup. */
function createHandle(input: GLTFInput, extend: Extend | undefined): Asset<GLTF> {
  if (typeof input === 'string') {
    return asset(GLTFLoader, input, extend);
  }
  if (DEV && extend) {
    // oxlint-disable-next-line no-console
    console.warn(
      'trisolid: useGLTF options do not apply to an Asset. Set the decoders in the extend function of `asset()`.',
    );
  }
  return input;
}

function createListHandles(input: GLTFInput[], extend: Extend | undefined): Asset<GLTF>[] {
  const handles: Asset<GLTF>[] = [];
  for (const item of input) {
    handles.push(createHandle(item, extend));
  }
  return handles;
}

function isAccessor(input: unknown): input is Accessor<GLTFInput | GLTFInput[]> {
  return typeof input === 'function';
}

/**
 * Loads a glTF file through `useLoader`, so it waits under `<Loading>` and shares the loader
 * cache. `options` apply to URLs only. An `Asset` keeps the loader setup it was made with.
 * `useGLTF.clear(url)` drops the entry of every option set for the URL. `useGLTF.clear(asset)`
 * drops only that asset's entry.
 */
export const useGLTF: {
  (
    input: string | Asset<GLTF> | Accessor<string | Asset<GLTF>>,
    options?: GLTFOptions,
  ): Accessor<GLTF>;
  (
    input: (string | Asset<GLTF>)[] | Accessor<(string | Asset<GLTF>)[]>,
    options?: GLTFOptions,
  ): Accessor<GLTF[]>;
  preload(input: string | Asset<GLTF> | (string | Asset<GLTF>)[], options?: GLTFOptions): void;
  clear(input: string | Asset<GLTF> | (string | Asset<GLTF>)[]): void;
} = /* @__PURE__ */ Object.assign(
  // A named function expression keeps `useGLTF.name` for stack traces.
  // oxlint-disable-next-line eslint/prefer-arrow-callback
  function useGLTF(input: unknown, options?: GLTFOptions): Accessor<unknown> {
    const extend = getExtend(options);

    // The accessor is read inside `useLoader`'s memo, so a changed URL loads the new asset.
    if (isAccessor(input)) {
      return useLoader((): Asset<GLTF>[] => {
        const value = input();
        return (
          Array.isArray(value) ? createListHandles(value, extend) : createHandle(value, extend)
        ) as Asset<GLTF>[];
      });
    }
    if (Array.isArray(input)) {
      return useLoader(createListHandles(input as GLTFInput[], extend));
    }
    return useLoader(createHandle(input as GLTFInput, extend));
  },
  {
    preload(input: GLTFInput | GLTFInput[], options?: GLTFOptions): void {
      const extend = getExtend(options);
      useLoader.preload(
        Array.isArray(input) ? createListHandles(input, extend) : createHandle(input, extend),
      );
    },
    // A handle names one `extend` function, so a URL clears through the loader and URL form.
    // That drops the entry of every option set for the URL.
    clear(input: GLTFInput | GLTFInput[]): void {
      const list = Array.isArray(input) ? input : [input];
      for (const item of list) {
        if (typeof item === 'string') {
          useLoader.clear(GLTFLoader, item);
        } else {
          useLoader.clear(item);
        }
      }
    },
  },
) as never;
