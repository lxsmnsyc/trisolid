import type { Accessor } from 'solid-js';
import { throwNotImplemented } from '../not-implemented';
import type { Attach } from './types';

/**
 * Records where a child that is not an `Object3D` goes on its parent. The child calls it when it
 * is created. The parent reads it when it syncs, so the child never touches its parent.
 */
export function setAttach(_child: object, _attach: Attach | undefined): void {
  throwNotImplemented('setAttach');
}

/**
 * Reads the slot recorded with `setAttach`, or the default: geometries go to `geometry` and
 * materials to `material`. `undefined` means the child has no slot and is skipped.
 */
export function getAttach(_child: object): Attach | undefined {
  return throwNotImplemented('getAttach');
}

/**
 * Keeps `parent` in sync with `resolved` from one render effect, the way `insert` keeps DOM
 * children in sync. The caller resolves its children with `children(() => props.children)` and
 * passes that accessor. The compute reads `resolved()`. The apply adds objects that appear,
 * removes objects that go, and puts the `Object3D` results in resolved order inside
 * `parent.children`, in the slots they hold. Other results go into their attach slot: a key, a
 * dotted path (`attributes.position` calls `setAttribute`) or a function that returns the detach
 * step. `null`, `undefined` and booleans are skipped. A DOM node or a string gets a dev warning and is skipped. Disposing the owner
 * takes every synced child off `parent`.
 */
export function syncChildren(_parent: object, _resolved: Accessor<unknown>): void {
  throwNotImplemented('syncChildren');
}
