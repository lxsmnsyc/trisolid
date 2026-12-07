import { render } from '@solidjs/web';
import { createSignal, flush } from 'solid-js';
import { afterEach, expect, it, vi } from 'vitest';
import { Canvas } from 'trisolid';
import { createFakeRenderer } from 'trisolid/testing';
import { Scene } from '../src/Scene';

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Replaces `requestAnimationFrame` with a queue the test runs by hand, 16 ms per frame. */
function stubAnimationFrames(): (count: number) => void {
  const callbacks = new Map<number, FrameRequestCallback>();
  let next = 1;
  let now = performance.now();
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    const handle = next;
    next += 1;
    callbacks.set(handle, callback);
    return handle;
  });
  vi.stubGlobal('cancelAnimationFrame', (handle: number) => {
    callbacks.delete(handle);
  });
  return (count) => {
    for (let i = 0; i < count; i++) {
      now += 16;
      const pending = [...callbacks.values()];
      callbacks.clear();
      for (const callback of pending) {
        callback(now);
      }
    }
  };
}

it('renders every frame while animated and idles once the animation is off', async () => {
  const run = stubAnimationFrames();
  const renderer = createFakeRenderer();
  const [animate, setAnimate] = createSignal(true);
  const dispose = render(
    () => (
      <Canvas frameloop="demand" gl={() => renderer}>
        <Scene animate={animate()} />
      </Canvas>
    ),
    document.createElement('div'),
  );
  flush();

  // Let the failed model load settle, so it does not draw later.
  await vi.waitFor(() => {
    run(1);
    expect(renderer.renderCount).toBeGreaterThan(0);
  });

  // With the `useTime` readers mounted, each frame draws.
  const before = renderer.renderCount;
  run(10);
  expect(renderer.renderCount - before).toBe(10);

  // With them unmounted, a few frames draw the change and then nothing more.
  setAnimate(false);
  flush();
  run(5);
  const idle = renderer.renderCount;
  run(10);
  expect(renderer.renderCount).toBe(idle);

  dispose();
});
