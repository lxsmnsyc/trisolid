import type { JSX } from '@solidjs/web';
import { render } from '@solidjs/web';
import { createEffect, createRenderEffect, createSignal, flush } from 'solid-js';
import { Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { FakeCanvas, mountScene } from './scene';

/** Logs when its body and each kind of split effect run. */
function Probe(props: { value: number; order: string[] }): JSX.Element {
  props.order.push('body');
  createRenderEffect(
    () => props.value,
    (value) => {
      props.order.push(`render-effect apply ${value}`);
    },
  );
  createEffect(
    () => props.value,
    (value) => {
      props.order.push(`effect apply ${value}`);
    },
  );
  return null;
}

async function waitForFrame(): Promise<void> {
  return new Promise((done) => {
    requestAnimationFrame(() => {
      done();
    });
  });
}

describe('split effect timing', () => {
  it('runs render-effect apply during mount and effect apply in a microtask, before the first frame', async () => {
    const order: string[] = [];
    const root = new Object3D();
    requestAnimationFrame(() => {
      order.push('frame');
    });
    queueMicrotask(() => {
      order.push('microtask queued before mount');
    });

    const dispose = mountScene(root, () => <Probe value={1} order={order} />, 'children');
    order.push('createRoot returned');
    queueMicrotask(() => {
      order.push('microtask queued after mount');
    });
    await waitForFrame();

    // The effect flush is a microtask queued during mount, so it runs before any
    // microtask queued after `createRoot` returns. The frame is jsdom's timer-based
    // `requestAnimationFrame`, not a real browser frame.
    expect(order).toEqual([
      'body',
      'render-effect apply 1',
      'createRoot returned',
      'microtask queued before mount',
      'effect apply 1',
      'microtask queued after mount',
      'frame',
    ]);
    dispose();
  });

  it('applies both effects inside render() before it returns', async () => {
    const order: string[] = [];
    const root = new Object3D();
    const element = document.createElement('div');
    requestAnimationFrame(() => {
      order.push('frame');
    });

    const dispose = render(
      () => (
        <FakeCanvas root={root}>
          <Probe value={1} order={order} />
        </FakeCanvas>
      ),
      element,
    );
    order.push('render returned');
    await waitForFrame();

    expect(order).toEqual([
      'body',
      'render-effect apply 1',
      'effect apply 1',
      'render returned',
      'frame',
    ]);
    expect(element.innerHTML).toBe('<div></div>');
    dispose();
  });

  it('applies an update in the next microtask, before the next frame', async () => {
    const order: string[] = [];
    const root = new Object3D();
    const [value, setValue] = createSignal(1);
    const dispose = mountScene(root, () => <Probe value={value()} order={order} />, 'children');
    flush();
    order.length = 0;

    requestAnimationFrame(() => {
      order.push('frame');
    });
    setValue(2);
    order.push('write returned');
    await waitForFrame();

    expect(order).toEqual(['write returned', 'render-effect apply 2', 'effect apply 2', 'frame']);
    dispose();
  });
});
