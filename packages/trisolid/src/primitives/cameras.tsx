import type { JSX } from '@solidjs/web';
import type { Accessor } from 'solid-js';
import { createEffect, createSignal, merge, omit, onCleanup, untrack, useContext } from 'solid-js';
import * as THREE from 'three';
import type { ThreeInternals } from '../core/context';
import { ThreeInternalsContext, replaceDefaultCamera } from '../core/context';
import { createComponent } from './create-component';
import type { ThreeProps } from './create-component';

const BasePerspectiveCamera = /* @__PURE__ */ createComponent(THREE.PerspectiveCamera);
const BaseOrthographicCamera = /* @__PURE__ */ createComponent(THREE.OrthographicCamera);

/** The internals of the enclosing `Canvas`, or `null` outside one. */
function findInternals(): ThreeInternals | null {
  return useContext(ThreeInternalsContext);
}

/**
 * Makes `camera()` the canvas camera while `makeDefault()` is true. The canvas fits its aspect
 * or frustum to the size, and the previous camera comes back when this one stops being default
 * or unmounts. Call it in the component body, inside a `Canvas`.
 */
function useDefaultCamera(
  camera: Accessor<THREE.Camera | undefined>,
  makeDefault: Accessor<boolean | undefined>,
): void {
  const internals = findInternals();

  // The restore step of the camera this component made default, while it is default.
  let restore: (() => void) | undefined;
  function release(): void {
    restore?.();
    restore = undefined;
  }

  // The effect runs after the parent attached the camera. A rebuilt camera takes the slot of
  // the old one, so it does not jump above cameras made default after it.
  createEffect(
    () => (makeDefault() ? camera() : undefined),
    (current) => {
      if (!current) {
        release();
        return;
      }
      if (!internals) {
        throw new Error('trisolid: makeDefault must be used inside <Canvas>');
      }
      if (restore) {
        replaceDefaultCamera(restore, current);
      } else {
        restore = internals.setDefaultCamera(current);
      }
    },
  );
  onCleanup(release);
}

/**
 * Wraps a camera component: records the instance it builds, forwards the user's `ref`, and
 * keeps `makeDefault` out of the props `bindProps` sets on the camera.
 */
function useCameraRef<T extends THREE.Camera>(props: {
  ref?: T | ((value: T) => void);
  makeDefault?: boolean;
}): { ref: (value: T) => void } {
  const [camera, setCamera] = createSignal<T | undefined>(undefined, { ownedWrite: true });
  useDefaultCamera(camera, () => props.makeDefault);
  return {
    ref(value) {
      setCamera(() => value);
      const userRef = untrack(() => props.ref);
      if (typeof userRef === 'function') {
        userRef(value);
      }
    },
  };
}

/**
 * A `PerspectiveCamera`. With `makeDefault` it is the camera the canvas renders with, and
 * its aspect follows the canvas size. The previous camera comes back when it unmounts.
 */
export function PerspectiveCamera(
  props: ThreeProps<typeof THREE.PerspectiveCamera> & { makeDefault?: boolean },
): JSX.Element {
  const own = useCameraRef<THREE.PerspectiveCamera>(props);
  return <BasePerspectiveCamera {...merge(omit(props, 'makeDefault', 'ref'), own)} />;
}

/**
 * An `OrthographicCamera`. With `makeDefault` it is the camera the canvas renders with, and
 * its frustum follows the canvas size. The previous camera comes back when it unmounts.
 */
export function OrthographicCamera(
  props: ThreeProps<typeof THREE.OrthographicCamera> & { makeDefault?: boolean },
): JSX.Element {
  const own = useCameraRef<THREE.OrthographicCamera>(props);
  return <BaseOrthographicCamera {...merge(omit(props, 'makeDefault', 'ref'), own)} />;
}
