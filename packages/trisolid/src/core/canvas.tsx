import type { JSX } from '@solidjs/web';
import { throwNotImplemented } from '../not-implemented';
import type { CanvasProps } from './types';

/** The only trisolid component that renders DOM: a `<div>` holding the `<canvas>`. */
// oxlint-disable-next-line import/prefer-default-export
export function Canvas(_props: CanvasProps): JSX.Element {
  return throwNotImplemented('Canvas');
}
