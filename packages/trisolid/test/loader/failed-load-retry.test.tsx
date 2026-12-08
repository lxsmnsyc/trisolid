import type { JSX } from '@solidjs/web';
import { render } from '@solidjs/web';
import { Errored, Loading, flush } from 'solid-js';
import { FileLoader } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Asset } from '../../src';
import { asset, useLoader } from '../../src';
import { createFakeLoaderClass, findRequests, requests, resetFakes, settle } from './fake-loader';

let disposers: (() => void)[] = [];

// `useLoader` runs once in the component body. Called inside a JSX prop, it would make a new
// memo on every read of the prop.
function Model<T>(props: { handle: Asset<T> }): JSX.Element {
  const read = useLoader(props.handle);
  return <span>{String(read())}</span>;
}

/** Mounts `useLoader(handle)` inside `<Errored>` and `<Loading>`, as examples/basic does. */
function mountModel<T>(handle: Asset<T>): HTMLElement {
  const host = document.createElement('div');
  const dispose = render(
    () => (
      <Errored fallback={<i>error</i>}>
        <Loading fallback={<b>wait</b>}>
          <Model handle={handle} />
        </Loading>
      </Errored>
    ),
    host,
  );
  disposers.push(dispose);
  flush();
  return host;
}

function unmountAll(): void {
  for (const dispose of disposers) {
    dispose();
  }
  disposers = [];
}

afterEach(() => {
  unmountAll();
  resetFakes();
});

// These pass. They rule out trisolid's cache and Solid's async memo as the cause of the
// examples/basic symptom, where a failed load after an unmounted one never reached `<Errored>`.
describe('a failed load after a load that was unmounted while in flight', () => {
  it('reaches Errored when the shared in-flight promise rejects after the remount', async () => {
    const handle = asset(createFakeLoaderClass(), '/a');
    mountModel(handle);
    unmountAll();
    const host = mountModel(handle);

    // The remount reads the cached promise the disposed memo started.
    expect(requests).toHaveLength(1);
    requests[0].deferred.reject(new Error('boom'));
    await settle();
    expect(host.innerHTML).toContain('<i>error</i>');
  });

  it('loads again and reaches Errored when the first load rejected before the remount', async () => {
    const handle = asset(createFakeLoaderClass(), '/a');
    mountModel(handle);
    unmountAll();
    requests[0].deferred.reject(new Error('first'));
    await settle();

    const host = mountModel(handle);
    const [, second] = findRequests('/a');
    second.deferred.reject(new Error('second'));
    await settle();
    expect(host.innerHTML).toContain('<i>error</i>');
  });

  it('loads again and reaches Errored after clear drops the in-flight entry', async () => {
    const handle = asset(createFakeLoaderClass(), '/a');
    mountModel(handle);
    unmountAll();
    useLoader.clear(handle);

    const host = mountModel(handle);
    const [, second] = findRequests('/a');
    second.deferred.reject(new Error('second'));
    await settle();
    expect(host.innerHTML).toContain('<i>error</i>');
  });

  it('reaches Errored twice in a row when loadAsync throws synchronously', async () => {
    class Throwing {
      calls = 0;

      // The throw must happen before any promise exists, so this cannot be `async`.
      // oxlint-disable-next-line typescript/promise-function-async
      loadAsync(url: string): Promise<string> {
        this.calls += 1;
        throw new TypeError(`Failed to parse URL from ${url}`);
      }
    }
    const handle = asset(Throwing, '/a');
    const first = mountModel(handle);
    await settle();
    expect(first.innerHTML).toContain('<i>error</i>');

    const second = mountModel(handle);
    await settle();
    expect(second.innerHTML).toContain('<i>error</i>');
  });
});

// three's `FileLoader.load` marks the URL as in flight (FileLoader.js line 121), then calls
// `new Request(url)` (line 130). In jsdom a relative URL makes `new Request` throw, so the mark
// would stay and every later load of that URL would never settle. `assertRequestUrl` rejects
// such a URL before `loadAsync` runs, so three never sets the mark.
describe('three FileLoader after a synchronous failure', () => {
  it('reaches Errored on the second load of the same URL', async () => {
    const handle = asset(FileLoader, '/three-sync-throw.bin');
    const first = mountModel(handle);
    await vi.waitFor(() => {
      expect(first.innerHTML).toContain('<i>error</i>');
    });

    useLoader.clear(handle);
    const second = mountModel(handle);
    await vi.waitFor(
      () => {
        expect(second.innerHTML).toContain('<i>error</i>');
      },
      { timeout: 300 },
    );

    // three's module-level `loading` map holds no entry for the URL, so a direct load
    // still rejects instead of joining a request that never settles.
    await expect(new FileLoader().loadAsync('/three-sync-throw.bin')).rejects.toThrow(TypeError);
  });

  it('reaches Errored on both loads of a relative URL through the real GLTFLoader', async () => {
    const handle = asset(GLTFLoader, '/three-sync-throw.gltf');
    const first = mountModel(handle);
    await vi.waitFor(() => {
      expect(first.innerHTML).toContain('<i>error</i>');
    });

    const second = mountModel(handle);
    await vi.waitFor(
      () => {
        expect(second.innerHTML).toContain('<i>error</i>');
      },
      { timeout: 300 },
    );
  });
});
