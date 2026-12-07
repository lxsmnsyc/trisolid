import { Show, createSignal, flush } from 'solid-js';
import type { Mesh, Object3D } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ThreeEvent } from '../../src/events/types';
import { click, fire, toClient } from '../events/pointer';
import { Box, Group, HookedBox, InstancedBoxes } from '../events/scene';
import { cleanup, renderCanvas } from '../helpers/render-canvas';

afterEach(() => {
  cleanup();
});

type Log = string[];

/** A handler that records `<label> <object name> <eventObject name>`. */
function record(log: Log, label: string) {
  return (event: ThreeEvent<Event>): void => {
    log.push(`${label} ${event.object.name} ${event.eventObject.name}`);
  };
}

describe('events contract', () => {
  it('calls onClick on the nearest hit first, then on farther hits', () => {
    const log: Log = [];
    const view = renderCanvas(() => (
      <>
        <Box name="far" position={[0, 0, -2]} onClick={record(log, 'click')} />
        <Box name="near" position={[0, 0, 0]} onClick={record(log, 'click')} />
      </>
    ));

    click(view, toClient(view, [0, 0, 0]));

    expect(log).toEqual(['click near near', 'click far far']);
  });

  it('bubbles an event through ancestors that have handlers', () => {
    const log: Log = [];
    const view = renderCanvas(() => (
      <Group name="outer" onClick={record(log, 'click')}>
        <Group name="middle">
          <Box name="box" onClick={record(log, 'click')} />
        </Group>
      </Group>
    ));

    click(view, toClient(view, [0, 0, 0]));

    expect(log).toEqual(['click box box', 'click box outer']);
  });

  it('sets object to the hit and eventObject to the object whose handler runs', () => {
    const events: ThreeEvent<MouseEvent>[] = [];
    let box: Mesh | undefined;
    let group: Object3D | undefined;
    const view = renderCanvas(() => (
      <Group
        ref={(value) => {
          group = value;
        }}
        onClick={(event) => {
          events.push(event);
        }}
      >
        <Box
          ref={(value) => {
            box = value;
          }}
        />
      </Group>
    ));

    // Off the center, which lies on the edge between two triangles of the front face.
    click(view, toClient(view, [0.1, 0.2, 0.5]));

    expect(events).toHaveLength(1);
    const [event] = events;
    expect(event.object).toBe(box);
    expect(event.eventObject).toBe(group);
    expect(event.nativeEvent).toBeInstanceOf(MouseEvent);
    expect(event.distance).toBeCloseTo(Math.hypot(0.1, 0.2, 4.5));
    expect(event.point.x).toBeCloseTo(0.1);
    expect(event.point.y).toBeCloseTo(0.2);
    expect(event.point.z).toBeCloseTo(0.5);
    expect(event.face?.normal.z).toBeCloseTo(1);
    expect(event.uv).toBeDefined();
    expect(event.intersections).toHaveLength(1);
    expect(event.camera).toBe(view.camera);
    const ndc = event.point.clone().project(view.camera);
    expect(event.pointer.x).toBeCloseTo(ndc.x);
    expect(event.pointer.y).toBeCloseTo(ndc.y);
    expect(event.ray.direction.z).toBeLessThan(0);
  });

  it('stops bubbling and farther hits on stopPropagation', () => {
    const log: Log = [];
    const view = renderCanvas(() => (
      <>
        <Box name="far" position={[0, 0, -2]} onClick={record(log, 'click')} />
        <Group name="parent" onClick={record(log, 'click')}>
          <Box
            name="near"
            onClick={(event) => {
              log.push('click near');
              event.stopPropagation();
            }}
          />
        </Group>
      </>
    ));

    click(view, toClient(view, [0, 0, 0]));

    expect(log).toEqual(['click near']);
  });

  it('fires onClick only when pointerdown and pointerup hit the same object', () => {
    const log: Log = [];
    const view = renderCanvas(() => (
      <>
        <Box name="left" position={[-0.5, 0, 0]} onClick={record(log, 'click')} />
        <Box name="right" position={[0.5, 0, 0]} onClick={record(log, 'click')} />
      </>
    ));

    // Down on the left box and up on the right one, under 3 pixels apart.
    const from = toClient(view, [-0.01, 0, 0.5]);
    const to = toClient(view, [0.01, 0, 0.5]);
    expect(Math.hypot(to[0] - from[0], to[1] - from[1])).toBeLessThan(3);
    click(view, from, to);
    expect(log).toEqual([]);

    click(view, to);
    expect(log).toEqual(['click right right']);
  });

  it('does not fire onClick when the pointer moved 3 CSS pixels or more', () => {
    const onClick = vi.fn<() => void>();
    const onPointerMissed = vi.fn<() => void>();
    const view = renderCanvas(() => <Box scale={4} onClick={onClick} />, { onPointerMissed });
    const [x, y] = toClient(view, [0, 0, 0]);

    click(view, [x, y], [x + 3, y]);
    expect(onClick).not.toHaveBeenCalled();

    click(view, [x, y], [x + 2.9, y]);
    expect(onClick).toHaveBeenCalledTimes(1);

    // A drag that ends off every object is not a missed click either.
    click(view, [x, y], [0, 0]);
    expect(onPointerMissed).not.toHaveBeenCalled();
  });

  it('fires onPointerEnter and onPointerLeave from the hovered set on pointermove', () => {
    const log: Log = [];
    const view = renderCanvas(() => (
      <>
        <Box
          name="a"
          position={[-2, 0, 0]}
          onPointerEnter={record(log, 'enter')}
          onPointerLeave={record(log, 'leave')}
        />
        <Box
          name="b"
          position={[2, 0, 0]}
          onPointerEnter={record(log, 'enter')}
          onPointerLeave={record(log, 'leave')}
        />
      </>
    ));

    fire(view, 'pointermove', toClient(view, [-2, 0, 0]));
    fire(view, 'pointermove', toClient(view, [-2.1, 0, 0]));
    expect(log).toEqual(['enter a a']);

    fire(view, 'pointermove', toClient(view, [2, 0, 0]));
    expect(log).toEqual(['enter a a', 'leave a a', 'enter b b']);

    fire(view, 'pointermove', toClient(view, [0, 0, 0]));
    expect(log).toEqual(['enter a a', 'leave a a', 'enter b b', 'leave b b']);
  });

  it('fires onPointerLeave for every hovered object when the pointer leaves the canvas', () => {
    const log: Log = [];
    const view = renderCanvas(() => (
      <Group name="parent" onPointerLeave={record(log, 'leave')}>
        <Box name="near" onPointerLeave={record(log, 'leave')} />
        <Box name="far" position={[0, 0, -2]} onPointerLeave={record(log, 'leave')} />
      </Group>
    ));
    const center = toClient(view, [0, 0, 0]);

    fire(view, 'pointermove', center);
    expect(log).toEqual([]);
    fire(view, 'pointerleave', center);

    expect(log.toSorted()).toEqual(['leave far far', 'leave near near', 'leave near parent']);

    // Nothing is hovered after the leave.
    fire(view, 'pointerleave', center);
    expect(log).toHaveLength(3);
  });

  it('fires onPointerOver and onPointerOut and bubbles them', () => {
    const log: Log = [];
    const view = renderCanvas(() => (
      <Group
        name="parent"
        onPointerOver={record(log, 'over')}
        onPointerOut={record(log, 'out')}
        onPointerEnter={record(log, 'enter')}
        onPointerLeave={record(log, 'leave')}
      >
        <Box name="a" position={[-2, 0, 0]} />
        <Box name="b" position={[2, 0, 0]} onPointerOver={record(log, 'over')} />
      </Group>
    ));

    fire(view, 'pointermove', toClient(view, [-2, 0, 0]));
    expect(log).toEqual(['over a parent', 'enter a parent']);

    // Moving between children bubbles out and over, but the parent stays entered.
    log.length = 0;
    fire(view, 'pointermove', toClient(view, [2, 0, 0]));
    expect(log).toEqual(['out a parent', 'over b b', 'over b parent']);

    log.length = 0;
    fire(view, 'pointermove', toClient(view, [0, 0, 0]));
    expect(log).toEqual(['out b parent', 'leave b parent']);
  });

  it('calls onPointerMissed for a click that hits no object with handlers', () => {
    const onPointerMissed = vi.fn<(event: MouseEvent) => void>();
    const view = renderCanvas(
      () => (
        <>
          <Box position={[-2, 0, 0]} onClick={() => {}} />
          <Box position={[2, 0, 0]} />
        </>
      ),
      { onPointerMissed },
    );

    click(view, toClient(view, [-2, 0, 0]));
    expect(onPointerMissed).not.toHaveBeenCalled();

    click(view, toClient(view, [2, 0, 0]));
    click(view, toClient(view, [0, 3, 0]));
    expect(onPointerMissed).toHaveBeenCalledTimes(2);
    expect(onPointerMissed.mock.calls[0]?.[0]).toBeInstanceOf(MouseEvent);
  });

  it('sets instanceId from the intersection on an InstancedMesh hit', () => {
    const events: ThreeEvent<MouseEvent>[] = [];
    const log: Log = [];
    let mesh: Object3D | undefined;
    const view = renderCanvas(() => (
      <InstancedBoxes
        xs={[-2, 2]}
        ref={(value) => {
          mesh = value;
        }}
        onClick={(event) => {
          events.push(event);
        }}
        onPointerEnter={(event) => {
          log.push(`enter ${event.instanceId}`);
        }}
        onPointerLeave={(event) => {
          log.push(`leave ${event.instanceId}`);
        }}
      />
    ));

    click(view, toClient(view, [2, 0, 0]));
    click(view, toClient(view, [-2, 0, 0]));

    expect(events.map((event) => event.instanceId)).toEqual([1, 0]);
    expect(events[0].eventObject).toBe(mesh);
    expect(events[0].object).toBe(mesh);

    // Each instance is entered and left on its own.
    fire(view, 'pointermove', toClient(view, [-2, 0, 0]));
    fire(view, 'pointermove', toClient(view, [2, 0, 0]));
    expect(log).toEqual(['enter 0', 'leave 0', 'enter 1']);
  });

  it('reads handlers when the event fires, so a swapped handler needs no re-registration', () => {
    const first = vi.fn<() => void>();
    const second = vi.fn<() => void>();
    const [handler, setHandler] = createSignal<(() => void) | undefined>(() => first);
    const view = renderCanvas(() => <Box onClick={handler()} />);
    const center = toClient(view, [0, 0, 0]);

    click(view, center);
    setHandler(() => second);
    flush();
    click(view, center);

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);

    // A plain handler object is read at fire time too.
    const third = vi.fn<() => void>();
    const fourth = vi.fn<() => void>();
    const handlers = { onClick: third };
    const hooked = renderCanvas(() => <HookedBox handlers={handlers} />);
    click(hooked, center);
    handlers.onClick = fourth;
    click(hooked, center);
    expect(third).toHaveBeenCalledTimes(1);
    expect(fourth).toHaveBeenCalledTimes(1);
  });

  it('raycasts only objects with at least one handler', () => {
    let plain: Mesh | undefined;
    let handled: Mesh | undefined;
    const [onWheel, setOnWheel] = createSignal<(() => void) | undefined>();
    const view = renderCanvas(() => (
      <>
        <Box
          ref={(value) => {
            handled = value;
          }}
          position={[-2, 0, 0]}
          onClick={() => {}}
        />
        <Box
          ref={(value) => {
            plain = value;
          }}
          position={[2, 0, 0]}
          onWheel={onWheel()}
        />
      </>
    ));
    const plainRaycast = vi.spyOn(plain!, 'raycast');
    const handledRaycast = vi.spyOn(handled!, 'raycast');

    fire(view, 'pointermove', toClient(view, [2, 0, 0]));
    expect(plainRaycast).not.toHaveBeenCalled();
    expect(handledRaycast).toHaveBeenCalledTimes(1);

    // A handler added later puts the object in the raycast set.
    const wheel = vi.fn<() => void>();
    setOnWheel(() => wheel);
    flush();
    fire(view, 'wheel', toClient(view, [2, 0, 0]));
    expect(plainRaycast).toHaveBeenCalledTimes(1);
    expect(wheel).toHaveBeenCalledTimes(1);

    // Removing it takes the object out again.
    setOnWheel(undefined);
    flush();
    fire(view, 'wheel', toClient(view, [2, 0, 0]));
    expect(plainRaycast).toHaveBeenCalledTimes(1);
  });

  it('ends registration when the owner of useEvents is disposed', () => {
    const onClick = vi.fn<() => void>();
    const onPointerMissed = vi.fn<() => void>();
    let mesh: Mesh | undefined;
    const [shown, setShown] = createSignal(true);
    const view = renderCanvas(
      () => (
        <Show when={shown()}>
          <HookedBox
            handlers={{ onClick }}
            ref={(value) => {
              mesh = value;
            }}
          />
        </Show>
      ),
      { onPointerMissed },
    );
    const center = toClient(view, [0, 0, 0]);
    click(view, center);
    expect(onClick).toHaveBeenCalledTimes(1);

    setShown(false);
    flush();
    // Put the mesh back by hand: it is not raycast once its owner is gone.
    view.scene.add(mesh!);
    const raycast = vi.spyOn(mesh!, 'raycast');
    click(view, center);

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(raycast).not.toHaveBeenCalled();
    expect(onPointerMissed).toHaveBeenCalledTimes(1);
  });

  it('raycasts once per DOM event', () => {
    let inner: Mesh | undefined;
    const view = renderCanvas(() => (
      <Group onPointerMove={() => {}}>
        <Box
          ref={(value) => {
            inner = value;
          }}
          onPointerMove={() => {}}
          onClick={() => {}}
        />
      </Group>
    ));
    const raycast = vi.spyOn(inner!, 'raycast');
    const center = toClient(view, [0, 0, 0]);

    fire(view, 'pointermove', center);
    expect(raycast).toHaveBeenCalledTimes(1);

    click(view, center);
    expect(raycast).toHaveBeenCalledTimes(4);

    // Frames do not raycast.
    view.advance(3);
    expect(raycast).toHaveBeenCalledTimes(4);
  });
});
