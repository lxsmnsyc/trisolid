// The overload implementation reads untyped arguments, and the overloads give callers their types.
/* oxlint-disable typescript/no-unsafe-assignment, typescript/no-unsafe-member-access, typescript/no-unsafe-call, typescript/no-unsafe-return */
import type { Accessor } from 'solid-js';
import { createMemo } from 'solid-js';
import { assertRequestUrl } from './assert-request-url';

export interface LoaderLike<T> {
  loadAsync(url: string, onProgress?: (event: ProgressEvent) => void): Promise<T>;
}
export type LoaderClass<T> = new (...args: any[]) => LoaderLike<T>;
/** What a loader class loads. Not exported from `src/index.ts`. */
export type Result<L> = L extends LoaderClass<infer T> ? T : never;
/** Not exported from `src/index.ts`. */
export type Input = string | string[];

/** A loader and a URL in one value, made by `asset()`. */
export interface Asset<T> {
  readonly url: string;
  readonly Loader: LoaderClass<T>;
  /** Method syntax, so `Asset<T>` is covariant in `T` (`Asset<DataTexture>` is an `Asset<Texture>`). */
  extend?(loader: LoaderLike<T>): void;
}

export interface UseLoader {
  <T>(input: Asset<T> | Accessor<Asset<T>>): Accessor<T>;
  <T>(input: Asset<T>[] | Accessor<Asset<T>[]>): Accessor<T[]>;
  <L extends LoaderClass<any>, I extends Input>(
    Loader: L,
    input: I | Accessor<I>,
    extend?: (loader: InstanceType<L>) => void,
  ): Accessor<I extends string[] ? Result<L>[] : Result<L>>;
  preload<L extends LoaderClass<any>>(
    Loader: L,
    input: Input,
    extend?: (loader: InstanceType<L>) => void,
  ): void;
  preload(input: Asset<any> | Asset<any>[]): void;
  // `L` keeps the signature in step with `preload`.
  // oxlint-disable-next-line typescript/no-unnecessary-type-parameters
  clear<L extends LoaderClass<any>>(Loader: L, input: Input): void;
  clear(input: Asset<any> | Asset<any>[]): void;
}

type Extend = ((loader: any) => void) | undefined;

interface Request {
  Loader: LoaderClass<any>;
  extend: Extend;
  url: string;
}

interface Cache {
  loader: LoaderLike<any>;
  results: Map<string, Promise<any>>;
}

interface ClassCaches {
  // The slot for a call with no `extend`.
  plain?: Cache;
  // Held weakly by extend function, so a dropped function frees its loader and results.
  byExtend: WeakMap<(loader: any) => void, Cache>;
  // Every cache of the class, so `clear(Loader, url)` reaches all extend functions.
  all: Set<WeakRef<Cache>>;
}

const caches = new WeakMap<LoaderClass<any>, ClassCaches>();

function isLoaderClass(value: any): value is LoaderClass<any> {
  return typeof value === 'function' && typeof value.prototype?.loadAsync === 'function';
}

function getCache(Loader: LoaderClass<any>, extend: Extend): Cache {
  let forClass = caches.get(Loader);
  if (!forClass) {
    forClass = { byExtend: new WeakMap(), all: new Set() };
    caches.set(Loader, forClass);
  }

  // One loader instance per class and extend function.
  let cache = extend ? forClass.byExtend.get(extend) : forClass.plain;
  if (!cache) {
    const loader = new Loader();
    extend?.(loader);
    cache = { loader, results: new Map() };
    forClass.all.add(new WeakRef(cache));
    if (extend) {
      forClass.byExtend.set(extend, cache);
    } else {
      forClass.plain = cache;
    }
  }
  return cache;
}

// The same promise must reach every reader, so this cannot be `async`.
// oxlint-disable-next-line typescript/promise-function-async
function loadRequest(request: Request): Promise<any> {
  const cache = getCache(request.Loader, request.extend);
  const cached = cache.results.get(request.url);
  if (cached) {
    return cached;
  }

  // A synchronous throw from `loadAsync` becomes a rejection like any other failure.
  // A URL three's `FileLoader` cannot parse rejects before `loadAsync` runs.
  const { results, loader } = cache;
  const { url } = request;
  const result = new Promise<any>((resolve) => {
    assertRequestUrl(loader, url);
    resolve(loader.loadAsync(url));
  });
  results.set(url, result);

  // A failed load leaves the cache, so the next read tries again.
  result.catch(() => {
    if (results.get(url) === result) {
      results.delete(url);
    }
  });
  return result;
}

