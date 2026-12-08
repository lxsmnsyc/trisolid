import type { JSX } from '@solidjs/web';
import type { Component } from 'solid-js';
import { children, createEffect, createMemo, onCleanup, untrack } from 'solid-js';
import { Object3D } from 'three';
import { bindProps } from '../core/bind-props';
import { getAttach, setAttach, syncChildren } from '../core/sync-children';
import type { Attach, Object3DProps } from '../core/types';

type Constructor = abstract new (...args: any[]) => any;
type IsReadonly<T, K extends keyof T> =
  // Compares two generic function types: `U` is unused on purpose.
  // oxlint-disable-next-line typescript/no-unnecessary-type-parameters
  (<U>() => U extends { [Q in K]: T[K] } ? 1 : 2) extends <U>() => U extends {
    -readonly [Q in K]: T[K];
  }
    ? 1
    : 2
    ? false
    : true;
/** Keys trisolid manages itself, never settable as props. */
type ReservedKeys =
  | 'children'
  | 'parent'
  | 'id'
  | 'uuid'
  | 'type'
  | 'matrixWorld'
  | 'modelViewMatrix'
  | 'normalMatrix';
/** Writable, non-function, non-reserved instance properties. Keys starting with `is` (type guards) are dropped. */
export type WritableProps<T> = {
  [
    K in keyof T as K extends ReservedKeys | `is${string}`
      ? never
      : T[K] extends (...args: any[]) => any
        ? never
        : IsReadonly<T, K> extends true
          ? never
          : K
  ]?: PropValue<T[K]>;
};
/** A tuple is accepted wherever the property has `.set()`. */
type SetArgs<V> = V extends { set(...args: infer A): any } ? A : never;
/** The argument of a one-argument `.set()` overload, such as `ColorRepresentation`. */
type SingleArg<A> = A extends [infer S] ? S : never;
type Scalar<V> = V extends { setScalar(scalar: number): any } ? number : never;
/** Writable fields of a nested object, set one key at a time (`shadow={{ mapSize: [1024, 1024] }}`). */
type NestedProps<V> = V extends object
  ? { [K in keyof WritableProps<V>]?: WritableProps<V>[K] }
  : never;
/** The instance, a `.set()` argument tuple, a single `.set()` argument, a number where `.setScalar()` exists, or a partial object of its writable fields. */
export type PropValue<V> = V | SetArgs<V> | SingleArg<SetArgs<V>> | Scalar<V> | NestedProps<V>;

// `Attach` lives in core so `core/sync-children.ts` does not import primitives.
export type { Attach } from '../core/types';

/** Props of the component `createComponent(C)` returns, typed from the instance of `C`. */
export type ThreeProps<C extends Constructor> = (InstanceType<C> extends Object3D
  ? // `Object3DProps` re-adds these keys with the tuple and scale forms.
    Omit<WritableProps<InstanceType<C>>, keyof Object3DProps<any>>
  : // Materials and geometries keep `name`, `visible` and `userData`.
    WritableProps<InstanceType<C>>) & {
  args?: ConstructorParameters<C>;
  attach?: Attach<any, InstanceType<C>>;
  dispose?: false;
  ref?: InstanceType<C> | ((value: InstanceType<C>) => void);
  children?: JSX.Element;
  // `{}` adds no props for classes that are not `Object3D`.
  // oxlint-disable-next-line typescript/no-empty-object-type
} & (InstanceType<C> extends Object3D ? Object3DProps<InstanceType<C>> : {});

/** The props `createComponent` handles itself, so `bindProps` does not set them. */
const OWN_KEYS: ReadonlySet<string> = new Set(['args', 'attach', 'dispose']);

/** The slots where a prop wins over a child. Other attach paths never clash with a prop. */
const PROP_SLOTS: ReadonlySet<string> = new Set(['geometry', 'material']);

/**
 * Flattens resolved children and drops the ones that attach to the `geometry` or `material`
 * slot while a prop holds it (`<Mesh geometry={x}><BoxGeometry /></Mesh>`). The prop wins while it is set, and the child
 * attaches again when the prop becomes `undefined`. Reads each prop it checks, so it tracks it.
 */
function dropShadowed(value: unknown, props: object, out: unknown[]): unknown[] {
  if (Array.isArray(value)) {
    for (const item of value) {
      dropShadowed(item, props, out);
    }
    return out;
  }
  if (typeof value === 'object' && value !== null && !(value instanceof Object3D)) {
    const attach = getAttach(value);
    if (
      typeof attach === 'string' &&
      PROP_SLOTS.has(attach) &&
      Reflect.get(props, attach) !== undefined
    ) {
      return out;
    }
  }
  out.push(value);
  return out;
}

/**
 * Syncs the children of `props` into `instance`: `Object3D`s into `instance.children`, the rest
 * into their attach slots. A geometry or material prop wins over a child of the same slot while
 * it is set. Call it in the component body, after `bindProps`.
 */
export function syncInstanceChildren(instance: object, props: { children?: JSX.Element }): void {
  const resolved = children(() => props.children);
  syncChildren(instance, () => dropShadowed(resolved(), props, []));
}

function construct(Class: Constructor, args: readonly unknown[]): object {
  const made: unknown = Reflect.construct(Class, args);
  if (typeof made !== 'object' || made === null) {
    throw new TypeError('trisolid: createComponent needs a class that builds an object');
  }
  return made;
}

/**
 * Makes a component for any Three class. The component returns its instance, binds each prop on
 * its own and syncs its children. A change of `args` or `attach` builds a new instance, which the
 * parent swaps in, and the old one is disposed after the swap. Call it at module top level with
 * `@__PURE__`.
 */
export function createComponent<C extends Constructor>(Class: C): Component<ThreeProps<C>> {
  return function ThreeComponent(props: ThreeProps<C>): JSX.Element {
    // Instances built and not yet disposed. The effect disposes each after the swap. The cleanup
    // below disposes the ones the effect never reached, such as a component disposed before its
    // first flush.
    const live = new Set<object>();
    function disposeOnce(created: object): void {
      if (!live.delete(created) || untrack(() => props.dispose) === false) {
        return;
      }
      const dispose: unknown = Reflect.get(created, 'dispose');
      if (typeof dispose === 'function') {
        Reflect.apply(dispose, created, []);
      }
    }
    onCleanup(() => {
      // Deleting the current entry while iterating a `Set` is safe.
      for (const created of live) {
        disposeOnce(created);
      }
    });

    // The memo owns the effects of one instance, so a rebuild disposes them with it.
    const instance = createMemo((): object => {
      const args: readonly unknown[] | undefined = props.args;
      const { attach } = props;
      return untrack(() => {
        const object = construct(Class, args ?? []);
        setAttach(object, attach);
        bindProps(object, props, OWN_KEYS);
        syncInstanceChildren(object, props);
        live.add(object);
        return object;
      });
    });

    // User effects run after the parent's render effect has swapped the instances.
    createEffect(instance, (created) => () => {
      disposeOnce(created);
    });

    // The memo accessor is the element: the parent resolves it, as it does for `Show`.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    return instance as unknown as JSX.Element;
  };
}
