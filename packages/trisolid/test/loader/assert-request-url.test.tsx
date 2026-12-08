import type { JSX } from '@solidjs/web';
import { render } from '@solidjs/web';
import { Errored, Loading, flush } from 'solid-js';
import { FileLoader, ImageLoader, Loader, LoadingManager, TextureLoader } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Asset } from '../../src';
import { asset, useLoader } from '../../src';
import { assertRequestUrl } from '../../src/loader/assert-request-url';

let disposers: (() => void)[] = [];
let calls: string[] = [];

// `useLoader` runs once in the component body. Called inside a JSX prop, it would make a new
// memo on every read of the prop.
function Model<T>(props: { handle: Asset<T> }): JSX.Element {
  const read = useLoader(props.handle);
  return <span>{String(read())}</span>;
}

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

/** Resolves on a later task, as a real load would. */
async function delay<T>(value: T): Promise<T> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(value);
    }, 0);
  });
}

async function waitForText(host: HTMLElement, text: string): Promise<void> {
  await vi.waitFor(
    () => {
      expect(host.innerHTML).toContain(text);
    },
    { timeout: 300 },
  );
}

/** A three `FileLoader` whose load records the URL and resolves without a fetch. */
function createFileLoaderClass(): typeof FileLoader<string> {
  return class extends FileLoader<string> {
    // oxlint-disable-next-line eslint/class-methods-use-this, typescript/promise-function-async
    override loadAsync(url: string): Promise<string> {
      calls.push(url);
      return delay(`loaded:${url}`);
    }
  };
}

afterEach(() => {
  for (const dispose of disposers) {
    dispose();
  }
  disposers = [];
  calls = [];
});

describe('assertRequestUrl', () => {
  it('throws for a relative URL on a three loader', () => {
    expect(() => {
      assertRequestUrl(new FileLoader(), '/a.bin');
    }).toThrow(TypeError);
  });

  it('accepts an absolute URL on a three loader', () => {
    expect(() => {
      assertRequestUrl(new FileLoader(), 'http://localhost/a.bin');
    }).not.toThrow();
  });
});

describe('no false rejection', () => {
  it('loads a relative path through a custom loader that is not a three Loader', async () => {
    class ReadFile {
      // oxlint-disable-next-line eslint/class-methods-use-this, typescript/promise-function-async
      loadAsync(url: string): Promise<string> {
        calls.push(url);
        return delay(`read:${url}`);
      }
    }
    const host = mountModel(asset(ReadFile, './models/a.bin'));
    await waitForText(host, 'read:./models/a.bin');
    expect(calls).toEqual(['./models/a.bin']);
  });

  it('joins the path set with setPath before it checks the URL', async () => {
    const Files = createFileLoaderClass();
    const host = mountModel(
      asset(Files, 'a.bin', (loader) => {
        loader.setPath('http://localhost/assets/');
      }),
    );
    await waitForText(host, 'loaded:a.bin');
    expect(calls).toEqual(['a.bin']);
  });

  it('rejects when setPath gives a relative base, without calling loadAsync', async () => {
    const Files = createFileLoaderClass();
    const host = mountModel(
      asset(Files, 'a.bin', (loader) => {
        loader.setPath('/assets/');
      }),
    );
    await waitForText(host, '<i>error</i>');
    expect(calls).toEqual([]);
  });

  it("resolves the URL through the loader's manager", async () => {
    const Files = createFileLoaderClass();
    const manager = new LoadingManager();
    manager.setURLModifier((url) => `http://localhost${url}`);
    const host = mountModel(
      asset(Files, '/a.bin', (loader) => {
        loader.manager = manager;
      }),
    );
    await waitForText(host, 'loaded:/a.bin');
    expect(calls).toEqual(['/a.bin']);
  });

  it('loads a TextureLoader with a valid URL', async () => {
    class Textures extends TextureLoader {
      // oxlint-disable-next-line eslint/class-methods-use-this, typescript/promise-function-async, typescript/no-explicit-any
      override loadAsync(url: string): Promise<any> {
        calls.push(url);
        return delay(`texture:${url}`);
      }
    }
    const host = mountModel(asset(Textures, 'http://localhost/a.png'));
    await waitForText(host, 'texture:http://localhost/a.png');
    expect(calls).toEqual(['http://localhost/a.png']);
  });

  it('keeps the URL as given as the cache key', async () => {
    const Files = createFileLoaderClass();
    const extend = (loader: FileLoader<string>): void => {
      loader.setPath('http://localhost/assets/');
    };
    const handle = asset(Files, 'a.bin', extend);

    // A preload and a read of the same handle share one request.
    useLoader.preload(handle);
    const host = mountModel(handle);
    await waitForText(host, 'loaded:a.bin');
    expect(calls).toEqual(['a.bin']);

    // `clear` with the URL as given drops the entry, so the next read loads again.
    useLoader.clear(handle);
    const again = mountModel(handle);
    await waitForText(again, 'loaded:a.bin');
    expect(calls).toEqual(['a.bin', 'a.bin']);
  });

  it('loads a TextureLoader with a relative URL', async () => {
    class Textures extends TextureLoader {
      // oxlint-disable-next-line eslint/class-methods-use-this, typescript/promise-function-async, typescript/no-explicit-any
      override loadAsync(url: string): Promise<any> {
        calls.push(url);
        return delay(`texture:${url}`);
      }
    }
    const host = mountModel(asset(Textures, '/a.png'));
    await waitForText(host, 'texture:/a.png');
    expect(calls).toEqual(['/a.png']);
  });

  it('loads an ImageLoader with a relative URL', async () => {
    class Images extends ImageLoader {
      // oxlint-disable-next-line eslint/class-methods-use-this, typescript/promise-function-async, typescript/no-explicit-any
      override loadAsync(url: string): Promise<any> {
        calls.push(url);
        return delay(`image:${url}`);
      }
    }
    const host = mountModel(asset(Images, '/a.png'));
    await waitForText(host, 'image:/a.png');
    expect(calls).toEqual(['/a.png']);
  });
});

describe('early rejection', () => {
  it('rejects a relative URL on a plain subclass of three Loader, as loader-api documents', async () => {
    class Plain extends Loader<string> {
      // oxlint-disable-next-line eslint/class-methods-use-this, typescript/promise-function-async
      override loadAsync(url: string): Promise<string> {
        calls.push(url);
        return delay(`plain:${url}`);
      }
    }
    const host = mountModel(asset(Plain, './a.bin'));
    await waitForText(host, '<i>error</i>');
    expect(calls).toEqual([]);
  });

  it('rejects a header that Request refuses, and a second load still settles', async () => {
    const url = 'http://localhost/bad-header.bin';
    const extend = (loader: FileLoader<unknown>): void => {
      loader.setRequestHeader({ 'bad header': 'x' });
    };
    const handle = asset(FileLoader, url, extend);
    const first = mountModel(handle);
    await waitForText(first, '<i>error</i>');

    const second = mountModel(handle);
    await waitForText(second, '<i>error</i>');

    // three's `loading` map holds no entry for the URL, so a direct load with the same
    // header still rejects instead of joining a request that never settles.
    const direct = new FileLoader().setRequestHeader({ 'bad header': 'x' });
    await expect(direct.loadAsync(url)).rejects.toThrow(TypeError);
  });
});
