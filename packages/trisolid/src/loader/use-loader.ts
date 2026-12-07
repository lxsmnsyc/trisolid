import type { Accessor } from 'solid-js';
import { throwNotImplemented } from '../not-implemented';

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
  readonly extend?: (loader: LoaderLike<T>) => void;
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

/**
 * Loads assets through any Three loader. The accessor suspends the nearest `<Loading>`
 * until the asset arrives. Works outside a `Canvas`.
 */
export const useLoader: UseLoader = /* @__PURE__ */ Object.assign(
  // A named function expression keeps `useLoader.name` for stack traces.
  // oxlint-disable-next-line eslint/prefer-arrow-callback
  function useLoader(): never {
    return throwNotImplemented('useLoader');
  },
  {
    preload(): void {
      throwNotImplemented('useLoader.preload');
    },
    clear(): void {
      throwNotImplemented('useLoader.clear');
    },
  },
);
