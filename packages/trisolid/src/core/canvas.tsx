import type { JSX } from '@solidjs/web';
import {
  children,
  createMemo,
  createRenderEffect,
  createSignal,
  onCleanup,
  untrack,
  useContext,
} from 'solid-js';
import {
  Camera,
  OrthographicCamera,
  PerspectiveCamera,
  Scene,
  Timer,
  Vector3,
  WebGLRenderer,
} from 'three';
import { connectEvents } from '../events/connect';
import type { ThreeInternals } from './context';
import {
  CanvasTestContext,
  ThreeContext,
  ThreeInternalsContext,
  registerCameraReplacer,
} from './context';
import { createFrameLoop } from './loop';
import { setProp } from './bind-props';
import { syncChildren } from './sync-children';
import type { CanvasProps, Frameloop, Size, ThreeState } from './types';

const WRAPPER_STYLE = 'position: relative; width: 100%; height: 100%; overflow: hidden';
const CANVAS_STYLE = 'display: block; width: 100%; height: 100%';

/** The clamped pixel ratio: a number is used as is, a range clamps the device ratio. */
function getPixelRatio(dpr: CanvasProps['dpr']): number {
  if (typeof dpr === 'number') {
    return dpr;
  }
  const [min, max] = dpr ?? [1, 2];
  const device = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
  return Math.min(Math.max(device, min), max);
}

function createRenderer(
  canvas: HTMLCanvasElement,
  gl: CanvasProps['gl'],
): [renderer: WebGLRenderer, owned: boolean] {
  if (typeof gl === 'function') {
    return [gl(canvas), false];
  }
  return [
    new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', ...gl }),
    true,
  ];
}

/** Builds the default `PerspectiveCamera` from the `camera` options. */
function createDefaultCamera(options: Exclude<CanvasProps['camera'], Camera>): PerspectiveCamera {
  const camera = new PerspectiveCamera(
    options?.fov ?? 75,
    1,
    options?.near ?? 0.1,
    options?.far ?? 1000,
  );
  setProp(camera, 'position', options?.position ?? [0, 0, 5]);
  setProp(camera, 'rotation', options?.rotation);
  setProp(camera, 'zoom', options?.zoom);
  if (options?.lookAt) {
    const target = Array.isArray(options.lookAt) ? new Vector3(...options.lookAt) : options.lookAt;
    camera.lookAt(target);
  }
  camera.updateProjectionMatrix();
  return camera;
}

/** Fits a camera's aspect or frustum to the canvas size. */
function fitCamera(camera: Camera, size: Size): void {
  if (camera instanceof PerspectiveCamera) {
    camera.aspect = size.height > 0 ? size.width / size.height : 1;
    camera.updateProjectionMatrix();
  } else if (camera instanceof OrthographicCamera) {
    camera.left = size.width / -2;
    camera.right = size.width / 2;
    camera.top = size.height / 2;
    camera.bottom = size.height / -2;
    camera.updateProjectionMatrix();
  }
}

function getWrapperStyle(style: CanvasProps['style']): JSX.CSSProperties | string {
  if (typeof style === 'string') {
    return `${WRAPPER_STYLE}; ${style}`;
  }
  return {
    position: 'relative',
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    ...style,
  };
}

/**
 * Resolves the canvas children inside the context providers, so `children()` creates them
 * under the canvas, and syncs them into the scene. Renders no DOM.
 */
function SceneRoot(props: { scene: Scene; children?: JSX.Element }): JSX.Element {
  const resolved = children(() => props.children);
  // The scene is fixed for the life of the canvas, so reading it once is the intent.
  // oxlint-disable-next-line solid/reactivity
  syncChildren(props.scene, resolved);
  return null;
}

