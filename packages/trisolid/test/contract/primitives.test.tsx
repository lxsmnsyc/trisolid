import type { JSX } from '@solidjs/web';
import * as THREE from 'three';
import { describe, expectTypeOf, it } from 'vitest';
import {
  BoxGeometry,
  BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Primitive,
} from '../../src/index';

/**
 * Takes a scene without rendering it. The type tests only need the JSX to type-check, and
 * the stub components throw when rendered.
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
      <BufferAttribute attach="attributes-position" args={[new Float32Array(3), 3]} />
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

  it('rejects a number on an Euler prop', () => {
    // @ts-expect-error `Euler` has no `setScalar`.
    typecheck(() => <MeshStandardMaterial envMapRotation={1} />);
  });
});

describe('primitives contract', () => {
  it.todo('attaches a geometry child to the parent mesh geometry slot by default');
  it.todo('attaches a material child to the parent mesh material slot by default');
  it.todo('sets a BufferAttribute child through a dotted attach path with setAttribute');
  it.todo('moves a child to a new slot when its attach value changes the recorded slot');
  it.todo('calls a function attach and runs the returned detach step on cleanup');
  it.todo(
    'returns a new instance when args change, so the parent swaps it in place of the old one',
  );
  it.todo('binds the props of the rebuilt instance before the parent attaches it');
  it.todo('disposes the old instance after the parent has swapped them');
  it.todo(
    'sets nested plain object props one key at a time, such as shadow={{ mapSize: [1024, 1024] }}',
  );
  it.todo('ignores dash paths: shadow-mapSize is an ordinary key');
  it.todo('disposes created resources on cleanup');
  it.todo('does not dispose a resource with dispose={false}');
  it.todo('never disposes a geometry or material passed as a prop');
  it.todo('lets a geometry prop win over a geometry child only while the prop is set');
});
