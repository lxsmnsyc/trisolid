import fc from 'fast-check';
import { For, children, createRoot, createSignal, flush } from 'solid-js';
import { BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial, Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { getAttach, setAttach, syncChildren } from '../../src/core/sync-children';
import { Obj, TestGeometry, TestMaterial, TestMesh } from './obj';

type Op =
  | { kind: 'add'; at: number }
  | { kind: 'remove'; at: number }
  | { kind: 'move'; from: number; to: number };

const op: fc.Arbitrary<Op> = fc.oneof(
  fc.record({ kind: fc.constant('add' as const), at: fc.nat(20) }),
  fc.record({ kind: fc.constant('remove' as const), at: fc.nat(20) }),
  fc.record({ kind: fc.constant('move' as const), from: fc.nat(20), to: fc.nat(20) }),
);

/** Applies one operation to the model list of keys. */
function applyOp(keys: readonly number[], next: Op, fresh: number): number[] {
  const out = keys.slice();
  if (next.kind === 'add') {
    out.splice(next.at % (out.length + 1), 0, fresh);
  } else if (out.length === 0) {
    return out;
  } else if (next.kind === 'remove') {
    out.splice(next.at % out.length, 1);
  } else {
    const [moved] = out.splice(next.from % out.length, 1);
    out.splice(next.to % (out.length + 1), 0, moved);
  }
  return out;
}

describe('syncChildren model', () => {
  it('leaves object.children holding exactly the resolved set, in order', () => {
    fc.assert(
      fc.property(fc.array(op, { maxLength: 30 }), fc.nat(3), (ops, foreignCount) => {
        // The parent holds objects the sync does not own, which must keep their places.
        const parent = new Object3D();
        const foreign: Object3D[] = [];
        for (let i = 0; i < foreignCount; i++) {
          const object = new Object3D();
          object.name = `foreign${i}`;
          foreign.push(object);
          parent.add(object);
        }

        const [keys, setKeys] = createSignal<number[]>([]);
        const objects = new Map<number, Object3D>();
        const dispose = createRoot((done) => {
          const resolved = children(() => (
            <For each={keys()}>{(key) => <Obj name={String(key)} />}</For>
          ));
          syncChildren(parent, resolved);
          return done;
        });

        let model: number[] = [];
        let fresh = 0;
        for (const next of ops) {
          model = applyOp(model, next, fresh++);
          setKeys(model);
          flush();

          // Synced children follow the model, and the foreign ones stay in front.
          expect(parent.children.slice(0, foreignCount)).toEqual(foreign);
          const synced = parent.children.slice(foreignCount);
          expect(synced.map((child) => child.name)).toEqual(model.map(String));
          for (const child of synced) {
            expect(child.parent).toBe(parent);
            const key = Number(child.name);
            const known = objects.get(key);
            if (known) {
              expect(child).toBe(known);
            }
            objects.set(key, child);
          }
        }

        dispose();
        expect(parent.children).toEqual(foreign);
      }),
    );
  });
});

describe('attach slots', () => {
  it('puts geometries in geometry and materials in material, and restores the defaults', () => {
    const [show, setShow] = createSignal(true);
    let mesh: Mesh | undefined;
    const dispose = createRoot((done) => {
      const resolved = children(() => (
        <TestMesh
          ref={(value) => {
            mesh = value;
          }}
        >
          {show() && <TestGeometry name="box" />}
          {show() && <TestMaterial name="paint" />}
        </TestMesh>
      ));
      syncChildren(new Object3D(), resolved);
      return done;
    });
    const defaults = new Mesh();
    expect(mesh?.geometry.name).toBe('box');
    expect(mesh?.material).toHaveProperty('name', 'paint');

    setShow(false);
    flush();
    expect(mesh?.geometry.name).toBe(defaults.geometry.name);
    expect(mesh?.geometry).toBeInstanceOf(BufferGeometry);
    expect(mesh?.material).toHaveProperty('name', '');
    dispose();
  });

  it('swaps one geometry for another in the same slot', () => {
    const [name, setName] = createSignal('a');
    let mesh: Mesh | undefined;
    const dispose = createRoot((done) => {
      const resolved = children(() => (
        <TestMesh
          ref={(value) => {
            mesh = value;
          }}
        >
          {name() === 'a' ? <TestGeometry name="a" /> : <TestGeometry name="b" />}
        </TestMesh>
      ));
      syncChildren(new Object3D(), resolved);
      return done;
    });
    expect(mesh?.geometry.name).toBe('a');
    setName('b');
    flush();
    expect(mesh?.geometry.name).toBe('b');
    dispose();
  });

  it('calls setAttribute for an attributes path and deletes the attribute on detach', () => {
    const geometry = new BufferGeometry();
    const attribute = new BufferAttribute(new Float32Array([0, 1, 2]), 3);
    setAttach(attribute, 'attributes.position');
    const [show, setShow] = createSignal(true);
    const dispose = createRoot((done) => {
      syncChildren(geometry, () => (show() ? attribute : null));
      return done;
    });
    expect(geometry.getAttribute('position')).toBe(attribute);

    setShow(false);
    flush();
    expect(geometry.hasAttribute('position')).toBe(false);
    dispose();
  });

  it('runs a function attach and its detach step', () => {
    const parent = { items: [] as object[] };
    const child = {};
    setAttach(child, (target: typeof parent, self: object) => {
      target.items.push(self);
      return () => {
        target.items.splice(target.items.indexOf(self), 1);
      };
    });
    const dispose = createRoot((done) => {
      syncChildren(parent, () => child);
      return done;
    });
    expect(parent.items).toEqual([child]);
    dispose();
    expect(parent.items).toEqual([]);
  });

  it('reads the recorded slot before the default', () => {
    const material = new MeshBasicMaterial();
    expect(getAttach(material)).toBe('material');
    setAttach(material, 'customMaterial');
    expect(getAttach(material)).toBe('customMaterial');
    setAttach(material, undefined);
    expect(getAttach(material)).toBe('material');
    expect(getAttach({})).toBeUndefined();
  });
});
