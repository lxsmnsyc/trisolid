import type { JSX } from '@solidjs/web';
import type { Accessor, Ref } from 'solid-js';
import { DEV, createEffect, createMemo, untrack } from 'solid-js';
import { PointerLockControls as PointerLockControlsImpl } from 'three/addons/controls/PointerLockControls.js';
import { bindProps } from '../core/bind-props';
import { useThree } from '../core/use-three';
import type { WritableProps } from '../primitives/create-component';

/** Every writable field of three's `PointerLockControls`, bound one at a time, plus its events. */
export type PointerLockControlsProps = Partial<WritableProps<PointerLockControlsImpl>> & {
  /** The element whose click locks the pointer. Defaults to the canvas. */
  selector?: string;
  onLock?: () => void;
  onUnlock?: () => void;
  onChange?: () => void;
  ref?: Ref<PointerLockControlsImpl>;
};

const SKIP: ReadonlySet<string> = new Set(['selector', 'onLock', 'onUnlock', 'onChange', 'ref']);

function warn(message: string): void {
  if (DEV) {
    // oxlint-disable-next-line no-console
    console.warn(`trisolid: ${message}`);
  }
}

/** Finds the click target. An invalid or unmatched selector warns in dev and returns nothing. */
function findElement(canvas: HTMLCanvasElement, selector: string): Element | undefined {
  try {
    const element = canvas.ownerDocument.querySelector(selector);
    if (!element) {
      warn(`PointerLockControls selector "${selector}" matches no element`);
    }
    return element ?? undefined;
  } catch {
    warn(`PointerLockControls selector "${selector}" is not a valid selector`);
    return undefined;
  }
}

/**
 * Creates `PointerLockControls` for the default camera on the canvas element. A click on the
 * `selector` element, or on the canvas, locks the pointer. Call it inside `<Canvas>`. `ref` runs
 * after the controls connect, so `domElement` is the canvas.
 */
export function usePointerLockControls(
  props: PointerLockControlsProps,
): Accessor<PointerLockControlsImpl | undefined> {
  const three = useThree();

  // Rebuilt when the default camera changes.
  const controls = createMemo(() => {
    const instance = new PointerLockControlsImpl(three.camera);

    // The handlers are read when the event fires, so a changed handler prop takes effect.
    instance.addEventListener('change', () => {
      three.invalidate();
      props.onChange?.();
    });
    instance.addEventListener('lock', () => {
      props.onLock?.();
    });
    instance.addEventListener('unlock', () => {
      props.onUnlock?.();
    });

    bindProps(instance, props, SKIP);
    return instance;
  });

  // Connected after mount. While `Canvas` builds, the canvas can still be inside a template
  // fragment, and three reads `ownerDocument` once, when it connects. Cleanup disposes the
  // controls, so a rebuilt instance replaces the old one.
  createEffect(
    () => ({ instance: controls(), canvas: three.canvas }),
    ({ instance, canvas }) => {
      instance.connect(canvas);
      const ref: unknown = untrack(() => props.ref);
      if (typeof ref === 'function') {
        Reflect.apply(ref, undefined, [instance]);
      }
      return () => {
        instance.dispose();
      };
    },
  );

  // The click target is the canvas unless `selector` matches an element.
  createEffect(
    () => ({ instance: controls(), selector: props.selector }),
    ({ instance, selector }) => {
      const element = selector ? findElement(three.canvas, selector) : three.canvas;
      if (!element) {
        return undefined;
      }
      const lock = (): void => {
        instance.lock();
      };
      element.addEventListener('click', lock);
      return () => {
        element.removeEventListener('click', lock);
      };
    },
  );

  return controls;
}

/** Renders nothing. Disposes the controls when unmounted. */
export function PointerLockControls(props: PointerLockControlsProps): JSX.Element {
  usePointerLockControls(props);
  return undefined;
}
