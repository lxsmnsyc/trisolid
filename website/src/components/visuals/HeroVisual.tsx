import { type JSX, dynamic } from '@solidjs/web';
import { getView } from '../hero/layout';
import type { Pit } from '../hero/physics';
import { type Component, Show, createSignal, onSettled } from 'solid-js';

const BLOCK_COUNT = 46;

interface Loaded {
  Scene: Component<{
    pit: Pit;
    active: boolean;
    readout?: HTMLElement;
  }>;
  pit: Pit;
  Tune?: Component;
}

/** Loads the scene and the physics together, in chunks the first paint does not wait for. */
async function loadHero(aspect: number): Promise<Loaded> {
  const settled = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [scene, physics] = await Promise.all([
    import('../hero/HeroScene'),
    import('../hero/physics'),
  ]);
  const pit = await physics.createPit(BLOCK_COUNT, settled, { ...getView(aspect).size });
  // The look panel loads only for `?tune`.
  const Tune = new URLSearchParams(location.search).has('tune')
    ? (await import('../hero/Tune')).default
    : undefined;
  return { Scene: scene.default, pit, Tune };
}

/** Runs `callback` once the browser has painted and has nothing else to do. */
function afterPaint(callback: () => void): () => void {
  let cancelled = false;
  let handle = 0;
  const frame = requestAnimationFrame(() => {
    handle = window.setTimeout(() => {
      if (!cancelled) {
        callback();
      }
    }, 0);
  });
  return () => {
    cancelled = true;
    cancelAnimationFrame(frame);
    clearTimeout(handle);
  };
}

/**
 * A pit of Solid blocks the visitor can grab and throw. It fills the hero and
 * loads after the first paint. Until then the slot is empty hero background, so
 * nothing shifts and the largest contentful paint is not delayed.
 */
export default function HeroVisual(): JSX.Element {
  const [loaded, setLoaded] = createSignal<Loaded>();
  const [visible, setVisible] = createSignal(true);
  // The scene and the look panel come from the loaded chunks.
  const Scene = dynamic(() => loaded()?.Scene);
  const Tune = dynamic(() => loaded()?.Tune);
  let host: HTMLDivElement | undefined;
  let readout: HTMLOutputElement | undefined;

  onSettled(() => {
    // The frame loop runs only while the hero is on screen.
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        setVisible(entry.isIntersecting);
      }
    });
    if (host) {
      observer.observe(host);
    }

    // The scene loads after the first paint.
    let cancelled = false;
    const cancelLoad = afterPaint(() => {
      loadHero(host ? host.clientWidth / host.clientHeight : 2).then(
        (result) => {
          if (!cancelled) {
            setLoaded(result);
          }
        },
        () => undefined,
      );
    });

    return () => {
      cancelled = true;
      cancelLoad();
      observer.disconnect();
      loaded()?.pit.dispose();
    };
  });

  return (
    <div
      class="hero-visual"
      data-slot="hero"
      role="group"
      aria-label="Solid blocks in a pit. Drag a block to throw it."
      data-state={loaded() ? 'ready' : 'loading'}
      ref={(element) => {
        host = element;
      }}
    >
      <Show when={loaded()}>
        {(ready) => (
          <div class="hero-stage">
            <Scene pit={ready().pit} active={visible()} readout={readout} />
          </div>
        )}
      </Show>
      <Show when={loaded()?.Tune}>
        <Tune />
      </Show>
      <output
        class="hero-readout"
        ref={(element) => {
          readout = element;
        }}
      />
    </div>
  );
}
