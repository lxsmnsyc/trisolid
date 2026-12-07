import type { CanvasProps, ThreeState } from '../core/types';

/** Listens for pointer events on `state.canvas`. Called by `Canvas`. Returns the disconnect step. */
// oxlint-disable-next-line import/prefer-default-export
export function connectEvents(
  _state: ThreeState,
  _props: Pick<CanvasProps, 'onPointerMissed'>,
): () => void {
  // Stub: listens to nothing until the `events` node lands. It does not throw, so
  // `Canvas` can call it before then.
  return () => {};
}
