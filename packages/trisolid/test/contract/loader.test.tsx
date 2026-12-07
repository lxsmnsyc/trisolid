import { describe, it } from 'vitest';

describe('loader contract', () => {
  it.todo('shows the Loading fallback, then the content when the load resolves');
  it.todo('loads a list of URLs into a list of results');
  it.todo('shares one request and one result between two reads of the same URL');
  it.todo('shares the cache entry between an asset handle and the loader-and-URL form');
  it.todo('loads the new asset when the URL accessor changes');
  it.todo('starts the request on preload, before any component mounts');
  it.todo('loads again after clear drops the cache entry');
  it.todo('accepts asset handles in preload and clear');
  it.todo('calls extend on the loader before loading');
  it.todo('shares one loader instance per Loader class and extend function');
  it.todo('sends a failed load to the nearest Errored and does not cache it');
  it.todo('works outside a Canvas');
});
