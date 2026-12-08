import { type JSX, dynamic } from '@solidjs/web';
import { Show } from 'solid-js';
import SlotStill from './SlotStill';
import { createVisual } from './use-visual';

/** The same layout as the loaded visual, with the frame count not yet known. */
function IdleStill(): JSX.Element {
  return (
    <div class="idle" data-still="">
      <div class="bv-stage">
        <SlotStill />
      </div>
      <div class="bv-panel">
        <output class="idle-frames">
          frames rendered: <b>-</b>
        </output>
        <div class="idle-spark">
          <svg viewBox="0 0 192 36" aria-hidden="true">
            <line x1="0" x2="192" y1="34" y2="34" />
          </svg>
          <span class="idle-fps">0 fps</span>
        </div>
        <label class="bv-slider">
          <span>Rotate</span>
          <input type="range" min="0" max="360" value="40" disabled aria-label="Rotate the block" />
        </label>
      </div>
    </div>
  );
}

/**
 * A canvas in `demand` mode with a slider. It loads after the first paint, and
 * its frame loop runs only while the visual is on screen.
 */
export default function BenefitIdleVisual(): JSX.Element {
  const visual = createVisual(async () => import('./idle/IdleScene'));
  const Scene = dynamic(() => visual.module()?.default);
  return (
    <div
      class="visual-slot benefit-visual"
      data-slot="idle"
      data-state={visual.module() ? 'ready' : 'loading'}
      role="group"
      aria-label="A canvas that renders a frame only when the slider moves"
      ref={visual.ref}
    >
      <Show when={visual.module()} fallback={<IdleStill />}>
        <Scene active={visual.visible()} />
      </Show>
    </div>
  );
}
