/* oxlint-disable typescript/no-unsafe-type-assertion -- The tests resolve with a bare `Texture`, which has no image. */
import { flush } from 'solid-js';
import { TextureLoader } from 'three';
import type { Texture } from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { vi } from 'vitest';

export interface Pending<L, T> {
  url: string;
  loader: L;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
}

/** Every `loadAsync` call of the mocked loaders, in call order. */
export const gltfRequests: Pending<GLTFLoader, GLTF>[] = [];
export const textureRequests: Pending<TextureLoader, Texture>[] = [];

/**
 * Replaces `loadAsync` on `GLTFLoader` and `TextureLoader` with a promise the test settles.
 * Call it once in `beforeAll`. The `extend` of an extra binds the method when a loader is
 * made, so the replacement must stay in place for the whole file.
 */
export function mockLoaders(): void {
  // The test settles the promise, so these cannot be `async`.
  /* oxlint-disable typescript/promise-function-async */
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(function mockGLTF(
    this: GLTFLoader,
    url: string,
  ) {
    return new Promise<GLTF>((resolve, reject) => {
      gltfRequests.push({ url, loader: this, resolve, reject });
    });
  });
  vi.spyOn(TextureLoader.prototype, 'loadAsync').mockImplementation(function mockTexture(
    this: TextureLoader,
    url: string,
  ) {
    return new Promise<Texture<HTMLImageElement>>((resolve, reject) => {
      // The tests resolve with a bare `Texture`, which has no image.
      textureRequests.push({
        url,
        loader: this,
        resolve: (texture) => {
          resolve(texture as Texture<HTMLImageElement>);
        },
        reject,
      });
    });
  });
  /* oxlint-enable typescript/promise-function-async */
}

export function findGLTFRequests(url: string): Pending<GLTFLoader, GLTF>[] {
  const found: Pending<GLTFLoader, GLTF>[] = [];
  for (const request of gltfRequests) {
    if (request.url === url) {
      found.push(request);
    }
  }
  return found;
}

export function findTextureRequests(url: string): Pending<TextureLoader, Texture>[] {
  const found: Pending<TextureLoader, Texture>[] = [];
  for (const request of textureRequests) {
    if (request.url === url) {
      found.push(request);
    }
  }
  return found;
}

let counter = 0;

/**
 * A URL no earlier test used, because the loader cache outlives a test. It is absolute,
 * since `useLoader` rejects a relative URL that `Request` cannot parse.
 */
export function createUrl(name: string): string {
  counter += 1;
  return `https://assets.test/${counter}/${name}`;
}

/** Waits for pending promises and the flush they schedule. */
export async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await Promise.resolve();
  }
  flush();
}
