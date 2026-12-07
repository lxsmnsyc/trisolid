/* oxlint-disable typescript/unbound-method, typescript/no-unsafe-type-assertion -- `expect(spy.method)` reads the spy, and the fake event has only the fields the router reads. */
import fc from 'fast-check';
import { For, createSignal, flush } from 'solid-js';
import type { InstancedMesh } from 'three';
import { Color, Matrix4, Object3D, Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EventProps, ThreeEvent } from '../../src/events/types';
import { useEvents } from '../../src/events/use-events';
import { Instance, Instances, findInstanceHandlers } from '../../src/primitives/instances';
import { cleanup, renderCanvas } from '../helpers/render-canvas';

vi.mock('../../src/events/use-events', () => ({ useEvents: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

/** A bare event. Only the fields the router reads exist. */
function createEvent(instanceId: number | undefined): ThreeEvent<MouseEvent & PointerEvent> {
  return { instanceId, nativeEvent: {}, stopPropagation: vi.fn() } as unknown as ThreeEvent<
    MouseEvent & PointerEvent
  >;
}

/** The handlers `Instances` registered for `mesh`. */
function getRegistered(mesh: InstancedMesh): EventProps {
  for (const call of vi.mocked(useEvents).mock.calls) {
    if (call[0] === mesh) {
      return call[1];
    }
  }
  throw new Error('no handlers registered for the mesh');
}

/** A press and a release on the same instance. */
function click(registered: EventProps, instanceId: number | undefined): void {
  registered.onPointerDown?.(createEvent(instanceId));
  registered.onClick?.(createEvent(instanceId));
}

describe('findInstanceHandlers', () => {
  it('maps an instanceId to the handlers of the Instance at that index', () => {
    const onClickA = vi.fn<() => void>();
    const onClickB = vi.fn<() => void>();
    const objects: Object3D[] = [];
    renderCanvas(() => (
      <Instances limit={3}>
        <Instance
          onClick={onClickA}
          ref={(value) => {
            objects.push(value);
          }}
        />
        <Instance
          onClick={onClickB}
          ref={(value) => {
            objects.push(value);
          }}
        />
      </Instances>
    ));
    expect(findInstanceHandlers(objects, 0)?.onClick).toBe(onClickA);
    expect(findInstanceHandlers(objects, 1)?.onClick).toBe(onClickB);
  });

  it('returns undefined for a missing id or an object that is not an Instance', () => {
    expect(findInstanceHandlers([], 0)).toBeUndefined();
    expect(findInstanceHandlers([new Object3D()], 0)).toBeUndefined();
    expect(findInstanceHandlers([new Object3D()], undefined)).toBeUndefined();
  });
});

describe('Instances event routing', () => {
  it('registers one handler set on the mesh', () => {
    let mesh: InstancedMesh | undefined;
    renderCanvas(() => (
      <Instances
        limit={2}
        ref={(value) => {
          mesh = value;
        }}
      >
        <Instance />
      </Instances>
    ));
    const registrations = vi.mocked(useEvents).mock.calls.filter((call) => call[0] === mesh);
    expect(registrations).toHaveLength(1);
  });

  it('calls only the handler of the Instance with the same instanceId', () => {
    const first = vi.fn<() => void>();
    const second = vi.fn<() => void>();
    let mesh: InstancedMesh | undefined;
    renderCanvas(() => (
      <Instances
        limit={4}
        ref={(value) => {
          mesh = value;
        }}
      >
        <Instance onClick={first} />
        <Instance onClick={second} />
      </Instances>
    ));
    const registered = getRegistered(mesh!);
    registered.onPointerDown?.(createEvent(1));
    const event = createEvent(1);
    registered.onClick?.(event);
    expect(second).toHaveBeenCalledWith(event);
    expect(first).not.toHaveBeenCalled();
  });

  it('follows the order after a reorder', () => {
    const calls: string[] = [];
    const [keys, setKeys] = createSignal(['a', 'b', 'c']);
    let mesh: InstancedMesh | undefined;
    renderCanvas(() => (
      <Instances
        limit={4}
        ref={(value) => {
          mesh = value;
        }}
      >
        <For each={keys()}>
          {(key) => (
            <Instance
              onClick={() => {
                calls.push(key);
              }}
            />
          )}
        </For>
      </Instances>
    ));
    const registered = getRegistered(mesh!);

    setKeys(['c', 'a', 'b']);
    flush();
    click(registered, 0);
    click(registered, 2);
    expect(calls).toEqual(['c', 'b']);
  });

  it('reads the handler when the event fires', () => {
    const [handler, setHandler] = createSignal<(() => void) | undefined>(undefined);
    const late = vi.fn<() => void>();
    let mesh: InstancedMesh | undefined;
    renderCanvas(() => (
      <Instances
        limit={2}
        ref={(value) => {
          mesh = value;
        }}
      >
        <Instance onClick={handler()} />
      </Instances>
    ));
    const registered = getRegistered(mesh!);
    click(registered, 0);
    expect(late).not.toHaveBeenCalled();

    setHandler(() => late);
    flush();
    click(registered, 0);
    expect(late).toHaveBeenCalledTimes(1);
  });

  it('ignores an event with no instanceId or an id with no Instance', () => {
    const onClick = vi.fn<() => void>();
    let mesh: InstancedMesh | undefined;
    renderCanvas(() => (
      <Instances
        limit={2}
        ref={(value) => {
          mesh = value;
        }}
      >
        <Instance onClick={onClick} />
      </Instances>
    ));
    const registered = getRegistered(mesh!);
    click(registered, undefined);
    click(registered, 5);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('calls the handler of Instances after the Instance, unless it stops the event', () => {
    const order: string[] = [];
    let mesh: InstancedMesh | undefined;
    const [shouldStop, setShouldStop] = createSignal(false);
    renderCanvas(() => (
      <Instances
        limit={2}
        onClick={() => {
          order.push('instances');
        }}
        ref={(value) => {
          mesh = value;
        }}
      >
        <Instance
          onClick={(event) => {
            order.push('instance');
            if (shouldStop()) {
              event.stopPropagation();
            }
          }}
        />
      </Instances>
    ));
    const registered = getRegistered(mesh!);

    click(registered, 0);
    expect(order).toEqual(['instance', 'instances']);

    order.length = 0;
    setShouldStop(true);
    flush();
    registered.onPointerDown?.(createEvent(0));
    const event = createEvent(0);
    const stop = event.stopPropagation;
    registered.onClick?.(event);
    expect(order).toEqual(['instance']);
    expect(stop).toHaveBeenCalledTimes(1);
  });
});

describe('Instances handler getters', () => {
  it('exposes a handler only while something listens to it', () => {
    const [handler, setHandler] = createSignal<(() => void) | undefined>(undefined);
    const [ids, setIds] = createSignal<number[]>([0]);
    let mesh: InstancedMesh | undefined;
    renderCanvas(() => (
      <Instances
        limit={4}
        ref={(value) => {
          mesh = value;
        }}
      >
        <For each={ids()}>
          {(id) => <Instance onPointerMove={id === 1 ? handler() : undefined} />}
        </For>
      </Instances>
    ));
    const registered = getRegistered(mesh!);

    // Nothing listens, so the mesh is not raycast.
    for (const name of Object.keys(registered).filter((key) => key.startsWith('on'))) {
      expect(Reflect.get(registered, name), name).toBeUndefined();
    }

    // A handler on an Instance added later turns on that one handler.
    setIds([0, 1]);
    flush();
    expect(registered.onPointerMove).toBeUndefined();
    setHandler(() => vi.fn<() => void>());
    flush();
    expect(typeof registered.onPointerMove).toBe('function');
    expect(registered.onWheel).toBeUndefined();
    expect(registered.onPointerDown).toBeUndefined();

    // Removing the handler, or the Instance, turns it off again.
    setHandler(undefined);
    flush();
    expect(registered.onPointerMove).toBeUndefined();
  });

  it('turns a handler off when its Instance is removed', () => {
    const [ids, setIds] = createSignal<number[]>([0]);
    let mesh: InstancedMesh | undefined;
    renderCanvas(() => (
      <Instances
        limit={4}
        ref={(value) => {
          mesh = value;
        }}
      >
        <For each={ids()}>{() => <Instance onWheel={() => {}} />}</For>
      </Instances>
    ));
    const registered = getRegistered(mesh!);
    expect(typeof registered.onWheel).toBe('function');
    setIds([]);
    flush();
    expect(registered.onWheel).toBeUndefined();
  });

  it('turns a handler of Instances itself on and off', () => {
    const [handler, setHandler] = createSignal<(() => void) | undefined>(undefined);
    let mesh: InstancedMesh | undefined;
    renderCanvas(() => (
      <Instances
        limit={2}
        onPointerOver={handler()}
        ref={(value) => {
          mesh = value;
        }}
      >
        <Instance />
      </Instances>
    ));
    const registered = getRegistered(mesh!);
    expect(registered.onPointerOver).toBeUndefined();
    setHandler(() => vi.fn<() => void>());
    flush();
    expect(typeof registered.onPointerOver).toBe('function');
  });

  it('listens to pointerdown while an Instance has onClick', () => {
    let mesh: InstancedMesh | undefined;
    renderCanvas(() => (
      <Instances
        limit={2}
        ref={(value) => {
          mesh = value;
        }}
      >
        <Instance onClick={() => {}} />
      </Instances>
    ));
    expect(typeof getRegistered(mesh!).onPointerDown).toBe('function');
  });
});

describe('Instance onClick', () => {
  it('runs only when the press and the release are on the same instance', () => {
    const first = vi.fn<() => void>();
    const second = vi.fn<() => void>();
    let mesh: InstancedMesh | undefined;
    renderCanvas(() => (
      <Instances
        limit={4}
        ref={(value) => {
          mesh = value;
        }}
      >
        <Instance onClick={first} />
        <Instance onClick={second} />
      </Instances>
    ));
    const registered = getRegistered(mesh!);

    // Press on one instance and release on the other: neither gets the click.
    registered.onPointerDown?.(createEvent(0));
    registered.onClick?.(createEvent(1));
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();

    // Press and release on the same one.
    registered.onPointerDown?.(createEvent(1));
    registered.onClick?.(createEvent(1));
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
  });

  it('still calls the handler of Instances after a click that moved between instances', () => {
    const own = vi.fn<() => void>();
    let mesh: InstancedMesh | undefined;
    renderCanvas(() => (
      <Instances
        limit={4}
        onClick={own}
        ref={(value) => {
          mesh = value;
        }}
      >
        <Instance onClick={() => {}} />
        <Instance />
      </Instances>
    ));
    const registered = getRegistered(mesh!);
    registered.onPointerDown?.(createEvent(0));
    registered.onClick?.(createEvent(1));
    expect(own).toHaveBeenCalledTimes(1);
  });
});

// The model: a plain array of keys. Each key has its own x and color signals, so the buffers
// must hold the keys in array order, whatever order the changes came in.
const LIMIT = 8;
const MAX = 14;

type Op =
  | { kind: 'add'; at: number }
  | { kind: 'remove'; at: number }
  | { kind: 'move'; from: number; to: number }
  | { kind: 'setX'; at: number; x: number }
  | { kind: 'setColor'; at: number; color: number | undefined }
  | { kind: 'setRange'; range: number | undefined };

const op: fc.Arbitrary<Op> = fc.oneof(
  fc.record({ kind: fc.constant('add' as const), at: fc.nat(30) }),
  fc.record({ kind: fc.constant('remove' as const), at: fc.nat(30) }),
  fc.record({ kind: fc.constant('move' as const), from: fc.nat(30), to: fc.nat(30) }),
  fc.record({ kind: fc.constant('setX' as const), at: fc.nat(30), x: fc.nat(100) }),
  fc.record({
    kind: fc.constant('setColor' as const),
    at: fc.nat(30),
    color: fc.option(fc.nat(255), { nil: undefined }),
  }),
  fc.record({
    kind: fc.constant('setRange' as const),
    range: fc.option(fc.nat(16), { nil: undefined }),
  }),
);

/** A key's state in the model, and the signals the component reads. */
interface Slot {
  x: number;
  color: number | undefined;
  setX(value: number): void;
  setColor(value: string | undefined): void;
}

function toColor(level: number): string {
  return `rgb(${level}, ${(level * 3) % 256}, ${(level * 7) % 256})`;
}

function applyOrder(keys: readonly number[], next: Op, fresh: number): number[] {
  const out = keys.slice();
  if (next.kind === 'add') {
    if (out.length < MAX) {
      out.splice(next.at % (out.length + 1), 0, fresh);
    }
  } else if (out.length === 0) {
    return out;
  } else if (next.kind === 'remove') {
    out.splice(next.at % out.length, 1);
  } else if (next.kind === 'move') {
    const [moved] = out.splice(next.from % out.length, 1);
    out.splice(next.to % (out.length + 1), 0, moved);
  }
  return out;
}

describe('Instances model', () => {
  it('keeps order, count, matrices and colors equal to a plain array', () => {
    fc.assert(
      fc.property(fc.array(op, { maxLength: 40 }), (ops) => {
        // Every key has its own signals, so a change reaches one `Instance` only.
        const slots = new Map<number, Slot>();
        const [keys, setKeys] = createSignal<number[]>([]);
        const [range, setRange] = createSignal<number | undefined>(undefined);
        let mesh: InstancedMesh | undefined;
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const view = renderCanvas(() => (
          <Instances
            limit={LIMIT}
            range={range()}
            ref={(value) => {
              mesh = value;
            }}
          >
            <For each={keys()}>
              {(key) => {
                const [x, setX] = createSignal(0);
                const [color, setColor] = createSignal<string | undefined>(undefined);
                slots.set(key, {
                  x: 0,
                  color: undefined,
                  setX(value) {
                    setX(value);
                  },
                  setColor(value) {
                    setColor(value);
                  },
                });
                return <Instance position={[x(), 0, 0]} color={color()} />;
              }}
            </For>
          </Instances>
        ));
        const target = mesh!;

        const matrix = new Matrix4();
        const position = new Vector3();
        const color = new Color();
        const white = new Color(1, 1, 1).getHex();
        let model: number[] = [];
        let modelRange: number | undefined;
        let fresh = 0;
        for (const next of ops) {
          const before = new Set(model);
          target.computeBoundingSphere();
          model = applyOrder(model, next, fresh++);
          setKeys(model);
          flush();

          // Changes that go to one key, and the range.
          let moved = false;
          if (model.length > 0) {
            const key =
              model[next.kind === 'setX' || next.kind === 'setColor' ? next.at % model.length : 0];
            const slot = slots.get(key);
            if (slot && next.kind === 'setX') {
              // A set to the same value changes nothing, so it writes nothing.
              moved = slot.x !== next.x && model.indexOf(key) < LIMIT;
              slot.x = next.x;
              slot.setX(next.x);
            } else if (slot && next.kind === 'setColor') {
              slot.color = next.color;
              slot.setColor(next.color === undefined ? undefined : toColor(next.color));
            }
          }
          if (next.kind === 'setRange') {
            modelRange = next.range;
            setRange(next.range);
          }
          flush();

          // The count follows the array, the limit and the range.
          const drawn = Math.min(model.length, LIMIT);
          const expectedCount = Math.min(drawn, modelRange ?? drawn);
          expect(target.count).toBe(expectedCount);

          // Slot i holds the matrix and color of model[i]. Instances past the limit have none.
          for (let index = 0; index < drawn; index++) {
            const slot = slots.get(model[index])!;
            target.getMatrixAt(index, matrix);
            expect(position.setFromMatrixPosition(matrix).x).toBe(slot.x);
            if (target.instanceColor) {
              color.fromBufferAttribute(target.instanceColor, index);
              expect(color.getHex()).toBe(
                slot.color === undefined ? white : new Color(toColor(slot.color)).getHex(),
              );
            }
          }

          // A moved matrix clears the bounds, so the next raycast measures them again.
          if (moved) {
            expect(target.boundingSphere).toBeNull();
          }

          // Instances that went stay out of the buffers, and no instance object reaches the scene.
          const snapshot = target.instanceMatrix.array.slice();
          const writes = vi.spyOn(target, 'setMatrixAt');
          for (const [key, slot] of slots) {
            if (!model.includes(key) && before.has(key)) {
              slot.setX(slot.x + 1);
            }
          }
          flush();
          expect(writes).not.toHaveBeenCalled();
          expect(target.instanceMatrix.array).toEqual(snapshot);
          writes.mockRestore();
          expect(view.scene.children).toHaveLength(1);
          expect(target.children).toHaveLength(0);
        }

        // Unmounting the whole `Instances` stops every write.
        const writes = vi.spyOn(target, 'setMatrixAt');
        view.unmount();
        for (const slot of slots.values()) {
          slot.setX(slot.x + 5);
        }
        flush();
        expect(writes).not.toHaveBeenCalled();
        vi.restoreAllMocks();
      }),
      { numRuns: 40 },
    );
  });
});
