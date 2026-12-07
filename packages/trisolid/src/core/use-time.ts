import type { Accessor } from 'solid-js';
import { onCleanup, untrack } from 'solid-js';
import { useFrameLoop } from './loop';

/** Where `useTime` counts from. */
export interface UseTimeOptions {
  /** `canvas` (default): seconds since the canvas started. `mount`: seconds since the caller mounted. */
  from?: 'canvas' | 'mount';
}

/**
 * Elapsed seconds of the canvas timer as an accessor, set once per rendered frame before
 * `useFrame` callbacks run. Read it in a prop binding (`rotation={[0, time(), 0]}`). While the
 * caller is mounted, `frameloop="demand"` renders every frame. Throws outside a `Canvas`.
 */
// oxlint-disable-next-line import/prefer-default-export
export function useTime(options?: UseTimeOptions): Accessor<number> {
  const loop = useFrameLoop('useTime');
  onCleanup(loop.holdTime());
  const { time } = loop;
  if (options?.from !== 'mount') {
    return time;
  }

  // The canvas time at mount is read once, untracked, and every read counts from it.
  const start = untrack(time);
  return () => time() - start;
}
