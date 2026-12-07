import type { Object3D } from 'three';
import type { EventProps } from './types';

/**
 * Makes `object` raycast for pointer events and calls `handlers` on hits, until the owner is
 * disposed. Handlers are read when the event fires.
 */
// oxlint-disable-next-line import/prefer-default-export
export function useEvents(_object: Object3D, _handlers: EventProps): void {
  // Stub: registers nothing until the `events` node lands. It does not throw, so
  // `core-runtime` can forward event props before then.
}
