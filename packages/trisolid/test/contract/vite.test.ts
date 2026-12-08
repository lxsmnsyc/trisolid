// @vitest-environment node
/* oxlint-disable typescript/no-unsafe-type-assertion, no-new-func, typescript/no-unsafe-call, typescript/no-implied-eval */
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { createServer as createNetServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build, createServer } from 'vite';
import type { Plugin, ResolvedConfig } from 'vite';
import { describe, expect, it } from 'vitest';
import trisolid from '../../src/vite';
import type { TrisolidViteOptions } from '../../src/vite';

const FIXTURE = resolve(import.meta.dirname, '../vite/fixture');

interface LoadContext {
  error(message: string): never;
}

/** Runs the plugin's `load` hook on an id, as Vite would for the given command. */
function load(options: TrisolidViteOptions | undefined, id: string, command = 'build'): unknown {
  const plugin: Plugin = trisolid(options);
  const context: LoadContext = {
    error(message) {
      throw new Error(message);
    },
  };

  const config = { command } as ResolvedConfig;
  const configResolved = plugin.configResolved;
  if (typeof configResolved === 'function') {
    // oxlint-disable-next-line typescript/no-floating-promises
    configResolved.call(context as never, config);
  }
  const hook = plugin.load;
  const handler = typeof hook === 'function' ? hook : hook?.handler;
  return handler?.call(context as never, id, {} as never);
}

async function getFreePort(): Promise<number> {
  const probe = createNetServer();
  await new Promise<void>((done) => {
    probe.listen(0, '127.0.0.1', done);
  });
  const address = probe.address();
  await new Promise<void>((done) => {
    probe.close(() => {
      done();
    });
  });
  return typeof address === 'object' && address ? address.port : 0;
}

async function waitFor(check: () => boolean): Promise<void> {
  const deadline = Date.now() + 5000;
  while (!check()) {
    if (Date.now() > deadline) {
      throw new Error('waitFor timed out');
    }
    await new Promise<void>((done) => {
      setTimeout(done, 20);
    });
  }
}

