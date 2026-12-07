import { throwNotImplemented } from '../not-implemented';

/**
 * Sets one property the way props are set. A dash in `key` walks nested objects (`shadow-mapSize`).
 * Target property has `.set()` and value is an array: `.set(...value)`.
 * Target property has `.set()` and value is a number: `.setScalar(value)` when it exists, else `.set(value)`.
 * Target property has `.copy()` and value is an instance of the same class: `.copy(value)`.
 * Target property has `.set()` and value is anything else (`color="orange"`): `.set(value)`.
 * Otherwise: assignment.
 */
// oxlint-disable-next-line import/prefer-default-export
export function applyProp(_target: object, _key: string, _value: unknown): void {
  throwNotImplemented('applyProp');
}
