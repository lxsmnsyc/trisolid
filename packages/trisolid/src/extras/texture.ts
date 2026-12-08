import type { Accessor } from 'solid-js';
import type { ColorSpace, Texture } from 'three';
import type { Asset } from '../loader/use-loader';
import { throwNotImplemented } from '../not-implemented';

export interface TextureOptions {
  /** Defaults to `SRGBColorSpace`, since a single texture is most often a color map. */
  colorSpace?: ColorSpace;
}

/**
 * Loads textures through `useLoader`. A record returns a record with the same keys and sets the
 * color space per key, so `{...textures()}` spreads onto a material.
 */
export const useTexture: {
  (
    input: string | Asset<Texture> | Accessor<string | Asset<Texture>>,
    options?: TextureOptions,
  ): Accessor<Texture>;
  (
    input: (string | Asset<Texture>)[] | Accessor<(string | Asset<Texture>)[]>,
    options?: TextureOptions,
  ): Accessor<Texture[]>;
  <K extends string>(input: Record<K, string | Asset<Texture>>): Accessor<Record<K, Texture>>;
  preload(input: string | string[] | Record<string, string>): void;
  clear(input: string | string[] | Record<string, string>): void;
} = /* @__PURE__ */ Object.assign(
  // A named function expression keeps `useTexture.name` for stack traces.
  // oxlint-disable-next-line eslint/prefer-arrow-callback
  function useTexture(..._args: unknown[]): never {
    return throwNotImplemented('useTexture');
  },
  {
    preload(..._args: unknown[]): void {
      throwNotImplemented('useTexture.preload');
    },
    clear(..._args: unknown[]): void {
      throwNotImplemented('useTexture.clear');
    },
  },
);