describe('trisolid/vite, transform', () => {
  const table: [string, string, string][] = [
    ['.glb', 'GLTFLoader', 'three/addons/loaders/GLTFLoader.js'],
    ['.gltf', 'GLTFLoader', 'three/addons/loaders/GLTFLoader.js'],
    ['.png', 'TextureLoader', 'three'],
    ['.jpg', 'TextureLoader', 'three'],
    ['.jpeg', 'TextureLoader', 'three'],
    ['.webp', 'TextureLoader', 'three'],
    ['.hdr', 'HDRLoader', 'three/addons/loaders/HDRLoader.js'],
    ['.exr', 'EXRLoader', 'three/addons/loaders/EXRLoader.js'],
    ['.obj', 'OBJLoader', 'three/addons/loaders/OBJLoader.js'],
    ['.fbx', 'FBXLoader', 'three/addons/loaders/FBXLoader.js'],
  ];

  for (const [ext, name, from] of table) {
    it(`${ext} compiles to asset(${name}, url)`, () => {
      const code = load(undefined, `/src/model${ext}?three`);
      expect(code).toBe(
        [
          "import { asset } from 'trisolid';",
          `import { ${name} as Loader } from "${from}";`,
          `import url from "./model${ext}?url";`,
          'const handle = asset(Loader, url);',
          'export default handle;',
        ].join('\n'),
      );
    });
  }

  it('matches the extension case-insensitively', () => {
    expect(load(undefined, '/src/Model.GLB?three')).toContain('GLTFLoader');
  });

  it('leaves ids without the query alone', () => {
    expect(load(undefined, '/src/model.glb')).toBeNull();
    expect(load(undefined, '/src/model.glb?url')).toBeNull();
    expect(load(undefined, '/src/model.glb?raw&other')).toBeNull();
  });

  it('finds the query among other params', () => {
    expect(load(undefined, '/src/model.glb?v=2&three')).toContain('GLTFLoader');
  });

  it('carries other query params over to the url import', () => {
    const code = load(undefined, '/src/models/robot.glb?v=2&three');
    expect(code).toContain('import url from "./robot.glb?v=2&url";');
    expect(code).not.toContain('three=');
  });

  it('adds a custom loader entry', () => {
    const options: TrisolidViteOptions = {
      loaders: { '.ktx2': { from: 'three/addons/loaders/KTX2Loader.js', name: 'KTX2Loader' } },
    };
    const code = load(options, '/src/tex.ktx2?three');
    expect(code).toContain(
      'import { KTX2Loader as Loader } from "three/addons/loaders/KTX2Loader.js";',
    );
  });

  it('lets a custom entry replace a default extension', () => {
    const options: TrisolidViteOptions = {
      loaders: { '.png': { from: './my-loader', name: 'MyLoader' } },
    };
    const code = load(options, '/src/a.png?three');
    expect(code).toContain('import { MyLoader as Loader } from "./my-loader";');
    expect(code).not.toContain('TextureLoader');
  });

  it('renames the query', () => {
    const options: TrisolidViteOptions = { query: 'asset' };
    expect(load(options, '/src/model.glb?asset')).toContain('GLTFLoader');
    expect(load(options, '/src/model.glb?three')).toBeNull();
  });

  it('fails on an extension with no loader', () => {
    expect(() => load(undefined, '/src/model.xyz?three')).toThrow(
      'trisolid/vite: no loader for .xyz',
    );
  });

  it('adds HMR cache clearing in dev only', () => {
    const dev = load(undefined, '/src/model.glb?three', 'serve');
    expect(dev).toContain("import { asset, useLoader } from 'trisolid';");
    expect(dev).toContain('import.meta.hot.dispose(() => useLoader.clear(handle));');
    expect(dev).toContain('import.meta.hot.accept(() => import.meta.hot.invalidate());');
    expect(load(undefined, '/src/model.glb?three', 'build')).not.toContain('import.meta.hot');
  });
});

