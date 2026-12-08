import type { JSX } from '@solidjs/web';
import type { Accessor, Ref } from 'solid-js';
import type { Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three/addons/controls/OrbitControls.js';
import { throwNotImplemented } from '../not-implemented';
import type { PropValue, WritableProps } from '../primitives/create-component';

/** Every writable field of three's `OrbitControls`, bound one at a time, plus its events. */
export type OrbitControlsProps = Partial<WritableProps<OrbitControlsImpl>> & {
  target?: PropValue<Vector3>;
  onChange?: (event: Event) => void;
  onStart?: (event: Event) => void;
  onEnd?: (event: Event) => void;
  ref?: Ref<OrbitControlsImpl>;
};

/** Creates `OrbitControls` for the default camera on the canvas element. Call it inside `<Canvas>`. */
export function useOrbitControls(
  _props: OrbitControlsProps,
): Accessor<OrbitControlsImpl | undefined> {
  return throwNotImplemented('useOrbitControls');
}

/** Renders nothing. Disposes the controls when unmounted. */
export function OrbitControls(_props: OrbitControlsProps): JSX.Element {
  return throwNotImplemented('OrbitControls');
}
