import type { Component } from 'solid-js';
import { Errored, Show, createRoot, createSignal, flush } from 'solid-js';
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import * as Trisolid from '../../src/index';
import {
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PerspectiveCamera,
  Primitive,
} from '../../src/index';
import { cleanup, renderCanvas } from '../helpers/render-canvas';

afterEach(() => {
  cleanup();
});

type AnyComponent = Component<Record<string, unknown>>;

const OBJECTS = [
  'Group',
  'Mesh',
  'Points',
  'Line',
  'LineSegments',
  'LineLoop',
  'Sprite',
  'InstancedMesh',
  'PerspectiveCamera',
  'OrthographicCamera',
  'AmbientLight',
  'DirectionalLight',
  'PointLight',
  'SpotLight',
  'HemisphereLight',
] as const;

const GEOMETRIES = [
  'BufferGeometry',
  'BoxGeometry',
  'SphereGeometry',
  'PlaneGeometry',
  'CircleGeometry',
  'RingGeometry',
  'CylinderGeometry',
  'ConeGeometry',
  'CapsuleGeometry',
  'TorusGeometry',
  'TorusKnotGeometry',
  'IcosahedronGeometry',
  'OctahedronGeometry',
  'TetrahedronGeometry',
  'DodecahedronGeometry',
  'LatheGeometry',
  'ExtrudeGeometry',
  'ShapeGeometry',
  'TubeGeometry',
  'EdgesGeometry',
  'WireframeGeometry',
] as const;

const MATERIALS = [
  'MeshBasicMaterial',
  'MeshStandardMaterial',
  'MeshPhysicalMaterial',
  'MeshLambertMaterial',
  'MeshPhongMaterial',
  'MeshToonMaterial',
  'MeshNormalMaterial',
  'MeshMatcapMaterial',
  'MeshDepthMaterial',
  'PointsMaterial',
  'LineBasicMaterial',
  'LineDashedMaterial',
  'SpriteMaterial',
  'ShadowMaterial',
  'ShaderMaterial',
  'RawShaderMaterial',
] as const;

/** Constructor arguments for the classes that need them. */
function getArgs(name: string): unknown[] | undefined {
  if (name === 'EdgesGeometry' || name === 'WireframeGeometry') {
    return [new THREE.BoxGeometry()];
  }
  if (name === 'InstancedMesh') {
    return [new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 4];
  }
  return undefined;
}

