import { throwNotImplemented } from '../not-implemented';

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
 */
export function setProp(_target: object, _key: string, _value: unknown): void {
  throwNotImplemented('setProp');
}

/**
 * Binds every key of `props` not in `skip` to `target`, each with its own `createRenderEffect`.
 * The compute reads `props[key]`, the apply calls `setProp` and the canvas's `invalidate()`.
 * With nothing pending, the first apply runs during the call, so `target` is configured before
 * its parent attaches it. A pending value makes the nearest `<Loading>` pending. Call it inside
 * a `Canvas`, and never read `props` in the calling body.
 */
export function bindProps(_target: object, _props: object, _skip: ReadonlySet<string>): void {
  throwNotImplemented('bindProps');
}
