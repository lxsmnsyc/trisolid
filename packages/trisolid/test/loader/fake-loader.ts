import { flush } from 'solid-js';

export interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
}

export function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

export interface Request {
  url: string;
  loader: FakeLoader;
  deferred: Deferred<string>;
}

/** Every request of every `FakeLoader` instance, in call order. */
export const requests: Request[] = [];
export const instances: FakeLoader[] = [];

/** A loader that resolves to `loaded:<url>` once the test settles the request. */
export class FakeLoader {
  tag = '';

  constructor() {
    instances.push(this);
  }

  // The test settles the promise, so this cannot be `async`.
  // oxlint-disable-next-line typescript/promise-function-async
  loadAsync(url: string): Promise<string> {
    const deferred = createDeferred<string>();
    requests.push({ url, loader: this, deferred });
    return deferred.promise;
  }
}

/** A fresh class per test, because the cache is keyed by class. */
export function createFakeLoaderClass(): typeof FakeLoader {
  return class extends FakeLoader {};
}

export function resetFakes(): void {
  requests.length = 0;
  instances.length = 0;
}

export function findRequests(url: string): Request[] {
  const found: Request[] = [];
  for (const request of requests) {
    if (request.url === url) {
      found.push(request);
    }
  }
  return found;
}

/** Waits for pending promises and the flush they schedule. */
export async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await Promise.resolve();
  }
  flush();
}
