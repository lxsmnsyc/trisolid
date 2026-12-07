import type { JSX } from '@solidjs/web';
import type * as THREE from 'three';
import { throwNotImplemented } from '../not-implemented';
import type { ThreeProps } from './create-component';

/**
 * A `PerspectiveCamera`. With `makeDefault` it is the camera the canvas renders with, and
 * its aspect follows the canvas size. The previous camera comes back when it unmounts.
 */
export function PerspectiveCamera(
  _props: ThreeProps<typeof THREE.PerspectiveCamera> & { makeDefault?: boolean },
): JSX.Element {
  return throwNotImplemented('PerspectiveCamera');
}

/**
 * An `OrthographicCamera`. With `makeDefault` it is the camera the canvas renders with, and
 * its frustum follows the canvas size. The previous camera comes back when it unmounts.
 */
export function OrthographicCamera(
  _props: ThreeProps<typeof THREE.OrthographicCamera> & { makeDefault?: boolean },
): JSX.Element {
  return throwNotImplemented('OrthographicCamera');
}
