/* oxlint-disable typescript/unbound-method -- `expectTypeOf(hook.preload)` reads the type, not a bound call. */
import type { JSX } from '@solidjs/web';
import type { Accessor } from 'solid-js';
import type { ColorSpace, Texture } from 'three';
import { LinearSRGBColorSpace, TextureLoader } from 'three';
import { describe, expectTypeOf, it } from 'vitest';
import type { TextureOptions } from '../../../src/extras/texture';
import { useTexture } from '../../../src/extras/texture';
import { MeshStandardMaterial } from '../../../src/index';
import { asset } from '../../../src/loader/asset';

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

describe('useTexture (extras-api v3)', () => {
  it.todo('a URL returns Accessor<Texture>, a list returns Accessor<Texture[]>');
  it.todo('options.colorSpace defaults to SRGBColorSpace for a URL or a list');
  it.todo('a record returns Accessor<Record<key, Texture>> with the same keys');
  it.todo('a record sets sRGB on map, emissiveMap, specularColorMap and sheenColorMap');
  it.todo('a record leaves every other key in linear color space');
  it.todo('{...textures()} spreads onto a material, since the keys match material props');
  it.todo('useTexture.preload and useTexture.clear mirror useLoader');
  it.todo('loads through useLoader, so <Loading>, <Errored> and caching apply unchanged');
  it.todo('the loader-api v3 limits apply unchanged');
});
