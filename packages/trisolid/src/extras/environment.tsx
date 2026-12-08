import type { JSX } from '@solidjs/web';
import { createMemo, createRenderEffect, onCleanup } from 'solid-js';
import type { Scene, Texture } from 'three';
import { CubeTextureLoader, EquirectangularReflectionMapping, UVMapping } from 'three';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { useThree } from '../core/use-three';
import { asset } from '../loader/asset';
import type { Asset } from '../loader/use-loader';
import { useLoader } from '../loader/use-loader';

export interface EnvironmentProps {
  /** An `.hdr`, an `.exr`, six cube face image URLs, or an `Asset` of an `.hdr` or `.exr` file. */
  files: string | Asset<Texture> | readonly [string, string, string, string, string, string];
  background?: boolean;
  blur?: number;
  intensity?: number;
}

// `useLoader` keys a request by one URL, so the six cube faces travel as one joined key.
const FACE_SEPARATOR = '\n';

/** Loads six faces into one `CubeTexture`. Not a three `Loader`, so the URL check skips it. */
class CubeFacesLoader {
  private readonly loader = new CubeTextureLoader();

  // The promise comes from `load`, so this cannot be `async`.
  // oxlint-disable-next-line typescript/promise-function-async
  loadAsync(key: string): Promise<Texture> {
    return new Promise((resolve, reject) => {
      this.loader.load(key.split(FACE_SEPARATOR), resolve, undefined, reject);
    });
  }
}

/** Picks the loader from the file name. A query or hash after the extension is ignored. */
function createFileAsset(url: string): Asset<Texture> {
  const path = url.split(/[?#]/, 1)[0].toLowerCase();
  return path.endsWith('.exr') ? asset(EXRLoader, url) : asset(HDRLoader, url);
}

function createFilesAsset(files: EnvironmentProps['files']): Asset<Texture> {
  if (typeof files === 'string') {
    return createFileAsset(files);
  }
  if ('url' in files) {
    return files;
  }
  return asset(CubeFacesLoader, files.join(FACE_SEPARATOR));
}

/**
 * Marks a flat texture as an equirectangular environment. The renderer then converts it to a
 * PMREM target once, when it first draws the scene, and frees the target when the texture is
 * disposed. A mapping the caller already chose is kept, and a cube texture needs none.
 */
function prepareEnvironmentTexture(texture: Texture): Texture {
  if (texture.mapping === UVMapping) {
    texture.mapping = EquirectangularReflectionMapping;
  }
  return texture;
}

// How many `Environment` components hold each texture, across scenes.
const users = new WeakMap<Texture, number>();

function acquireTexture(texture: Texture): void {
  users.set(texture, (users.get(texture) ?? 0) + 1);
}

/** Drops one hold. The last one clears the loader cache entry and disposes the texture. */
function releaseTexture(texture: Texture, source: Asset<Texture>): void {
  const count = (users.get(texture) ?? 1) - 1;
  if (count > 0) {
    users.set(texture, count);
    return;
  }
  users.delete(texture);

  // `dispose` fires the event that makes three free the PMREM or cube target.
  useLoader.clear(source);
  texture.dispose();
}

interface SceneValues {
  environment: Texture | null;
  background: Scene['background'];
  backgroundBlurriness: number;
  backgroundIntensity: number;
  environmentIntensity: number;
}

/** What one `Environment` wants on its scene. `undefined` means the prop is not set. */
interface Entry {
  texture?: Texture;
  background?: Texture;
  blur?: number;
  intensity?: number;
}

interface SceneStack {
  base: SceneValues;
  entries: Entry[];
}

const stacks = new WeakMap<Scene, SceneStack>();

function pushEntry(scene: Scene, entry: Entry): SceneStack {
  let stack = stacks.get(scene);
  if (!stack) {
    // The values before the first entry come back when the last one leaves.
    stack = {
      base: {
        environment: scene.environment,
        background: scene.background,
        backgroundBlurriness: scene.backgroundBlurriness,
        backgroundIntensity: scene.backgroundIntensity,
        environmentIntensity: scene.environmentIntensity,
      },
      entries: [],
    };
    stacks.set(scene, stack);
  }
  stack.entries.push(entry);
  return stack;
}

/** Writes every field of the top entry, or the base values when no entry is left. */
function applyStack(scene: Scene, stack: SceneStack): void {
  const { base } = stack;
  const top = stack.entries.at(-1);
  scene.environment = top?.texture ?? base.environment;
  scene.background = top?.background ?? base.background;
  scene.backgroundBlurriness = top?.blur ?? base.backgroundBlurriness;
  scene.environmentIntensity = top?.intensity ?? base.environmentIntensity;
  scene.backgroundIntensity = top?.intensity ?? base.backgroundIntensity;
}

/**
 * Sets `scene.environment`, and `scene.background` when `background` is set. Renders nothing.
 * Several on one scene form a stack: the last mounted wins, and unmounting one applies the next
 * one down, or the values from before the first.
 */
// oxlint-disable-next-line import/prefer-default-export
export function Environment(props: EnvironmentProps): JSX.Element {
  const three = useThree();
  const { scene } = three;

  // Loading goes through `useLoader`, so the nearest `<Loading>` waits for it.
  const source = createMemo(() => createFilesAsset(props.files));
  const loaded = useLoader(source);

  const entry: Entry = {};
  const stack = pushEntry(scene, entry);
  function isTop(): boolean {
    return stack.entries.at(-1) === entry;
  }

  // The texture and the asset that made it are read together, so a swap pairs them.
  let held: { texture: Texture; source: Asset<Texture> } | undefined;
  createRenderEffect(
    () => ({ texture: prepareEnvironmentTexture(loaded()), source: source() }),
    (next) => {
      const previous = held;
      held = next;
      acquireTexture(next.texture);
      entry.texture = next.texture;
      if (isTop()) {
        scene.environment = next.texture;
        three.invalidate();
      }

      // The scene holds the new texture before the old one is disposed.
      if (previous) {
        releaseTexture(previous.texture, previous.source);
      }
    },
  );

  // Each prop has its own effect, so a change to `blur` touches nothing else.
  createRenderEffect(
    () => (props.background ? prepareEnvironmentTexture(loaded()) : undefined),
    (value) => {
      entry.background = value;
      if (isTop()) {
        scene.background = value ?? stack.base.background;
        three.invalidate();
      }
    },
  );
  createRenderEffect(
    () => props.blur,
    (value) => {
      entry.blur = value;
      // A prop set to `undefined` leaves the last value on the scene.
      if (value !== undefined && isTop()) {
        scene.backgroundBlurriness = value;
        three.invalidate();
      }
    },
  );
  createRenderEffect(
    () => props.intensity,
    (value) => {
      entry.intensity = value;
      if (value !== undefined && isTop()) {
        scene.environmentIntensity = value;
        scene.backgroundIntensity = value;
        three.invalidate();
      }
    },
  );

  onCleanup(() => {
    // Leave the stack first, so the scene shows the next entry before the texture is disposed.
    const index = stack.entries.indexOf(entry);
    stack.entries.splice(index, 1);
    applyStack(scene, stack);
    if (stack.entries.length === 0) {
      stacks.delete(scene);
    }
    three.invalidate();
    if (held) {
      releaseTexture(held.texture, held.source);
      held = undefined;
    }
  });

  return undefined;
}
