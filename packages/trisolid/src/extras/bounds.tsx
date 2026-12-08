import type { JSX } from '@solidjs/web';
import { children, createContext, createEffect, onCleanup, untrack, useContext } from 'solid-js';
import type { Camera, Object3D, Quaternion } from 'three';
import {
  Box3,
  Group,
  MathUtils,
  OrthographicCamera,
  PerspectiveCamera,
  Sphere,
  Vector3,
} from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { bindProps } from '../core/bind-props';
import type { Object3DProps } from '../core/types';
import { useThree } from '../core/use-three';
import { syncInstanceChildren } from '../primitives/create-component';

export interface BoundsApi {
  /** Measures `object`, or the whole `Bounds` group, for the next `fit()`. Does not move anything. */
  refresh(object?: Object3D): void;
  /** Moves the camera to the last measured box. */
  fit(): void;
}

export type BoundsProps = Object3DProps<Group> & {
  /** Fits on mount and when `margin`, `clip` or `controls` change. Defaults to `true`. */
  fit?: boolean;
  /** Fits again on resize. */
  observe?: boolean;
  /** Sets the camera's `near` and `far` to the box. */
  clip?: boolean;
  /** Defaults to `1.2`. */
  margin?: number;
  /** Its target moves to the box center on each fit. */
  controls?: OrbitControls;
  children?: JSX.Element;
};

/** The props `Bounds` handles itself, so `bindProps` does not set them on the group. */
const OWN_KEYS: ReadonlySet<string> = new Set(['fit', 'observe', 'clip', 'margin', 'controls']);

const DEFAULT_MARGIN = 1.2;

const BoundsContext = /* @__PURE__ */ createContext<BoundsApi | null>(null, {
  name: 'trisolid.BoundsContext',
});

/** What a camera looked like before the first `Bounds` moved it, and the controls it moved. */
interface Pose {
  camera: Camera;
  position: Vector3;
  quaternion: Quaternion;
  near: number;
  far: number;
  zoom: number;
  targets: Map<OrbitControls, Vector3>;
}

/**
 * One pose per camera, shared by every `Bounds` that fitted it. `count` is the number of
 * `Bounds` that hold the camera. The last one to unmount restores the pose, so a `Bounds` that
 * unmounts first leaves the camera where the others fitted it.
 */
const poses = /* @__PURE__ */ new WeakMap<Camera, { pose: Pose; count: number }>();

function takePose(camera: Camera): Pose {
  const lens =
    camera instanceof PerspectiveCamera || camera instanceof OrthographicCamera
      ? camera
      : undefined;
  return {
    camera,
    position: camera.position.clone(),
    quaternion: camera.quaternion.clone(),
    near: lens?.near ?? 0,
    far: lens?.far ?? 0,
    zoom: lens?.zoom ?? 1,
    targets: new Map(),
  };
}

function restorePose(pose: Pose): void {
  const { camera } = pose;
  if (camera instanceof PerspectiveCamera || camera instanceof OrthographicCamera) {
    camera.near = pose.near;
    camera.far = pose.far;
    camera.zoom = pose.zoom;
    camera.updateProjectionMatrix();
  }
  for (const [controls, target] of pose.targets) {
    controls.target.copy(target);
    controls.update();
  }
  // Written last: `update()` moves and turns the camera toward the target.
  camera.position.copy(pose.position);
  camera.quaternion.copy(pose.quaternion);
}

/**
 * Returns a `Group`, and moves the default camera so its children fill the view. It fits on
 * mount, when `margin`, `clip` or `controls` change, on a resize with `observe`, and when
 * `fit()` is called. A change of its children only measures again, so the user's dolly stays.
 * The fit uses the bounding sphere of the box, so a thin box such as a 10x0.1x10 plane gets a
 * looser fit than a tight one. The camera, its `near`, `far` and `zoom` and the controls target
 * go back when the last `Bounds` that fitted the camera unmounts.
 */