/** Looks up the catalog component and the three class that share one name. */
function findPair(name: string): { Component: AnyComponent; Class: abstract new () => unknown } {
  const Component: unknown = Reflect.get(Trisolid, name);
  const Class: unknown = Reflect.get(THREE, name);
  if (typeof Component !== 'function' || typeof Class !== 'function') {
    throw new Error(`catalog test: ${name} is missing`);
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return { Component: Component as AnyComponent, Class: Class as abstract new () => unknown };
}

/** Renders one component the way it is used, and returns the instance it made. */
function renderOne(name: string, parent: 'scene' | 'mesh' | 'geometry'): unknown {
  const { Component } = findPair(name);
  let made: unknown;
  function capture(value: unknown): void {
    made = value;
  }
  const args = getArgs(name);
  renderCanvas(() => {
    if (parent === 'mesh') {
      return (
        <Mesh>
          <Component args={args} ref={capture} />
        </Mesh>
      );
    }
    return <Component args={args} ref={capture} />;
  });
  return made;
}

// The first test mounts a canvas for every catalog component (0.1 s idle). It is honest work
// that grows with the catalog, so it gets room beyond the 5 s default.
const CATALOG_TIMEOUT = 30_000;

describe('catalog contract', () => {
  it(
    'creates an instance of the matching three class for every catalog component',
    () => {
      const checked: string[] = [];

      // Objects, cameras and lights go straight under the canvas.
      for (const name of OBJECTS) {
        const { Class } = findPair(name);
        const made = renderOne(name, 'scene');
        expect(made, name).toBeInstanceOf(Class);
        checked.push(name);
        cleanup();
      }

      // Geometries and materials attach to a `Mesh` through their default slot.
      for (const name of [...GEOMETRIES, ...MATERIALS]) {
        const { Class } = findPair(name);
        const made = renderOne(name, 'mesh');
        expect(made, name).toBeInstanceOf(Class);
        checked.push(name);
        cleanup();
      }

      // `BufferAttribute` attaches by path to a geometry.
      let attribute: unknown;
      const { Component: Attribute } = findPair('BufferAttribute');
      const geometry = new THREE.BufferGeometry();
      renderCanvas(() => (
        <Mesh geometry={geometry}>
          <Attribute
            attach="attributes.position"
            args={[new Float32Array(9), 3]}
            ref={(value: unknown) => {
              attribute = value;
            }}
          />
        </Mesh>
      ));
      expect(attribute).toBeInstanceOf(THREE.BufferAttribute);
      checked.push('BufferAttribute');

      // The list is the whole catalog of primitives-api, nothing more.
      expect(checked).toHaveLength(OBJECTS.length + GEOMETRIES.length + MATERIALS.length + 1);
    },
    CATALOG_TIMEOUT,
  );

  it('exports every catalog name as a component, and nothing else from the catalog', () => {
    const expected = [
      ...OBJECTS,
      ...GEOMETRIES,
      ...MATERIALS,
      'BufferAttribute',
      'Primitive',
      'Instances',
      'Instance',
    ];
    for (const name of expected) {
      expect(typeof Reflect.get(Trisolid, name), name).toBe('function');
    }
  });

  it('makes a makeDefault camera the state camera and restores the previous one on unmount', () => {
    const [mounted, setMounted] = createSignal(false);
    let camera: THREE.PerspectiveCamera | undefined;
    const view = renderCanvas(() => (
      <Show when={mounted()}>
        <PerspectiveCamera
          makeDefault
          ref={(value) => {
            camera = value;
          }}
        />
      </Show>
    ));
    const canvasCamera = view.state.camera;

    // The camera swaps in after the effect phase of the flush.
    setMounted(true);
    flush();
    expect(camera).toBeInstanceOf(THREE.PerspectiveCamera);
    expect(view.state.camera).toBe(camera);
    expect(view.state.camera).not.toBe(canvasCamera);

    setMounted(false);
    flush();
    expect(view.state.camera).toBe(canvasCamera);
  });

  it('stacks makeDefault cameras and restores the one below', () => {
    const [firstOn, setFirstOn] = createSignal(true);
    const [secondOn, setSecondOn] = createSignal(true);
    let first: THREE.Camera | undefined;
    let second: THREE.Camera | undefined;
    const view = renderCanvas(() => (
      <>
        <Show when={firstOn()}>
          <PerspectiveCamera
            makeDefault
            ref={(value) => {
              first = value;
            }}
          />
        </Show>
        <Show when={secondOn()}>
          <OrthographicCamera
            makeDefault
            ref={(value) => {
              second = value;
            }}
          />
        </Show>
      </>
    ));
    flush();
    expect(view.state.camera).toBe(second);

    setSecondOn(false);
    flush();
    expect(view.state.camera).toBe(first);

    setFirstOn(false);
    flush();
    expect(view.state.camera).not.toBe(first);
    expect(view.state.camera).not.toBe(second);
  });

  it('follows the makeDefault prop and leaves a plain camera as it is', () => {
    const [isDefault, setDefault] = createSignal(false);
    let camera: THREE.PerspectiveCamera | undefined;
    const view = renderCanvas(() => (
      <PerspectiveCamera
        makeDefault={isDefault()}
        ref={(value) => {
          camera = value;
        }}
      />
    ));
    flush();
    expect(view.state.camera).not.toBe(camera);
    // A camera that is not default keeps its own aspect.
    expect(camera?.aspect).toBe(1);

    setDefault(true);
    flush();
    expect(view.state.camera).toBe(camera);

    setDefault(false);
    flush();
    expect(view.state.camera).not.toBe(camera);
  });

  it('calls the user ref and applies props on a makeDefault camera', () => {
    const refs: THREE.PerspectiveCamera[] = [];
    const view = renderCanvas(() => (
      <PerspectiveCamera
        makeDefault
        fov={30}
        position={[0, 2, 6]}
        ref={(value) => {
          refs.push(value);
        }}
      />
    ));
    flush();
    expect(refs).toHaveLength(1);
    const [camera] = refs;
    expect(view.state.camera).toBe(camera);
    expect(camera.fov).toBe(30);
    expect(camera.position.toArray()).toEqual([0, 2, 6]);
    expect(view.scene.children).toContain(camera);
  });

  it('keeps a makeDefault PerspectiveCamera aspect in step with the canvas size', () => {
    let camera: THREE.PerspectiveCamera | undefined;
    const view = renderCanvas(
      () => (
        <PerspectiveCamera
          makeDefault
          ref={(value) => {
            camera = value;
          }}
        />
      ),
      { width: 800, height: 400 },
    );
    flush();
    expect(camera?.aspect).toBe(2);

    view.resize(300, 600);
    expect(camera?.aspect).toBe(0.5);
  });

  it('keeps a makeDefault OrthographicCamera frustum in step with the canvas size', () => {
    let camera: THREE.OrthographicCamera | undefined;
    const view = renderCanvas(
      () => (
        <OrthographicCamera
          makeDefault
          ref={(value) => {
            camera = value;
          }}
        />
      ),
      { width: 800, height: 400 },
    );
    flush();
    expect([camera?.left, camera?.right, camera?.top, camera?.bottom]).toEqual([
      -400, 400, 200, -200,
    ]);

    view.resize(100, 60);
    expect([camera?.left, camera?.right, camera?.top, camera?.bottom]).toEqual([-50, 50, 30, -30]);
  });

  it('returns the Primitive object, binds the common props and syncs its children', () => {
    const object = new THREE.Group();
    const [x, setX] = createSignal(1);
    const view = renderCanvas(() => (
      <Primitive object={object} position={[x(), 0, 0]} name="loaded" scale={2}>
        <Mesh>
          <BoxGeometry />
          <MeshBasicMaterial />
        </Mesh>
      </Primitive>
    ));
    expect(view.scene.children).toEqual([object]);
    expect(object.position.x).toBe(1);
    expect(object.scale.toArray()).toEqual([2, 2, 2]);
    expect(object.name).toBe('loaded');
    expect(object.children).toHaveLength(1);
    expect(object.children[0]).toBeInstanceOf(THREE.Mesh);

    // A signal change updates the same object in place.
    setX(5);
    flush();
    expect(object.position.x).toBe(5);
    expect(view.scene.children).toEqual([object]);
  });

  it('keeps the children the Primitive object already holds', () => {
    const object = new THREE.Group();
    const own = new THREE.Object3D();
    object.add(own);
    const view = renderCanvas(() => (
      <Primitive object={object}>
        <Group />
      </Primitive>
    ));
    expect(object.children).toHaveLength(2);
    expect(object.children[0]).toBe(own);
    view.unmount();
    expect(object.children).toEqual([own]);
  });

  it('swaps the returned object when the object prop changes', () => {
    const first = new THREE.Group();
    const second = new THREE.Group();
    const [current, setCurrent] = createSignal<THREE.Object3D>(first);
    const view = renderCanvas(() => <Primitive object={current()} position={[1, 2, 3]} />);
    expect(view.scene.children).toEqual([first]);
    expect(first.position.toArray()).toEqual([1, 2, 3]);

    setCurrent(second);
    flush();
    expect(view.scene.children).toEqual([second]);
    expect(second.position.toArray()).toEqual([1, 2, 3]);
  });

  it('never disposes the Primitive object', () => {
    const disposed: string[] = [];
    class Disposable extends THREE.Mesh {
      override dispose(): void {
        disposed.push(this.type);
      }
    }
    const geometry = new THREE.BoxGeometry();
    const material = new THREE.MeshBasicMaterial();
    geometry.addEventListener('dispose', () => {
      disposed.push('geometry');
    });
    material.addEventListener('dispose', () => {
      disposed.push('material');
    });
    const first = new Disposable(geometry, material);
    const second = new Disposable();
    const [current, setCurrent] = createSignal<THREE.Object3D>(first);
    const view = renderCanvas(() => <Primitive object={current()} />);

    // Replacing the object and unmounting must not dispose either one, or what they hold.
    setCurrent(second);
    flush();
    view.unmount();
    expect(disposed).toEqual([]);
  });

  it('keeps a rebuilt makeDefault camera in its slot below a later default camera', () => {
    const [args, setArgs] = createSignal<[number]>([45]);
    const cameras: THREE.PerspectiveCamera[] = [];
    let ortho: THREE.OrthographicCamera | undefined;
    const view = renderCanvas(() => (
      <>
        <PerspectiveCamera
          makeDefault
          args={args()}
          ref={(value) => {
            cameras.push(value);
          }}
        />
        <OrthographicCamera
          makeDefault
          ref={(value) => {
            ortho = value;
          }}
        />
      </>
    ));
    flush();
    expect(view.state.camera).toBe(ortho);

    // The rebuild makes a new camera A, and B stays the canvas camera.
    setArgs([60]);
    flush();
    expect(cameras).toHaveLength(2);
    expect(cameras[1]?.fov).toBe(60);
    expect(view.state.camera).toBe(ortho);
    expect(view.scene.children).toContain(cameras[1]);
    expect(view.scene.children).not.toContain(cameras[0]);
  });

  it('makes a rebuilt top makeDefault camera the canvas camera and restores below it', () => {
    const [args, setArgs] = createSignal<[number]>([45]);
    const [secondOn, setSecondOn] = createSignal(true);
    const cameras: THREE.PerspectiveCamera[] = [];
    let first: THREE.PerspectiveCamera | undefined;
    const view = renderCanvas(() => (
      <>
        <PerspectiveCamera
          makeDefault
          ref={(value) => {
            first = value;
          }}
        />
        <Show when={secondOn()}>
          <PerspectiveCamera
            makeDefault
            args={args()}
            ref={(value) => {
              cameras.push(value);
            }}
          />
        </Show>
      </>
    ));
    flush();
    expect(view.state.camera).toBe(cameras[0]);

    setArgs([60]);
    flush();
    expect(view.state.camera).toBe(cameras[1]);

    setSecondOn(false);
    flush();
    expect(view.state.camera).toBe(first);
  });

  it('throws when makeDefault is used outside a Canvas', () => {
    const errors: unknown[] = [];
    const dispose = createRoot((disposeRoot) => {
      <Errored
        fallback={(error) => {
          errors.push(error());
          return null;
        }}
      >
        <PerspectiveCamera makeDefault />
      </Errored>;
      return disposeRoot;
    });
    flush();
    dispose();
    expect(errors).toHaveLength(1);
    expect(String(errors[0])).toContain('trisolid: makeDefault must be used inside <Canvas>');
  });

  it('sets a geometry child on the Primitive object and restores the geometry on unmount', () => {
    const original = new THREE.BufferGeometry();
    const mesh = new THREE.Mesh(original, new THREE.MeshBasicMaterial());
    let box: THREE.BoxGeometry | undefined;
    const view = renderCanvas(() => (
      <Primitive object={mesh}>
        <BoxGeometry
          ref={(value) => {
            box = value;
          }}
        />
      </Primitive>
    ));
    expect(box).toBeInstanceOf(THREE.BoxGeometry);
    expect(mesh.geometry).toBe(box);

    view.unmount();
    expect(mesh.geometry).toBe(original);
  });

  it('moves the children to the new object when the object prop changes', () => {
    const first = new THREE.Group();
    const second = new THREE.Group();
    const [current, setCurrent] = createSignal<THREE.Object3D>(first);
    const view = renderCanvas(() => (
      <Primitive object={current()}>
        <Mesh name="child" />
      </Primitive>
    ));
    expect(first.children.map((child) => child.name)).toEqual(['child']);

    setCurrent(second);
    flush();
    expect(view.scene.children).toEqual([second]);
    expect(first.children).toEqual([]);
    expect(second.children.map((child) => child.name)).toEqual(['child']);
  });
});
