/* oxlint-disable typescript/unbound-method -- `expectTypeOf(hook.preload)` reads the type, not a bound call. */
import type { Accessor } from 'solid-js';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expectTypeOf, it } from 'vitest';
import type { GLTFOptions } from '../../../src/extras/gltf';
import { useGLTF } from '../../../src/extras/gltf';
import { asset } from '../../../src/loader/asset';

/** Takes code without running it. The type tests only need it to type-check. */
function typecheck(_code: () => void): void {}

describe('useGLTF types', () => {
  it('returns one GLTF for a URL, an asset or an accessor of either', () => {
    typecheck(() => {
      expectTypeOf(useGLTF('/robot.glb')).toEqualTypeOf<Accessor<GLTF>>();
      expectTypeOf(useGLTF(() => '/robot.glb')).toEqualTypeOf<Accessor<GLTF>>();
      expectTypeOf(useGLTF(['/a.glb'])).toEqualTypeOf<Accessor<GLTF[]>>();
    });
    expectTypeOf(useGLTF).toBeCallableWith('/robot.glb');
    expectTypeOf(useGLTF).toBeCallableWith(asset(GLTFLoader, '/robot.glb'));
    expectTypeOf(useGLTF).toBeCallableWith(() => '/robot.glb');
    expectTypeOf(useGLTF).toBeCallableWith('/robot.glb', { draco: '/draco/', meshopt: true });
  });

  it('returns a list of GLTF for a list', () => {
    expectTypeOf(useGLTF).toBeCallableWith(['/a.glb', '/b.glb']);
    expectTypeOf(useGLTF).toBeCallableWith(() => ['/a.glb', '/b.glb']);
  });

  it('types the options', () => {
    expectTypeOf<GLTFOptions>().toEqualTypeOf<{ draco?: string; meshopt?: boolean }>();
  });

  it('has preload and clear', () => {
    expectTypeOf(useGLTF.preload).toBeCallableWith('/robot.glb', { draco: '/draco/' });
    expectTypeOf(useGLTF.preload).toBeCallableWith(['/a.glb', asset(GLTFLoader, '/b.glb')]);
    expectTypeOf(useGLTF.clear).toBeCallableWith('/robot.glb');
    expectTypeOf(useGLTF.clear).returns.toBeVoid();
  });

  it('rejects a number input', () => {
    // @ts-expect-error a URL, an asset or a list of either
    expectTypeOf(useGLTF).toBeCallableWith(1);
  });
});

describe('useGLTF (extras-api v3)', () => {
  it.todo('returns Accessor<GLTF> for a URL, an Asset, or an accessor of these, as useLoader');
  it.todo('returns Accessor<GLTF[]> for a list or an accessor of a list');
  it.todo('options.draco sets the path of the Draco decoder files, with no CDN default');
  it.todo('options.meshopt turns on the Meshopt decoder from three/addons/libs');
  it.todo('useGLTF.preload and useGLTF.clear mirror useLoader');
  it.todo('loads through useLoader, so <Loading> shows its fallback while loading');
  it.todo('caching, <Errored> and the loader-api v2 limits apply unchanged');
});
