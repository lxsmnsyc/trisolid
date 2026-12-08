import type { JSX } from '@solidjs/web';
import { Loading, createSignal, flush } from 'solid-js';
import {
  Color,
  CubeTexture,
  CubeTextureLoader,
  DataTexture,
  EquirectangularReflectionMapping,
  EquirectangularRefractionMapping,
  Texture,
} from 'three';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import type { MockInstance } from 'vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Environment } from '../../../src/extras/environment';
import { Group } from '../../../src';
import { asset } from '../../../src/loader/asset';
import { useLoader } from '../../../src/loader/use-loader';
import type { CanvasView } from '../../helpers/render-canvas';
import { cleanup, renderCanvas } from '../../helpers/render-canvas';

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

// The loader cache is keyed by class and URL, so every test uses its own URLs.
let counter = 0;
function createUrl(extension: string): string {
  counter += 1;
  // Absolute, because the request check cannot parse a relative URL in Node.
  return `https://example.test/env-${counter}.${extension}`;
}

/** Stubs a loader so it resolves to `texture` at once. Returns the spy. */
function stubLoader(
  prototype: { loadAsync: (url: string) => Promise<Texture> },
  texture: Texture,
): MockInstance<(url: string) => Promise<Texture>> {
  return vi.spyOn(prototype, 'loadAsync').mockResolvedValue(texture);
}

/** Lets the stubbed promises settle, then runs the effects they scheduled. */
async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await Promise.resolve();
  }
  flush();
}

