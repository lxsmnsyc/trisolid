import type { JSX } from '@solidjs/web';
import { Errored, Loading, Show, createEffect, createSignal, onSettled } from 'solid-js';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import {
  type Asset,
  BoxGeometry,
  Canvas,
  DirectionalLight,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Primitive,
  asset,
  useLoader,
} from 'trisolid';
import block from '../../../assets/solid-block.glb?three';
import { RoomLight, configureRenderer } from '../../hero/stage';
import { CheckIcon, CircleAlertIcon, LoaderIcon, ResetIcon } from '../../Icons';
import CodeLines from '../CodeLines';
import readToken from '../read-token';
import code from 'virtual:code/assets';

type Status = 'loading' | 'ready' | 'failed';

/**
 * The file loads in a few milliseconds from the dev server and the site's cache, which is
 * too fast to see the `Loading` fallback. The handle waits this long before it asks for the file.
 */
const LOAD_DELAY = 900;
const ENV_INTENSITY = 0.55;

function slowDown(loader: { loadAsync: (url: string) => Promise<GLTF> }): void {
  const load = loader.loadAsync.bind(loader);
  loader.loadAsync = async (url) => {
    await new Promise((resolve) => {
      setTimeout(resolve, LOAD_DELAY);
    });
    return load(url);
  };
}

/** The imported handle, and one that points at a file that does not exist. */
const handles = {
  good: asset(block.Loader, block.url, slowDown),
  broken: asset(block.Loader, `${block.url}.missing`, slowDown),
};

/** The model, read through the handle. It renders once the file has loaded. */
function Model(props: { handle: Asset<GLTF>; onReady: () => void }): JSX.Element {
  const gltf = useLoader(() => props.handle);
  onSettled(() => {
    props.onReady();
  });
  return <Primitive object={gltf().scene} rotation={[0.35, -0.6, 0]} />;
}

/** A wireframe box that stands in for the model, in the color of its state. */
function Placeholder(props: { color: string; onMount: () => void }): JSX.Element {
  onSettled(() => {
    props.onMount();
  });
  return (
    <Mesh scale={1.8}>
      <BoxGeometry />
      <MeshBasicMaterial color={props.color} wireframe />
    </Mesh>
  );
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function StatusBadge(props: { status: Status }): JSX.Element {
  return (
    <span class="assets-status" data-status={props.status} role="status">
      <Show when={props.status === 'loading'}>
        <LoaderIcon />
        Loading
      </Show>
      <Show when={props.status === 'ready'}>
        <CheckIcon />
        Loaded
      </Show>
      <Show when={props.status === 'failed'}>
        <CircleAlertIcon />
        Errored
      </Show>
    </span>
  );
}

/**
 * The `?three` import, loaded through `Loading` and `Errored`. The switch points the
 * handle at a missing file, and the button loads the file again.
 */
export default function AssetsScene(props: {
  /** False pauses the frame loop, for when the visual is off screen. */
  active: boolean;
}): JSX.Element {
  const [broken, setBroken] = createSignal(false);
  const [attempt, setAttempt] = createSignal(0);
  const [status, setStatus] = createSignal<Status>('loading');
  const [message, setMessage] = createSignal<string>();
  // The file is not requested until the visual is on screen, so the visitor sees the wait.
  const [started, setStarted] = createSignal(false);
  const mutedColor = readToken('--muted', '#888888');
  const dangerColor = readToken('--danger', '#d4552b');
  const handle = (): Asset<GLTF> => (broken() ? handles.broken : handles.good);

  createEffect(
    () => props.active,
    (active) => {
      if (active) {
        setStarted(true);
      }
    },
  );

  function loadAgain(): void {
    // Clearing the cache entry makes the next read download the file again.
    useLoader.clear(handle());
    setAttempt((count) => count + 1);
  }

  return (
    <div class="assets">
      <div class="assets-code">
        <CodeLines
          lines={code.lines}
          label="The ?three import and its Loading and Errored boundaries"
        />
      </div>
      <div class="bv-stage">
        <Canvas
          frameloop={props.active ? 'demand' : 'never'}
          dpr={[1, 2]}
          gl={{ alpha: true, antialias: true }}
          onCreated={configureRenderer}
        >
          <PerspectiveCamera makeDefault fov={32} position={[0, 0, 16]} />
          <RoomLight intensity={ENV_INTENSITY} />
          <DirectionalLight position={[4, 6, 5]} intensity={2.2} />
          <Show when={started() && `${broken()}-${attempt()}`} keyed>
            <Errored
              fallback={(error) => (
                <Placeholder
                  color={dangerColor}
                  onMount={() => {
                    setMessage(getErrorMessage(error()));
                    setStatus('failed');
                  }}
                />
              )}
            >
              <Loading
                fallback={
                  <Placeholder
                    color={mutedColor}
                    onMount={() => {
                      setMessage(undefined);
                      setStatus('loading');
                    }}
                  />
                }
              >
                <Model
                  handle={handle()}
                  onReady={() => {
                    setStatus('ready');
                  }}
                />
              </Loading>
            </Errored>
          </Show>
        </Canvas>
        <StatusBadge status={status()} />
        <Show when={message()}>
          {(text) => (
            <p class="assets-error" role="alert">
              {text()}
            </p>
          )}
        </Show>
      </div>
      <div class="assets-controls">
        <button
          type="button"
          class="bv-switch"
          role="switch"
          aria-checked={broken() ? 'true' : 'false'}
          onClick={() => {
            setBroken((value) => !value);
          }}
        >
          <span class="bv-switch-track" aria-hidden="true">
            <span class="bv-switch-thumb" />
          </span>
          Break the URL
        </button>
        <button type="button" class="button" data-size="sm" onClick={loadAgain}>
          <ResetIcon />
          {status() === 'failed' ? 'Retry' : 'Reload'}
        </button>
      </div>
    </div>
  );
}
