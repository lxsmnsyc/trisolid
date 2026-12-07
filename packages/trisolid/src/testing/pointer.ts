import type { Vector3Like } from '../core/types';
import { throwNotImplemented } from '../not-implemented';
import type { CanvasView } from './render-canvas';

/** A world point, or normalized device coordinates in [-1, 1]. */
export type PointerTarget = Vector3Like | { ndc: [x: number, y: number] };
export type PointerEventType =
  | 'pointerdown'
  | 'pointerup'
  | 'pointermove'
  | 'pointerleave'
  | 'click'
  | 'dblclick'
  | 'contextmenu'
  | 'wheel';

/** Dispatches a DOM pointer or mouse event on the view's `<canvas>` at `at`. */
export function firePointer(_view: CanvasView, _type: PointerEventType, _at: PointerTarget): void {
  throwNotImplemented('firePointer');
}

/** Sends `pointerdown`, `pointerup` and `click` at one point. */
export function click(_view: CanvasView, _at: PointerTarget): void {
  throwNotImplemented('click');
}
