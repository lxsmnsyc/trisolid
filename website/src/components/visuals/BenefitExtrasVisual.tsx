import { type JSX, dynamic } from '@solidjs/web';
import { Show } from 'solid-js';
import { EXTRAS, ExtrasInfo, ExtrasTabs } from './extras/ExtrasPanels';
import SlotStill from './SlotStill';
import { createVisual } from './use-visual';

/** The same layout as the loaded visual, with the first tab selected and no canvas. */
function ExtrasStill(): JSX.Element {
  return (
    <div class="extras" data-still="">
      <ExtrasTabs selected={EXTRAS[0].name} />
      <div class="bv-stage">
        <SlotStill />
      </div>
      <ExtrasInfo selected={EXTRAS[0].name} />
    </div>
  );
}

/**
 * Eight extras in tabs, on one canvas. It loads after the first paint, and its frame loop
 * runs only while the visual is on screen.
 */
export default function BenefitExtrasVisual(): JSX.Element {
  const visual = createVisual(async () => import('./extras/ExtrasScene'));
  const Scene = dynamic(() => visual.module()?.default);
  return (
    <div
      class="visual-slot benefit-visual"
      data-slot="extras"
      data-state={visual.module() ? 'ready' : 'loading'}
      role="group"
      aria-label="The eight extras on one canvas, one per tab, with each import line and size"
      ref={visual.ref}
    >
      <Show when={visual.module()} fallback={<ExtrasStill />}>
        <Scene active={visual.visible()} />
      </Show>
    </div>
  );
}
