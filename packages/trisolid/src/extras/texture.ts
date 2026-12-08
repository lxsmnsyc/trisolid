// The overloads give callers their types, and the implementation reads untyped input.
/* oxlint-disable typescript/no-unsafe-type-assertion */
import type { Accessor } from 'solid-js';
import { createMemo } from 'solid-js';
import type { ColorSpace, Texture } from 'three';
import { LinearSRGBColorSpace, SRGBColorSpace, TextureLoader } from 'three';
import { asset } from '../loader/asset';
import type { Asset } from '../loader/use-loader';
import { useLoader } from '../loader/use-loader';

export interface TextureOptions {
  /** Defaults to `SRGBColorSpace`, since a single texture is most often a color map. */
  colorSpace?: ColorSpace;
}

type TextureInput = string | Asset<Texture>;

type Extend = (loader: TextureLoader) => void;
type AssetExtend = NonNullable<Asset<Texture>['extend']>;

// Keys of a material that hold a color. Every other key is data and stays linear.
const colorKeys: ReadonlySet<string> = new Set([
  'map',
  'emissiveMap',
  'specularColorMap',
  'sheenColorMap',
]);

// `useLoader` keys its cache by the `extend` function, so each color space needs one stable
// function. Textures of different color spaces then never share a cache entry.
const extendCache = new Map<ColorSpace, Extend>();

/** Returns an `extend` that sets `colorSpace` on every texture the loader returns. */
function getExtend(colorSpace: ColorSpace): Extend {
  let extend = extendCache.get(colorSpace);
  if (!extend) {
    extend = (loader) => {
      const load = loader.loadAsync.bind(loader);
      // The color space is set before the texture reaches any reader, so it uploads once.
      // oxlint-disable-next-line typescript/promise-function-async
      loader.loadAsync = (url, onProgress) =>
        load(url, onProgress).then((texture) => {
          texture.colorSpace = colorSpace;
          return texture;
        });
    };
    extendCache.set(colorSpace, extend);
  }
  return extend;
}

// One composed function per asset `extend` and color space, so the cache rule holds.
const composedCache = new WeakMap<AssetExtend, Map<ColorSpace, Extend>>();

/** Runs the asset's own `extend`, then the one that sets the color space. */
function getComposedExtend(assetExtend: AssetExtend, colorSpace: ColorSpace): Extend {
  let bySpace = composedCache.get(assetExtend);
  if (!bySpace) {
    bySpace = new Map();
    composedCache.set(assetExtend, bySpace);
  }
  let composed = bySpace.get(colorSpace);
  if (!composed) {
    const setColorSpace = getExtend(colorSpace);
    composed = (loader) => {
      assetExtend(loader);
      setColorSpace(loader);
    };
    bySpace.set(colorSpace, composed);
  }
  return composed;
}

/** A URL or an `Asset` becomes a handle that sets the color space on its textures. */
function createHandle(input: TextureInput, colorSpace: ColorSpace): Asset<Texture> {
  if (typeof input === 'string') {
    return asset(TextureLoader, input, getExtend(colorSpace));
  }
  // An `Asset` with no `extend` takes the plain color space function.
  const { extend } = input;
  return {
    url: input.url,
    Loader: input.Loader,
    extend: extend ? getComposedExtend(extend, colorSpace) : getExtend(colorSpace),
  };
}

function createListHandles(input: TextureInput[], colorSpace: ColorSpace): Asset<Texture>[] {
  const handles: Asset<Texture>[] = [];
  for (const item of input) {
    handles.push(createHandle(item, colorSpace));
  }
  return handles;
}

function isRecord(input: unknown): input is Record<string, TextureInput> {
  return (
    typeof input === 'object' && input !== null && !Array.isArray(input) && !('Loader' in input)
  );
}

function isAccessor(input: unknown): input is Accessor<TextureInput | TextureInput[]> {
  return typeof input === 'function';
}

/** The handles of a record in key order, each with the color space of its key. */
function createRecordHandles(input: Record<string, TextureInput>): Asset<Texture>[] {
  const handles: Asset<Texture>[] = [];
  for (const key of Object.keys(input)) {
    const colorSpace = colorKeys.has(key) ? SRGBColorSpace : LinearSRGBColorSpace;
    handles.push(createHandle(input[key], colorSpace));
  }
  return handles;
}

function useRecord(input: Record<string, TextureInput>): Accessor<Record<string, Texture>> {
  const keys = Object.keys(input);
  const loaded = useLoader(createRecordHandles(input));
  return createMemo(() => {
    const textures = loaded();
    const result: Record<string, Texture> = {};
    for (const [index, key] of keys.entries()) {
      result[key] = textures[index];
    }
    return result;
  });
}

/**
 * Loads textures through `useLoader`. A record returns a record with the same keys and sets the
 * color space per key, so `{...textures()}` spreads onto a material. `colorSpace` applies to
 * every input, and an `Asset` keeps its own `extend` and gets the color space on top of it.
 * `clear(url)` drops the entry of every color space for the URL. `preload` takes URLs and warms
 * only the default color space, or the per-key one for a record.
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
  function useTexture(input: unknown, options?: TextureOptions): Accessor<unknown> {
    // A record has one color space per key, so `options` does not apply.
    if (isRecord(input)) {
      return useRecord(input);
    }

    const colorSpace = options?.colorSpace ?? SRGBColorSpace;

    // The accessor is read inside `useLoader`'s memo, so a changed URL loads the new asset.
    if (isAccessor(input)) {
      // `useLoader` takes a handle or a list at run time. Only its overloads tell them apart.
      return useLoader((): Asset<Texture>[] => {
        const value = input();
        return (
          Array.isArray(value)
            ? createListHandles(value, colorSpace)
            : createHandle(value, colorSpace)
        ) as Asset<Texture>[];
      });
    }
    if (Array.isArray(input)) {
      return useLoader(createListHandles(input as TextureInput[], colorSpace));
    }
    return useLoader(createHandle(input as TextureInput, colorSpace));
  },
  {
    preload(input: string | string[] | Record<string, string>): void {
      if (typeof input === 'string') {
        useLoader.preload(createHandle(input, SRGBColorSpace));
      } else if (Array.isArray(input)) {
        useLoader.preload(createListHandles(input, SRGBColorSpace));
      } else {
        useLoader.preload(createRecordHandles(input));
      }
    },
    // A handle names one `extend` function, so a URL clears through the loader and URL form.
    // That drops the entry of every color space for the URL.
    clear(input: string | string[] | Record<string, string>): void {
      let urls: string[];
      if (typeof input === 'string') {
        urls = [input];
      } else if (Array.isArray(input)) {
        urls = input;
      } else {
        urls = Object.values(input);
      }
      for (const url of urls) {
        useLoader.clear(TextureLoader, url);
      }
    },
  },
) as never;