/** Turns the arguments of any overload into requests, and says whether the input was a list. */
function readRequests(first: any, second: any, third: any): { requests: Request[]; list: boolean } {
  // Loader and input form.
  if (isLoaderClass(first)) {
    if (second === undefined) {
      throw new TypeError('trisolid: useLoader needs a URL');
    }
    const Loader: LoaderClass<any> = first;
    const extend: Extend = third;
    if (Array.isArray(second)) {
      const requests: Request[] = [];
      for (const url of second) {
        requests.push({ Loader, extend, url });
      }
      return { requests, list: true };
    }
    return { requests: [{ Loader, extend, url: second }], list: false };
  }

  // Handle form.
  if (Array.isArray(first)) {
    const requests: Request[] = [];
    for (const handle of first) {
      requests.push({ Loader: handle.Loader, extend: handle.extend, url: handle.url });
    }
    return { requests, list: true };
  }
  const handle: Asset<any> = first;
  return {
    // `extend` is called later with the loader as its argument and never reads `this`.
    // oxlint-disable-next-line typescript/unbound-method
    requests: [{ Loader: handle.Loader, extend: handle.extend, url: handle.url }],
    list: false,
  };
}

function readInput(value: any): any {
  return typeof value === 'function' ? value() : value;
}

// oxlint-disable-next-line typescript/promise-function-async
function loadAll(requests: Request[], list: boolean): Promise<any> {
  if (!list) {
    return loadRequest(requests[0]);
  }
  const results: Promise<any>[] = [];
  for (const request of requests) {
    results.push(loadRequest(request));
  }
  return Promise.all(results);
}

function useLoaderImpl(first: any, second?: any, third?: any): Accessor<any> {
  // The memo reads the input accessor, so a changed URL loads the new asset.
  const loaderForm = isLoaderClass(first);
  if (loaderForm && second === undefined) {
    throw new TypeError('trisolid: useLoader needs a URL');
  }
  return createMemo(async () => {
    // Loader and input form: `first` is a class, so only `second` can be an accessor.
    // Handle form: `first` is an asset, a list, or an accessor of either.
    const { requests, list } = loaderForm
      ? readRequests(first, readInput(second), third)
      : readRequests(readInput(first), undefined, undefined);
    return loadAll(requests, list);
  });
}

function preload(first: any, second?: any, third?: any): void {
  const { requests } = readRequests(first, second, third);
  for (const request of requests) {
    // A failed preload is not cached, and the next read reports its own error.
    loadRequest(request).catch(() => undefined);
  }
}

function clear(first: any, second?: any): void {
  const loaderForm = isLoaderClass(first);
  const { requests } = readRequests(first, second, undefined);
  for (const { Loader, extend, url } of requests) {
    const forClass = caches.get(Loader);
    if (!forClass) {
      continue;
    }

    // A handle names one extend function. Loader and URL clears every extend of the class.
    if (!loaderForm) {
      const cache = extend ? forClass.byExtend.get(extend) : forClass.plain;
      cache?.results.delete(url);
      continue;
    }
    for (const ref of forClass.all) {
      const cache = ref.deref();
      if (cache) {
        cache.results.delete(url);
      } else {
        forClass.all.delete(ref);
      }
    }
  }
}

/**
 * Loads assets through any Three loader. The accessor suspends the nearest `<Loading>`
 * until the asset arrives. Works outside a `Canvas`.
 */
export const useLoader: UseLoader = /* @__PURE__ */ Object.assign(
  // A named function expression keeps `useLoader.name` for stack traces.
  // oxlint-disable-next-line eslint/prefer-arrow-callback
  function useLoader(first: any, second?: any, third?: any): Accessor<any> {
    return useLoaderImpl(first, second, third);
  },
  { preload, clear },
) as UseLoader;
