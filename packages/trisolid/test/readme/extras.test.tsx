/**
 * Copies of the code samples in the "Extras" section of `packages/trisolid/README.md`. Each sample
 * sits in a function that is never called, so `tsc --noEmit` only type-checks them. The README
 * imports from `trisolid` and `trisolid/extras/*`, and this file imports the same names from `src`.
 */
// The samples are written for users, so they skip the return types and the void-return style
// the repo's own code follows.
/* oxlint-disable typescript/explicit-function-return-type, typescript/strict-void-return, typescript/no-confusing-void-expression, no-console */
import { Loading } from 'solid-js';
import { expectTypeOf, it } from 'vitest';
import {
  Canvas,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Primitive,
  SphereGeometry,
} from '../../src/index';
import { Bounds, useBounds } from '../../src/extras/bounds';
import { Center } from '../../src/extras/center';
import { Environment } from '../../src/extras/environment';
import { useGLTF } from '../../src/extras/gltf';
import { Html } from '../../src/extras/html';
import { OrbitControls } from '../../src/extras/orbit-controls';
import { PointerLockControls } from '../../src/extras/pointer-lock-controls';
import { useTexture } from '../../src/extras/texture';

// Sample: "gltf". Also used by the center and bounds samples.
function Robot() {
  const gltf = useGLTF('/robot.glb', { draco: '/draco/' });
  return <Primitive object={gltf().scene} />;
}

it('gltf', () => {
  expectTypeOf(Robot).toBeFunction();
});

it('texture', () => {
  function sample() {
    function Floor() {
      const textures = useTexture({ map: '/floor.jpg', normalMap: '/floor-normal.jpg' });
      return (
        <Mesh rotation={[-Math.PI / 2, 0, 0]}>
          <PlaneGeometry args={[10, 10]} />
          <MeshStandardMaterial {...textures()} />
        </Mesh>
      );
    }
    return Floor;
  }
  expectTypeOf(sample).toBeFunction();
});

it('orbit-controls', () => {
  function sample() {
    return (
      <Canvas>
        <OrbitControls enableDamping target={[0, 1, 0]} onChange={() => console.log('moved')} />
      </Canvas>
    );
  }
  expectTypeOf(sample).toBeFunction();
});

it('pointer-lock-controls', () => {
  function sample() {
    return (
      <Canvas>
        <PointerLockControls
          selector="#start"
          onLock={() => console.log('locked')}
          onUnlock={() => console.log('unlocked')}
        />
      </Canvas>
    );
  }
  expectTypeOf(sample).toBeFunction();
});

it('environment', () => {
  function sample() {
    return (
      <Canvas>
        <Loading fallback={<Group name="wait" />}>
          <Environment files="/studio.hdr" background blur={0.2} intensity={0.8} />
        </Loading>
      </Canvas>
    );
  }
  expectTypeOf(sample).toBeFunction();
});

it('html', () => {
  function sample() {
    return (
      <Mesh position={[0, 2, 0]}>
        <SphereGeometry />
        <Html center distanceFactor={10} occlude zIndexRange={[100, 0]}>
          <p>Label</p>
        </Html>
      </Mesh>
    );
  }
  expectTypeOf(sample).toBeFunction();
});

it('center', () => {
  function sample() {
    return (
      <Center top onCentered={(box) => console.log(box.min, box.max)}>
        <Robot />
      </Center>
    );
  }
  expectTypeOf(sample).toBeFunction();
});

it('bounds', () => {
  function sample() {
    function FitOnDoubleClick() {
      const bounds = useBounds();
      return (
        <Mesh onDoubleClick={() => bounds.fit()}>
          <SphereGeometry />
        </Mesh>
      );
    }

    return (
      <Bounds margin={1.2} clip observe>
        <Center>
          <Robot />
        </Center>
        <FitOnDoubleClick />
      </Bounds>
    );
  }
  expectTypeOf(sample).toBeFunction();
});
