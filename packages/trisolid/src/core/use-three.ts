import { throwNotImplemented } from '../not-implemented';
import type { ThreeState } from './types';

/** Reads the state of the enclosing `Canvas`. Throws outside a `Canvas`. */
// oxlint-disable-next-line import/prefer-default-export
export function useThree(): ThreeState {
  return throwNotImplemented('useThree');
}
