/* oxlint-disable typescript/unbound-method -- `expect(spy.method)` reads the spy, not a bound call. */
import { For, createSignal, flush } from 'solid-js';
import type { Accessor } from 'solid-js';
import type { Object3D } from 'three';
import { Color, InstancedMesh, Matrix4, Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BoxGeometry, Instance, Instances, MeshBasicMaterial } from '../../src/index';
import { fire, toClient } from '../events/pointer';
import { cleanup, renderCanvas } from '../helpers/render-canvas';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

interface Item {
  id: number;
  x: number;
  color?: string;
}

/** Reads the x translation of every drawn instance. */
function readXs(mesh: InstancedMesh): number[] {
  const matrix = new Matrix4();
  const position = new Vector3();
  const xs: number[] = [];
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix);
    xs.push(position.setFromMatrixPosition(matrix).x);
  }
  return xs;
}

/** Mounts `Instances` over `items` and returns the mesh and the canvas view. */
function mountItems(
  items: Accessor<Item[]>,
  options: { limit?: number; range?: Accessor<number | undefined> } = {},
): { mesh: InstancedMesh; view: ReturnType<typeof renderCanvas> } {
  let mesh: InstancedMesh | undefined;
  const view = renderCanvas(() => (
    <Instances
      limit={options.limit ?? 10}
      range={options.range?.()}
      ref={(value) => {
        mesh = value;
      }}
    >
      <BoxGeometry />
      <MeshBasicMaterial />
      <For each={items()}>
        {(item) => <Instance position={[item.x, 0, 0]} color={item.color} />}
      </For>
    </Instances>
  ));
  if (!mesh) {
    throw new Error('Instances did not call ref');
  }
  return { mesh, view };
}

