import type { JSX } from '@solidjs/web';
import type { Group, Object3D } from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Object3DProps } from '../core/types';
import { throwNotImplemented } from '../not-implemented';

export interface BoundsApi {
  refresh(object?: Object3D): void;
  fit(): void;
}

export type BoundsProps = Object3DProps<Group> & {
  /** Fits on mount. Defaults to `true`. */
  fit?: boolean;
  /** Fits again on resize. */
  observe?: boolean;
  /** Sets the camera's `near` and `far` to the box. */
  clip?: boolean;
  /** Defaults to `1.2`. */
  margin?: number;
  /** Its target moves to the box center on each fit. */
  controls?: OrbitControls;
  children?: JSX.Element;
};

/** Returns a `Group`, and moves the default camera so its children fill the view. */
export function Bounds(_props: BoundsProps): JSX.Element {
  return throwNotImplemented('Bounds');
}

/** Returns the API of the nearest `<Bounds>`. */
export function useBounds(): BoundsApi {
  return throwNotImplemented('useBounds');
}
