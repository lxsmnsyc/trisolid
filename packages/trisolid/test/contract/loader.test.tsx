import type { JSX } from '@solidjs/web';
import { render } from '@solidjs/web';
import { Errored, Loading, createRoot, createSignal, flush } from 'solid-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { asset, useLoader } from '../../src';
import {
  createFakeLoaderClass,
  findRequests,
  instances,
  requests,
  resetFakes,
  settle,
} from '../loader/fake-loader';

let Fake = createFakeLoaderClass();
let disposers: (() => void)[] = [];

function mount(code: () => JSX.Element): HTMLElement {
  const host = document.createElement('div');
  disposers.push(render(code, host));
  flush();
  return host;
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

function Show(props: { read: () => unknown }): JSX.Element {
  return <span>{String(props.read())}</span>;
}

describe('loader contract', () => {
  it('shows the Loading fallback, then the content when the load resolves', async () => {
    const host = mount(() => {
      const value = useLoader(Fake, '/a');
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
    expect(host.innerHTML).not.toContain('wait');
  });

  it('loads a list of URLs into a list of results', async () => {
    const host = mount(() => {
      const value = useLoader(Fake, ['/a', '/b']);
      return (
        <Loading fallback={<b>wait</b>}>
          <Show read={() => value().join('+')} />
        </Loading>
      );
    });
    findRequests('/b')[0].deferred.resolve('B');
    findRequests('/a')[0].deferred.resolve('A');
    await settle();
    expect(host.innerHTML).toContain('<span>A+B</span>');
  });

  it('shares one request and one result between two reads of the same URL', async () => {
    const results: unknown[] = [];
    mount(() => {
      const first = useLoader(Fake, '/a');
      const second = useLoader(Fake, '/a');
      return (
        <Loading>
          <Show read={() => results.push(first(), second())} />
        </Loading>
      );
    });
    expect(requests).toHaveLength(1);
    requests[0].deferred.resolve('A');
    await settle();
    expect(results).toEqual(['A', 'A']);
  });

  it('shares the cache entry between an asset handle and the loader-and-URL form', async () => {
    // Each load makes a new object, so identical objects prove one shared result.
    class ObjectLoader {
      // oxlint-disable-next-line class-methods-use-this
      async loadAsync(url: string): Promise<{ url: string }> {
        await Promise.resolve();
        return { url };
      }
    }
    const handle = asset(ObjectLoader, '/a');
    const seen: unknown[] = [];
    mount(() => {
      const byHandle = useLoader(handle);
      const byUrl = useLoader(ObjectLoader, '/a');
      return (
        <Loading>
          <Show read={() => seen.push(byHandle(), byUrl())} />
        </Loading>
      );
    });
    await settle();
    expect(seen).toHaveLength(2);
    expect(seen[0]).toBe(seen[1]);
    expect(seen[0]).toEqual({ url: '/a' });
  });

  it('loads the new asset when the URL accessor changes', async () => {
    const [url, setUrl] = createSignal('/a');
    const host = mount(() => {
      const value = useLoader(Fake, url);
      return (
        <Loading fallback={<b>wait</b>}>
          <Show read={value} />
        </Loading>
      );
    });
    requests[0].deferred.resolve('A');
    await settle();
    expect(host.innerHTML).toContain('<span>A</span>');

    setUrl('/b');
    flush();
    findRequests('/b')[0].deferred.resolve('B');
    await settle();
    expect(host.innerHTML).toContain('<span>B</span>');
  });

  it('starts the request on preload, before any component mounts', async () => {
    useLoader.preload(Fake, '/a');
    expect(requests).toHaveLength(1);
    requests[0].deferred.resolve('A');
    await settle();

    const host = mount(() => {
      const value = useLoader(Fake, '/a');
      return (
        <Loading fallback={<b>wait</b>}>
          <Show read={value} />
        </Loading>
      );
    });
    await settle();
    expect(requests).toHaveLength(1);
    expect(host.innerHTML).toContain('<span>A</span>');
  });

  it('loads again after clear drops the cache entry', () => {
    useLoader.preload(Fake, '/a');
    useLoader.preload(Fake, '/a');
    expect(requests).toHaveLength(1);

    useLoader.clear(Fake, '/a');
    useLoader.preload(Fake, '/a');
    expect(requests).toHaveLength(2);
  });

  it('accepts asset handles in preload and clear', () => {
    const handle = asset(Fake, '/a');
    const other = asset(Fake, '/b');
    useLoader.preload([handle, other]);
    expect(requests).toHaveLength(2);

    useLoader.clear(handle);
    useLoader.preload(handle);
    useLoader.preload(other);
    expect(requests).toHaveLength(3);

    useLoader.clear([handle, other]);
    useLoader.preload([handle, other]);
    expect(requests).toHaveLength(5);
  });

  it('calls extend on the loader before loading', () => {
    const calls: string[] = [];
    useLoader.preload(Fake, '/a', (loader) => {
      calls.push(`extend ${loader.tag}`);
      loader.tag = 'configured';
    });
    expect(calls).toEqual(['extend ']);
    expect(requests[0].loader.tag).toBe('configured');
  });

  it('shares one loader instance per Loader class and extend function', () => {
    const extend = (): void => undefined;
    useLoader.preload(Fake, '/a', extend);
    useLoader.preload(Fake, '/b', extend);
    useLoader.preload(asset(Fake, '/c', extend));
    expect(instances).toHaveLength(1);

    useLoader.preload(Fake, '/d');
    useLoader.preload(createFakeLoaderClass(), '/a');
    expect(instances).toHaveLength(3);
  });

  it('sends a failed load to the nearest Errored and does not cache it', async () => {
    const host = mount(() => {
      const value = useLoader(Fake, '/a');
      return (
        <Errored fallback={(error) => <i>{String(error())}</i>}>
          <Loading fallback={<b>wait</b>}>
            <Show read={value} />
          </Loading>
        </Errored>
      );
    });
    requests[0].deferred.reject(new Error('boom'));
    await settle();
    expect(host.innerHTML).toContain('boom');

    useLoader.preload(Fake, '/a');
    expect(requests).toHaveLength(2);
  });

  it('works outside a Canvas', () => {
    const spy = vi.fn();
    const dispose = createRoot((done) => {
      const value = useLoader(Fake, '/a');
      spy(typeof value);
      return done;
    });
    expect(spy).toHaveBeenCalledWith('function');
    dispose();
  });
});
