import type { JSX } from '@solidjs/web';
import SlotStill from './SlotStill';

/** A placeholder of the final size. Replace the body with the real visual. */
export default function BenefitIdleVisual(): JSX.Element {
  return (
    <div class="visual-slot benefit-visual" data-slot="idle" aria-hidden="true">
      <SlotStill />
    </div>
  );
}
