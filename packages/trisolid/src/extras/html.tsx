import type { JSX } from '@solidjs/web';
import { Portal } from '@solidjs/web';
import { Show, createRenderEffect, createSignal, onSettled } from 'solid-js';
import type { Camera, Scene } from 'three';
import {
  MathUtils,
  Object3D,
  OrthographicCamera,
  PerspectiveCamera,
  Raycaster,
  Vector3,
} from 'three';
import { bindProps } from '../core/bind-props';
import { useFrame } from '../core/loop';
import type { Object3DProps } from '../core/types';
import { useThree } from '../core/use-three';

export type HtmlProps = Object3DProps<Object3D> & {
  /** Centers the content on the projected point. */
  center?: boolean;
  /**
   * Scales the content as drei does, so values port over. A perspective camera gives
   * `distanceFactor / (2 * tan(fov / 2) * distance)`, an orthographic camera gives
   * `distanceFactor * camera.zoom`.
   */
  distanceFactor?: number;
  /**
   * Hides the content when another object is between the anchor and the camera. The anchor's
   * own ancestors never occlude it, so a label inside a mesh stays visible. The raycast covers
   * the whole scene, and invisible meshes still occlude. The cost is one whole-scene raycast
   * per `occlude` label for each rendered frame.
   */
  occlude?: boolean;
  /**
   * `[near, far]` z-index values. The nearest depth (the camera's `near`) gets the first
   * value, the farthest (`far`) the second, and depths between are interpolated and clamped.
   * Without it no z-index is written.
   */
  zIndexRange?: [number, number];
  class?: string;
  /** Styles of the overlay. `visibility`, `transform` and `z-index` are overwritten each frame. */
  style?: JSX.CSSProperties;
  children?: JSX.Element;
};

/** The props `Html` handles itself, so `bindProps` does not set them on the anchor. */
const OWN_KEYS: ReadonlySet<string> = new Set([
  'center',
  'distanceFactor',
  'occlude',
  'zIndexRange',
  'class',
  'style',
]);

/** A hit closer than the anchor by less than this does not occlude it. */
const OCCLUSION_EPSILON = 1e-3;

/** What the last frame wrote to the overlay, so an unchanged frame writes nothing. */
interface Written {
  hidden: boolean;
  x: number;
  y: number;
  scale: number;
  zIndex: number | undefined;
  center: boolean;
}

/** True when `object` is `anchor` or one of its ancestors. */
function isAncestorOrSelf(object: Object3D, anchor: Object3D): boolean {
  for (let current: Object3D | null = anchor; current; current = current.parent) {
    if (current === object) {
      return true;
    }
  }
  return false;
}

/** The scale `distanceFactor` gives at `distance`, the same as drei's. */
function getDistanceScale(camera: Camera, distanceFactor: number, distance: number): number {
  if (camera instanceof OrthographicCamera) {
    return distanceFactor * camera.zoom;
  }
  if (camera instanceof PerspectiveCamera) {
    const height = 2 * Math.tan(MathUtils.degToRad(camera.fov) / 2) * distance;
    return height > 0 ? distanceFactor / height : 0;
  }
  return distanceFactor;
}

/** The scenes whose world matrices were updated at a given elapsed time. */
const updatedAt = new WeakMap<Scene, number>();

/**
 * Returns an `Object3D` anchor. Its children render into an overlay element next to the
 * canvas, moved each frame to the anchor's screen position.
 */
