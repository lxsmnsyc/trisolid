import type { JSX } from '@solidjs/web';
import type { Accessor, Ref } from 'solid-js';
import type { PointerLockControls as PointerLockControlsImpl } from 'three/addons/controls/PointerLockControls.js';
import { throwNotImplemented } from '../not-implemented';
import type { WritableProps } from '../primitives/create-component';

/** Every writable field of three's `PointerLockControls`, plus its events. */
export type PointerLockControlsProps = Partial<WritableProps<PointerLockControlsImpl>> & {
  /** The element whose click locks the pointer. Defaults to the canvas. */
  selector?: string;
  onLock?: () => void;
  onUnlock?: () => void;
  onChange?: () => void;
  ref?: Ref<PointerLockControlsImpl>;
};

/** Creates `PointerLockControls` for the default camera. Call it inside `<Canvas>`. */
export function usePointerLockControls(
  _props: PointerLockControlsProps,
): Accessor<PointerLockControlsImpl | undefined> {
  return throwNotImplemented('usePointerLockControls');
}

/** Renders nothing. Disposes the controls when unmounted. */
export function PointerLockControls(_props: PointerLockControlsProps): JSX.Element {
  return throwNotImplemented('PointerLockControls');
}
