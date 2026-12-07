import type { JSX } from '@solidjs/web';
import { render } from '@solidjs/web';
import { flush } from 'solid-js';
import { vi } from 'vitest';
import { Canvas } from '../../src/core/canvas';
import type { CanvasProps, ThreeState } from '../../src/core/types';
import type { FakeRenderer } from '../helpers/fake-renderer';
import { createFakeRenderer } from '../helpers/fake-renderer';

/** A `requestAnimationFrame` queue a test runs by hand. */
export interface FrameQueue {
  /** Runs `count` frames, 16 ms apart. Each frame runs the callbacks queued before it. */
  run(count: number): void;
  /** The number of queued callbacks. */
  readonly size: number;
}

/**
 * Replaces `requestAnimationFrame` and `cancelAnimationFrame` with a queue. Undo it with
 * `vi.unstubAllGlobals()` in `afterEach`.
 */
export function stubAnimationFrames(): FrameQueue {
  const callbacks = new Map<number, FrameRequestCallback>();
  let nextHandle = 1;
  let now = performance.now();
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    const handle = nextHandle;
    nextHandle++;
    callbacks.set(handle, callback);
    return handle;
  });
  vi.stubGlobal('cancelAnimationFrame', (handle: number) => {
    callbacks.delete(handle);
  });
  return {
    run(count) {
      for (let i = 0; i < count; i++) {
        now += 16;
        const pending = [...callbacks.values()];
        callbacks.clear();
        for (const callback of pending) {
          callback(now);
        }
      }
    },
    get size(): number {
      return callbacks.size;
    },
  };
}

export interface LoopView {
  state: ThreeState;
  renderer: FakeRenderer;
  dispose: () => void;
}

/**
 * Mounts a `Canvas` with a fake renderer and no `CanvasTestContext`, so its own
 * `requestAnimationFrame` loop runs. Stub the frames with `stubAnimationFrames` first.
 */
export function mountWithLoop(
  scene: () => JSX.Element,
  props: Omit<CanvasProps, 'children' | 'gl' | 'onCreated'> = {},
): LoopView {
  let state: ThreeState | undefined;
  let renderer: FakeRenderer | undefined;
  const container = document.createElement('div');
  const dispose = render(
    () => (
      <Canvas
        {...props}
        gl={(canvas) => {
          renderer = createFakeRenderer(canvas);
          return renderer;
        }}
        onCreated={(created) => {
          state = created;
        }}
      >
        {scene()}
      </Canvas>
    ),
    container,
  );
  flush();
  if (!state || !renderer) {
    throw new Error('mountWithLoop: Canvas did not create its state');
  }
  return { state, renderer, dispose };
}
