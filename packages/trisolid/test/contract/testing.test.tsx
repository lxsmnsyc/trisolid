import { createSignal, flush } from 'solid-js';
import { PerspectiveCamera, Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { invalidate, useFrame } from '../../src/core/loop';
import { useTime } from '../../src/core/use-time';
import type { ThreeEvent } from '../../src/events/types';
import type { CanvasView } from '../../src/testing';
import { cleanup, click, createFakeRenderer, firePointer, renderCanvas } from '../../src/testing';
import { Box, Group } from '../events/scene';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** A component that calls `useFrame` and returns nothing to render. */
function Probe(props: { onFrame: (delta: number) => void }): undefined {
  useFrame((_state, delta) => {
    props.onFrame(delta);
  });
  return undefined;
}

/** The view's camera, which is a `PerspectiveCamera` by default. */
function perspective(view: CanvasView): PerspectiveCamera {
  if (!(view.camera instanceof PerspectiveCamera)) {
    throw new Error('expected a PerspectiveCamera');
  }
  return view.camera;
}

describe('testing contract', () => {
  it('mounts a scene into a detached container and unmounts it', () => {
    const view = renderCanvas(() => <Box name="box" />);

    expect(view.container.isConnected).toBe(true);
    expect(view.container.contains(view.state.canvas)).toBe(true);
    expect(view.scene.getObjectByName('box')).toBeDefined();
    expect(view.renderer.domElement).toBe(view.state.canvas);

    view.unmount();

    expect(view.container.isConnected).toBe(false);
    expect(view.container.children.length).toBe(0);
    expect(view.scene.getObjectByName('box')).toBeUndefined();
  });

  it('uses an 800 by 600 canvas by default', () => {
    const view = renderCanvas(() => <Box />);

    expect(view.state.size).toEqual({ width: 800, height: 600 });
    expect(perspective(view).aspect).toBeCloseTo(800 / 600);

    const small = renderCanvas(() => <Box />, { width: 200, height: 100 });
    expect(small.state.size).toEqual({ width: 200, height: 100 });
  });

  it('runs useFrame callbacks on advance with the given delta', () => {
    const deltas: number[] = [];
    const view = renderCanvas(() => (
      <Probe
        onFrame={(delta) => {
          deltas.push(delta);
        }}
      />
    ));

    view.advance(3, 0.25);

    expect(deltas).toHaveLength(3);
    for (const delta of deltas) {
      expect(delta).toBeCloseTo(0.25);
    }

    // One frame of 1/60 s by default.
    deltas.length = 0;
    view.advance();
    expect(deltas).toHaveLength(1);
    expect(deltas[0]).toBeCloseTo(1 / 60);
  });

  it('advances state.timer by the total delta of advance', () => {
    const view = renderCanvas(() => <Box />);

    view.advance(10, 0.1);

    expect(view.state.timer.getElapsed()).toBeCloseTo(1);
  });

  it('draws on every advance, in demand mode too, and renderCount counts those draws', () => {
    const view = renderCanvas(() => <Box />, { frameloop: 'demand' });
    expect(view.renderer.renderCount).toBe(0);

    view.advance(4, 1 / 60);

    expect(view.renderer.renderCount).toBe(4);
  });

  it('leaves global ResizeObserver unchanged', () => {
    const before = globalThis.ResizeObserver;

    renderCanvas(() => <Box />);

    expect(globalThis.ResizeObserver).toBe(before);
  });

  it('projects a world point exactly, through an off-axis camera', () => {
    const view = renderCanvas(() => <Box />, {
      width: 800,
      height: 600,
      camera: { position: [2, 1, 5] },
    });
    const seen: MouseEvent[] = [];
    view.state.canvas.addEventListener('pointermove', (event) => {
      seen.push(event);
    });

    firePointer(view, 'pointermove', [3, 2, 0]);

    // The camera looks down -z from (2, 1, 5): the point is 1 right, 1 up, 5 ahead.
    const camera = perspective(view);
    const half = 5 * Math.tan((camera.fov * Math.PI) / 360);
    const ndcX = 1 / (half * camera.aspect);
    const ndcY = 1 / half;
    expect(seen).toHaveLength(1);
    expect(seen[0]?.clientX).toBeCloseTo(((ndcX + 1) / 2) * 800, 6);
    expect(seen[0]?.clientY).toBeCloseTo(((1 - ndcY) / 2) * 600, 6);
  });

  it('dispatches each event type as its DOM class', () => {
    const view = renderCanvas(() => <Box />);
    const names = new Map<string, string>();
    for (const type of ['pointerup', 'dblclick', 'contextmenu', 'wheel', 'pointerleave']) {
      view.state.canvas.addEventListener(type, (event) => {
        names.set(type, event.constructor.name);
      });
    }

    firePointer(view, 'pointerup', { ndc: [0, 0] });
    firePointer(view, 'dblclick', { ndc: [0, 0] });
    firePointer(view, 'contextmenu', { ndc: [0, 0] });
    firePointer(view, 'wheel', { ndc: [0, 0] });
    firePointer(view, 'pointerleave', { ndc: [0, 0] });

    expect(Object.fromEntries(names)).toEqual({
      pointerup: 'PointerEvent',
      dblclick: 'MouseEvent',
      contextmenu: 'MouseEvent',
      wheel: 'WheelEvent',
      pointerleave: 'PointerEvent',
    });
  });

  it('hits the stale world matrix when the scene does not update its matrices', () => {
    const onClick = vi.fn<(event: ThreeEvent<MouseEvent>) => void>();
    const view = renderCanvas(() => <Box name="box" onClick={onClick} />);
    const box = view.scene.getObjectByName('box');
    if (!box) {
      throw new Error('box not found');
    }

    // Like `WebGLRenderer`, the fake leaves matrices alone when the scene opts out.
    view.scene.matrixWorldAutoUpdate = false;
    box.position.x = 3;
    click(view, [0, 0, 0]);
    expect(onClick).toHaveBeenCalledTimes(1);

    // Control: with the update on, the moved box leaves the origin.
    view.scene.matrixWorldAutoUpdate = true;
    click(view, [0, 0, 0]);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('throws from firePointer when the canvas size is 0', () => {
    const view = renderCanvas(() => <Box />, { width: 0, height: 0 });

    expect(() => {
      firePointer(view, 'pointermove', { ndc: [0, 0] });
    }).toThrow('trisolid: firePointer needs a non-zero canvas size');
  });

  it('updates the size and camera aspect on resize', () => {
    const view = renderCanvas(() => <Box />, { width: 400, height: 400 });
    const camera = perspective(view);
    expect(camera.aspect).toBeCloseTo(1);

    view.resize(1000, 500);

    expect(view.state.size).toEqual({ width: 1000, height: 500 });
    expect(camera.aspect).toBeCloseTo(2);
  });

  it('reaches a mesh onClick at the origin with click', () => {
    const onClick = vi.fn<(event: ThreeEvent<MouseEvent>) => void>();
    const view = renderCanvas(() => <Box name="box" onClick={onClick} />);

    click(view, [0, 0, 0]);

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClick.mock.calls[0]?.[0].object.name).toBe('box');

    // A point far off the mesh misses it.
    click(view, [10, 10, 0]);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('dispatches firePointer at normalized device coordinates', () => {
    const onPointerMove = vi.fn<(event: ThreeEvent<PointerEvent>) => void>();
    const view = renderCanvas(() => <Box onPointerMove={onPointerMove} />, {
      width: 800,
      height: 600,
    });
    const events: MouseEvent[] = [];
    view.state.canvas.addEventListener('pointermove', (event) => {
      events.push(event);
    });

    firePointer(view, 'pointermove', { ndc: [0, 0] });
    firePointer(view, 'pointermove', { ndc: [-1, 1] });
    firePointer(view, 'pointermove', { ndc: [1, -1] });

    // NDC to client: x grows right, y grows down, the canvas size comes from `state.size`.
    expect(events.map((event) => [event.clientX, event.clientY])).toEqual([
      [400, 300],
      [0, 0],
      [800, 600],
    ]);
    // Only the center hits the box.
    expect(onPointerMove).toHaveBeenCalledTimes(1);

    // A world point is projected through the camera: the origin is the center.
    events.length = 0;
    firePointer(view, 'pointermove', new Vector3(0, 0, 0));
    expect(events.map((event) => [event.clientX, event.clientY])).toEqual([[400, 300]]);
  });

  it('unmounts every view on cleanup', () => {
    const first = renderCanvas(() => <Box name="a" />);
    const second = renderCanvas(() => <Box name="b" />);
    expect(first.container.isConnected).toBe(true);
    expect(second.container.isConnected).toBe(true);

    cleanup();

    expect(first.container.isConnected).toBe(false);
    expect(second.container.isConnected).toBe(false);
    expect(first.scene.getObjectByName('a')).toBeUndefined();
    expect(second.scene.getObjectByName('b')).toBeUndefined();
  });

  it('pauses the requestAnimationFrame loop while a view is mounted', () => {
    const raf = vi.spyOn(globalThis, 'requestAnimationFrame');
    const view = renderCanvas(() => <Box />, { frameloop: 'always' });

    view.advance(2);

    expect(raf).not.toHaveBeenCalled();
    expect(view.renderer.renderCount).toBe(2);
  });

  it('creates a fake renderer on its own, with its own canvas', () => {
    const renderer = createFakeRenderer();
    expect(renderer.renderCount).toBe(0);
    expect(renderer.domElement).toBeInstanceOf(HTMLCanvasElement);

    const view = renderCanvas(() => <Box />);
    renderer.render(view.scene, view.camera);

    expect(renderer.renderCount).toBe(1);
  });

  describe('framePending', () => {
    it('is true for always and false for never, before and after advance', () => {
      const always = renderCanvas(() => <Box />, { frameloop: 'always' });
      const never = renderCanvas(() => <Box />, { frameloop: 'never' });
      expect(always.framePending()).toBe(true);
      expect(never.framePending()).toBe(false);

      always.advance(2);
      never.advance(2);

      expect(always.framePending()).toBe(true);
      expect(never.framePending()).toBe(false);
      invalidate();
      expect(never.framePending()).toBe(false);
    });

    it('is false when demand is idle', () => {
      const view = renderCanvas(() => <Box />, { frameloop: 'demand' });
      view.advance(5);

      expect(view.framePending()).toBe(false);
    });

    it('is true after invalidate and cleared by advance', () => {
      const view = renderCanvas(() => <Box />, { frameloop: 'demand' });
      view.advance(5);

      invalidate();
      expect(view.framePending()).toBe(true);
      view.advance();
      expect(view.framePending()).toBe(false);
    });

    it('counts invalidate(n) frames and uses one up per advance step', () => {
      const view = renderCanvas(() => <Box />, { frameloop: 'demand' });
      view.advance(5);

      invalidate(3);
      view.advance(2);
      expect(view.framePending()).toBe(true);
      view.advance();
      expect(view.framePending()).toBe(false);
    });

    it('is true after a bound prop changes and cleared by advance', () => {
      const [x, setX] = createSignal(0);
      const view = renderCanvas(() => <Group position={[x(), 0, 0]} name="g" />, {
        frameloop: 'demand',
      });
      view.advance(5);
      expect(view.framePending()).toBe(false);

      setX(2);
      flush();

      expect(view.scene.getObjectByName('g')?.position.x).toBe(2);
      expect(view.framePending()).toBe(true);
      view.advance();
      expect(view.framePending()).toBe(false);
    });

    it('stays true while useTime is mounted, and ends when it unmounts', () => {
      const [shown, setShown] = createSignal(true);
      function Clock(): undefined {
        useTime();
        return undefined;
      }
      const view = renderCanvas(() => <>{shown() ? <Clock /> : undefined}</>, {
        frameloop: 'demand',
      });

      expect(view.framePending()).toBe(true);
      view.advance(5);
      expect(view.framePending()).toBe(true);

      setShown(false);
      flush();
      view.advance(5);
      expect(view.framePending()).toBe(false);
    });

    it('is false after unmount', () => {
      const view = renderCanvas(() => <Box />, { frameloop: 'always' });
      view.unmount();

      expect(view.framePending()).toBe(false);
    });
  });
});
