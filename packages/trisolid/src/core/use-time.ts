import type { Accessor } from 'solid-js';
import { throwNotImplemented } from '../not-implemented';

/** Where `useTime` counts from. */
export interface UseTimeOptions {
  /** `canvas` (default): seconds since the canvas started. `mount`: seconds since the caller mounted. */
  from?: 'canvas' | 'mount';
}

/**
 * Elapsed seconds of the canvas timer as an accessor, set once per rendered frame before
 * `useFrame` callbacks run. Read it in a prop binding (`rotation={[0, time(), 0]}`). It never
 * requests frames on its own. Throws outside a `Canvas`.
 */
// oxlint-disable-next-line import/prefer-default-export
export function useTime(_options?: UseTimeOptions): Accessor<number> {
  return throwNotImplemented('useTime');
}
