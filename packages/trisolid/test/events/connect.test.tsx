import { Show, createSignal, flush } from 'solid-js';
import { Mesh } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CanvasProps } from '../../src/core/types';
import { connectEvents } from '../../src/events/connect';
import { useEvents } from '../../src/events/use-events';
import { cleanup, renderCanvas } from '../helpers/render-canvas';
import { click, fire, toClient } from './pointer';
import { Box, Group, HookedBox } from './scene';

afterEach(() => {
  cleanup();
});

describe('connectEvents', () => {
  it('calls the down, up, double click, context menu and wheel handlers', () => {
    const log: string[] = [];
    const view = renderCanvas(() => (
      <Box
        onPointerDown={() => {
          log.push('down');
        }}
        onPointerUp={() => {
          log.push('up');
        }}
        onClick={() => {
          log.push('click');
        }}
        onDoubleClick={() => {
          log.push('dblclick');
        }}
        onContextMenu={() => {
          log.push('contextmenu');
        }}
        onWheel={() => {
          log.push('wheel');
        }}
      />
    ));
    const center = toClient(view, [0, 0, 0]);

    click(view, center);
    fire(view, 'dblclick', center);
    fire(view, 'contextmenu', center);
    fire(view, 'wheel', center);

    expect(log).toEqual(['down', 'up', 'click', 'dblclick', 'contextmenu', 'wheel']);
  });

  it('does not fire onClick for a click with no pointerdown before it', () => {
    const onClick = vi.fn<() => void>();
    const view = renderCanvas(() => <Box onClick={onClick} />);

    fire(view, 'click', toClient(view, [0, 0, 0]));

    expect(onClick).not.toHaveBeenCalled();
  });

  it('fires out, then leave, for a hovered object when its owner is disposed', () => {
    const log: string[] = [];
    const [shown, setShown] = createSignal(true);
    const view = renderCanvas(() => (
      <Group
        name="parent"
        onPointerLeave={() => {
          log.push('leave parent');
        }}
      >
        <Show when={shown()}>
          <Box
            onPointerEnter={() => {
              log.push('enter box');
            }}
            onPointerLeave={() => {
              log.push('leave box');
            }}
            onPointerOut={() => {
              log.push('out box');
            }}
          />
        </Show>
      </Group>
    ));
    const center = toClient(view, [0, 0, 0]);

    fire(view, 'pointermove', center);
    setShown(false);
    flush();
    fire(view, 'pointermove', center);
    fire(view, 'pointerleave', center);

    // The box gets out and leave on removal. The parent was hovered through the box, and is
    // left on the next move.
    expect(log).toEqual(['enter box', 'out box', 'leave box', 'leave parent']);
  });

  it('resets a cursor set in enter when Show removes the hovered mesh', () => {
    const [shown, setShown] = createSignal(true);
    const view = renderCanvas(() => (
      <Show when={shown()}>
        <Box
          onPointerEnter={() => {
            document.body.style.cursor = 'pointer';
          }}
          onPointerLeave={() => {
            document.body.style.cursor = '';
          }}
        />
      </Show>
    ));

    fire(view, 'pointermove', toClient(view, [0.1, 0.1, 0]));
    expect(document.body.style.cursor).toBe('pointer');

    setShown(false);
    flush();
    expect(document.body.style.cursor).toBe('');
  });

  it('fires over and out on an ancestor only when the targets under it change', () => {
    const log: string[] = [];
    const view = renderCanvas(() => (
      <Group
        onPointerOver={() => {
          log.push('over g');
        }}
        onPointerOut={() => {
          log.push('out g');
        }}
        onPointerEnter={() => {
          log.push('enter g');
        }}
        onPointerLeave={() => {
          log.push('leave g');
        }}
      >
        <Box name="a" position={[0, 0, 0]} />
        <Box name="b" position={[0, 0, -3]} scale={4} />
      </Group>
    ));

    // a and b, then only b (beside a), then a and b again, then nothing.
    fire(view, 'pointermove', toClient(view, [0.1, 0.1, 0.5]));
    fire(view, 'pointermove', toClient(view, [1, 0.1, 0.5]));
    fire(view, 'pointermove', toClient(view, [0.1, 0.1, 0.5]));
    fire(view, 'pointermove', [1, 1]);

    expect(log).toEqual(['over g', 'enter g', 'out g', 'leave g']);
  });

  it('leaves objects that stopPropagation hides behind a nearer hit', () => {
    const log: string[] = [];
    const [stop, setStop] = createSignal(false);
    const view = renderCanvas(() => (
      <>
        <Box
          onPointerMove={(event) => {
            if (stop()) {
              event.stopPropagation();
            }
          }}
        />
        <Box
          position={[0, 0, -2]}
          onPointerEnter={() => {
            log.push('enter far');
          }}
          onPointerLeave={() => {
            log.push('leave far');
          }}
        />
      </>
    ));
    const center = toClient(view, [0, 0, 0]);

    fire(view, 'pointermove', center);
    setStop(true);
    flush();
    fire(view, 'pointermove', center);

    expect(log).toEqual(['enter far', 'leave far']);
  });

  it('calls every handler set of an object, in registration order', () => {
    const log: string[] = [];
    let mesh: Mesh | undefined;
    function Extra(): null {
      useEvents(mesh!, {
        onClick: () => {
          log.push('hook');
        },
      });
      return null;
    }
    const [extra, setExtra] = createSignal(false);
    const view = renderCanvas(() => (
      <>
        <HookedBox
          handlers={{
            onClick: () => {
              log.push('first');
            },
          }}
          ref={(value) => {
            mesh = value;
          }}
        />
        <Show when={extra()}>
          <Extra />
        </Show>
      </>
    ));
    setExtra(true);
    flush();
    const center = toClient(view, [0, 0, 0]);

    click(view, center);
    expect(log).toEqual(['first', 'hook']);

    // Removing one set keeps the other.
    setExtra(false);
    flush();
    click(view, center);
    expect(log).toEqual(['first', 'hook', 'first']);
  });

  it('reads onPointerMissed when the click fires', () => {
    const first = vi.fn<(event: MouseEvent) => void>();
    const second = vi.fn<(event: MouseEvent) => void>();
    const view = renderCanvas(() => null);
    const props: Pick<CanvasProps, 'onPointerMissed'> = { onPointerMissed: first };
    const disconnect = connectEvents(view.state, props);

    click(view, [10, 10]);
    props.onPointerMissed = second;
    click(view, [10, 10]);
    disconnect();
    click(view, [10, 10]);

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('raycasts an object moved out from under another object with a handler', () => {
    const onClick = vi.fn<() => void>();
    let box: Mesh | undefined;
    const view = renderCanvas(() => (
      <Group position={[100, 0, 0]} onClick={() => {}}>
        <Box
          ref={(value) => {
            box = value;
          }}
          onClick={onClick}
        />
      </Group>
    ));
    const center = toClient(view, [0, 0, 0]);
    click(view, center);
    expect(onClick).not.toHaveBeenCalled();

    // The box was covered by the group's raycast. In the scene directly, it is a root.
    view.scene.add(box!);
    click(view, center);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('removes its listeners when the canvas unmounts', () => {
    const onClick = vi.fn<() => void>();
    const view = renderCanvas(() => <Box onClick={onClick} />);
    const center = toClient(view, [0, 0, 0]);
    const canvas = view.state.canvas;

    view.unmount();
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', { clientX: center[0], clientY: center[1] }),
    );
    canvas.dispatchEvent(new MouseEvent('click', { clientX: center[0], clientY: center[1] }));

    expect(onClick).not.toHaveBeenCalled();
  });

  it('does nothing outside a Canvas', () => {
    expect(() => {
      useEvents(new Mesh(), { onClick: () => {} });
    }).not.toThrow();
  });
});
