import type { JSX } from '@solidjs/web';
import type { Object3D } from 'three';
import type { Object3DProps } from '../core/types';
import { throwNotImplemented } from '../not-implemented';

/**
 * Returns an object the user created or loaded, with the same props, events and children as a
 * built-in component. trisolid never disposes it.
 */
// oxlint-disable-next-line import/prefer-default-export
export function Primitive(_props: { object: Object3D } & Object3DProps<Object3D>): JSX.Element {
  return throwNotImplemented('Primitive');
}
