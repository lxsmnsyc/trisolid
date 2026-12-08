import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, renderCanvas } from 'trisolid/testing';
import { Scene } from '../src/Scene';

afterEach(() => {
  cleanup();
});

// The load fails through the real jsdom fetch: jsdom's `Request` cannot parse the relative
// `/triangle.gltf`. trisolid rejects that URL before three's `FileLoader` marks it as in
// flight, so a second load of the same URL in this file fails too, instead of never settling.
it('shows the red fallback when the model fails to load', async () => {
  const view = renderCanvas(() => <Scene animate />);
  await vi.waitFor(() => {
    expect(view.scene.getObjectByName('error-fallback')).toBeDefined();
  });
  expect(view.scene.getObjectByName('fallback')).toBeUndefined();
});

it('shows the red fallback again on a second load of the same model', async () => {
  const view = renderCanvas(() => <Scene animate />);
  await vi.waitFor(() => {
    expect(view.scene.getObjectByName('error-fallback')).toBeDefined();
  });
  expect(view.scene.getObjectByName('fallback')).toBeUndefined();
});
