import { type JSX, render } from '@solidjs/web';
import { type Component, Show, createSignal, onSettled } from 'solid-js';
import { Tab, TabGroup, TabList, TabPanel } from 'terracotta/tabs';
import { placeThumbs } from '../lib/thumb';
import CopyButton from './CopyButton';
import { ResetIcon } from './Icons';

/** A demo module: its default export is a component that renders a `Canvas`. */
export interface DemoModule {
  default: Component;
}

export type LoadDemo = () => Promise<DemoModule>;

/** The still frame that holds the demo's place until the demo loads. */
function DemoStill(): JSX.Element {
  return (
    <svg class="demo-still" viewBox="0 0 160 120" aria-hidden="true">
      <path d="M80 22 124 46v48L80 118 36 94V46z" fill="var(--accent-fill)" />
      <path d="M80 22 124 46 80 70 36 46z" fill="var(--surface-strong)" />
      <path d="M80 70v48L36 94V46z" fill="var(--accent-strong)" opacity="0.55" />
    </svg>
  );
}

/**
 * Gives a demo a box of its own. The box has a fixed height and shows a still
 * frame until the demo's code has loaded, so the page does not shift and
 * prerendering needs no WebGL. The demo loads when the box scrolls into view.
 */
function Island(props: { load: LoadDemo; height: number }): JSX.Element {
  const [ready, setReady] = createSignal(false);
  let host: HTMLDivElement | undefined;

  onSettled(() => {
    let cancelled = false;
    let dispose: (() => void) | undefined;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) {
        return;
      }
      observer.disconnect();
      props.load().then(
        (module) => {
          if (cancelled || !host) {
            return;
          }
          const Loaded = module.default;
          dispose = render(() => <Loaded />, host);
          setReady(true);
        },
        () => undefined,
      );
    });
    if (host) {
      observer.observe(host);
    }
    return () => {
      cancelled = true;
      observer.disconnect();
      dispose?.();
    };
  });

  return (
    <div
      class="demo-island"
      data-state={ready() ? 'ready' : 'loading'}
      style={{ height: `${props.height}px` }}
    >
      <DemoStill />
      <div
        class="demo-host"
        ref={(element) => {
          host = element;
        }}
      />
    </div>
  );
}

export interface DemoProps {
  title: string;
  /** The demo's source, highlighted at build time. */
  code: string;
  /** Rendered markdown. */
  caption?: string;
  height: number;
  load: LoadDemo;
}

/** Returns the plain text of highlighted HTML, for the copy button. */
function toPlainText(html: string): string {
  const template = document.createElement('template');
  template.innerHTML = html;
  return template.content.textContent;
}

/**
 * A live example and its source. The example runs a real trisolid canvas, so
 * what it shows is what the library does.
 */
export default function Demo(props: DemoProps): JSX.Element {
  // Bumping the key remounts the example with fresh state.
  const [key, setKey] = createSignal(1);
  const [source, setSource] = createSignal('');

  onSettled(() => {
    setSource(toPlainText(props.code));
  });

  return (
    <figure class="live">
      <TabGroup<string>
        horizontal={true}
        defaultValue="preview"
        onChange={() => {
          requestAnimationFrame(() => {
            placeThumbs();
          });
        }}
      >
        <div class="live-bar">
          <TabList class="pills" data-thumb="" aria-label={`${props.title} demo`}>
            <Tab class="pill" value="preview">
              Preview
            </Tab>
            <Tab class="pill" value="code">
              Code
            </Tab>
          </TabList>
          <span class="live-title">{props.title}</span>
          <button
            type="button"
            class="icon-button"
            data-size="sm"
            aria-label="Start the example over"
            title="Start the example over"
            onClick={() => {
              setKey((value) => value + 1);
            }}
          >
            <ResetIcon />
          </button>
          <CopyButton text={source()} />
        </div>
        <TabPanel class="live-output" value="preview">
          <Show when={key()} keyed>
            <Island load={props.load} height={props.height} />
          </Show>
        </TabPanel>
        <TabPanel class="live-code" value="code">
          {/* Highlighted during the build, so no highlighter ships to the browser. */}
          <div innerHTML={props.code} />
        </TabPanel>
      </TabGroup>
      <Show when={props.caption}>
        {(caption) => <figcaption class="live-caption" innerHTML={caption()} />}
      </Show>
    </figure>
  );
}