/** The only trisolid component that renders DOM: a `<div>` holding the `<canvas>`. */
// oxlint-disable-next-line import/prefer-default-export
export function Canvas(props: CanvasProps): JSX.Element {
  const testHooks = useContext(CanvasTestContext);

  // Creation options are read once, untracked: changing them later has no effect.
  const options = untrack(() => ({
    gl: props.gl,
    scene: props.scene,
    camera: props.camera,
    onCreated: props.onCreated,
  }));

  // Renderer, scene, default camera and timer.
  const canvas = document.createElement('canvas');
  canvas.setAttribute('style', CANVAS_STYLE);
  const [renderer, ownsRenderer] = createRenderer(canvas, options.gl);
  const scene = options.scene ?? new Scene();
  const defaultCamera =
    options.camera instanceof Camera ? options.camera : createDefaultCamera(options.camera);
  const timer = new Timer();
  if (!testHooks && typeof document !== 'undefined') {
    timer.connect(document);
  }

  // Reactive fields of the state.
  const [camera, setCamera] = createSignal<Camera>(defaultCamera, { ownedWrite: true });
  const [ownWidth, setWidth] = createSignal(0, { ownedWrite: true });
  const [ownHeight, setHeight] = createSignal(0, { ownedWrite: true });
  const ownSize: Size = {
    get width(): number {
      return ownWidth();
    },
    get height(): number {
      return ownHeight();
    },
  };
  const size: Size = testHooks ? testHooks.size : ownSize;
  function setOwnSize(nextWidth: number, nextHeight: number): void {
    setWidth(nextWidth);
    setHeight(nextHeight);
  }
  const dpr = createMemo(() => getPixelRatio(props.dpr));
  const frameloop = createMemo<Frameloop>(() => props.frameloop ?? 'always');

  const loop = createFrameLoop({
    timer,
    render() {
      renderer.render(scene, camera());
    },
    manual: testHooks !== null,
  });

  const state: ThreeState = {
    canvas,
    renderer,
    scene,
    timer,
    get camera(): Camera {
      return camera();
    },
    get size(): Size {
      return size;
    },
    get dpr(): number {
      return dpr();
    },
    get frameloop(): Frameloop {
      return frameloop();
    },
    invalidate(frames) {
      loop.invalidate(frames);
    },
    advance(timestamp) {
      loop.advance(timestamp);
    },
  };

  loop.connect(state);

  // Cameras made default stack up. Restoring one removes it from wherever it sits in the stack.
  const cameraStack: { camera: Camera }[] = [];
  const internals: ThreeInternals = {
    setDefaultCamera(next) {
      // The entry keeps its slot when `replaceDefaultCamera` swaps the camera it holds.
      const entry = { camera: next };
      cameraStack.push(entry);
      setCamera(next);
      loop.invalidate();
      function restore(): void {
        const index = cameraStack.lastIndexOf(entry);
        if (index === -1) {
          return;
        }
        cameraStack.splice(index, 1);
        setCamera(cameraStack.at(-1)?.camera ?? defaultCamera);
        loop.invalidate();
      }
      registerCameraReplacer(restore, (replacement) => {
        if (!cameraStack.includes(entry)) {
          return;
        }
        entry.camera = replacement;
        // Only the top of the stack is the canvas camera.
        if (cameraStack.at(-1) === entry) {
          setCamera(replacement);
        }
        loop.invalidate();
      });
      return restore;
    },
  };

  // The loop follows the frameloop prop.
  createRenderEffect(frameloop, (mode) => {
    loop.setFrameloop(mode);
  });

  // The renderer follows the size and pixel ratio. The canvas CSS keeps it at 100%.
  createRenderEffect(
    () => [size.width, size.height, dpr()] as const,
    ([width, height, ratio]) => {
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      loop.invalidate();
    },
  );

  // The current camera's aspect or frustum follows the size.
  createRenderEffect(
    () => [camera(), size.width, size.height] as const,
    ([current, width, height]) => {
      fitCamera(current, { width, height });
      loop.invalidate();
    },
  );

  createRenderEffect(
    () => props.shadows ?? false,
    (enabled) => {
      renderer.shadowMap.enabled = enabled;
      loop.invalidate();
    },
  );

  // Without test hooks the size comes from a `ResizeObserver` on the wrapper.
  let wrapper: HTMLDivElement | undefined;
  let observer: ResizeObserver | undefined;
  function observeWrapper(element: HTMLDivElement): void {
    wrapper = element;
    if (testHooks || typeof ResizeObserver === 'undefined') {
      return;
    }
    observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setOwnSize(entry.contentRect.width, entry.contentRect.height);
      }
    });
    observer.observe(element);
  }

  const disconnectEvents = connectEvents(state, props);

  // Unmount stops the loop and disposes only what the canvas created.
  onCleanup(() => {
    observer?.disconnect();
    disconnectEvents();
    loop.dispose();
    timer.dispose();
    if (ownsRenderer) {
      renderer.dispose();
    }
    wrapper = undefined;
  });

  const view = (
    <div ref={observeWrapper} class={props.class} style={getWrapperStyle(props.style)}>
      {canvas}
      <ThreeContext value={state}>
        <ThreeInternalsContext value={internals}>
          <SceneRoot scene={scene}>{props.children}</SceneRoot>
        </ThreeInternalsContext>
      </ThreeContext>
    </div>
  );

  // A wrapper already in the document has a box to read now. Otherwise the observer reports
  // the first size once the wrapper is inserted.
  if (wrapper?.isConnected && !testHooks) {
    const rect = wrapper.getBoundingClientRect();
    setOwnSize(rect.width, rect.height);
  }

  testHooks?.onReady((delta) => {
    loop.step(delta);
  });
  options.onCreated?.(state);
  return view;
}