// oxlint-disable-next-line import/prefer-default-export
export function Bounds(props: BoundsProps): JSX.Element {
  const three = useThree();
  const group = new Group();
  bindProps(group, props, OWN_KEYS);

  const api: BoundsApi = { refresh, fit };

  // The provider wraps the children, so `useBounds` finds this `Bounds` from inside them.
  const resolved = children(() => <BoundsContext value={api}>{props.children}</BoundsContext>);
  syncInstanceChildren(group, {
    get children() {
      return resolved();
    },
  });

  const box = new Box3();
  const sphere = new Sphere();
  const direction = new Vector3();
  // The camera this `Bounds` counts itself on in `poses`.
  let held: Camera | undefined;

  function release(): void {
    if (!held) {
      return;
    }
    const entry = poses.get(held);
    held = undefined;
    if (entry) {
      entry.count--;
      if (entry.count <= 0) {
        poses.delete(entry.pose.camera);
        restorePose(entry.pose);
        three.invalidate();
      }
    }
  }

  function refresh(object?: Object3D): void {
    const target = object ?? group;
    target.updateWorldMatrix(true, true);
    box.setFromObject(target);
  }

  function fit(): void {
    // Read the camera now, so a camera swapped since the last fit is the one that moves.
    const camera = untrack(() => three.camera);
    const controls = untrack(() => props.controls);
    const perspective = camera instanceof PerspectiveCamera ? camera : undefined;
    const orthographic = camera instanceof OrthographicCamera ? camera : undefined;
    if (box.isEmpty() || (!perspective && !orthographic)) {
      return;
    }
    box.getBoundingSphere(sphere);
    if (sphere.radius <= 0) {
      return;
    }

    // Count this `Bounds` on the camera. The first one saves the pose, a new camera starts over.
    if (held !== camera) {
      release();
      held = camera;
      const entry = poses.get(camera);
      if (entry) {
        entry.count++;
      } else {
        poses.set(camera, { pose: takePose(camera), count: 1 });
      }
    }
    const pose = poses.get(camera)?.pose;
    if (pose && controls && !pose.targets.has(controls)) {
      pose.targets.set(controls, controls.target.clone());
    }

    // The camera keeps its direction from the box, so the view does not turn.
    direction.subVectors(camera.position, sphere.center);
    if (direction.lengthSq() < 1e-12) {
      camera.getWorldDirection(direction).negate();
    } else {
      direction.normalize();
    }

    // The bounding sphere of the box has to fit the narrower field of view, times the margin.
    const margin = untrack(() => props.margin) ?? DEFAULT_MARGIN;
    const { radius } = sphere;
    let distance: number;
    if (perspective) {
      const vertical = (perspective.fov * MathUtils.DEG2RAD) / 2;
      const horizontal = Math.atan(Math.tan(vertical) * perspective.aspect);
      distance = (radius * margin) / Math.sin(Math.min(vertical, horizontal));
    } else if (orthographic) {
      const width = orthographic.right - orthographic.left;
      const height = orthographic.top - orthographic.bottom;
      orthographic.zoom = Math.min(width, height) / (2 * radius * margin);
      distance = radius * (1 + margin);
    } else {
      return;
    }
    camera.position.copy(sphere.center).addScaledVector(direction, distance);

    // Without controls the camera turns itself. With them, `update()` turns it to the target.
    if (controls) {
      controls.target.copy(sphere.center);
      controls.update();
    } else {
      camera.lookAt(sphere.center);
    }

    // The clip planes hug the sphere. `near` stays above zero for a perspective camera.
    const lens = perspective ?? orthographic;
    if (lens) {
      if (untrack(() => props.clip)) {
        lens.near = Math.max(distance - radius, radius * 0.001);
        lens.far = distance + radius;
      }
      lens.updateProjectionMatrix();
    }
    three.invalidate();
  }

  // A change of the children only measures again, so a dolly by the user stays.
  createEffect(
    () => resolved(),
    () => {
      refresh();
    },
  );

  // The first run is the fit on mount. Later runs fit again after a setting changed. Created
  // after the effect above, so the box is measured first.
  createEffect(
    () => [props.margin, props.clip, props.controls, three.camera],
    () => {
      if (untrack(() => props.fit) !== false) {
        fit();
      }
    },
  );

  // A size change fits again while `observe` is set. The first run only records the size.
  let observed: string | undefined;
  createEffect(
    () => (props.observe ? `${three.size.width}x${three.size.height}` : undefined),
    (size) => {
      const previous = observed;
      observed = size;
      if (size !== undefined && previous !== undefined && previous !== size) {
        fit();
      }
    },
  );

  // Unmounting puts back the camera and the controls target, if this was the last fit on it.
  onCleanup(release);

  return group;
}

/** Returns the API of the nearest `<Bounds>`. */
export function useBounds(): BoundsApi {
  const api = useContext(BoundsContext);
  if (!api) {
    throw new Error('trisolid: useBounds must be used inside <Bounds>');
  }
  return api;
}
