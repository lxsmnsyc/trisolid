import type { JSX } from '@solidjs/web';
import { createMemo, untrack } from 'solid-js';
import type { Object3D } from 'three';
import { bindProps } from '../core/bind-props';
import { syncInstanceChildren } from './create-component';
import type { ThreeProps } from './create-component';

/** Props of `Primitive<T>`: the object, plus the writable fields and common props of `T`. */
export type PrimitiveProps<T extends Object3D> = { object: T } & Omit<
  ThreeProps<abstract new (...args: unknown[]) => T>,
  'args' | 'attach' | 'dispose'
>;

/** The props `Primitive` handles itself, so `bindProps` does not set them on the object. */
const OWN_KEYS: ReadonlySet<string> = new Set(['object']);

/**
 * Returns an object the user created or loaded, with the same props, events and children as a
 * built-in component. trisolid never disposes it. A new `object` swaps the returned one.
 */
// oxlint-disable-next-line import/prefer-default-export
export function Primitive<T extends Object3D>(props: PrimitiveProps<T>): JSX.Element {
  // The memo owns the effects of one object, so a new `object` disposes them with it.
  const object = createMemo((): T => {
    const { object: current } = props;
    return untrack(() => {
      bindProps(current, props, OWN_KEYS);
      syncInstanceChildren(current, props);
      return current;
    });
  });

  // The memo accessor is the element: the parent resolves it, as it does for `Show`.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return object as unknown as JSX.Element;
}
