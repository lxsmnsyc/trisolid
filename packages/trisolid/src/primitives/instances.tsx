import type { JSX } from '@solidjs/web';
import type { ColorRepresentation, InstancedMesh, Object3D } from 'three';
import type { Object3DProps } from '../core/types';
import { throwNotImplemented } from '../not-implemented';

/**
 * Draws its `Instance` children as one `InstancedMesh`. `limit` is the buffer size, fixed at
 * creation. `range` is how many instances to draw.
 */
export function Instances(
  _props: { limit?: number; range?: number } & Object3DProps<InstancedMesh>,
): JSX.Element {
  return throwNotImplemented('Instances');
}

/**
 * One copy inside `Instances`, with its own transform, color and pointer handlers. It returns an
 * `Object3D` that `Instances` reads and never adds to the scene.
 */
export function Instance(
  _props: Object3DProps<Object3D> & { color?: ColorRepresentation },
): JSX.Element {
  return throwNotImplemented('Instance');
}
