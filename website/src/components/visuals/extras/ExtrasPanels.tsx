import type { JSX } from '@solidjs/web';
import { For } from 'solid-js';
import measured from 'virtual:code/extras';
import CodeLines from '../CodeLines';

export type ExtraName = (typeof measured.extras)[number]['name'];

export const EXTRAS = measured.extras;

/** Kilobytes of 1000 bytes. */
function formatSize(bytes: number): string {
  return `${(bytes / 1000).toFixed(1)} kB`;
}

/**
 * The tab list of the extras. It follows the tabs pattern: one tab is in the tab order,
 * and the arrow keys move between tabs.
 */
export function ExtrasTabs(props: {
  selected: ExtraName;
  onSelect?: (name: ExtraName) => void;
}): JSX.Element {
  function moveFocus(event: KeyboardEvent & { currentTarget: HTMLElement }, index: number): void {
    const steps = new Map([
      ['ArrowDown', 1],
      ['ArrowRight', 1],
      ['ArrowUp', -1],
      ['ArrowLeft', -1],
    ]);
    const step = steps.get(event.key);
    if (step === undefined || !props.onSelect) {
      return;
    }
    event.preventDefault();
    const next = EXTRAS[(index + step + EXTRAS.length) % EXTRAS.length];
    props.onSelect(next.name);
    const tabs = event.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="tab"]');
    tabs?.[EXTRAS.indexOf(next)]?.focus();
  }

  return (
    <div class="extras-tabs" role="tablist" aria-label="Extras">
      <For each={EXTRAS}>
        {(extra, index) => (
          <button
            type="button"
            role="tab"
            class="extras-tab"
            aria-selected={extra.name === props.selected ? 'true' : 'false'}
            tabindex={extra.name === props.selected ? 0 : -1}
            disabled={!props.onSelect}
            onClick={() => {
              props.onSelect?.(extra.name);
            }}
            onKeyDown={(event) => {
              moveFocus(event, index());
            }}
          >
            {extra.name}
          </button>
        )}
      </For>
    </div>
  );
}

/** The import line and the measured size of one extra. */
export function ExtrasInfo(props: { selected: ExtraName }): JSX.Element {
  const extra = (): (typeof EXTRAS)[number] => {
    for (const entry of EXTRAS) {
      if (entry.name === props.selected) {
        return entry;
      }
    }
    return EXTRAS[0];
  };
  return (
    <div class="extras-info">
      <CodeLines lines={extra().lines} label="The import line" />
      <p class="extras-size">
        <span>
          <b>{formatSize(extra().minified)}</b> min
        </span>
        <span>
          <b>{formatSize(extra().gzip)}</b> gzip
        </span>
      </p>
    </div>
  );
}
