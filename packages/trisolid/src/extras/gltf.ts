import type { Accessor } from 'solid-js';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { Asset } from '../loader/use-loader';
import { throwNotImplemented } from '../not-implemented';

export interface GLTFOptions {
  /** Path to the Draco decoder files, served by the app. No CDN default. */
  draco?: string;
  /** Turns on the Meshopt decoder from `three/addons/libs`. */
  meshopt?: boolean;
}

/**
 * Loads a glTF file through `useLoader`, so it waits under `<Loading>` and shares the loader
 * cache. `preload` and `clear` mirror `useLoader`.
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
  function useGLTF(..._args: unknown[]): never {
    return throwNotImplemented('useGLTF');
  },
  {
    preload(..._args: unknown[]): void {
      throwNotImplemented('useGLTF.preload');
    },
    clear(..._args: unknown[]): void {
      throwNotImplemented('useGLTF.clear');
    },
  },
);
