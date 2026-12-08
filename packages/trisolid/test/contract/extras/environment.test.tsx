import type { JSX } from '@solidjs/web';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { describe, it } from 'vitest';
import { Environment } from '../../../src/extras/environment';
import { asset } from '../../../src/loader/asset';

/** Takes a scene without rendering it. The type tests only need the JSX to type-check. */
function typecheck(_scene: () => JSX.Element): void {}

describe('Environment types', () => {
  it('accepts a file, six cube faces or an asset', () => {
    typecheck(() => <Environment files="/studio.hdr" background blur={0.2} intensity={1} />);
    typecheck(() => (
      <Environment files={['/px.jpg', '/nx.jpg', '/py.jpg', '/ny.jpg', '/pz.jpg', '/nz.jpg']} />
    ));
    typecheck(() => <Environment files={asset(HDRLoader, '/studio.hdr')} />);
    typecheck(() => <Environment files={asset(EXRLoader, '/studio.exr')} />);
  });

  it('rejects an asset that does not load a texture', () => {
    // @ts-expect-error a glTF is not a texture
    typecheck(() => <Environment files={asset(GLTFLoader, '/robot.glb')} />);
  });

  it('requires files', () => {
    // @ts-expect-error files is required
    typecheck(() => <Environment background />);
  });

  it('rejects a list that is not six faces', () => {
    // @ts-expect-error six images, one per cube face
    typecheck(() => <Environment files={['/px.jpg', '/nx.jpg']} />);
  });
});

describe('Environment (extras-api v3)', () => {
  it.todo('loads an .hdr file with HDRLoader');
  it.todo('loads an .exr file with EXRLoader');
  it.todo('loads a list of six image URLs with CubeTextureLoader');
  it.todo('loads an Asset of an .hdr or .exr file');
  it.todo('sets scene.environment through PMREM');
  it.todo('sets scene.background when background is set');
  it.todo('binds blur and intensity one prop at a time');
  it.todo('restores the previous scene.environment and scene.background when unmounted');
  it.todo('loads through useLoader, so it waits under <Loading>');
  it.todo('renders nothing and is not part of the scene tree');
  it.todo('has no presets, because they need a CDN');
});
