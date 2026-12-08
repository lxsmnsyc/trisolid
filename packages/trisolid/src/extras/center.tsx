import type { JSX } from '@solidjs/web';
import type { Ref } from 'solid-js';
import type { Box3, Group } from 'three';
import type { Object3DProps } from '../core/types';
import { throwNotImplemented } from '../not-implemented';

export interface CenterHandle {
  /** Measures again, for changes `Center` cannot see, such as a geometry edited in place. */
  recenter(): void;
}

export type CenterProps = Object3DProps<Group> & {
  top?: boolean;
  bottom?: boolean;
  left?: boolean;
  right?: boolean;
  front?: boolean;
  back?: boolean;
  disableX?: boolean;
  disableY?: boolean;
  disableZ?: boolean;
  onCentered?: (box: Box3) => void;
  handle?: Ref<CenterHandle>;
  children?: JSX.Element;
};

/** Returns a `Group` that centers the bounding box of its children on the origin. */
// oxlint-disable-next-line import/prefer-default-export
export function Center(_props: CenterProps): JSX.Element {
  return throwNotImplemented('Center');
}
