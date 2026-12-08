import { type Accessor, createSignal, onSettled } from 'solid-js';
import runAfterPaint from '../../lib/after-paint';

/** How far outside the viewport a visual starts to load, so it is ready on arrival. */
const LOAD_MARGIN = '400px';

export interface Visual<T> {
  /** Pass to the `ref` of the visual's host element. */
  ref: (element: HTMLElement) => void;
  /** The loaded module, or nothing before the load finishes. */
  module: Accessor<T | undefined>;
  /** Whether the host is on screen. Loops and canvases run only while it is. */
  visible: Accessor<boolean>;
  /** Whether the visitor asked for reduced motion. */
  reduced: Accessor<boolean>;
}

/**
 * Loads a visual after the first paint, once its host is near the viewport, and
 * tracks whether it is on screen. Until then the host shows its still, which has
 * the same size as the visual, so nothing shifts.
 */
export function createVisual<T>(load: () => Promise<T>): Visual<T> {
  const [module, setModule] = createSignal<T>();
  const [visible, setVisible] = createSignal(false);
  const [reduced, setReduced] = createSignal(false);
  let host: HTMLElement | undefined;

  onSettled(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(query.matches);
    function syncReduced(): void {
      setReduced(query.matches);
    }
    query.addEventListener('change', syncReduced);

    // The loop and the animations run only while the host is on screen.
    const screen = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        setVisible(entry.isIntersecting);
      }
    });

    // The load starts after the first paint, when the host comes near the viewport.
    let cancelled = false;
    let started = false;
    const near = new IntersectionObserver(
      (entries) => {
        let arrived = false;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            arrived = true;
          }
        }
        if (!arrived || started) {
          return;
        }
        started = true;
        near.disconnect();
        load().then(
          (result) => {
            if (!cancelled) {
              setModule(() => result);
            }
          },
          () => undefined,
        );
      },
      { rootMargin: LOAD_MARGIN },
    );
    const cancelPaint = runAfterPaint(() => {
      if (host) {
        screen.observe(host);
        near.observe(host);
      }
    });

    return () => {
      cancelled = true;
      cancelPaint();
      screen.disconnect();
      near.disconnect();
      query.removeEventListener('change', syncReduced);
    };
  });

  return {
    ref: (element) => {
      host = element;
    },
    module,
    visible,
    reduced,
  };
}
