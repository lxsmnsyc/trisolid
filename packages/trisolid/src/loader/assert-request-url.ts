import { CubeTextureLoader, ImageBitmapLoader, ImageLoader, Loader, TextureLoader } from 'three';
import type { LoaderLike } from './use-loader';

/**
 * Throws the error `new Request` would throw for the request a three loader is about to
 * fetch. Call it before `loadAsync`, so a request that cannot be built rejects without
 * reaching three.
 *
 * three 0.187 `FileLoader.load` sets `loading[url] = []` (src/loaders/FileLoader.js line 121)
 * before `new Request(url, init)` (lines 130 to 136). When `new Request` throws, only the
 * `fetch` handlers at lines 280 and 304 would delete the entry, so they never run. Every later
 * load of that URL joins the entry at line 106 and never settles. Remove this function once
 * three builds the `Request` before it sets `loading[url]`.
 */
// oxlint-disable-next-line import/prefer-default-export
export function assertRequestUrl(loader: LoaderLike<unknown>, url: string): void {
  // Only three loaders go through `FileLoader`. A custom `loadAsync` may read the file
  // system with a relative path, which `new Request` would reject. The image loaders load
  // through an `<img>` or their own `fetch`, never through `FileLoader`.
  if (
    typeof globalThis.Request !== 'function' ||
    !(loader instanceof Loader) ||
    loader instanceof ImageLoader ||
    loader instanceof TextureLoader ||
    loader instanceof CubeTextureLoader ||
    loader instanceof ImageBitmapLoader
  ) {
    return;
  }

  // Build the URL the way `FileLoader.load` does at lines 82 and 84. The types say `path` is a
  // string, but three still checks for `undefined`, and so does this.
  const { path } = loader;
  // oxlint-disable-next-line typescript/no-unnecessary-condition
  const full = loader.manager.resolveURL(path === undefined ? url : path + url);

  // Build the same `Request` as lines 130 to 136, so a bad header or option throws here too.
  // The abort signal is left out, since it cannot make the constructor throw.
  // oxlint-disable-next-line no-new
  new Request(full, {
    headers: new Headers(loader.requestHeader),
    credentials: loader.withCredentials ? 'include' : 'same-origin',
    priority: loader.priority,
    cache: loader.cache,
  });
}
