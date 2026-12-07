import type { Accessor } from 'solid-js';
import { DEV, createRenderEffect, onCleanup } from 'solid-js';
import {
  BufferAttribute,
  BufferGeometry,
  InterleavedBufferAttribute,
  Material,
  Object3D,
} from 'three';
import type { Attach } from './types';
import { findThree } from './use-three';

const attachments = new WeakMap<object, Attach>();

/**
 * Records where a child that is not an `Object3D` goes on its parent. The child calls it when it
 * is created. The parent reads it when it syncs, so the child never touches its parent.
 */
export function setAttach(child: object, attach: Attach | undefined): void {
  if (attach === undefined) {
    attachments.delete(child);
  } else {
    attachments.set(child, attach);
  }
}

/**
 * Reads the slot recorded with `setAttach`, or the default: geometries go to `geometry` and
 * materials to `material`. `undefined` means the child has no slot and is skipped.
 */
export function getAttach(child: object): Attach | undefined {
  const attach = attachments.get(child);
  if (attach !== undefined) {
    return attach;
  }
  if (child instanceof BufferGeometry) {
    return 'geometry';
  }
  if (child instanceof Material) {
    return 'material';
  }
  return undefined;
}

function warn(message: string): void {
  if (DEV) {
    // oxlint-disable-next-line no-console
    console.warn(`trisolid: ${message}`);
  }
}

function isObject3D(value: unknown): value is Object3D {
  return value instanceof Object3D;
}

function isAttribute(value: unknown): value is BufferAttribute | InterleavedBufferAttribute {
  return value instanceof BufferAttribute || value instanceof InterleavedBufferAttribute;
}

/** Puts every value of a resolved children tree that is an object into `out`, in order. */
function collectChildren(value: unknown, out: unknown[]): unknown[] {
  if (Array.isArray(value)) {
    for (const item of value) {
      collectChildren(item, out);
    }
  } else if (value !== null && value !== undefined && typeof value !== 'boolean') {
    out.push(value);
  }
  return out;
}

/** Whether the objects of `synced` already sit in `parent.children` in `next` order. */
function isInOrder(
  parent: Object3D,
  next: readonly Object3D[],
  synced: ReadonlySet<Object3D>,
): boolean {
  let index = 0;
  for (const child of parent.children) {
    if (synced.has(child)) {
      if (child !== next[index]) {
        return false;
      }
      index++;
    }
  }
  return index === next.length;
}

/**
 * Puts the synced objects in `next` order inside `parent.children`, in the slots they already
 * hold, so objects the sync does not own keep their places. `reconcileArrays` in `@solidjs/web`
 * keeps DOM order the same way. `slots` is a buffer the caller reuses.
 */
function placeInOrder(
  parent: Object3D,
  next: readonly Object3D[],
  synced: ReadonlySet<Object3D>,
  slots: number[],
): void {
  // Find the slots the synced objects hold, in child order.
  slots.length = 0;
  for (const [index, child] of parent.children.entries()) {
    if (synced.has(child)) {
      slots.push(index);
    }
  }

  // Write the objects back into those slots in resolved order.
  for (const [index, slot] of slots.entries()) {
    parent.children[slot] = next[index];
  }
}

/**
 * Takes the objects of `objects` that are not in `kept` off `parent`. One object goes through
 * `parent.remove`. Several are removed in one pass over `parent.children`, with the same
 * `removed` and `childremoved` events `remove` sends. `removing` is a buffer the caller reuses.
 */
function removeObjects(
  parent: Object3D,
  objects: readonly Object3D[],
  kept: ReadonlySet<Object3D>,
  removing: Set<Object3D>,
): void {
  // Only objects still on this parent are removed. One moved elsewhere is left alone.
  removing.clear();
  for (const object of objects) {
    if (!kept.has(object) && object.parent === parent) {
      removing.add(object);
    }
  }
  if (removing.size === 0) {
    return;
  }
  if (removing.size === 1) {
    for (const object of removing) {
      parent.remove(object);
    }
    return;
  }

  // Compact `parent.children` in place. The write index never passes the read index.
  const { children: list } = parent;
  let write = 0;
  for (const child of list) {
    if (!removing.has(child)) {
      list[write] = child;
      write++;
    }
  }
  list.length = write;

  for (const object of removing) {
    object.parent = null;
    object.dispatchEvent({ type: 'removed' });
    parent.dispatchEvent({ type: 'childremoved', child: object });
  }
}

/**
 * Attaches `child` at a dotted `path` on `parent` and returns the detach step. The detach step
 * puts the previous value back, if the slot still holds `child`.
 */
