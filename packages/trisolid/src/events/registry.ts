import type { Intersection, Object3D } from 'three';
import type { ThreeState } from '../core/types';
import type { EventProps } from './types';

/** One hover record: the object, and the latest hit that reached it. */
export interface HoverEntry {
  object: Object3D;
  hit: Intersection;
}

/** One target record: the nearest object with a handler on a hit's path. */
export interface TargetEntry extends HoverEntry {
  /** The objects `onPointerOver` was fired on, so `onPointerOut` fires on the same ones. */
  path: Object3D[];
}

/**
 * The objects of one canvas that have handler sets, and the pointer state that refers to them.
 * `useEvents` adds and removes handler sets. `connectEvents` raycasts against `active` only.
 */
export interface EventRegistry {
  /** Handler sets per object, in registration order. Each set is read when an event fires. */
  readonly handlers: Map<Object3D, EventProps[]>;
  /** Objects with at least one handler now, with the number of handler sets that have one. */
  readonly active: Map<Object3D, number>;
  /** Objects whose enter has fired and whose leave has not, keyed by `getHoverKey`. */
  readonly hovered: Map<string, HoverEntry>;
  /** Targets whose over has fired and whose out has not, keyed by `getHoverKey`. */
  readonly targets: Map<string, TargetEntry>;
  /** Objects reached by the last `pointerdown`, for the click rule. */
  readonly pressed: Set<Object3D>;
  /** The active objects with no active ancestor. `undefined` until computed again. */
  roots: Object3D[] | undefined;
  /** Clears `roots`. Listens for `added` and `removed` on every active object. */
  readonly invalidate: () => void;
  /** Set by `connectEvents`: fires out and leave for an object that loses its last set. */
  release: ((object: Object3D) => void) | undefined;
}

/** The keys of `EventProps`. */
export const EVENT_KEYS: readonly (keyof EventProps)[] = [
  'onClick',
  'onDoubleClick',
  'onContextMenu',
  'onPointerDown',
  'onPointerUp',
  'onPointerMove',
  'onPointerOver',
  'onPointerOut',
  'onPointerEnter',
  'onPointerLeave',
  'onWheel',
];

const registries = new WeakMap<ThreeState, EventRegistry>();

/** Returns the registry of the canvas that owns `state`, and creates it on first use. */
export function getRegistry(state: ThreeState): EventRegistry {
  let registry = registries.get(state);
  if (!registry) {
    const created: EventRegistry = {
      handlers: new Map(),
      active: new Map(),
      hovered: new Map(),
      targets: new Map(),
      pressed: new Set(),
      roots: undefined,
      invalidate() {
        created.roots = undefined;
      },
      release: undefined,
    };
    registry = created;
    registries.set(state, registry);
  }
  return registry;
}

/**
 * The key of a hover or target record. The instance index is part of the key only on the hit
 * object itself, so moving between instances of an `InstancedMesh` leaves one and enters the next.
 */
export function getHoverKey(object: Object3D, hit: Intersection): string {
  if (hit.object === object && hit.instanceId !== undefined) {
    return `${object.id}:${hit.instanceId}`;
  }
  return `${object.id}`;
}

/** Whether `handlers` holds at least one handler. Reads every key, so a caller can track them. */
export function hasHandler(handlers: EventProps): boolean {
  let found = false;
  for (const key of EVENT_KEYS) {
    if (typeof handlers[key] === 'function') {
      found = true;
    }
  }
  return found;
}

/** Adds a handler set to `object`. */
export function addHandlers(registry: EventRegistry, object: Object3D, handlers: EventProps): void {
  let list = registry.handlers.get(object);
  if (!list) {
    list = [];
    registry.handlers.set(object, list);
  }
  list.push(handlers);
}

/**
 * Removes a handler set from `object`. When it is the last one, out and leave fire for the
 * object first, while its handlers can still be read, and then every record of it is dropped.
 */
export function removeHandlers(
  registry: EventRegistry,
  object: Object3D,
  handlers: EventProps,
): void {
  const list = registry.handlers.get(object);
  if (!list) {
    return;
  }

  // The last set: release the hover state before the handlers go.
  if (list.length === 1 && list[0] === handlers) {
    registry.release?.(object);
  }

  // Remove this handler set only. Another `useEvents` call on the object keeps its own.
  const index = list.indexOf(handlers);
  if (index !== -1) {
    list.splice(index, 1);
  }
  if (list.length > 0) {
    return;
  }
  registry.handlers.delete(object);
  registry.pressed.delete(object);
  if (registry.active.delete(object)) {
    unwatch(registry, object);
  }
}

/** Counts one more (`1`) or one fewer (`-1`) handler set of `object` that has a handler. */
export function changeActive(registry: EventRegistry, object: Object3D, delta: 1 | -1): void {
  const count = (registry.active.get(object) ?? 0) + delta;
  if (count > 0) {
    if (!registry.active.has(object)) {
      object.addEventListener('added', registry.invalidate);
      object.addEventListener('removed', registry.invalidate);
      registry.roots = undefined;
    }
    registry.active.set(object, count);
  } else if (registry.active.delete(object)) {
    unwatch(registry, object);
  }
}

function unwatch(registry: EventRegistry, object: Object3D): void {
  object.removeEventListener('added', registry.invalidate);
  object.removeEventListener('removed', registry.invalidate);
  registry.roots = undefined;
}

/** Returns the active objects with no active ancestor, from the cache when it is valid. */
export function getRoots(registry: EventRegistry): Object3D[] {
  if (registry.roots) {
    return registry.roots;
  }
  const roots: Object3D[] = [];
  for (const object of registry.active.keys()) {
    let covered = false;
    for (let parent = object.parent; parent; parent = parent.parent) {
      if (registry.active.has(parent)) {
        covered = true;
        break;
      }
    }
    if (!covered) {
      roots.push(object);
    }
  }
  registry.roots = roots;
  return roots;
}
