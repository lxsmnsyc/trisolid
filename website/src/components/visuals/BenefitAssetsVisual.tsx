import { type JSX, dynamic } from '@solidjs/web';
import { Show } from 'solid-js';
import code from 'virtual:code/assets';
import CodeLines from './CodeLines';
import SlotStill from './SlotStill';
import { createVisual } from './use-visual';

/** The same layout as the loaded visual: the code, an empty stage and idle controls. */
function AssetsStill(): JSX.Element {
  return (
    <div class="assets" data-still="">
      <div class="assets-code">
        <CodeLines
          lines={code.lines}
          label="The ?three import and its Loading and Errored boundaries"
        />
      </div>
      <div class="bv-stage">
        <SlotStill />
      </div>
      <div class="assets-controls">
        <button type="button" class="bv-switch" role="switch" aria-checked="false" disabled>
          <span class="bv-switch-track" aria-hidden="true">
            <span class="bv-switch-thumb" />
          </span>
          Break the URL
        </button>
      </div>
    </div>
  );
}

/**
 * A `.glb` imported with `?three`, with its `Loading` and `Errored` states. It loads after
 * the first paint, and its frame loop runs only while the visual is on screen.
 */
export default function BenefitAssetsVisual(): JSX.Element {
  const visual = createVisual(async () => import('./assets/AssetsScene'));
  const Scene = dynamic(() => visual.module()?.default);
  return (
    <div
      class="visual-slot benefit-visual"
      data-slot="assets"
      data-state={visual.module() ? 'ready' : 'loading'}
      role="group"
      aria-label="A 3D model imported with ?three. Break the URL to see the Errored state."
      ref={visual.ref}
    >
      <Show when={visual.module()} fallback={<AssetsStill />}>
        <Scene active={visual.visible()} />
      </Show>
    </div>
  );
}