describe('trisolid/vite, in Vite', () => {
  it('builds a fixture and emits hashed asset URLs', async () => {
    const outDir = await mkdtemp(join(tmpdir(), 'trisolid-vite-'));
    try {
      const result = await build({
        root: FIXTURE,
        logLevel: 'silent',
        configFile: false,
        plugins: [trisolid()],
        build: {
          outDir,
          emptyOutDir: true,
          minify: false,
          // Small files would otherwise become data URLs.
          assetsInlineLimit: 0,
          rolldownOptions: {
            input: join(FIXTURE, 'main.ts'),
            external: ['trisolid', /^three(\/.*)?$/],
          },
        },
      });
      const outputs = Array.isArray(result) ? result : [result];
      let code = '';
      for (const output of outputs) {
        if (!('output' in output)) {
          continue;
        }
        for (const item of output.output) {
          if (item.type === 'chunk') {
            code += item.code;
          }
        }
      }

      // The URL is a hashed file Vite emitted.
      const assets = await readdir(join(outDir, 'assets'));
      const robot = assets.find((name) => /^robot-[\w-]+\.glb$/.test(name));
      const floor = assets.find((name) => /^floor-[\w-]+\.png$/.test(name));
      expect(robot).toBeDefined();
      expect(floor).toBeDefined();
      expect(code).toContain(`assets/${robot}`);
      expect(code).toContain(`assets/${floor}`);
      expect(code).toContain('GLTFLoader');
      expect(code).toContain('TextureLoader');
      expect(code).toContain(`asset(GLTFLoader, "/assets/${robot}")`);
      expect(code).toContain(`asset(TextureLoader, "/assets/${floor}")`);
    } finally {
      await rm(outDir, { recursive: true, force: true });
    }
  });

  it('fails the build on an extension with no loader', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'trisolid-vite-'));
    try {
      const entry = join(dir, 'main.ts');
      await writeFile(entry, "import a from './model.xyz?three';\nconsole.log(a);\n");
      await writeFile(join(dir, 'model.xyz'), 'data');
      await expect(
        build({
          root: dir,
          logLevel: 'silent',
          configFile: false,
          plugins: [trisolid()],
          build: {
            write: false,
            rolldownOptions: { input: entry, external: ['trisolid', /^three(\/.*)?$/] },
          },
        }),
      ).rejects.toThrow('trisolid/vite: no loader for .xyz');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  describe('dev server HMR', { timeout: 30_000 }, () => {
    interface Payload {
      type: string;
      updates?: { path: string; acceptedPath: string }[];
    }

    /** Starts a real dev server and a WebSocket client, then changes the asset file. */
    async function changeAsset(importer: string): Promise<Payload[]> {
      const port = await getFreePort();
      const server = await createServer({
        root: FIXTURE,
        logLevel: 'silent',
        configFile: false,
        plugins: [trisolid()],
        resolve: { alias: { trisolid: join(FIXTURE, 'trisolid-stub.ts') } },
        server: { middlewareMode: true, hmr: { port, host: '127.0.0.1' } },
        optimizeDeps: { noDiscovery: true },
      });
      const file = join(FIXTURE, 'robot.glb');
      const payloads: Payload[] = [];
      const socket = new WebSocket(`ws://127.0.0.1:${port}`, 'vite-hmr');
      // Listen from the start, because the server greets the client as soon as it connects.
      socket.addEventListener('message', (event) => {
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion
        payloads.push(JSON.parse(String(event.data)) as Payload);
      });
      try {
        // The importer and the asset module are in the module graph, as after a page load.
        await server.transformRequest(`/${importer}`);
        const asset = await server.transformRequest(`${file}?three`);
        expect(asset?.code).toContain('import.meta.hot.accept(');

        await waitFor(() => payloads.some((payload) => payload.type === 'connected'));

        // A change to the asset reaches the `?three` module first.
        server.watcher.emit('change', file);
        await waitFor(() => payloads.some((payload) => payload.type === 'update'));
        const first = payloads.find((payload) => payload.type === 'update');
        const accepted = first?.updates?.[0]?.acceptedPath;
        expect(accepted).toContain('robot.glb?three');

        // Run the served HMR block with a stand-in client. Its accept callback runs on the update,
        // as the real client does, and `invalidate()` sends the message the real client sends.
        const callbacks: (() => void)[] = [];
        const hot = {
          dispose: () => {},
          accept: (callback?: () => void) => {
            if (callback) {
              callbacks.push(callback);
            }
          },
          invalidate: () => {
            socket.send(
              JSON.stringify({
                type: 'custom',
                event: 'vite:invalidate',
                data: { path: accepted, firstInvalidatedBy: accepted },
              }),
            );
          },
        };
        const block = asset?.code.slice(asset.code.indexOf('if (import.meta.hot)')) ?? '';
        new Function('handle', 'useLoader', 'hot', block.replaceAll('import.meta.hot', 'hot'))(
          {},
          { clear: () => {} },
          hot,
        );
        for (const callback of callbacks) {
          callback();
        }
        await waitFor(() => payloads.filter((payload) => payload.type !== 'connected').length > 1);
        return payloads;
      } finally {
        socket.close();
        await server.close();
      }
    }

    it('propagates the update to an importer with an HMR boundary', async () => {
      const payloads = await changeAsset('app.ts');
      const second = payloads.filter((payload) => payload.type === 'update')[1];
      expect(second.updates?.[0]?.path).toContain('app.ts');
    });

    it('reloads the page when no importer accepts the update', async () => {
      const payloads = await changeAsset('main.ts');
      expect(payloads.map((payload) => payload.type)).toContain('full-reload');
    });
  });
});
