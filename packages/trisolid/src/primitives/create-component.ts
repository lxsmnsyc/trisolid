import type { JSX } from '@solidjs/web';
import type { Component } from 'solid-js';
import type { Object3D } from 'three';
import type { Attach, Object3DProps } from '../core/types';
import { throwNotImplemented } from '../not-implemented';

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
type WritableProps<T> = {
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
/** The instance, a `.set()` argument tuple, a single `.set()` argument, or a number where `.setScalar()` exists. */
type PropValue<V> = V | SetArgs<V> | SingleArg<SetArgs<V>> | Scalar<V>;

// `Attach` lives in core so `core/sync-children.ts` does not import primitives.
export type { Attach } from '../core/types';

/** Props of the component `createComponent(C)` returns, typed from the instance of `C`. */
export type ThreeProps<C extends Constructor> = Omit<
  WritableProps<InstanceType<C>>,
  keyof Object3DProps<any>
> & {
  args?: ConstructorParameters<C>;
  attach?: Attach<any, InstanceType<C>>;
  dispose?: false;
  ref?: InstanceType<C> | ((value: InstanceType<C>) => void);
  children?: JSX.Element;
  // `{}` adds no props for classes that are not `Object3D`.
  // oxlint-disable-next-line typescript/no-empty-object-type
} & (InstanceType<C> extends Object3D ? Object3DProps<InstanceType<C>> : {});

/**
 * Makes a component for any Three class. The component returns its instance, binds each prop on
 * its own and syncs its children. Call it at module top level with `@__PURE__`.
 */
export function createComponent<C extends Constructor>(_Class: C): Component<ThreeProps<C>> {
  // The stub component throws when rendered, so modules that call `createComponent` at
  // the top level still import.
  return function NotImplemented(): JSX.Element {
    return throwNotImplemented('createComponent');
  };
}
