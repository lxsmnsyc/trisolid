import type { JSX } from '@solidjs/web';
import type { Object3D } from 'three';
import type { Object3DProps } from '../core/types';
import { throwNotImplemented } from '../not-implemented';

export type HtmlProps = Object3DProps<Object3D> & {
  /** Centers the content on the projected point. */
  center?: boolean;
  /** Scales the content with the distance to the camera. */
  distanceFactor?: number;
  /** Hides the content when another object is between the anchor and the camera. */
  occlude?: boolean;
  /** Orders overlapping labels by depth. */
  zIndexRange?: [number, number];
  class?: string;
  style?: JSX.CSSProperties;
  children?: JSX.Element;
};

/**
 * Returns an `Object3D` anchor. Its children render into an overlay element next to the
 * canvas, moved each frame to the anchor's screen position.
 */
// oxlint-disable-next-line import/prefer-default-export
export function Html(_props: HtmlProps): JSX.Element {
  return throwNotImplemented('Html');
}
