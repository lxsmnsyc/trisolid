/* oxlint-disable typescript/unbound-method -- `expect(spy.method)` reads the spy, not a bound call. */
import type { JSX } from '@solidjs/web';
import { Loading, createMemo, createRoot, createSignal, flush } from 'solid-js';
import * as THREE from 'three';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  DirectionalLight,
  Group,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Primitive,
} from '../../src/index';
import { cleanup, renderCanvas } from '../helpers/render-canvas';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Waits for pending promises and the flush they schedule. */
async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await Promise.resolve();
  }
  flush();
}

/**
 * Takes a scene without rendering it. The type tests only need the JSX to type-check.
 */
function typecheck(_scene: () => JSX.Element): void {}

describe('ThreeProps types', () => {
  it('accepts a number for scale', () => {
    typecheck(() => <Mesh scale={2} />);
  });

  it('accepts a tuple for position', () => {
    typecheck(() => <Mesh position={[0, 1, 0]} />);
  });

  it('accepts a geometry child', () => {
    typecheck(() => (
      <Mesh>
        <BoxGeometry />
      </Mesh>
    ));
  });

  it('accepts geometry and material instances as props', () => {
    const geometry = new THREE.BoxGeometry();
    const material = new THREE.MeshStandardMaterial();
    typecheck(() => <Mesh geometry={geometry} material={material} />);
  });

  it('types args from the constructor', () => {
    typecheck(() => <BoxGeometry args={[1, 1, 1]} />);
    typecheck(() => (
      <BufferAttribute attach="attributes.position" args={[new Float32Array(3), 3]} />
    ));
    // @ts-expect-error `BoxGeometry` takes numbers.
    typecheck(() => <BoxGeometry args={['1']} />);
  });

  it('types ref from the instance', () => {
    typecheck(() => (
      <Group
        ref={(group) => {
          expectTypeOf(group).toEqualTypeOf<THREE.Group>();
        }}
      />
    ));
  });

  it('accepts makeDefault on cameras', () => {
    typecheck(() => <PerspectiveCamera makeDefault fov={45} position={[0, 2, 6]} />);
  });

  it('requires object on Primitive', () => {
    typecheck(() => <Primitive object={new THREE.Object3D()} position={[2, 0, 0]} />);
    // @ts-expect-error `object` is required.
    typecheck(() => <Primitive position={[2, 0, 0]} />);
  });

  it('rejects isMesh, a type guard', () => {
    // @ts-expect-error `is*` keys are dropped.
    typecheck(() => <Mesh isMesh={false} />);
  });

  it('rejects parent, a reserved key', () => {
    const parent = new THREE.Group();
    // @ts-expect-error `parent` is managed by trisolid.
    typecheck(() => <Mesh parent={parent} />);
  });

  it('accepts a single set argument on a color prop', () => {
    typecheck(() => <MeshStandardMaterial color="orange" />);
    typecheck(() => <MeshStandardMaterial color={0xff0000} />);
    typecheck(() => <MeshStandardMaterial color={[1, 0, 0]} />);
    typecheck(() => <MeshStandardMaterial color={new THREE.Color()} />);
  });

  it('accepts a number on a Vector3 prop with setScalar', () => {
    typecheck(() => <Mesh up={1} />);
  });

  it('rejects a string on a Vector3 prop', () => {
    // @ts-expect-error `Vector3.set` takes numbers.
    typecheck(() => <Mesh up="up" />);
  });

  it('accepts a nested object of writable fields', () => {
    typecheck(() => <DirectionalLight shadow={{ mapSize: [2048, 2048], bias: -0.001 }} />);
    typecheck(() => <DirectionalLight shadow={{ camera: { near: 1 } }} />);
  });

  it('rejects an unknown key or a wrong type in a nested object', () => {
    // @ts-expect-error `nope` is not a field of the shadow.
    typecheck(() => <DirectionalLight shadow={{ nope: 1 }} />);
    // @ts-expect-error `bias` is a number.
    typecheck(() => <DirectionalLight shadow={{ bias: 'high' }} />);
  });

  it('keeps name, visible and userData on materials and geometries', () => {
    typecheck(() => <MeshStandardMaterial name="x" visible userData={{}} />);
    typecheck(() => <BoxGeometry userData={{}} />);
  });

  it('accepts only false for dispose', () => {
    typecheck(() => <BoxGeometry dispose={false} />);
    // @ts-expect-error `dispose` can only turn disposal off.
    typecheck(() => <BoxGeometry dispose={true} />);
  });

  it('rejects a number on an Euler prop', () => {
    // @ts-expect-error `Euler` has no `setScalar`.
    typecheck(() => <MeshStandardMaterial envMapRotation={1} />);
  });
});

