import type { JSX } from '@solidjs/web';
import SlotStill from './SlotStill';

/** A placeholder of the final size. Replace the body with the real visual. */
export default function BenefitTestingVisual(): JSX.Element {
  return (
    <div class="visual-slot benefit-visual" data-slot="testing" aria-hidden="true">
      <SlotStill />
    </div>
  );
}
