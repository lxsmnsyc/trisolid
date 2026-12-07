import type { JSX } from '@solidjs/web';
import * as THREE from 'three';
import { describe, expectTypeOf, it } from 'vitest';
import {
  AmbientLight,
  Mesh,
  OrthographicCamera,
  PerspectiveCamera,
  Primitive,
} from '../../src/index';

/** Takes a scene without rendering it. These tests only need the JSX to type-check. */
function typecheck(_scene: () => JSX.Element): void {}

class OrbitTarget extends THREE.Object3D {
  target = new THREE.Vector3();
  speed = 1;
  readonly locked = true;
}

describe('Primitive types', () => {
  it('accepts a writable Vector3 field of the object as a tuple', () => {
    typecheck(() => <Primitive object={new OrbitTarget()} target={[0, 1, 0]} />);
  });

  it('accepts the other writable fields of the object', () => {
    typecheck(() => <Primitive object={new OrbitTarget()} speed={2} />);
    typecheck(() => <Primitive object={new OrbitTarget()} target={new THREE.Vector3()} />);
    typecheck(() => <Primitive object={new OrbitTarget()} target={{ x: 1 }} />);
  });

  it('rejects a wrong type for a field of the object', () => {
    // @ts-expect-error `speed` is a number.
    typecheck(() => <Primitive object={new OrbitTarget()} speed="fast" />);
    // @ts-expect-error `Vector3.set` takes numbers.
    typecheck(() => <Primitive object={new OrbitTarget()} target="up" />);
  });

  it('rejects a readonly field of the object', () => {
    // @ts-expect-error `locked` is readonly.
    typecheck(() => <Primitive object={new OrbitTarget()} locked={false} />);
  });

  it('rejects a field the object does not have', () => {
    // @ts-expect-error `OrbitTarget` has no `fov`.
    typecheck(() => <Primitive object={new OrbitTarget()} fov={50} />);
  });

  it('types ref from the object', () => {
    typecheck(() => (
      <Primitive
        object={new OrbitTarget()}
        ref={(value) => {
          expectTypeOf(value).toEqualTypeOf<OrbitTarget>();
        }}
      />
    ));
  });

  it('accepts the common props, events and children', () => {
    typecheck(() => (
      <Primitive
        object={new OrbitTarget()}
        position={[0, 1, 0]}
        scale={2}
        rotation={[0, 1, 0, 'YXZ']}
        onClick={(event) => {
          expectTypeOf(event.object).toBeObject();
        }}
      >
        <Mesh />
      </Primitive>
    ));
  });

  it('keeps the camera fields of a camera object', () => {
    typecheck(() => <Primitive object={new THREE.PerspectiveCamera()} fov={45} />);
    // @ts-expect-error `fov` is a number.
    typecheck(() => <Primitive object={new THREE.PerspectiveCamera()} fov="wide" />);
  });

  it('requires object and an Object3D', () => {
    // @ts-expect-error `object` is required.
    typecheck(() => <Primitive position={[0, 0, 0]} />);
    // @ts-expect-error a material is not an `Object3D`.
    typecheck(() => <Primitive object={new THREE.MeshBasicMaterial()} />);
  });

  it('does not take makeDefault', () => {
    // @ts-expect-error only cameras take `makeDefault`.
    typecheck(() => <Primitive object={new OrbitTarget()} makeDefault />);
  });
});

describe('Primitive with a loaded scene', () => {
  it('types ref as Group for a Group object', () => {
    const scene = new THREE.Group();
    typecheck(() => (
      <Primitive
        object={scene}
        position={[2, 0, 0]}
        ref={(value) => {
          expectTypeOf(value).toEqualTypeOf<THREE.Group>();
        }}
      >
        <Mesh />
      </Primitive>
    ));
  });
});

describe('misspelled props', () => {
  it('rejects a misspelled prop on a camera', () => {
    // @ts-expect-error `fob` is not a camera field.
    typecheck(() => <PerspectiveCamera fob={45} />);
    // @ts-expect-error `zom` is not a camera field.
    typecheck(() => <OrthographicCamera zom={2} />);
  });

  it('rejects a misspelled prop on a light', () => {
    // @ts-expect-error `intensty` is not a light field.
    typecheck(() => <AmbientLight intensty={0.3} />);
  });
});

describe('camera types', () => {
  it('types makeDefault as a boolean on both cameras', () => {
    typecheck(() => <PerspectiveCamera makeDefault={true} />);
    typecheck(() => <OrthographicCamera makeDefault zoom={2} />);
    // @ts-expect-error `makeDefault` is a boolean.
    typecheck(() => <PerspectiveCamera makeDefault="yes" />);
  });

  it('types ref from the camera class', () => {
    typecheck(() => (
      <PerspectiveCamera
        ref={(camera) => {
          expectTypeOf(camera).toEqualTypeOf<THREE.PerspectiveCamera>();
        }}
      />
    ));
    typecheck(() => (
      <OrthographicCamera
        ref={(camera) => {
          expectTypeOf(camera).toEqualTypeOf<THREE.OrthographicCamera>();
        }}
      />
    ));
  });
});
