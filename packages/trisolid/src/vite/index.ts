import { basename, extname } from 'node:path';
import type { Plugin } from 'vite';

export interface LoaderEntry {
  /** Module to import the loader class from. */
  from: string;
  /** Export name of the loader class. */
  name: string;
}

export interface TrisolidViteOptions {
  /** Query that marks an import, without the `?`. Default `three`. */
  query?: string;
  /**
   * Extensions to add or replace. Keys include the dot, such as `.ktx2`.
   *
   * A new extension has no type until you declare one, for example in `src/vite-env.d.ts`:
   *
   * ```ts
   * declare module '*.ktx2?three' {
   *   const asset: import('trisolid').Asset<import('three').CompressedTexture>;
   *   export default asset;
   * }
   * ```
   */
  loaders?: Record<string, LoaderEntry>;
}

const DEFAULT_LOADERS: Record<string, LoaderEntry> = {
  '.glb': { from: 'three/addons/loaders/GLTFLoader.js', name: 'GLTFLoader' },
  '.gltf': { from: 'three/addons/loaders/GLTFLoader.js', name: 'GLTFLoader' },
  '.png': { from: 'three', name: 'TextureLoader' },
  '.jpg': { from: 'three', name: 'TextureLoader' },
  '.jpeg': { from: 'three', name: 'TextureLoader' },
  '.webp': { from: 'three', name: 'TextureLoader' },
  '.hdr': { from: 'three/addons/loaders/HDRLoader.js', name: 'HDRLoader' },
  '.exr': { from: 'three/addons/loaders/EXRLoader.js', name: 'EXRLoader' },
  '.obj': { from: 'three/addons/loaders/OBJLoader.js', name: 'OBJLoader' },
  '.fbx': { from: 'three/addons/loaders/FBXLoader.js', name: 'FBXLoader' },
};

/**
 * Compiles `import x from './file.ext?three'` into `export default asset(Loader, url)`.
 * The URL comes from Vite's own `?url` import, so hashing and `base` apply.
 *
 * The import must resolve to a file next to the importer or inside the project. Root-absolute
 * public files (`/robot.glb?three`) are not supported, because they are served as they are and
 * have no module to import a URL from.
 */
export default function trisolid(options: TrisolidViteOptions = {}): Plugin {
  const query = options.query ?? 'three';

  // Extensions match case-insensitively, and a custom entry replaces a default one.
  const loaders = new Map<string, LoaderEntry>();
  for (const [ext, entry] of Object.entries(DEFAULT_LOADERS)) {
    loaders.set(ext, entry);
  }
  for (const [ext, entry] of Object.entries(options.loaders ?? {})) {
    loaders.set(ext.toLowerCase(), entry);
  }

  let serving = false;

  return {
    name: 'trisolid:asset',
    // Runs before Vite's asset plugin, which would otherwise load the file itself.
    enforce: 'pre',
    configResolved(config) {
      serving = config.command === 'serve';
    },
    load(id) {
      // Only ids with the query are ours. Other queries on the same file are not.
      const split = id.indexOf('?');
      if (split === -1) {
        return null;
      }
      const params = new URLSearchParams(id.slice(split + 1));
      if (!params.has(query)) {
        return null;
      }

      // The extension picks the loader.
      const file = id.slice(0, split);
      const ext = extname(file).toLowerCase();
      const entry = loaders.get(ext);
      if (!entry) {
        return this.error(`trisolid/vite: no loader for ${ext}`);
      }

      // The URL is Vite's `?url` import of the same file. It is relative to the asset's folder, and
      // keeps the other query params, such as `?v=2`.
      params.delete(query);
      const rest = params.toString();
      const urlQuery = rest ? `${rest}&url` : 'url';
      const urlImport = `./${basename(file)}?${urlQuery}`;
      const lines = [
        `import { asset${serving ? ', useLoader' : ''} } from 'trisolid';`,
        `import { ${entry.name} as Loader } from ${JSON.stringify(entry.from)};`,
        `import url from ${JSON.stringify(urlImport)};`,
        'const handle = asset(Loader, url);',
        'export default handle;',
      ];

      // In dev, a changed file clears the cache entry and re-runs this module. Then the update
      // goes on to the importers, which re-import the new handle. A plain `accept()` would stop here.
      if (serving) {
        lines.push(
          'if (import.meta.hot) {',
          '  import.meta.hot.dispose(() => useLoader.clear(handle));',
          '  import.meta.hot.accept(() => import.meta.hot.invalidate());',
          '}',
        );
      }
      return lines.join('\n');
    },
  };
}
