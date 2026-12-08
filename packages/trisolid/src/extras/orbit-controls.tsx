import type { JSX } from '@solidjs/web';
import type { Accessor, Ref } from 'solid-js';
import { createEffect, createMemo, createRenderEffect, untrack } from 'solid-js';
import type { Vector3 } from 'three';
import { OrbitControls as OrbitControlsImpl } from 'three/addons/controls/OrbitControls.js';
import { bindProps, setProp } from '../core/bind-props';
import { useFrame } from '../core/loop';
import { useThree } from '../core/use-three';
import type { PropValue, WritableProps } from '../primitives/create-component';

/** Every writable field of three's `OrbitControls`, bound one at a time, plus its events. */
export type OrbitControlsProps = Partial<WritableProps<OrbitControlsImpl>> & {
  target?: PropValue<Vector3>;
  onChange?: (event: Event) => void;
  onStart?: (event: Event) => void;
  onEnd?: (event: Event) => void;
  ref?: Ref<OrbitControlsImpl>;
};

const SKIP: ReadonlySet<string> = new Set(['target', 'onChange', 'onStart', 'onEnd', 'ref']);

function callRef(ref: unknown, instance: OrbitControlsImpl): void {
  // The compiler turns `ref={x}` into a function prop, so only functions are called.
  const target: unknown = untrack(() => ref);
  if (typeof target === 'function') {
    Reflect.apply(target, undefined, [instance]);
  }
}

/**
 * Creates `OrbitControls` for the default camera on the canvas element. Call it inside
 * `<Canvas>`. `ref` runs after the controls connect, so `domElement` is the canvas.
 */
export function useOrbitControls(
  props: OrbitControlsProps,
): Accessor<OrbitControlsImpl | undefined> {
  const three = useThree();

  // Rebuilt when the default camera changes. Its bindings belong to this run, so the old
  // ones are dropped.
  const controls = createMemo(() => {
    const instance = new OrbitControlsImpl(three.camera);

    // A change redraws the canvas, which `demand` mode needs. The handlers are read when the
    // event fires, so a changed handler prop takes effect.
    instance.addEventListener('change', (event) => {
      three.invalidate();
      props.onChange?.(new Event(event.type));
    });
    instance.addEventListener('start', (event) => {
      props.onStart?.(new Event(event.type));
    });
    instance.addEventListener('end', (event) => {
      props.onEnd?.(new Event(event.type));
    });

    // `update()` points the camera at the new target and emits `change`, which invalidates.
    createRenderEffect(
      (): unknown => props.target,
      (value) => {
        if (value === undefined) {
          return;
        }
        setProp(instance, 'target', value);
        instance.update();
      },
    );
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
      callRef(props.ref, instance);
      return () => {
        instance.dispose();
      };
    },
  );

  // Damping and auto-rotate move the camera between pointer events, so they need `update()`
  // each frame. Each update emits `change`, which asks for the next frame in `demand` mode.
  useFrame((_state, delta) => {
    const current = controls();
    if (current.enableDamping || current.autoRotate) {
      current.update(delta);
    }
  });

  return controls;
}

/** Renders nothing. Disposes the controls when unmounted. */
export function OrbitControls(props: OrbitControlsProps): JSX.Element {
  useOrbitControls(props);
  return undefined;
}
