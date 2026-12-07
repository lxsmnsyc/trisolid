import { PerspectiveCamera, Scene, Vector2 } from 'three';
import { describe, expect, it } from 'vitest';
import { createFakeRenderer } from './fake-renderer';

describe('createFakeRenderer', () => {
  it('uses the given canvas as domElement, or creates one', () => {
    const canvas = document.createElement('canvas');
    expect(createFakeRenderer(canvas).domElement).toBe(canvas);
    expect(createFakeRenderer().domElement).toBeInstanceOf(HTMLCanvasElement);
  });

  it('counts and records render calls', () => {
    const renderer = createFakeRenderer();
    const scene = new Scene();
    const camera = new PerspectiveCamera();
    expect(renderer.renderCount).toBe(0);

    renderer.render(scene, camera);
    renderer.render(scene, camera);

    expect(renderer.renderCount).toBe(2);
    expect(renderer.renderCalls).toEqual([
      { scene, camera },
      { scene, camera },
    ]);
  });

  it('records setSize calls and reports the last size', () => {
    const renderer = createFakeRenderer();

    renderer.setSize(800, 600);
    renderer.setSize(400, 300, false);

    expect(renderer.setSizeCalls).toEqual([
      [800, 600, undefined],
      [400, 300, false],
    ]);
    expect(renderer.getSize(new Vector2()).toArray()).toEqual([400, 300]);
  });

  it('records setPixelRatio calls and reports the last ratio', () => {
    const renderer = createFakeRenderer();
    expect(renderer.getPixelRatio()).toBe(1);

    renderer.setPixelRatio(2);
    renderer.setPixelRatio(1.5);

    expect(renderer.setPixelRatioCalls).toEqual([2, 1.5]);
    expect(renderer.getPixelRatio()).toBe(1.5);
  });

  it('marks itself disposed after dispose', () => {
    const renderer = createFakeRenderer();
    expect(renderer.disposed).toBe(false);

    renderer.dispose();

    expect(renderer.disposed).toBe(true);
  });
});
