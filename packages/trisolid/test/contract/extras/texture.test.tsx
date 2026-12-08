/* oxlint-disable typescript/unbound-method -- `expectTypeOf(hook.preload)` reads the type, not a bound call. */
/* oxlint-disable typescript/no-unsafe-type-assertion -- The tests narrow what `onRead` reports. */
import type { JSX } from '@solidjs/web';
import { render } from '@solidjs/web';
import type { Accessor } from 'solid-js';
import { Errored, Loading, createSignal, flush } from 'solid-js';
import type { ColorSpace, MeshStandardMaterial as ThreeMeshStandardMaterial } from 'three';
import {
  LinearSRGBColorSpace,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Mesh as ThreeMesh,
} from 'three';
import { afterEach, beforeAll, describe, expect, expectTypeOf, it } from 'vitest';
import type { TextureOptions } from '../../../src/extras/texture';
import type { Asset } from '../../../src/loader/use-loader';
import { useTexture } from '../../../src/extras/texture';
import { BoxGeometry, Mesh, MeshStandardMaterial } from '../../../src/index';
import { asset } from '../../../src/loader/asset';
import {
  createUrl,
  findTextureRequests,
  mockLoaders,
  settle,
} from '../../extras/assets/mock-loaders';
import { renderCanvas } from '../../helpers/render-canvas';

/** Takes code without running it. The type tests only need it to type-check. */
function typecheck(_code: () => void): void {}

/** Takes a scene without rendering it. The type tests only need the JSX to type-check. */
function typecheckScene(_scene: () => JSX.Element): void {}