// oxlint-disable-next-line import/prefer-default-export
export function Html(props: HtmlProps): JSX.Element {
  const state = useThree();
  const anchor = new Object3D();
  bindProps(anchor, props, OWN_KEYS);

  // The canvas wrapper is the overlay's parent. It exists once the canvas is in the document
  // tree, which is after this body runs, so it is read again until it is found.
  const [host, setHost] = createSignal<HTMLElement>();
  function claimHost(): void {
    const parent = state.canvas.parentElement;
    if (parent && parent !== host()) {
      setHost(parent);
    }
  }
  onSettled(claimHost);

  // The options are skipped by `bindProps`, so a change asks for a frame itself.
  createRenderEffect(
    () => [props.center, props.distanceFactor, props.occlude, props.zIndexRange],
    () => {
      state.invalidate();
    },
  );

  let overlay: HTMLDivElement | undefined;
  let written: Written | undefined;
  const raycaster = new Raycaster();
  const anchorPosition = new Vector3();
  const cameraPosition = new Vector3();
  const direction = new Vector3();
  const projected = new Vector3();

  // Whether another object sits between the camera and the anchor.
  function isOccluded(distance: number): boolean {
    // One update per frame for every label of the canvas.
    const elapsed = state.timer.getElapsed();
    if (updatedAt.get(state.scene) !== elapsed) {
      state.scene.updateMatrixWorld();
      updatedAt.set(state.scene, elapsed);
    }
    raycaster.set(cameraPosition, direction.copy(anchorPosition).sub(cameraPosition).normalize());
    raycaster.near = 0;
    raycaster.far = distance;
    for (const hit of raycaster.intersectObjects(state.scene.children, true)) {
      if (hit.distance < distance - OCCLUSION_EPSILON && !isAncestorOrSelf(hit.object, anchor)) {
        return true;
      }
    }
    return false;
  }

  // Project the anchor and write the overlay, but only what changed since the last write.
  useFrame(() => {
    if (!overlay) {
      return;
    }
    const { camera, size } = state;
    camera.updateMatrixWorld();
    anchor.getWorldPosition(anchorPosition);
    camera.getWorldPosition(cameraPosition);
    projected.copy(anchorPosition).project(camera);

    // Behind the camera or outside the depth range, or blocked by another object.
    const distance = anchorPosition.distanceTo(cameraPosition);
    let hidden = projected.z < -1 || projected.z > 1;
    if (!hidden && props.occlude) {
      hidden = isOccluded(distance);
    }

    const x = ((projected.x + 1) / 2) * size.width;
    const y = ((1 - projected.y) / 2) * size.height;
    const { distanceFactor, zIndexRange } = props;
    const scale =
      distanceFactor === undefined ? 1 : getDistanceScale(camera, distanceFactor, distance);
    let zIndex: number | undefined;
    if (zIndexRange) {
      const lens =
        camera instanceof PerspectiveCamera || camera instanceof OrthographicCamera
          ? camera
          : undefined;
      const span = lens ? lens.far - lens.near : 0;
      const depth = lens && span > 0 ? MathUtils.clamp((distance - lens.near) / span, 0, 1) : 0;
      zIndex = Math.round(MathUtils.lerp(zIndexRange[0], zIndexRange[1], depth));
    }
    const center = props.center === true;

    const last = written;
    if (
      last?.hidden === hidden &&
      last.x === x &&
      last.y === y &&
      last.scale === scale &&
      last.zIndex === zIndex &&
      last.center === center
    ) {
      return;
    }
    written = { hidden, x, y, scale, zIndex, center };
    overlay.style.visibility = hidden ? 'hidden' : 'visible';
    // Scale comes before the centering shift, so `-50%` is half the scaled box.
    overlay.style.transform = `translate(${x}px, ${y}px)${scale === 1 ? '' : ` scale(${scale})`}${
      center ? ' translate(-50%, -50%)' : ''
    }`;
    overlay.style.zIndex = zIndex === undefined ? '' : String(zIndex);
  });

  // The portal renders itself into the wrapper. The anchor is what this component returns.
  function mountOverlay(): JSX.Element {
    return (
      <Show when={host()}>
        {(parent) => (
          <Portal mount={parent()}>
            <div
              ref={(element) => {
                overlay = element;
                written = undefined;
              }}
              class={props.class}
              style={{
                position: 'absolute',
                top: '0px',
                left: '0px',
                visibility: 'hidden',
                'transform-origin': '0 0',
                ...props.style,
              }}
            >
              {props.children}
            </div>
          </Portal>
        )}
      </Show>
    );
  }
  mountOverlay();

  return anchor;
}
