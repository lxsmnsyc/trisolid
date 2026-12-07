import type { JSX } from '@solidjs/web';
import { render } from '@solidjs/web';
import { Loading, createSignal, flush } from 'solid-js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { asset, useLoader } from '../../src';
import {
  createFakeLoaderClass,
  findRequests,
  instances,
  requests,
  resetFakes,
  settle,
} from './fake-loader';

let Fake = createFakeLoaderClass();
let disposers: (() => void)[] = [];

function mount(code: () => JSX.Element): HTMLElement {
  const host = document.createElement('div');
  disposers.push(render(code, host));
  flush();
  return host;
}

function Show(props: { read: () => unknown }): JSX.Element {
  return <span>{String(props.read())}</span>;
}

beforeEach(() => {
  resetFakes();
  Fake = createFakeLoaderClass();
});

afterEach(() => {
  for (const dispose of disposers) {
    dispose();
  }
  disposers = [];
});

describe('extend and the cache', () => {
  it('shares a loader between calls that pass the same extend function', () => {
    const extend = (): void => undefined;
    useLoader.preload(Fake, '/a', extend);
    useLoader.preload(Fake, '/b', extend);
    expect(instances).toHaveLength(1);
  });

  it('creates one loader per call when extend is an inline arrow', () => {
    // A new arrow is a new function, so `extend` must be a stable reference to share.
    function preloadInline(url: string): void {
      useLoader.preload(Fake, url, () => undefined);
    }
    preloadInline('/a');
    preloadInline('/b');
    expect(instances).toHaveLength(2);
  });
});

describe('clear and extend', () => {
  it('drops the entries made with two different extend functions, and the plain one', () => {
    const first = (): void => undefined;
    const second = (): void => undefined;
    useLoader.preload(Fake, '/a', first);
    useLoader.preload(Fake, '/a', second);
    useLoader.preload(Fake, '/a');
    expect(requests).toHaveLength(3);

    useLoader.clear(Fake, '/a');
    useLoader.preload(Fake, '/a', first);
    useLoader.preload(Fake, '/a', second);
    useLoader.preload(Fake, '/a');
    expect(requests).toHaveLength(6);
  });

  it('drops only the entry of the handle that clear receives', () => {
    const first = (): void => undefined;
    const second = (): void => undefined;
    const handle = asset(Fake, '/a', first);
    useLoader.preload(handle);
    useLoader.preload(Fake, '/a', second);
    useLoader.preload(Fake, '/a');
    expect(requests).toHaveLength(3);

    useLoader.clear(handle);
    useLoader.preload(handle);
    useLoader.preload(Fake, '/a', second);
    useLoader.preload(Fake, '/a');
    // Only the handle's own entry loads again.
    expect(requests).toHaveLength(4);
  });
});

describe('handle forms', () => {
  it('shows the fallback, then the content, and loads the new handle when the accessor changes', async () => {
    const [handle, setHandle] = createSignal(asset(Fake, '/a'));
    const host = mount(() => {
      const value = useLoader(() => handle());
      return (
        <Loading fallback={<b>wait</b>}>
          <Show read={value} />
        </Loading>
      );
    });
    expect(host.innerHTML).toContain('wait');
    findRequests('/a')[0].deferred.resolve('A');
    await settle();
    expect(host.innerHTML).toContain('<span>A</span>');

    // A boundary that has resolved once keeps the old content while the next asset loads.
    setHandle(asset(Fake, '/b'));
    flush();
    expect(host.innerHTML).toContain('<span>A</span>');
    findRequests('/b')[0].deferred.resolve('B');
    await settle();
    expect(host.innerHTML).toContain('<span>B</span>');
    expect(host.innerHTML).not.toContain('wait');
  });

  it('loads a list of handles into a list of results', async () => {
    const host = mount(() => {
      const value = useLoader([asset(Fake, '/a'), asset(Fake, '/b')]);
      return (
        <Loading fallback={<b>wait</b>}>
          <Show read={() => value().join('+')} />
        </Loading>
      );
    });
    expect(host.innerHTML).toContain('wait');
    findRequests('/a')[0].deferred.resolve('A');
    findRequests('/b')[0].deferred.resolve('B');
    await settle();
    expect(host.innerHTML).toContain('<span>A+B</span>');
  });

  it('loads the new list when a string[] accessor changes', async () => {
    const [urls, setUrls] = createSignal(['/a', '/b']);
    const host = mount(() => {
      const value = useLoader(Fake, urls);
      return (
        <Loading fallback={<b>wait</b>}>
          <Show read={() => value().join('+')} />
        </Loading>
      );
    });
    findRequests('/a')[0].deferred.resolve('A');
    findRequests('/b')[0].deferred.resolve('B');
    await settle();
    expect(host.innerHTML).toContain('<span>A+B</span>');

    setUrls(['/b', '/c']);
    flush();
    expect(host.innerHTML).toContain('<span>A+B</span>');
    findRequests('/c')[0].deferred.resolve('C');
    await settle();
    expect(host.innerHTML).toContain('<span>B+C</span>');
    // `/b` came from the cache.
    expect(findRequests('/b')).toHaveLength(1);
  });
});

describe('overload dispatch', () => {
  it('throws a named error when the loader form gets no URL', () => {
    expect(() => {
      // @ts-expect-error The loader form needs a URL.
      useLoader(Fake);
    }).toThrow('trisolid: useLoader needs a URL');
    expect(() => {
      // @ts-expect-error The loader form needs a URL.
      useLoader.preload(Fake);
    }).toThrow('trisolid: useLoader needs a URL');
  });

  it('treats a plain function without loadAsync as an accessor', () => {
    const handle = asset(Fake, '/a');
    mount(() => {
      // A `function` expression has a `prototype`, which is the case under test.
      // oxlint-disable-next-line eslint/prefer-arrow-callback
      const value = useLoader(function getHandle() {
        return handle;
      });
      return (
        <Loading>
          <Show read={value} />
        </Loading>
      );
    });
    expect(requests).toHaveLength(1);
    expect(requests[0].url).toBe('/a');
  });
});