function mountEnvironment(scene: () => JSX.Element): CanvasView {
  return renderCanvas(() => <Loading fallback={null}>{scene()}</Loading>);
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Environment (extras-api v3)', () => {
  it('loads an .hdr file with HDRLoader', async () => {
    const url = createUrl('hdr');
    const texture = new DataTexture();
    const hdr = stubLoader(HDRLoader.prototype, texture);
    const exr = stubLoader(EXRLoader.prototype, new DataTexture());
    const view = mountEnvironment(() => <Environment files={url} />);
    await settle();

    expect(hdr).toHaveBeenCalledTimes(1);
    expect(hdr.mock.calls[0][0]).toBe(url);
    expect(exr).not.toHaveBeenCalled();
    expect(view.scene.environment).toBe(texture);
  });

  it('loads an .exr file with EXRLoader, whatever the case or query', async () => {
    const url = `${createUrl('EXR')}?v=2`;
    const texture = new DataTexture();
    const hdr = stubLoader(HDRLoader.prototype, new DataTexture());
    const exr = stubLoader(EXRLoader.prototype, texture);
    const view = mountEnvironment(() => <Environment files={url} />);
    await settle();

    expect(exr).toHaveBeenCalledTimes(1);
    expect(hdr).not.toHaveBeenCalled();
    expect(view.scene.environment).toBe(texture);
  });

  it('loads a list of six image URLs with CubeTextureLoader, in one call', async () => {
    const texture = new CubeTexture();
    const load = vi
      .spyOn(CubeTextureLoader.prototype, 'load')
      .mockImplementation((_urls, onLoad) => {
        onLoad?.(texture);
        return texture;
      });
    counter += 1;
    const faces: [string, string, string, string, string, string] = [
      `/${counter}-px.jpg`,
      `/${counter}-nx.jpg`,
      `/${counter}-py.jpg`,
      `/${counter}-ny.jpg`,
      `/${counter}-pz.jpg`,
      `/${counter}-nz.jpg`,
    ];
    const view = mountEnvironment(() => <Environment files={faces} background />);
    await settle();

    // Six faces make one texture, not six.
    expect(load).toHaveBeenCalledTimes(1);
    expect(load.mock.calls[0][0]).toEqual(faces);
    expect(view.scene.environment).toBe(texture);
    expect(view.scene.background).toBe(texture);
  });

  it('loads an Asset of an .hdr or .exr file', async () => {
    const hdrTexture = new DataTexture();
    const exrTexture = new DataTexture();
    stubLoader(HDRLoader.prototype, hdrTexture);
    stubLoader(EXRLoader.prototype, exrTexture);
    const hdrView = mountEnvironment(() => (
      <Environment files={asset(HDRLoader, createUrl('bin'))} />
    ));
    await settle();
    expect(hdrView.scene.environment).toBe(hdrTexture);

    const exrView = mountEnvironment(() => (
      <Environment files={asset(EXRLoader, createUrl('bin'))} />
    ));
    await settle();
    expect(exrView.scene.environment).toBe(exrTexture);
  });

  it('sets scene.environment as an equirectangular map the renderer converts to PMREM', async () => {
    const texture = new DataTexture();
    stubLoader(HDRLoader.prototype, texture);
    const view = mountEnvironment(() => <Environment files={createUrl('hdr')} />);
    await settle();

    // three converts a texture with this mapping to a PMREM target when it draws the scene.
    expect(view.scene.environment).toBe(texture);
    expect(texture.mapping).toBe(EquirectangularReflectionMapping);
  });

  it('keeps the mapping of a cube texture and of a texture the caller already mapped', async () => {
    const cube = new CubeTexture();
    const cubeMapping = cube.mapping;
    stubLoader(HDRLoader.prototype, cube);
    const view = mountEnvironment(() => <Environment files={createUrl('hdr')} />);
    await settle();
    expect(view.scene.environment).toBe(cube);
    expect(cube.mapping).toBe(cubeMapping);

    // A texture the loader already mapped keeps that mapping.
    const mapped = new DataTexture();
    mapped.mapping = EquirectangularRefractionMapping;
    stubLoader(EXRLoader.prototype, mapped);
    const second = mountEnvironment(() => <Environment files={createUrl('exr')} />);
    await settle();
    expect(second.scene.environment).toBe(mapped);
    expect(mapped.mapping).toBe(EquirectangularRefractionMapping);
  });

  it('sets scene.background when background is set, and follows the prop', async () => {
    const texture = new DataTexture();
    stubLoader(HDRLoader.prototype, texture);
    const [background, setBackground] = createSignal(false);
    const view = mountEnvironment(() => (
      <Environment files={createUrl('hdr')} background={background()} />
    ));
    await settle();
    expect(view.scene.background).toBeNull();

    setBackground(true);
    flush();
    expect(view.scene.background).toBe(texture);

    setBackground(false);
    flush();
    expect(view.scene.background).toBeNull();
  });

  it('binds blur and intensity one prop at a time', async () => {
    const hdr = stubLoader(HDRLoader.prototype, new DataTexture());
    const [blur, setBlur] = createSignal<number | undefined>(0.2);
    const [intensity, setIntensity] = createSignal<number | undefined>(2);
    const view = mountEnvironment(() => (
      <Environment files={createUrl('hdr')} blur={blur()} intensity={intensity()} />
    ));
    await settle();
    expect(view.scene.backgroundBlurriness).toBe(0.2);
    expect(view.scene.environmentIntensity).toBe(2);
    expect(view.scene.backgroundIntensity).toBe(2);

    // A change to one prop leaves the other bindings alone.
    view.scene.environmentIntensity = 7;
    setBlur(0.5);
    flush();
    expect(view.scene.backgroundBlurriness).toBe(0.5);
    expect(view.scene.environmentIntensity).toBe(7);

    view.scene.backgroundBlurriness = 0.9;
    setIntensity(3);
    flush();
    expect(view.scene.environmentIntensity).toBe(3);
    expect(view.scene.backgroundIntensity).toBe(3);
    expect(view.scene.backgroundBlurriness).toBe(0.9);

    // Changing blur leaves both intensities alone.
    view.scene.backgroundIntensity = 8;
    setBlur(0.6);
    flush();
    expect(view.scene.backgroundIntensity).toBe(8);
    expect(view.scene.environmentIntensity).toBe(3);

    // A prop set to undefined leaves the last value on the scene.
    setBlur(undefined);
    setIntensity(undefined);
    flush();
    expect(view.scene.backgroundBlurriness).toBe(0.6);
    expect(view.scene.environmentIntensity).toBe(3);
    expect(view.scene.backgroundIntensity).toBe(8);

    // None of it loads the file again.
    expect(hdr).toHaveBeenCalledTimes(1);
  });

  it('restores the previous scene values when unmounted', async () => {
    stubLoader(HDRLoader.prototype, new DataTexture());
    const oldEnvironment = new Texture();
    const oldBackground = new Color('red');
    const [shown, setShown] = createSignal(false);
    const url = createUrl('hdr');
    const view = renderCanvas(() => (
      <Loading fallback={null}>
        {shown() ? <Environment files={url} background blur={0.4} intensity={3} /> : null}
      </Loading>
    ));
    view.scene.environment = oldEnvironment;
    view.scene.background = oldBackground;
    view.scene.backgroundBlurriness = 0.1;
    view.scene.environmentIntensity = 1.5;
    view.scene.backgroundIntensity = 0.5;

    // Mount after the scene holds the old values, so the component reads them.
    setShown(true);
    await settle();
    expect(view.scene.environment).not.toBe(oldEnvironment);
    expect(view.scene.background).not.toBe(oldBackground);
    expect(view.scene.backgroundBlurriness).toBe(0.4);

    setShown(false);
    flush();
    expect(view.scene.environment).toBe(oldEnvironment);
    expect(view.scene.background).toBe(oldBackground);
    expect(view.scene.backgroundBlurriness).toBe(0.1);
    expect(view.scene.environmentIntensity).toBe(1.5);
    expect(view.scene.backgroundIntensity).toBe(0.5);
  });

  it('restores an empty scene to null', async () => {
    stubLoader(HDRLoader.prototype, new DataTexture());
    const [shown, setShown] = createSignal(true);
    const url = createUrl('hdr');
    const view = renderCanvas(() => (
      <Loading fallback={null}>{shown() ? <Environment files={url} background /> : null}</Loading>
    ));
    await settle();
    expect(view.scene.environment).not.toBeNull();

    setShown(false);
    flush();
    expect(view.scene.environment).toBeNull();
    expect(view.scene.background).toBeNull();
  });

  it('loads through useLoader, so it waits under <Loading> and shares the cache', async () => {
    const url = createUrl('hdr');
    let resolve: (texture: DataTexture) => void = () => undefined;
    const hdr = vi.spyOn(HDRLoader.prototype, 'loadAsync').mockImplementation(
      // The test settles the promise, so this cannot be `async`.
      // oxlint-disable-next-line typescript/promise-function-async
      () =>
        new Promise<DataTexture>((done) => {
          resolve = done;
        }),
    );
    const view = renderCanvas(() => (
      <Loading fallback={<Group name="wait" />}>
        <Environment files={url} />
      </Loading>
    ));
    await settle();
    expect(view.scene.getObjectByName('wait')).toBeDefined();
    expect(view.scene.environment).toBeNull();

    const texture = new DataTexture();
    resolve(texture);
    await settle();
    expect(view.scene.getObjectByName('wait')).toBeUndefined();
    expect(view.scene.environment).toBe(texture);

    // The same file read through `useLoader` is a cache hit.
    hdr.mockClear();
    useLoader.preload(asset(HDRLoader, url));
    expect(hdr).not.toHaveBeenCalled();
  });

  it('renders nothing and is not part of the scene tree', async () => {
    stubLoader(HDRLoader.prototype, new DataTexture());
    const view = mountEnvironment(() => <Environment files={createUrl('hdr')} />);
    await settle();

    expect(view.scene.children).toHaveLength(0);
    expect(view.scene.environment).not.toBeNull();
  });

  it('has no presets: a name is a URL, and no preset prop exists', async () => {
    const hdr = stubLoader(HDRLoader.prototype, new DataTexture());
    mountEnvironment(() => (
      // @ts-expect-error there is no preset prop
      <Environment files="https://example.test/sunset" preset="sunset" />
    ));
    await settle();

    // The name reaches the loader as is, with no lookup table and no download.
    expect(hdr.mock.calls[0][0]).toBe('https://example.test/sunset');
  });

  it('swaps the texture when files changes, and disposes the old one', async () => {
    const first = new DataTexture();
    const second = new DataTexture();
    const firstUrl = createUrl('hdr');
    const secondUrl = createUrl('hdr');
    vi.spyOn(HDRLoader.prototype, 'loadAsync').mockImplementation(async (url) => {
      await Promise.resolve();
      return url === firstUrl ? first : second;
    });
    const dispose = { first: vi.spyOn(first, 'dispose'), second: vi.spyOn(second, 'dispose') };
    const [files, setFiles] = createSignal(firstUrl);
    const view = mountEnvironment(() => <Environment files={files()} background />);
    await settle();
    expect(view.scene.environment).toBe(first);
    expect(view.scene.background).toBe(first);

    setFiles(secondUrl);
    await settle();
    expect(view.scene.environment).toBe(second);
    expect(view.scene.background).toBe(second);
    expect(dispose.first).toHaveBeenCalledTimes(1);
    expect(dispose.second).not.toHaveBeenCalled();
  });

  it('disposes the texture after the last unmount, not while another Environment uses it', async () => {
    const texture = new DataTexture();
    const hdr = stubLoader(HDRLoader.prototype, texture);
    const dispose = vi.spyOn(texture, 'dispose');
    const url = createUrl('hdr');
    const [showA, setShowA] = createSignal(true);
    const [showB, setShowB] = createSignal(true);
    renderCanvas(() => (
      <Loading fallback={null}>
        {showA() ? <Environment files={url} /> : null}
        {showB() ? <Environment files={url} /> : null}
      </Loading>
    ));
    await settle();
    expect(hdr).toHaveBeenCalledTimes(1);

    setShowA(false);
    flush();
    expect(dispose).not.toHaveBeenCalled();

    setShowB(false);
    flush();
    expect(dispose).toHaveBeenCalledTimes(1);

    // The cache entry is gone, so the next mount loads the file again.
    setShowA(true);
    await settle();
    expect(hdr).toHaveBeenCalledTimes(2);
  });

  it('stacks on one scene: the last mounted wins and unmounting restores in order', async () => {
    const textureA = new DataTexture();
    const textureB = new DataTexture();
    const urlA = createUrl('hdr');
    const urlB = createUrl('hdr');
    vi.spyOn(HDRLoader.prototype, 'loadAsync').mockImplementation(async (url) => {
      await Promise.resolve();
      return url === urlA ? textureA : textureB;
    });
    const original = new Texture();
    const [showA, setShowA] = createSignal(false);
    const [showB, setShowB] = createSignal(false);
    const [intensityA, setIntensityA] = createSignal(2);
    const view = renderCanvas(() => (
      <Loading fallback={null}>
        {showA() ? <Environment files={urlA} intensity={intensityA()} /> : null}
        {showB() ? <Environment files={urlB} intensity={5} /> : null}
      </Loading>
    ));
    view.scene.environment = original;

    setShowA(true);
    await settle();
    setShowB(true);
    await settle();
    expect(view.scene.environment).toBe(textureB);
    expect(view.scene.environmentIntensity).toBe(5);

    // A prop change on the entry below leaves the scene alone.
    setIntensityA(9);
    flush();
    expect(view.scene.environmentIntensity).toBe(5);

    // A leaves first, and B stays applied.
    setShowA(false);
    flush();
    expect(view.scene.environment).toBe(textureB);
    expect(view.scene.environmentIntensity).toBe(5);
    expect(view.scene.backgroundIntensity).toBe(5);

    setShowB(false);
    flush();
    expect(view.scene.environment).toBe(original);
    expect(view.scene.environmentIntensity).toBe(1);
    expect(view.scene.backgroundIntensity).toBe(1);
  });

  it('applies the entry below when the top one unmounts', async () => {
    const textureA = new DataTexture();
    const textureB = new DataTexture();
    const urlA = createUrl('hdr');
    const urlB = createUrl('hdr');
    vi.spyOn(HDRLoader.prototype, 'loadAsync').mockImplementation(async (url) => {
      await Promise.resolve();
      return url === urlA ? textureA : textureB;
    });
    const [showB, setShowB] = createSignal(false);
    const view = renderCanvas(() => (
      <Loading fallback={null}>
        <Environment files={urlA} intensity={2} />
        {showB() ? <Environment files={urlB} intensity={5} /> : null}
      </Loading>
    ));
    await settle();
    setShowB(true);
    await settle();
    expect(view.scene.environment).toBe(textureB);

    setShowB(false);
    flush();
    expect(view.scene.environment).toBe(textureA);
    expect(view.scene.environmentIntensity).toBe(2);
  });
});
