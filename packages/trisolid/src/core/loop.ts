import { throwNotImplemented } from '../not-implemented';
import type { FrameCallback } from './types';

/**
 * Runs `callback` every frame until the owner is disposed. Callbacks run in ascending
 * `priority` order. A callback with priority above 0 takes over rendering.
 */
export function useFrame(_callback: FrameCallback, _priority?: number): void {
  throwNotImplemented('useFrame');
}

/** Requests `frames` frames from every mounted `Canvas`. */
export function invalidate(_frames?: number): void {
  throwNotImplemented('invalidate');
}
