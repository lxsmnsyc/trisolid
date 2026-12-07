import { createRenderEffect, untrack } from 'solid-js';
import { Color, Object3D } from 'three';
import type { EventProps } from '../events/types';
import { useEvents } from '../events/use-events';
import { findThree } from './use-three';

/** The pointer-event props of events-api. `useEvents` handles them, so `bindProps` skips them. */
const EVENT_KEYS: ReadonlySet<string> = new Set([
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
]);

function hasMethod(value: object, name: string): boolean {
  return typeof Reflect.get(value, name) === 'function';
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/**
 * Sets one prop value on `target[key]`:
 * - An array on a target with `.set()`: `.set(...value)`.
 * - A number on a target with `.setScalar()`: `.setScalar(value)`.
 * - An instance of the target's class: `.copy(value)`.
 * - Any other value on a target with `.set()` (`color="orange"`): `.set(value)`.
 * - A plain object on a target that is an object without `.set()`: each key with these same
 *   rules, one level per key (`shadow={{ mapSize: [1024, 1024] }}`).
 * - Anything else: assignment.
 * `undefined` leaves the property at its last value. Keys are plain names: there are no dash paths.
 *
 * `.copy()` is used only on targets with `.set()`, such as vectors and colors. A geometry or
 * material value replaces the current one, so an object passed in is never written into.
 */
export function setProp(target: object, key: string, value: unknown): void {
  if (value === undefined) {
    return;
  }

  // Settable values (vectors, eulers, colors, quaternions, matrices) are updated in place.
  const current: unknown = Reflect.get(target, key);
  if (typeof current === 'object' && current !== null && current !== value) {
    if (hasMethod(current, 'set')) {
      // An instance of another class replaces the value (a `Texture` where a `Color` is).
      if (isOtherInstance(current, value)) {
        Reflect.set(target, key, value);
      } else {
        setValue(current, value);
      }
      return;
    }
    if (isPlainObject(value)) {
      for (const nestedKey of Object.keys(value)) {
        setProp(current, nestedKey, value[nestedKey]);
      }
      return;
    }
  }

  Reflect.set(target, key, value);
}

/** Whether `value` is a class instance that is not an instance of `current`'s class. */
function isOtherInstance(current: object, value: unknown): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    !isPlainObject(value) &&
    !(value instanceof current.constructor)
  );
}

function callMethod(target: object, name: string, args: readonly unknown[]): void {
  const method: unknown = Reflect.get(target, name);
  if (typeof method === 'function') {
    Reflect.apply(method, target, args);
  }
}

/** Applies `value` to a target that has `.set()`. */
function setValue(current: object, value: unknown): void {
  if (Array.isArray(value)) {
    const args: readonly unknown[] = value;
    callMethod(current, 'set', args);
  } else if (
    typeof value === 'number' &&
    hasMethod(current, 'setScalar') &&
    // `Color.setScalar` sets a gray level, so a number on a color is a hex value for `.set()`.
    !(current instanceof Color)
  ) {
    callMethod(current, 'setScalar', [value]);
  } else if (hasMethod(current, 'copy') && value instanceof current.constructor) {
    callMethod(current, 'copy', [value]);
  } else {
    callMethod(current, 'set', [value]);
  }
}

function isObject3D(value: unknown): value is Object3D {
  return value instanceof Object3D;
}

/**
 * Binds every key of `props` not in `skip` to `target`, each with its own `createRenderEffect`.
 * The compute reads `props[key]`, the apply calls `setProp` and the canvas's `invalidate()`.
 * With nothing pending, the first apply runs during the call, so `target` is configured before
 * its parent attaches it. A pending value makes the nearest `<Loading>` pending. Call it inside
 * a `Canvas`, and never read `props` in the calling body.
 *
 * `children` is never bound: `syncChildren` handles it. Event props (`onClick` and the rest of
 * `EventProps`) are not set. For an `Object3D` target, `props` always goes to `useEvents`, which
 * reads the handlers when an event fires. A function `ref` is called once with `target`, after
 * the first applies.
 */
export function bindProps(target: object, props: object, skip: ReadonlySet<string>): void {
  const three = findThree();

  // The key set is read once. A key added later by a dynamic spread is not bound.
  const keys = untrack(() => Object.keys(props));
  for (const key of keys) {
    if (key === 'children' || key === 'ref' || skip.has(key) || EVENT_KEYS.has(key)) {
      continue;
    }
    createRenderEffect(
      (): unknown => Reflect.get(props, key),
      (value) => {
        setProp(target, key, value);
        three?.invalidate();
      },
    );
  }

  // Called even with no event key yet, so a handler added later through a spread still works.
  if (isObject3D(target)) {
    const handlers: EventProps = props;
    useEvents(target, handlers);
  }

  // The compiler turns `ref={x}` into a function prop, so only functions are called.
  if (!skip.has('ref')) {
    const ref: unknown = untrack((): unknown => Reflect.get(props, 'ref'));
    if (typeof ref === 'function') {
      Reflect.apply(ref, undefined, [target]);
    }
  }
}
