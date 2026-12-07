import { createRenderEffect, onCleanup } from 'solid-js';
import type { Object3D } from 'three';
import { findThree } from '../core/use-three';
import { addHandlers, changeActive, getRegistry, hasHandler, removeHandlers } from './registry';
import type { EventProps } from './types';

/**
 * Makes `object` raycast for pointer events and calls `handlers` on hits, until the owner is
 * disposed. Handlers are read when the event fires. Outside a `Canvas` it does nothing.
 *
 * With a plain object (not a props object), only the keys it has when called are tracked. A
 * handler added later to that plain object is not raycast.
 */
// oxlint-disable-next-line import/prefer-default-export
export function useEvents(object: Object3D, handlers: EventProps): void {
  const three = findThree();
  if (!three) {
    return;
  }
  const registry = getRegistry(three);
  addHandlers(registry, object, handlers);

  // The object is raycast only while the set has a handler. The compute tracks every event
  // key, so a handler added or removed later through props moves the object in or out.
  let counted = false;
  createRenderEffect(
    () => hasHandler(handlers),
    (has) => {
      if (has !== counted) {
        counted = has;
        changeActive(registry, object, has ? 1 : -1);
      }
    },
  );

  onCleanup(() => {
    if (counted) {
      counted = false;
      changeActive(registry, object, -1);
    }
    removeHandlers(registry, object, handlers);
  });
}