describe('primitives contract', () => {
  it('attaches a geometry child to the parent mesh geometry slot by default', () => {
    let mesh: THREE.Mesh | undefined;
    renderCanvas(() => (
      <Mesh
        ref={(value) => {
          mesh = value;
        }}
      >
        <BoxGeometry args={[2, 3, 4]} />
      </Mesh>
    ));
    expect(mesh?.geometry).toBeInstanceOf(THREE.BoxGeometry);
    expect(mesh?.geometry).toHaveProperty('parameters.height', 3);
  });

  it('attaches a material child to the parent mesh material slot by default', () => {
    let mesh: THREE.Mesh | undefined;
    renderCanvas(() => (
      <Mesh
        ref={(value) => {
          mesh = value;
        }}
      >
        <MeshStandardMaterial color="orange" roughness={0.4} />
      </Mesh>
    ));
    expect(mesh?.material).toBeInstanceOf(THREE.MeshStandardMaterial);
    expect(mesh?.material).toHaveProperty('roughness', 0.4);
    expect(mesh?.material).toHaveProperty('color', new THREE.Color('orange'));
  });

  it('sets a BufferAttribute child through a dotted attach path with setAttribute', () => {
    let geometry: THREE.BufferGeometry<THREE.NormalOrGLBufferAttributes> | undefined;
    const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
    renderCanvas(() => (
      <BufferGeometry
        ref={(value) => {
          geometry = value;
        }}
      >
        <BufferAttribute attach="attributes.position" args={[positions, 3]} />
      </BufferGeometry>
    ));
    expect(geometry?.getAttribute('position').count).toBe(3);
    expect(geometry?.getAttribute('position')).toHaveProperty('array', positions);
  });

  it('moves a child to a new slot when its attach value changes the recorded slot', () => {
    const [slot, setSlot] = createSignal('material');
    let mesh: THREE.Mesh | undefined;
    renderCanvas(() => (
      <Mesh
        ref={(value) => {
          mesh = value;
        }}
      >
        <MeshStandardMaterial name="moving" attach={slot()} />
      </Mesh>
    ));
    expect(mesh?.material).toHaveProperty('name', 'moving');

    setSlot('userData.extra');
    flush();
    // The default material is back, and the material sits in the new slot.
    expect(mesh?.material).toHaveProperty('name', '');
    expect(mesh?.userData.extra).toHaveProperty('name', 'moving');
  });

  it('calls a function attach and runs the returned detach step on cleanup', () => {
    const log: string[] = [];
    const [show, setShow] = createSignal(true);
    renderCanvas(() => (
      <Group>
        {show() && (
          <BoxGeometry
            attach={(parent: THREE.Group, self: THREE.BoxGeometry) => {
              log.push(`attach ${parent.type} ${self.type}`);
              return () => {
                log.push('detach');
              };
            }}
          />
        )}
      </Group>
    ));
    expect(log).toEqual(['attach Group BoxGeometry']);

    setShow(false);
    flush();
    expect(log).toEqual(['attach Group BoxGeometry', 'detach']);
  });

  it('returns a new instance when args change, so the parent swaps it in place of the old one', () => {
    const [size, setSize] = createSignal(1);
    let group: THREE.Group | undefined;
    renderCanvas(() => (
      <Group
        ref={(value) => {
          group = value;
        }}
      >
        <Mesh name="a" />
        <Mesh name="b" args={[new THREE.BoxGeometry(size())]} />
        <Mesh name="c" />
      </Group>
    ));
    const before = group?.children.slice();
    expect(before?.map((child) => child.name)).toEqual(['a', 'b', 'c']);

    setSize(2);
    flush();
    const after = group?.children;
    // Same order, only the middle object was replaced.
    expect(after?.map((child) => child.name)).toEqual(['a', 'b', 'c']);
    expect(after?.[0]).toBe(before?.[0]);
    expect(after?.[2]).toBe(before?.[2]);
    expect(after?.[1]).not.toBe(before?.[1]);
    expect(before?.[1].parent).toBeNull();
  });

  it('binds the props of the rebuilt instance before the parent attaches it', () => {
    const [size, setSize] = createSignal(1);
    // The listener is added by `ref`, before the first child is created, so it sees both adds.
    const seen: number[] = [];
    renderCanvas(() => (
      <Group
        ref={(group) => {
          group.addEventListener('childadded', (event) => {
            seen.push(event.child.position.x);
          });
        }}
      >
        <Mesh position={[7, 0, 0]} args={[new THREE.BoxGeometry(size())]} />
      </Group>
    ));

    expect(seen).toEqual([7]);

    setSize(2);
    flush();
    expect(seen).toEqual([7, 7]);
  });

  it('stops binding the props of the replaced instance', () => {
    const [size, setSize] = createSignal(1);
    const [x, setX] = createSignal(1);
    const meshes: THREE.Mesh[] = [];
    renderCanvas(() => (
      <Mesh
        ref={(value) => {
          meshes.push(value);
        }}
        position={[x(), 0, 0]}
        args={[new THREE.BoxGeometry(size())]}
      />
    ));
    setSize(2);
    flush();
    expect(meshes).toHaveLength(2);

    setX(5);
    flush();
    expect(meshes[0].position.x).toBe(1);
    expect(meshes[1].position.x).toBe(5);
  });

  it('disposes the old instance after the parent has swapped them', () => {
    const [width, setWidth] = createSignal(1);
    let mesh: THREE.Mesh | undefined;
    let oldGeometry: THREE.BufferGeometry | undefined;
    let slotHeldOnDispose: THREE.BufferGeometry | undefined;
    renderCanvas(() => (
      <Mesh
        ref={(value) => {
          mesh = value;
        }}
      >
        <BoxGeometry
          args={[width()]}
          ref={(geometry) => {
            if (!oldGeometry) {
              oldGeometry = geometry;
              vi.spyOn(geometry, 'dispose').mockImplementation(() => {
                slotHeldOnDispose = mesh?.geometry;
              });
            }
          }}
        />
      </Mesh>
    ));
    expect(oldGeometry?.dispose).not.toHaveBeenCalled();

    setWidth(2);
    flush();
    expect(oldGeometry?.dispose).toHaveBeenCalledTimes(1);
    // The slot already held the new geometry when the old one was disposed.
    expect(slotHeldOnDispose).toBe(mesh?.geometry);
    expect(slotHeldOnDispose).not.toBe(oldGeometry);
  });

  it('sets nested plain object props one key at a time, such as shadow={{ mapSize: [1024, 1024] }}', () => {
    const [bias, setBias] = createSignal(-0.001);
    let light: THREE.DirectionalLight | undefined;
    renderCanvas(() => (
      <DirectionalLight
        ref={(value) => {
          light = value;
        }}
        shadow={{ mapSize: [1024, 512], bias: bias() }}
      />
    ));
    const mapSize = light?.shadow.mapSize;
    expect(mapSize).toEqual(new THREE.Vector2(1024, 512));
    expect(light?.shadow.bias).toBe(-0.001);

    // The vector is updated in place, never replaced.
    setBias(-0.01);
    flush();
    expect(light?.shadow.bias).toBe(-0.01);
    expect(light?.shadow.mapSize).toBe(mapSize);
  });

  it('ignores dash paths: shadow-mapSize is an ordinary key', () => {
    let light: THREE.DirectionalLight | undefined;
    const dashed = { 'shadow-mapSize': [4096, 4096] };
    renderCanvas(() => (
      <DirectionalLight
        ref={(value) => {
          light = value;
        }}
        {...dashed}
      />
    ));
    expect(light?.shadow.mapSize).toEqual(new THREE.Vector2(512, 512));
    expect(Reflect.get(light ?? {}, 'shadow-mapSize')).toEqual([4096, 4096]);
  });

  it('disposes created resources on cleanup', () => {
    let geometry: THREE.BufferGeometry | undefined;
    let material: THREE.Material | undefined;
    const view = renderCanvas(() => (
      <Mesh>
        <BoxGeometry
          ref={(value) => {
            geometry = value;
            vi.spyOn(value, 'dispose');
          }}
        />
        <MeshStandardMaterial
          ref={(value) => {
            material = value;
            vi.spyOn(value, 'dispose');
          }}
        />
      </Mesh>
    ));
    expect(geometry?.dispose).not.toHaveBeenCalled();

    view.unmount();
    expect(geometry?.dispose).toHaveBeenCalledTimes(1);
    expect(material?.dispose).toHaveBeenCalledTimes(1);
  });

  it('does not dispose a resource with dispose={false}', () => {
    let geometry: THREE.BufferGeometry | undefined;
    let material: THREE.Material | undefined;
    const [width, setWidth] = createSignal(1);
    const view = renderCanvas(() => (
      <Mesh>
        <BoxGeometry
          dispose={false}
          args={[width()]}
          ref={(value) => {
            geometry = value;
            vi.spyOn(value, 'dispose');
          }}
        />
        <MeshStandardMaterial
          dispose={false}
          ref={(value) => {
            material = value;
            vi.spyOn(value, 'dispose');
          }}
        />
      </Mesh>
    ));
    const first = geometry;

    // A rebuild does not dispose it either.
    setWidth(2);
    flush();
    view.unmount();
    expect(first).not.toBe(geometry);
    expect(first?.dispose).not.toHaveBeenCalled();
    expect(geometry?.dispose).not.toHaveBeenCalled();
    expect(material?.dispose).not.toHaveBeenCalled();
  });

  it('disposes each instance exactly once over five rebuilds and an unmount', () => {
    const [width, setWidth] = createSignal(1);
    const geometries: THREE.BufferGeometry[] = [];
    const view = renderCanvas(() => (
      <Mesh>
        <BoxGeometry
          args={[width()]}
          ref={(value) => {
            vi.spyOn(value, 'dispose');
            geometries.push(value);
          }}
        />
      </Mesh>
    ));
    for (let i = 2; i <= 6; i++) {
      setWidth(i);
      flush();
    }
    expect(geometries).toHaveLength(6);

    view.unmount();
    for (const geometry of geometries) {
      expect(geometry.dispose).toHaveBeenCalledTimes(1);
    }
  });

  it('disposes an old Object3D only after it has left the parent', () => {
    const [intensity, setIntensity] = createSignal(1);
    let group: THREE.Group | undefined;
    const parentsOnDispose: (THREE.Object3D | null)[] = [];
    const instances: THREE.Mesh[] = [];
    renderCanvas(() => (
      <Group
        ref={(value) => {
          group = value;
        }}
      >
        <Mesh
          args={[new THREE.BoxGeometry(intensity())]}
          ref={(value) => {
            instances.push(value);
            Reflect.set(value, 'dispose', () => {
              parentsOnDispose.push(value.parent);
            });
          }}
        />
      </Group>
    ));

    setIntensity(2);
    flush();
    expect(instances).toHaveLength(2);
    expect(group?.children).toEqual([instances[1]]);
    // One disposal, and the old mesh had no parent by then.
    expect(parentsOnDispose).toEqual([null]);
  });

  it('builds nothing while args are pending and swaps once on a pending refresh', async () => {
    const [width, setWidth] = createSignal(1);
    const built: THREE.BufferGeometry[] = [];
    let mesh: THREE.Mesh | undefined;
    const first = Promise.withResolvers<undefined>();
    let gate = first.promise;
    const view = renderCanvas(() => {
      // The signal is read before the `await`, so the memo tracks it.
      const size = createMemo(async () => {
        const value = width();
        await gate;
        return value;
      });
      return (
        <Loading fallback={<Group name="fallback" />}>
          <Mesh
            ref={(value) => {
              mesh = value;
            }}
          >
            <BoxGeometry
              args={[size()]}
              ref={(value) => {
                vi.spyOn(value, 'dispose');
                built.push(value);
              }}
            />
          </Mesh>
        </Loading>
      );
    });
    // Nothing is built, and the fallback shows.
    expect(built).toHaveLength(0);
    expect(view.scene.getObjectByName('fallback')).toBeDefined();

    first.resolve(undefined);
    await settle();
    expect(built).toHaveLength(1);
    expect(view.scene.getObjectByName('fallback')).toBeUndefined();

    // A refresh keeps the old geometry and shows no fallback until the value arrives.
    const next = Promise.withResolvers<undefined>();
    gate = next.promise;
    setWidth(2);
    flush();
    await settle();
    expect(built).toHaveLength(1);
    expect(view.scene.getObjectByName('fallback')).toBeUndefined();
    expect(mesh?.geometry).toBe(built[0]);

    next.resolve(undefined);
    await settle();
    expect(built).toHaveLength(2);
    expect(mesh?.geometry).toBe(built[1]);
    expect(built[0].dispose).toHaveBeenCalledTimes(1);
    expect(built[1].dispose).not.toHaveBeenCalled();
  });

  it('disposes a resource when the component is disposed before its first flush', () => {
    let created: THREE.BufferGeometry | undefined;
    const dispose = createRoot((done) => {
      // The memo builds the instance now, and the disposal effect has not run yet.
      const build = BoxGeometry;
      build({
        ref: (value) => {
          created = value;
          vi.spyOn(value, 'dispose');
        },
      });
      return done;
    });
    expect(created?.dispose).not.toHaveBeenCalled();

    dispose();
    expect(created?.dispose).toHaveBeenCalledTimes(1);
  });

  it('never disposes a geometry or material passed as a prop', () => {
    const geometry = new THREE.BoxGeometry();
    const material = new THREE.MeshStandardMaterial();
    const geometrySpy = vi.spyOn(geometry, 'dispose');
    const materialSpy = vi.spyOn(material, 'dispose');
    let mesh: THREE.Mesh | undefined;
    const view = renderCanvas(() => (
      <Mesh
        ref={(value) => {
          mesh = value;
        }}
        geometry={geometry}
        material={material}
      />
    ));
    expect(mesh?.geometry).toBe(geometry);
    expect(mesh?.material).toBe(material);

    view.unmount();
    expect(geometrySpy).not.toHaveBeenCalled();
    expect(materialSpy).not.toHaveBeenCalled();
  });

  it('lets a geometry prop win over a geometry child only while the prop is set', () => {
    const shared = new THREE.SphereGeometry();
    const [prop, setProp] = createSignal<THREE.BufferGeometry | undefined>(shared);
    let mesh: THREE.Mesh | undefined;
    renderCanvas(() => (
      <Mesh
        ref={(value) => {
          mesh = value;
        }}
        geometry={prop()}
      >
        <BoxGeometry />
      </Mesh>
    ));
    // The prop is set, so the child does not take the slot.
    expect(mesh?.geometry).toBe(shared);

    setProp(undefined);
    flush();
    expect(mesh?.geometry).toBeInstanceOf(THREE.BoxGeometry);

    setProp(shared);
    flush();
    expect(mesh?.geometry).toBe(shared);
  });

  it('lets a material prop win over a material child while the prop is set', () => {
    const shared = new THREE.MeshBasicMaterial();
    let mesh: THREE.Mesh | undefined;
    renderCanvas(() => (
      <Mesh
        ref={(value) => {
          mesh = value;
        }}
        material={shared}
      >
        <MeshStandardMaterial />
      </Mesh>
    ));
    expect(mesh?.material).toBe(shared);
  });
});
