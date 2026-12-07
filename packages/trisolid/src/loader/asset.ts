import { throwNotImplemented } from '../not-implemented';
import type { Asset, LoaderClass, Result } from './use-loader';

/**
 * Binds a loader to a URL, so a module can export a value ready for `useLoader`. The same
 * three arguments share a cache entry with the loader-and-URL form.
 */
// oxlint-disable-next-line import/prefer-default-export
export function asset<L extends LoaderClass<any>>(
  _Loader: L,
  _url: string,
  _extend?: (loader: InstanceType<L>) => void,
): Asset<Result<L>> {
  return throwNotImplemented('asset');
}
