/* oxlint-disable typescript/unbound-method -- `expectTypeOf(hook.preload)` reads the type, not a bound call. */
import type { JSX } from '@solidjs/web';
import { render } from '@solidjs/web';
import type { Accessor } from 'solid-js';
import { Errored, Loading, createSignal, flush } from 'solid-js';
import { Group } from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { afterEach, beforeAll, describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { GLTFOptions } from '../../../src/extras/gltf';
import { useGLTF } from '../../../src/extras/gltf';
import { asset } from '../../../src/loader/asset';
import {
  createUrl,
  findGLTFRequests,
  gltfRequests,
  mockLoaders,
  settle,
} from '../../extras/assets/mock-loaders';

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

let disposers: (() => void)[] = [];

beforeAll(() => {
  mockLoaders();
});

afterEach(() => {
  for (const dispose of disposers) {
    dispose();
  }
  disposers = [];
});

function mount(code: () => JSX.Element): HTMLElement {
  const host = document.createElement('div');
  disposers.push(render(code, host));
  flush();
  return host;
}

function createGLTF(name: string): GLTF {
  const scene = new Group();
  scene.name = name;
  // The tests read `scene` only.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return { scene } as unknown as GLTF;
}

function Name(props: { read: () => GLTF | GLTF[] }): JSX.Element {
  return <span>{readNames(props.read())}</span>;
}

function readNames(value: GLTF | GLTF[]): string {
  if (Array.isArray(value)) {
    const names: string[] = [];
    for (const gltf of value) {
      names.push(gltf.scene.name);
    }
    return names.join('+');
  }
  return value.scene.name;
}

describe('useGLTF (extras-api v3)', () => {
  it('returns Accessor<GLTF> for a URL, an Asset, or an accessor of these, as useLoader', async () => {
    const url = createUrl('url.glb');
    const assetUrl = createUrl('asset.glb');
    const [source, setSource] = createSignal(createUrl('first.glb'));
    const first = source();
    let fromUrl!: Accessor<GLTF>;
    let fromAsset!: Accessor<GLTF>;
    let fromAccessor!: Accessor<GLTF>;
    const host = mount(() => {
      fromUrl = useGLTF(url);
      fromAsset = useGLTF(asset(GLTFLoader, assetUrl));
      fromAccessor = useGLTF(source);
      return (
        <Loading fallback={<b>wait</b>}>
          <Name read={fromUrl} />
          <Name read={fromAsset} />
          <Name read={fromAccessor} />
        </Loading>
      );
    });
    findGLTFRequests(url)[0].resolve(createGLTF('url'));
    findGLTFRequests(assetUrl)[0].resolve(createGLTF('asset'));
    findGLTFRequests(first)[0].resolve(createGLTF('first'));
    await settle();
    expect(host.innerHTML).toBe('<span>url</span><span>asset</span><span>first</span>');

    // A new value from the accessor loads the new file.
    const second = createUrl('second.glb');
    setSource(second);
    flush();
    findGLTFRequests(second)[0].resolve(createGLTF('second'));
    await settle();
    expect(host.innerHTML).toBe('<span>url</span><span>asset</span><span>second</span>');
  });

  it('returns Accessor<GLTF[]> for a list or an accessor of a list', async () => {
    const a = createUrl('a.glb');
    const b = createUrl('b.glb');
    const c = createUrl('c.glb');
    const [list, setList] = createSignal([c]);
    const host = mount(() => {
      const fromList = useGLTF([a, asset(GLTFLoader, b)]);
      const fromAccessor = useGLTF(list);
      return (
        <Loading fallback={<b>wait</b>}>
          <Name read={fromList} />
          <Name read={fromAccessor} />
        </Loading>
      );
    });
    findGLTFRequests(a)[0].resolve(createGLTF('a'));
    findGLTFRequests(b)[0].resolve(createGLTF('b'));
    findGLTFRequests(c)[0].resolve(createGLTF('c'));
    await settle();
    expect(host.innerHTML).toBe('<span>a+b</span><span>c</span>');

    // The accessor of a list loads the new list, and `a` comes from the cache.
    setList([a, c]);
    flush();
    await settle();
    expect(host.innerHTML).toBe('<span>a+b</span><span>a+c</span>');
    expect(findGLTFRequests(a)).toHaveLength(1);
  });

  it('options.draco sets the path of the Draco decoder files, with no CDN default', () => {
    const plain = createUrl('plain.glb');
    const draco = createUrl('draco.glb');
    mount(() => {
      useGLTF.preload(plain);
      useGLTF.preload(draco, { draco: '/decoders/' });
      return null;
    });
    const plainLoader = findGLTFRequests(plain)[0].loader;
    expect(plainLoader.dracoLoader).toBeNull();

    // The decoder files resolve against the given path.
    const dracoLoader = findGLTFRequests(draco)[0].loader.dracoLoader;
    expect(dracoLoader).toBeInstanceOf(DRACOLoader);
    expect(dracoLoader).toHaveProperty('decoderPaths.wasm', '/decoders/draco_decoder.wasm');
    expect(dracoLoader).toHaveProperty('decoderPaths.js', '/decoders/draco_wasm_wrapper.js');
  });

  it('shares one loader between calls with the same draco path', () => {
    const urls = [createUrl('one.glb'), createUrl('two.glb'), createUrl('three.glb')];
    useGLTF.preload(urls[0], { draco: '/shared/' });
    useGLTF.preload(urls[1], { draco: '/shared/' });
    useGLTF.preload(urls[2], { draco: '/other/' });
    const first = findGLTFRequests(urls[0])[0].loader;
    expect(findGLTFRequests(urls[1])[0].loader).toBe(first);
    expect(findGLTFRequests(urls[2])[0].loader).not.toBe(first);
  });

  it('options.meshopt turns on the Meshopt decoder from three/addons/libs', () => {
    const plain = createUrl('plain.glb');
    const meshopt = createUrl('meshopt.glb');
    useGLTF.preload(plain);
    useGLTF.preload(meshopt, { meshopt: true });
    expect(findGLTFRequests(plain)[0].loader.meshoptDecoder).toBeNull();
    const decoder = findGLTFRequests(meshopt)[0].loader.meshoptDecoder;
    expect(decoder?.supported).toBe(true);
  });

  it('the Meshopt decoder loads on first use and calls the real decoder', async () => {
    const url = createUrl('lazy.glb');
    useGLTF.preload(url, { meshopt: true });
    const decoder = findGLTFRequests(url)[0].loader.meshoptDecoder;
    const spy = vi
      .spyOn(MeshoptDecoder, 'decodeGltfBufferAsync')
      .mockResolvedValue(new Uint8Array(4));
    const source = new Uint8Array(2);

    // `GLTFLoader` calls `decodeGltfBufferAsync` at parse time with these arguments.
    const result = await decoder?.decodeGltfBufferAsync(1, 4, source, 'ATTRIBUTES', 'NONE');
    expect(spy).toHaveBeenCalledWith(1, 4, source, 'ATTRIBUTES', 'NONE');
    expect(result).toHaveLength(4);
    spy.mockRestore();
  });

  it('sets both decoders when both options are given', () => {
    const url = createUrl('both.glb');
    useGLTF.preload(url, { draco: '/both/', meshopt: true });
    const { loader } = findGLTFRequests(url)[0];
    expect(loader.dracoLoader).toBeInstanceOf(DRACOLoader);
    expect(loader.meshoptDecoder?.supported).toBe(true);
  });

  it('shares one DRACOLoader per path across meshopt variants', () => {
    const plain = createUrl('plain.glb');
    const withMeshopt = createUrl('meshopt.glb');
    const other = createUrl('other.glb');
    useGLTF.preload(plain, { draco: '/one-path/' });
    useGLTF.preload(withMeshopt, { draco: '/one-path/', meshopt: true });
    useGLTF.preload(other, { draco: '/another-path/' });
    const first = findGLTFRequests(plain)[0].loader.dracoLoader;
    expect(findGLTFRequests(withMeshopt)[0].loader.dracoLoader).toBe(first);
    expect(findGLTFRequests(other)[0].loader.dracoLoader).not.toBe(first);
  });

  it('applies options when the input is an accessor', () => {
    const [source, setSource] = createSignal(createUrl('first.glb'));
    const first = source();
    mount(() => {
      const gltf = useGLTF(source, { draco: '/accessor/' });
      return (
        <Loading>
          <Name read={gltf} />
        </Loading>
      );
    });
    expect(findGLTFRequests(first)[0].loader.dracoLoader).toHaveProperty(
      'decoderPaths.wasm',
      '/accessor/draco_decoder.wasm',
    );

    // The next URL from the accessor gets the same options.
    const second = createUrl('second.glb');
    setSource(second);
    flush();
    expect(findGLTFRequests(second)[0].loader.dracoLoader).toBe(
      findGLTFRequests(first)[0].loader.dracoLoader,
    );
  });

  it('ignores options for an Asset and warns in development', () => {
    const url = createUrl('asset.glb');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    useGLTF.preload(asset(GLTFLoader, url), { draco: '/ignored/' });
    expect(findGLTFRequests(url)[0].loader.dracoLoader).toBeNull();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('useGLTF options do not apply to an Asset'),
    );
    warn.mockRestore();
  });

  it('does not warn for an Asset when no options are given', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    useGLTF.preload(asset(GLTFLoader, createUrl('quiet.glb')));
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('useGLTF.preload and useGLTF.clear mirror useLoader', async () => {
    const url = createUrl('preload.glb');
    const other = createUrl('other.glb');
    useGLTF.preload([url, other]);
    expect(gltfRequests.filter((request) => request.url === url)).toHaveLength(1);

    // A hook that mounts after the preload reads the cached request.
    const host = mount(() => {
      const gltf = useGLTF(url);
      return (
        <Loading fallback={<b>wait</b>}>
          <Name read={gltf} />
        </Loading>
      );
    });
    expect(findGLTFRequests(url)).toHaveLength(1);
    findGLTFRequests(url)[0].resolve(createGLTF('preloaded'));
    await settle();
    expect(host.innerHTML).toBe('<span>preloaded</span>');

    // `clear` drops the entry for the URL, also when it was loaded with decoder options.
    useGLTF.clear(url);
    useGLTF.preload(url);
    expect(findGLTFRequests(url)).toHaveLength(2);
    useGLTF.preload(other);
    expect(findGLTFRequests(other)).toHaveLength(1);

    useGLTF.preload(other, { meshopt: true });
    useGLTF.clear(other);
    useGLTF.preload(other, { meshopt: true });
    expect(findGLTFRequests(other)).toHaveLength(3);
  });

  it('useGLTF.clear takes an Asset and a list', () => {
    const url = createUrl('asset.glb');
    const handle = asset(GLTFLoader, url);
    useGLTF.preload(handle);
    useGLTF.clear([handle]);
    useGLTF.preload(handle);
    expect(findGLTFRequests(url)).toHaveLength(2);
  });

  it('loads through useLoader, so <Loading> shows its fallback while loading', async () => {
    const url = createUrl('loading.glb');
    const host = mount(() => {
      const gltf = useGLTF(url);
      return (
        <Loading fallback={<b>wait</b>}>
          <Name read={gltf} />
        </Loading>
      );
    });
    expect(host.innerHTML).toBe('<b>wait</b>');
    findGLTFRequests(url)[0].resolve(createGLTF('done'));
    await settle();
    expect(host.innerHTML).toBe('<span>done</span>');
  });

  it('caching, <Errored> and the loader-api v2 limits apply unchanged', async () => {
    const shared = createUrl('shared.glb');
    const failing = createUrl('failing.glb');
    const host = mount(() => {
      const first = useGLTF(shared);
      const second = useGLTF(shared);
      const bad = useGLTF(failing);
      return (
        <>
          <Loading fallback={<b>wait</b>}>
            <Name read={first} />
            <Name read={second} />
          </Loading>
          <Errored fallback={<i>error</i>}>
            <Loading>
              <Name read={bad} />
            </Loading>
          </Errored>
        </>
      );
    });

    // Two hooks on one URL make one request.
    expect(findGLTFRequests(shared)).toHaveLength(1);
    findGLTFRequests(shared)[0].resolve(createGLTF('shared'));
    findGLTFRequests(failing)[0].reject(new Error('boom'));
    await settle();
    expect(host.innerHTML).toContain('<span>shared</span><span>shared</span>');
    expect(host.innerHTML).toContain('<i>error</i>');

    // A failed load leaves the cache, so the next read tries again.
    useGLTF.preload(failing);
    expect(findGLTFRequests(failing)).toHaveLength(2);
  });
});
