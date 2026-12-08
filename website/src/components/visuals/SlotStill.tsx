import type { JSX } from '@solidjs/web';

/** The still frame a visual slot shows until its real visual loads. */
export default function SlotStill(): JSX.Element {
  return (
    <svg class="slot-still" viewBox="0 0 160 120" aria-hidden="true">
      <path d="M80 22 124 46v48L80 118 36 94V46z" fill="var(--accent-fill)" />
      <path d="M80 22 124 46 80 70 36 46z" fill="var(--surface-strong)" />
      <path d="M80 70v48L36 94V46z" fill="var(--accent-strong)" opacity="0.55" />
    </svg>
  );
}
