// The handle is untyped inside, and the signature gives callers its types.
/* oxlint-disable typescript/no-unsafe-type-assertion, typescript/no-unsafe-return */
import type { Asset, LoaderClass, Result } from './use-loader';

/**
 * Binds a loader to a URL, so a module can export a value ready for `useLoader`. The same
 * three arguments share a cache entry with the loader-and-URL form.
 */
// oxlint-disable-next-line import/prefer-default-export
export function asset<L extends LoaderClass<any>>(
  Loader: L,
  url: string,
  extend?: (loader: InstanceType<L>) => void,
): Asset<Result<L>> {
  // `extend` takes the concrete loader type. The handle only needs it as a loader.
  const handle: Asset<any> = { url, Loader, extend: extend as Asset<any>['extend'] };
  return handle;
}
