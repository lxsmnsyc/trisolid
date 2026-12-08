import type { JSX } from '@solidjs/web';
import SlotStill from './SlotStill';

/** A placeholder of the final size. Replace the body with the real visual. */
export default function HeroVisual(): JSX.Element {
  return (
    <div class="visual-slot hero-visual" data-slot="hero" aria-hidden="true">
      <SlotStill />
    </div>
  );
}
