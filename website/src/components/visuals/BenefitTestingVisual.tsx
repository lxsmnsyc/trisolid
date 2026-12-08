import type { JSX } from '@solidjs/web';
import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import output from 'virtual:code/test-output';
import test from 'virtual:code/test';
import { ResetIcon } from '../Icons';
import { createVisual } from './use-visual';

/** One tick is 50 ms. The code types in one line a tick. */
const TICK = 50;
/** A statement that the test runs stays lit this many ticks. */
const STEP_TICKS = 6;
/** One line of output prints this many ticks after the one before. */
const OUTPUT_TICKS = 3;

const STATEMENT = /\b(advance|click|expect)\(/;
const TAG = /<[^>]+>/g;

/** The lines the run steps through, as indexes into the code. */
function findStatements(lines: string[]): number[] {
  const found: number[] = [];
  for (const [index, line] of lines.entries()) {
    if (STATEMENT.test(line.replace(TAG, ''))) {
      found.push(index);
    }
  }
  return found;
}

const statements = findStatements(test.lines);
const TYPE_END = test.lines.length;
const RUN_END = TYPE_END + statements.length * STEP_TICKS;
/** The tick of the last frame: the whole test, and the whole output with the pass. */
const END = RUN_END + output.lines.length * OUTPUT_TICKS;

function getOutputKind(line: string): string {
  if (line.includes('✓') || line.includes('passed')) {
    return 'pass';
  }
  return line.includes('✗') || line.includes('failed') ? 'fail' : 'plain';
}

/**
 * A test of a trisolid scene and the output of its real run. The code types in, the
 * statements light up in order, and the output prints. It plays when the visual first
 * scrolls into view, stops while off screen, and with reduced motion shows the last frame.
 */
export default function BenefitTestingVisual(): JSX.Element {
  // The prerendered page and the reduced-motion page show the last frame.
  const [tick, setTick] = createSignal(END);
  // There is nothing to download, so the visual is ready once the page has painted.
  const visual = createVisual(async () => Promise.resolve(true));
  const done = createMemo(() => tick() >= END);

  // Once armed, the animation starts from the first frame.
  createEffect(
    () => visual.module() === true && !visual.reduced(),
    (armed) => {
      if (armed) {
        setTick(0);
      }
    },
  );

  // Time passes only while the visual is on screen.
  createEffect(
    () => visual.module() === true && visual.visible() && !visual.reduced() && !done(),
    (running) => {
      if (!running) {
        return undefined;
      }
      const timer = window.setInterval(() => {
        setTick((value) => Math.min(END, value + 1));
      }, TICK);
      return () => {
        clearInterval(timer);
      };
    },
  );

  const typed = (): number => Math.min(TYPE_END, tick());
  const lit = (): number => {
    const step = Math.floor((tick() - TYPE_END) / STEP_TICKS);
    return tick() >= TYPE_END && tick() < RUN_END ? statements[step] : -1;
  };
  const printed = (): number => Math.max(0, Math.ceil((tick() - RUN_END) / OUTPUT_TICKS));

  return (
    <div
      class="visual-slot benefit-visual"
      data-slot="testing"
      data-state={done() ? 'done' : 'playing'}
      role="group"
      aria-label="A test that renders a scene, clicks an object and passes, with the output of its run"
      ref={visual.ref}
    >
      <div class="testing">
        <div class="testing-panel">
          <pre class="twinkleplop bv-code" aria-label="The test file">
            <code>
              <For each={test.lines}>
                {(line, index) => (
                  <span
                    class="l"
                    data-shown={index() < typed() ? 'true' : 'false'}
                    data-lit={index() === lit() ? 'true' : 'false'}
                    innerHTML={line}
                  />
                )}
              </For>
            </code>
          </pre>
        </div>
        <div class="testing-panel">
          <pre class="bv-code testing-output" aria-label="The output of vitest">
            <code>
              <For each={output.lines}>
                {(line, index) => (
                  <span
                    class="l"
                    data-shown={index() < printed() ? 'true' : 'false'}
                    data-kind={getOutputKind(line)}
                  >
                    {line}
                  </span>
                )}
              </For>
            </code>
          </pre>
        </div>
        <Show when={!visual.reduced()}>
          <button
            type="button"
            class="icon-button testing-replay"
            data-size="sm"
            aria-label="Play the test again"
            title="Play the test again"
            onClick={() => {
              setTick(0);
            }}
          >
            <ResetIcon />
          </button>
        </Show>
      </div>
    </div>
  );
}