describe('useTexture types', () => {
  it('returns one texture for a URL, an asset or an accessor of either', () => {
    typecheck(() => {
      expectTypeOf(useTexture('/floor.jpg')).toEqualTypeOf<Accessor<Texture>>();
      expectTypeOf(useTexture(asset(TextureLoader, '/floor.jpg'))).toEqualTypeOf<
        Accessor<Texture>
      >();
      expectTypeOf(useTexture(() => '/floor.jpg')).toEqualTypeOf<Accessor<Texture>>();
    });
  });

  it('returns a list of textures for a list', () => {
    typecheck(() => {
      expectTypeOf(useTexture(['/a.jpg', '/b.jpg'])).toEqualTypeOf<Accessor<Texture[]>>();
      expectTypeOf(useTexture(() => ['/a.jpg'])).toEqualTypeOf<Accessor<Texture[]>>();
    });
  });

  it('returns a record with the same keys for a record', () => {
    typecheck(() => {
      const textures = useTexture({ map: '/floor.jpg', normalMap: '/floor-normal.jpg' });
      expectTypeOf(textures).toEqualTypeOf<Accessor<Record<'map' | 'normalMap', Texture>>>();
    });
  });

  it('spreads a record onto a material whose props have those keys', () => {
    typecheckScene(() => (
      <MeshStandardMaterial
        {...useTexture({ map: '/floor.jpg', normalMap: '/floor-normal.jpg' })()}
      />
    ));
    typecheckScene(() => (
      // @ts-expect-error `roughness` is a number, not a texture
      <MeshStandardMaterial {...useTexture({ map: '/floor.jpg', roughness: '/x.jpg' })()} />
    ));
  });

  it('rejects a number input', () => {
    typecheck(() => {
      // @ts-expect-error a URL, an asset, a list or a record
      useTexture(1);
    });
  });

  it('takes a color space option', () => {
    expectTypeOf(useTexture).toBeCallableWith('/floor.jpg', { colorSpace: LinearSRGBColorSpace });
    expectTypeOf<TextureOptions['colorSpace']>().toEqualTypeOf<ColorSpace | undefined>();
  });

  it('has preload and clear for a URL, a list or a record', () => {
    expectTypeOf(useTexture.preload).toBeCallableWith('/floor.jpg');
    expectTypeOf(useTexture.preload).toBeCallableWith(['/a.jpg', '/b.jpg']);
    expectTypeOf(useTexture.preload).toBeCallableWith({ map: '/floor.jpg' });
    expectTypeOf(useTexture.clear).toBeCallableWith({ map: '/floor.jpg' });
    expectTypeOf(useTexture.clear).returns.toBeVoid();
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

/** Resolves the one request for `url` with a texture named `name`, and returns that texture. */
function resolveTexture(url: string, name: string, index = 0): Texture {
  const texture = new Texture();
  texture.name = name;
  findTextureRequests(url)[index].resolve(texture);
  return texture;
}

/** Calls the hook once, shows the names of its textures, and passes them to `onRead`. */
function Names(props: {
  use: () => Accessor<Texture | Texture[]>;
  onRead?: (value: Texture | Texture[]) => void;
}): JSX.Element {
  const textures = props.use();
  // The read sits in the JSX expression, so `<Loading>` can track it.
  return <span>{describeTextures(textures(), props.onRead)}</span>;
}

function describeTextures(
  value: Texture | Texture[],
  onRead?: (value: Texture | Texture[]) => void,
): string {
  onRead?.(value);
  if (Array.isArray(value)) {
    const names: string[] = [];
    for (const texture of value) {
      names.push(texture.name);
    }
    return names.join('+');
  }
  return value.name;
}

/** Mounts a record hook. `read` returns the record once every request has been resolved. */
function mountRecord(input: Record<string, string | Asset<Texture>>): {
  read: () => Record<string, Texture>;
} {
  let textures!: Accessor<Record<string, Texture>>;
  mount(() => (
    <Loading>
      <Names
        use={() => {
          textures = useTexture(input);
          return () => Object.values(textures());
        }}
      />
    </Loading>
  ));
  return { read: () => textures() };
}

describe('useTexture (extras-api v3)', () => {
  it('a URL returns Accessor<Texture>, a list returns Accessor<Texture[]>', async () => {
    const one = createUrl('one.jpg');
    const handle = createUrl('handle.jpg');
    const a = createUrl('a.jpg');
    const b = createUrl('b.jpg');
    const first = createUrl('first.jpg');
    const [source, setSource] = createSignal(first);
    const host = mount(() => (
      <Loading fallback={<b>wait</b>}>
        <Names use={() => useTexture(one)} />
        <Names use={() => useTexture(asset(TextureLoader, handle))} />
        <Names use={() => useTexture([a, b])} />
        <Names use={() => useTexture(source)} />
      </Loading>
    ));
    resolveTexture(one, 'one');
    resolveTexture(handle, 'handle');
    resolveTexture(a, 'a');
    resolveTexture(b, 'b');
    resolveTexture(first, 'first');
    await settle();
    expect(host.innerHTML).toBe(
      '<span>one</span><span>handle</span><span>a+b</span><span>first</span>',
    );

    // A new value from the accessor loads the new file.
    const second = createUrl('second.jpg');
    setSource(second);
    flush();
    resolveTexture(second, 'second');
    await settle();
    expect(host.innerHTML).toContain('<span>second</span>');
  });

  it('options.colorSpace defaults to SRGBColorSpace for a URL or a list', async () => {
    const single = createUrl('single.jpg');
    const a = createUrl('a.jpg');
    const b = createUrl('b.jpg');
    const textures: Texture[] = [];
    mount(() => (
      <Loading>
        <Names
          use={() => useTexture(single)}
          onRead={(value) => {
            textures.push(value as Texture);
          }}
        />
        <Names
          use={() => useTexture([a, b])}
          onRead={(value) => {
            textures.push(...(value as Texture[]));
          }}
        />
      </Loading>
    ));
    resolveTexture(single, 'single');
    resolveTexture(a, 'a');
    resolveTexture(b, 'b');
    await settle();
    expect(textures).toHaveLength(3);
    for (const texture of textures) {
      expect(texture.colorSpace).toBe(SRGBColorSpace);
    }
  });

  it('a single Asset gets the default sRGB color space', async () => {
    const url = createUrl('asset.jpg');
    const textures: Texture[] = [];
    mount(() => (
      <Loading>
        <Names
          use={() => useTexture(asset(TextureLoader, url))}
          onRead={(value) => {
            textures.push(value as Texture);
          }}
        />
      </Loading>
    ));
    resolveTexture(url, 'asset');
    await settle();
    expect(textures[0].colorSpace).toBe(SRGBColorSpace);
  });

  it('an Asset in a record gets the color space of its key', async () => {
    const map = createUrl('map.jpg');
    const normal = createUrl('normal.jpg');
    const view = mountRecord({
      map: asset(TextureLoader, map),
      normalMap: asset(TextureLoader, normal),
    });
    resolveTexture(map, 'map');
    resolveTexture(normal, 'normal');
    await settle();
    expect(view.read().map.colorSpace).toBe(SRGBColorSpace);
    expect(view.read().normalMap.colorSpace).toBe(LinearSRGBColorSpace);
  });

  it('runs the extend of an Asset, and shares one entry per extend and color space', async () => {
    const url = createUrl('extended.jpg');
    const seen: TextureLoader[] = [];
    const extend = (loader: TextureLoader): void => {
      seen.push(loader);
    };
    const textures: Texture[] = [];
    mount(() => (
      <Loading>
        <Names
          use={() => useTexture(asset(TextureLoader, url, extend))}
          onRead={(value) => {
            textures.push(value as Texture);
          }}
        />
        <Names use={() => useTexture(asset(TextureLoader, url, extend))} />
      </Loading>
    ));
    // Two calls with the same extend and color space make one loader and one request.
    expect(seen).toHaveLength(1);
    expect(findTextureRequests(url)).toHaveLength(1);
    resolveTexture(url, 'extended');
    await settle();
    expect(textures[0].colorSpace).toBe(SRGBColorSpace);
  });

  it('applies options.colorSpace when the input is an accessor', async () => {
    const [source, setSource] = createSignal(createUrl('first.jpg'));
    const first = source();
    const textures: Texture[] = [];
    mount(() => (
      <Loading>
        <Names
          use={() => useTexture(source, { colorSpace: LinearSRGBColorSpace })}
          onRead={(value) => {
            textures.push(value as Texture);
          }}
        />
      </Loading>
    ));
    resolveTexture(first, 'first');
    await settle();
    expect(textures.at(-1)?.colorSpace).toBe(LinearSRGBColorSpace);

    // The next URL from the accessor gets the same color space.
    const second = createUrl('second.jpg');
    setSource(second);
    flush();
    resolveTexture(second, 'second');
    await settle();
    expect(textures.at(-1)?.name).toBe('second');
    expect(textures.at(-1)?.colorSpace).toBe(LinearSRGBColorSpace);
  });

  it('options.colorSpace overrides the default, and each color space has its own entry', async () => {
    const url = createUrl('data.jpg');
    const textures: Texture[] = [];
    mount(() => (
      <Loading>
        <Names
          use={() => useTexture(url, { colorSpace: LinearSRGBColorSpace })}
          onRead={(value) => {
            textures.push(value as Texture);
          }}
        />
        <Names
          use={() => useTexture(url)}
          onRead={(value) => {
            textures.push(value as Texture);
          }}
        />
      </Loading>
    ));

    // One cached texture cannot hold two color spaces, so each color space loads its own.
    expect(findTextureRequests(url)).toHaveLength(2);
    resolveTexture(url, 'linear', 0);
    resolveTexture(url, 'color', 1);
    await settle();
    expect(textures).toHaveLength(2);
    expect(textures[0].colorSpace).toBe(LinearSRGBColorSpace);
    expect(textures[1].colorSpace).toBe(SRGBColorSpace);
  });

  it('a record returns Accessor<Record<key, Texture>> with the same keys', async () => {
    const map = createUrl('map.jpg');
    const normal = createUrl('normal.jpg');
    const view = mountRecord({ map, normalMap: normal });
    const mapTexture = resolveTexture(map, 'map');
    const normalTexture = resolveTexture(normal, 'normal');
    await settle();
    expect(Object.keys(view.read())).toEqual(['map', 'normalMap']);
    expect(view.read().map).toBe(mapTexture);
    expect(view.read().normalMap).toBe(normalTexture);
  });

  it('a record sets sRGB on map, emissiveMap, specularColorMap and sheenColorMap', async () => {
    const keys = ['map', 'emissiveMap', 'specularColorMap', 'sheenColorMap'];
    const input: Record<string, string> = {};
    for (const key of keys) {
      input[key] = createUrl(`${key}.jpg`);
    }
    const view = mountRecord(input);
    for (const key of keys) {
      resolveTexture(input[key], key);
    }
    await settle();
    for (const key of keys) {
      expect(view.read()[key].colorSpace, key).toBe(SRGBColorSpace);
    }
  });

  it('a record leaves every other key in linear color space', async () => {
    const keys = ['normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'bumpMap'];
    const input: Record<string, string> = {};
    for (const key of keys) {
      input[key] = createUrl(`${key}.jpg`);
    }
    const view = mountRecord(input);
    for (const key of keys) {
      resolveTexture(input[key], key);
    }
    await settle();
    for (const key of keys) {
      expect(view.read()[key].colorSpace, key).toBe(LinearSRGBColorSpace);
    }
  });

  it('{...textures()} spreads onto a material, since the keys match material props', async () => {
    const map = createUrl('map.jpg');
    const normal = createUrl('normal.jpg');
    const view = renderCanvas(() => {
      const textures = useTexture({ map, normalMap: normal });
      return (
        <Loading>
          <Mesh>
            <BoxGeometry />
            <MeshStandardMaterial {...textures()} />
          </Mesh>
        </Loading>
      );
    });
    const mapTexture = resolveTexture(map, 'map');
    const normalTexture = resolveTexture(normal, 'normal');
    await settle();

    const mesh = view.scene.children[0];
    expect(mesh).toBeInstanceOf(ThreeMesh);
    const material = (mesh as ThreeMesh).material as ThreeMeshStandardMaterial;
    expect(material.map).toBe(mapTexture);
    expect(material.normalMap).toBe(normalTexture);
    view.unmount();
  });

  it('useTexture.preload and useTexture.clear mirror useLoader', async () => {
    const url = createUrl('preload.jpg');
    const listed = createUrl('listed.jpg');
    const record = createUrl('record.jpg');
    useTexture.preload(url);
    useTexture.preload([listed]);
    useTexture.preload({ normalMap: record });
    expect(findTextureRequests(url)).toHaveLength(1);
    expect(findTextureRequests(listed)).toHaveLength(1);
    expect(findTextureRequests(record)).toHaveLength(1);

    // A hook that mounts after the preload reads the cached request, with the same color space.
    const host = mount(() => (
      <Loading fallback={<b>wait</b>}>
        <Names use={() => useTexture(url)} />
      </Loading>
    ));
    mountRecord({ normalMap: record });
    expect(findTextureRequests(url)).toHaveLength(1);
    expect(findTextureRequests(record)).toHaveLength(1);
    resolveTexture(url, 'preloaded');
    await settle();
    expect(host.innerHTML).toBe('<span>preloaded</span>');

    // `clear` drops the entry for each URL of a string, a list and a record.
    useTexture.clear(url);
    useTexture.clear([listed]);
    useTexture.clear({ normalMap: record });
    useTexture.preload(url);
    useTexture.preload([listed]);
    useTexture.preload({ normalMap: record });
    expect(findTextureRequests(url)).toHaveLength(2);
    expect(findTextureRequests(listed)).toHaveLength(2);
    expect(findTextureRequests(record)).toHaveLength(2);
  });

  it('loads through useLoader, so <Loading>, <Errored> and caching apply unchanged', async () => {
    const shared = createUrl('shared.jpg');
    const failing = createUrl('failing.jpg');
    const host = mount(() => (
      <>
        <Loading fallback={<b>wait</b>}>
          <Names use={() => useTexture(shared)} />
          <Names use={() => useTexture(shared)} />
        </Loading>
        <Errored fallback={<i>error</i>}>
          <Loading>
            <Names use={() => useTexture(failing)} />
          </Loading>
        </Errored>
      </>
    ));
    expect(host.innerHTML).toContain('<b>wait</b>');

    // Two hooks on one URL make one request.
    expect(findTextureRequests(shared)).toHaveLength(1);
    resolveTexture(shared, 'shared');
    findTextureRequests(failing)[0].reject(new Error('boom'));
    await settle();
    expect(host.innerHTML).toContain('<span>shared</span><span>shared</span>');
    expect(host.innerHTML).toContain('<i>error</i>');
  });

  it('the loader-api v3 limits apply unchanged', async () => {
    const failing = createUrl('failing.jpg');
    mount(() => (
      <Errored fallback={<i>error</i>}>
        <Loading>
          <Names use={() => useTexture(failing)} />
        </Loading>
      </Errored>
    ));
    findTextureRequests(failing)[0].reject(new Error('boom'));
    await settle();

    // A failed load leaves the cache, so the next read tries again.
    useTexture.preload(failing);
    expect(findTextureRequests(failing)).toHaveLength(2);
  });
});
