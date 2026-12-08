import type { JSX } from '@solidjs/web';
import { For } from 'solid-js';

/**
 * Code highlighted at build time, one HTML string per line. Each line is its own
 * element, so a visual can show them one at a time.
 */
export default function CodeLines(props: {
  lines: string[];
  class?: string;
  /** Names the code for assistive technology. */
  label: string;
}): JSX.Element {
  return (
    <pre class={['twinkleplop', 'bv-code', props.class]} aria-label={props.label}>
      <code>
        <For each={props.lines}>
          {(line, index) => <span class="l" data-line={index()} innerHTML={line} />}
        </For>
      </code>
    </pre>
  );
}
