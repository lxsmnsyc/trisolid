import type { WebGLRenderer } from 'three';
import { throwNotImplemented } from '../not-implemented';

/** A `WebGLRenderer` look-alike with no GL context, for tests in jsdom. */
export interface FakeRenderer extends WebGLRenderer {
  /** How many frames `render` drew. */
  readonly renderCount: number;
}

export function createFakeRenderer(): FakeRenderer {
  return throwNotImplemented('createFakeRenderer');
}
