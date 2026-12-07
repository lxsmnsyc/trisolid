import type { Object3D } from 'three';
import { throwNotImplemented } from '../not-implemented';
import type { ThreeState } from './types';

/** Reads the state of the enclosing `Canvas`. Throws outside a `Canvas`. */
export function useThree(): ThreeState {
  return throwNotImplemented('useThree');
}

/** Reads `ParentContext` with an error that names trisolid. Throws outside a `Canvas`. */
export function useParent(): Object3D {
  return throwNotImplemented('useParent');
}
