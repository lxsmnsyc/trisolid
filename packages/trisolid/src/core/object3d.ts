import type { Object3D } from 'three';
import { throwNotImplemented } from '../not-implemented';
import type { Object3DProps } from './types';

/**
 * Creates an object once, adds it to the parent, applies the common props and forwards
 * `ref`. Never read `props` in the calling body: pass it whole.
 */
// oxlint-disable-next-line import/prefer-default-export
export function useObject3D<T extends Object3D>(_create: () => T, _props: Object3DProps<T>): T {
  return throwNotImplemented('useObject3D');
}