describe('instances contract', () => {
  it('creates an InstancedMesh with limit as its buffer size', () => {
    const { mesh } = mountItems(() => [], { limit: 7 });
    expect(mesh).toBeInstanceOf(InstancedMesh);
    expect(mesh.instanceMatrix.count).toBe(7);
  });

  it('draws as many instances as there are Instance children', () => {
    const [items, setItems] = createSignal<Item[]>([
      { id: 0, x: 0 },
      { id: 1, x: 1 },
    ]);
    const { mesh } = mountItems(items);
    expect(mesh.count).toBe(2);

    setItems([...items(), { id: 2, x: 2 }]);
    flush();
    expect(mesh.count).toBe(3);

    setItems([]);
    flush();
    expect(mesh.count).toBe(0);
  });

  it('draws only range instances when range is set', () => {
    const [range, setRange] = createSignal<number | undefined>(2);
    const items = Array.from({ length: 5 }, (_, id) => ({ id, x: id }));
    const { mesh } = mountItems(() => items, { range });
    expect(mesh.count).toBe(2);

    setRange(4);
    flush();
    expect(mesh.count).toBe(4);

    setRange(undefined);
    flush();
    expect(mesh.count).toBe(5);
  });

  it('stops at limit when there are more instances than slots', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const items = Array.from({ length: 5 }, (_, id) => ({ id, x: id }));
    const { mesh } = mountItems(() => items, { limit: 3 });
    expect(mesh.count).toBe(3);
    expect(readXs(mesh)).toEqual([0, 1, 2]);
  });

  it('updates the instance matrix when an Instance position changes', () => {
    const [x, setX] = createSignal(1);
    let mesh: InstancedMesh | undefined;
    renderCanvas(() => (
      <Instances
        limit={4}
        ref={(value) => {
          mesh = value;
        }}
      >
        <Instance position={[0, 0, 0]} />
        <Instance position={[x(), 0, 0]} />
      </Instances>
    ));
    expect(readXs(mesh!)).toEqual([0, 1]);

    const version = mesh!.instanceMatrix.version;
    setX(5);
    flush();
    expect(readXs(mesh!)).toEqual([0, 5]);
    expect(mesh!.instanceMatrix.version).toBeGreaterThan(version);
  });

  it('updates the instance color when an Instance color changes', () => {
    const [color, setColor] = createSignal('red');
    let mesh: InstancedMesh | undefined;
    renderCanvas(() => (
      <Instances
        limit={4}
        ref={(value) => {
          mesh = value;
        }}
      >
        <Instance />
        <Instance color={color()} />
      </Instances>
    ));
    const read = (index: number): Color =>
      new Color().fromBufferAttribute(mesh!.instanceColor!, index);

    // The first instance has no color, so it stays white.
    expect(read(0).getHex()).toBe(new Color('white').getHex());
    expect(read(1).getHex()).toBe(new Color('red').getHex());

    setColor('blue');
    flush();
    expect(read(1).getHex()).toBe(new Color('blue').getHex());
    expect(read(0).getHex()).toBe(new Color('white').getHex());
  });

  it('gives each Instance an index in the order its children resolve', () => {
    const [items, setItems] = createSignal<Item[]>([
      { id: 0, x: 10 },
      { id: 1, x: 11 },
      { id: 2, x: 12 },
    ]);
    const { mesh } = mountItems(items);
    expect(readXs(mesh)).toEqual([10, 11, 12]);

    // A reorder moves the matrices with their instances.
    setItems([items()[2], items()[0], items()[1]]);
    flush();
    expect(readXs(mesh)).toEqual([12, 10, 11]);

    // An insert in the middle shifts the ones after it.
    setItems([items()[0], { id: 3, x: 13 }, items()[1], items()[2]]);
    flush();
    expect(readXs(mesh)).toEqual([12, 13, 10, 11]);
  });

  it('writes matrices and colors from one render effect per Instance prop', () => {
    let mesh: InstancedMesh | undefined;
    const [x, setX] = createSignal(0);
    const [scale, setScale] = createSignal(1);
    const [color, setColor] = createSignal('red');
    renderCanvas(() => (
      <Instances
        limit={2}
        ref={(value) => {
          mesh = value;
        }}
      >
        <Instance position={[x(), 0, 0]} scale={scale()} color={color()} />
      </Instances>
    ));
    const setMatrix = vi.spyOn(mesh!, 'setMatrixAt');
    const setColorAt = vi.spyOn(mesh!, 'setColorAt');

    // A color change writes the color and no matrix.
    setColor('blue');
    flush();
    expect(setColorAt).toHaveBeenCalledTimes(1);
    expect(setMatrix).not.toHaveBeenCalled();

    // A position change writes one matrix and no color.
    setX(3);
    flush();
    expect(setMatrix).toHaveBeenCalledTimes(1);
    expect(setColorAt).toHaveBeenCalledTimes(1);

    // Two props that change together are two effects, and one flush writes the matrix once.
    setX(4);
    setScale(2);
    flush();
    expect(setMatrix).toHaveBeenCalledTimes(2);
    const matrix = new Matrix4();
    mesh!.getMatrixAt(0, matrix);
    expect(new Vector3().setFromMatrixPosition(matrix).x).toBe(4);
    expect(matrix.elements[0]).toBe(2);
  });

  it('sets count to the number of Instance children', () => {
    const [items, setItems] = createSignal<Item[]>([{ id: 0, x: 0 }]);
    const { mesh } = mountItems(items);
    expect(mesh.count).toBe(1);
    setItems([
      { id: 0, x: 0 },
      { id: 1, x: 1 },
    ]);
    flush();
    expect(mesh.count).toBe(2);
  });

  it('never adds an Instance object to the scene', () => {
    const objects: Object3D[] = [];
    const view = renderCanvas(() => (
      <Instances limit={4}>
        <BoxGeometry />
        <MeshBasicMaterial />
        <Instance
          ref={(value) => {
            objects.push(value);
          }}
        />
        <Instance
          ref={(value) => {
            objects.push(value);
          }}
        />
      </Instances>
    ));
    expect(objects).toHaveLength(2);

    const seen = new Set<Object3D>();
    view.scene.traverse((object) => {
      seen.add(object);
    });
    for (const object of objects) {
      expect(seen.has(object)).toBe(false);
      expect(object.parent).toBeNull();
    }
    expect(view.scene.children).toHaveLength(1);
    expect(view.scene.children[0]).toBeInstanceOf(InstancedMesh);
    expect(view.scene.children[0].children).toHaveLength(0);
  });

  it('routes a click on an instance to the handlers of the Instance with that instanceId', () => {
    const calls: number[] = [];
    const view = renderCanvas(() => (
      <Instances limit={4}>
        <BoxGeometry />
        <MeshBasicMaterial />
        <Instance
          position={[-2, 0, 0]}
          onClick={() => {
            calls.push(0);
          }}
        />
        <Instance
          position={[0, 0, 0]}
          onClick={() => {
            calls.push(1);
          }}
        />
      </Instances>
    ));
    const point = toClient(view, [0.2, 0.2, 0.5]);
    fire(view, 'pointerdown', point);
    fire(view, 'click', point);
    expect(calls).toEqual([1]);
  });
});