function attachToPath(parent: object, path: string, child: object): () => void {
  // Walk to the object that holds the last key.
  const keys = path.split('.');
  const last = keys.pop() ?? path;
  let owner: object = parent;
  let container: object = parent;
  for (const key of keys) {
    const next: unknown = Reflect.get(container, key);
    if (typeof next !== 'object' || next === null) {
      warn(`cannot attach to "${path}": "${key}" is not an object`);
      return () => {};
    }
    owner = container;
    container = next;
  }

  // `attributes.<name>` on a geometry goes through `setAttribute`, which keeps its bookkeeping.
  if (keys.at(-1) === 'attributes' && owner instanceof BufferGeometry && isAttribute(child)) {
    const geometry = owner;
    const previous: unknown = Reflect.get(geometry.attributes, last);
    geometry.setAttribute(last, child);
    return () => {
      if (Reflect.get(geometry.attributes, last) === child) {
        if (isAttribute(previous)) {
          geometry.setAttribute(last, previous);
        } else {
          geometry.deleteAttribute(last);
        }
      }
    };
  }

  const previous: unknown = Reflect.get(container, last);
  Reflect.set(container, last, child);
  return () => {
    if (Reflect.get(container, last) === child) {
      Reflect.set(container, last, previous);
    }
  };
}

function attachChild(parent: object, child: object, attach: Attach): () => void {
  if (typeof attach === 'function') {
    return attach(parent, child);
  }
  return attachToPath(parent, attach, child);
}

/**
 * Splits resolved children into `objects` and `attached`, warning about the rest. The caller
 * passes empty buffers it reuses, `seen` included.
 */
function sortChildren(
  parent: object,
  values: readonly unknown[],
  objects: Object3D[],
  attached: object[],
  seen: Set<unknown>,
): void {
  seen.clear();
  for (const value of values) {
    // The same object twice in one result is synced once.
    if (seen.has(value)) {
      continue;
    }
    seen.add(value);

    if (isObject3D(value)) {
      if (isObject3D(parent)) {
        objects.push(value);
      } else {
        warn('an Object3D child needs an Object3D parent and was skipped');
      }
    } else if (typeof value !== 'object' || value === null || value instanceof Node) {
      warn(`a ${value instanceof Node ? 'DOM node' : typeof value} child was skipped`);
    } else if (getAttach(value) === undefined) {
      warn('a child that is not an Object3D and has no attach slot was skipped');
    } else {
      attached.push(value);
    }
  }
}

/**
 * Keeps `parent` in sync with `resolved` from one render effect, the way `insert` keeps DOM
 * children in sync. The caller resolves its children with `children(() => props.children)` and
 * passes that accessor. The compute reads `resolved()`. The apply adds objects that appear,
 * removes objects that go, and puts the `Object3D` results in resolved order inside
 * `parent.children`, in the slots they hold. Other results go into their attach slot: a key, a
 * dotted path (`attributes.position` calls `setAttribute`) or a function that returns the detach
 * step. `null`, `undefined` and booleans are skipped. A DOM node or a string gets a dev warning
 * and is skipped. Disposing the owner takes every synced child off `parent`.
 *
 * Detach steps run before attach steps, so a child that replaces another in the same slot
 * restores nothing over it. Each apply calls the canvas's `invalidate()`.
 */
export function syncChildren(parent: object, resolved: Accessor<unknown>): void {
  const three = findThree();
  const detachSteps = new Map<object, () => void>();

  // Buffers reused by every apply. `objects` and `spare` swap after each apply.
  let objects: Object3D[] = [];
  let spare: Object3D[] = [];
  const attached: object[] = [];
  const seen = new Set<unknown>();
  const keptAttached = new Set<object>();
  const keptObjects = new Set<Object3D>();
  const had = new Set<Object3D>();
  const removing = new Set<Object3D>();
  const slots: number[] = [];

  createRenderEffect(
    () => collectChildren(resolved(), []),
    (values) => {
      const nextObjects = spare;
      nextObjects.length = 0;
      attached.length = 0;
      sortChildren(parent, values, nextObjects, attached, seen);

      // Detach the values that went, then attach the new ones. Kept ones are not touched.
      keptAttached.clear();
      for (const child of attached) {
        keptAttached.add(child);
      }
      for (const [child, detach] of detachSteps) {
        if (!keptAttached.has(child)) {
          detachSteps.delete(child);
          detach();
        }
      }
      for (const child of attached) {
        const attach = getAttach(child);
        if (!detachSteps.has(child) && attach !== undefined) {
          detachSteps.set(child, attachChild(parent, child, attach));
        }
      }

      // Remove the objects that went and add the new ones, then order them all.
      if (isObject3D(parent)) {
        keptObjects.clear();
        for (const object of nextObjects) {
          keptObjects.add(object);
        }
        removeObjects(parent, objects, keptObjects, removing);
        had.clear();
        for (const object of objects) {
          had.add(object);
        }
        for (const object of nextObjects) {
          if (!had.has(object)) {
            parent.add(object);
          }
        }
        if (!isInOrder(parent, nextObjects, keptObjects)) {
          placeInOrder(parent, nextObjects, keptObjects, slots);
        }
      }
      spare = objects;
      objects = nextObjects;

      three?.invalidate();
    },
  );

  // The parent may be a scene the user owns, so every synced child is taken off on dispose.
  onCleanup(() => {
    if (isObject3D(parent)) {
      keptObjects.clear();
      removeObjects(parent, objects, keptObjects, removing);
    }
    objects = [];
    spare = [];
    for (const detach of detachSteps.values()) {
      detach();
    }
    detachSteps.clear();
  });
}
