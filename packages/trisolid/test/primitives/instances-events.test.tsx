import { createSignal, flush } from 'solid-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BoxGeometry, Instance, Instances, MeshBasicMaterial } from '../../src/index';
import type { ThreeEvent } from '../../src/index';
import { fire, toClient } from '../events/pointer';
import { cleanup, renderCanvas } from '../helpers/render-canvas';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** A point on the front face of the unit box at `x`, off center so the ray hits one triangle. */
function at(x: number, offset = 0.2): [number, number, number] {
  return [x + offset, 0.2, 0.5];
}

describe('Instances pointer events', () => {
  it('routes a click to the Instance under the pointer', () => {
    const calls: string[] = [];
    const view = renderCanvas(() => (
      <Instances limit={4}>
        <BoxGeometry />
        <MeshBasicMaterial />
        <Instance
          position={[-2, 0, 0]}
          onClick={() => {
            calls.push('left');
          }}
        />
        <Instance
          position={[0, 0, 0]}
          onClick={() => {
            calls.push('middle');
          }}
        />
        <Instance
          position={[2, 0, 0]}
          onClick={() => {
            calls.push('right');
          }}
        />
      </Instances>
    ));

    const point = toClient(view, at(0));
    fire(view, 'pointerdown', point);
    fire(view, 'pointerup', point);
    fire(view, 'click', point);
    expect(calls).toEqual(['middle']);

    const right = toClient(view, at(2));
    fire(view, 'pointerdown', right);
    fire(view, 'pointerup', right);
    fire(view, 'click', right);
    expect(calls).toEqual(['middle', 'right']);
  });

  it('gives the event the instanceId and the mesh as its object', () => {
    const events: ThreeEvent<MouseEvent>[] = [];
    const view = renderCanvas(() => (
      <Instances limit={4}>
        <BoxGeometry />
        <MeshBasicMaterial />
        <Instance position={[-2, 0, 0]} />
        <Instance
          position={[0, 0, 0]}
          onClick={(event) => {
            events.push(event);
          }}
        />
      </Instances>
    ));
    const point = toClient(view, at(0));
    fire(view, 'pointerdown', point);
    fire(view, 'click', point);
    expect(events).toHaveLength(1);
    expect(events[0].instanceId).toBe(1);
    expect(events[0].object).toBe(view.scene.children[0]);
  });

  it('stops the bubble when an Instance handler calls stopPropagation', () => {
    const own = vi.fn<() => void>();
    const [stop, setStop] = createSignal(true);
    const view = renderCanvas(() => (
      <Instances limit={4} onClick={own}>
        <BoxGeometry />
        <MeshBasicMaterial />
        <Instance
          onClick={(event) => {
            if (stop()) {
              event.stopPropagation();
            }
          }}
        />
      </Instances>
    ));
    const point = toClient(view, at(0));
    fire(view, 'pointerdown', point);
    fire(view, 'click', point);
    expect(own).not.toHaveBeenCalled();

    // Without a stop, the click bubbles to the handler of `Instances`.
    setStop(false);
    flush();
    fire(view, 'pointerdown', point);
    fire(view, 'click', point);
    expect(own).toHaveBeenCalledTimes(1);
  });

  it('raycasts the mesh once an Instance gets a handler later', () => {
    const missed = vi.fn<() => void>();
    const onClick = vi.fn<() => void>();
    const [handler, setHandler] = createSignal<(() => void) | undefined>(undefined);
    const view = renderCanvas(
      () => (
        <Instances limit={4}>
          <BoxGeometry />
          <MeshBasicMaterial />
          <Instance onClick={handler()} />
        </Instances>
      ),
      { onPointerMissed: missed },
    );
    const point = toClient(view, at(0));

    // No handler yet, so the click is a miss.
    fire(view, 'pointerdown', point);
    fire(view, 'click', point);
    expect(missed).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();

    // The handler turns raycasting on without any other change.
    setHandler(() => onClick);
    flush();
    fire(view, 'pointerdown', point);
    fire(view, 'click', point);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(missed).toHaveBeenCalledTimes(1);
  });

  it('calls onPointerMissed for a click on an Instance when no handler exists', () => {
    const missed = vi.fn<() => void>();
    const view = renderCanvas(
      () => (
        <Instances limit={4}>
          <BoxGeometry />
          <MeshBasicMaterial />
          <Instance position={[0, 0, 0]} />
        </Instances>
      ),
      { onPointerMissed: missed },
    );
    const point = toClient(view, at(0));
    fire(view, 'pointerdown', point);
    fire(view, 'pointerup', point);
    fire(view, 'click', point);
    expect(missed).toHaveBeenCalledTimes(1);
  });

  it('does not click an Instance when the press and the release are on two instances', () => {
    const first = vi.fn<() => void>();
    const second = vi.fn<() => void>();
    const own = vi.fn<() => void>();
    const view = renderCanvas(() => (
      <Instances limit={4} onClick={own}>
        <BoxGeometry />
        <MeshBasicMaterial />
        <Instance position={[-0.5, 0, 0]} onClick={first} />
        <Instance position={[0.5, 0, 0]} onClick={second} />
      </Instances>
    ));

    // Two points under 3 pixels apart on each side of the shared edge. Each ray stays in its box.
    const down = toClient(view, [-0.01, 0.2, 0.5]);
    const up = toClient(view, [0.01, 0.2, 0.5]);
    expect(Math.abs(up[0] - down[0])).toBeLessThan(3);
    fire(view, 'pointerdown', down);
    fire(view, 'pointerup', up);
    fire(view, 'click', up);
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();

    // The handler of `Instances` still gets that click, as the registry sees one mesh.
    expect(own).toHaveBeenCalledTimes(1);

    // A press and a release on the same instance clicks it.
    fire(view, 'pointerdown', up);
    fire(view, 'click', up);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('clicks an Instance that a pressing ray also reached behind another one', () => {
    const first = vi.fn<() => void>();
    const second = vi.fn<() => void>();
    const view = renderCanvas(() => (
      <Instances limit={4}>
        <BoxGeometry />
        <MeshBasicMaterial />
        <Instance position={[0, 0, 0]} onClick={first} />
        <Instance position={[1, 0, 0]} onClick={second} />
      </Instances>
    ));

    // The press ray passes through the side of the second box after the first, so it reaches both.
    const down = toClient(view, [0.49, 0.2, 0.5]);
    const up = toClient(view, [0.51, 0.2, 0.5]);
    fire(view, 'pointerdown', down);
    fire(view, 'pointerup', up);
    fire(view, 'click', up);
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
  });
});
