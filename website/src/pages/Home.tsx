import type { JSX } from '@solidjs/web';
import { type Component, For, onSettled } from 'solid-js';
import CopyButton from '../components/CopyButton';
import { ArrowRightIcon, GithubIcon } from '../components/Icons';
import PageMeta from '../components/PageMeta';
import BenefitAssetsVisual from '../components/visuals/BenefitAssetsVisual';
import BenefitExtrasVisual from '../components/visuals/BenefitExtrasVisual';
import BenefitIdleVisual from '../components/visuals/BenefitIdleVisual';
import BenefitTestingVisual from '../components/visuals/BenefitTestingVisual';
import HeroVisual from '../components/visuals/HeroVisual';
import { FIRST_PAGE } from '../lib/docs';
import {
  PACKAGE_MANAGERS,
  createInstallCommands,
  syncPackageManagerButtons,
} from '../lib/package-manager';
import { placeThumbs } from '../lib/thumb';
import { REPOSITORY_URL } from '../lib/ui';

const DESCRIPTION =
  'Three.js scenes as plain Solid 2.0 components. No custom renderer, and each prop is its own effect.';

const INSTALL_COMMANDS = createInstallCommands('trisolid three');

interface Benefit {
  id: string;
  title: string;
  body: JSX.Element;
  href: string;
  link: string;
  visual: Component;
}

const BENEFITS: Benefit[] = [
  {
    id: 'idle',
    title: 'The GPU idles until something changes',
    body: (
      <>
        In demand mode the canvas renders only after a prop changes, and <code>useTime</code>{' '}
        animates only while it is mounted.
      </>
    ),
    href: '/docs/canvas-and-frame-loop',
    link: 'Frame loop guide',
    visual: BenefitIdleVisual,
  },
  {
    id: 'assets',
    title: 'Import 3D files like modules',
    body: (
      <>
        <code>import block from './solid-block.glb?three'</code> gives a hashed URL and an asset,
        with Loading and Errored for the wait and the failure.
      </>
    ),
    href: '/docs/vite-plugin',
    link: 'Vite plugin guide',
    visual: BenefitAssetsVisual,
  },
  {
    id: 'testing',
    title: 'Test scenes in jsdom',
    body: (
      <>
        <code>trisolid/testing</code> uses a fake renderer, so tests step frames and click objects
        with no WebGL.
      </>
    ),
    href: '/docs/testing',
    link: 'Testing guide',
    visual: BenefitTestingVisual,
  },
  {
    id: 'extras',
    title: 'drei-style extras, no extra dependencies',
    body: (
      <>
        Eight extras import only <code>trisolid</code> and <code>three/addons</code>, and you pay
        for the ones you import.
      </>
    ),
    href: '/docs/extra-orbit-controls',
    link: 'Extras',
    visual: BenefitExtrasVisual,
  },
];

const COMPARISON = [
  ['', 'trisolid', 'React Three Fiber', 'solid-three', 'three.js'],
  ['Framework', 'Solid 2.0', 'React', 'Solid', 'None'],
  ['Custom renderer', 'No', 'Yes', 'Yes', 'No'],
  ['Version', '0.x, unreleased', '9.8.2', '0.2.0', '0.187.0'],
  ['Last published', 'Never', '2026-12-06', '2025-08-21', '2026-10-30'],
  [
    'Strength',
    'Per-prop effects',
    'Released, many add-ons',
    'Older Solid renderer',
    'Full API, no layer',
  ],
];

const FAQ = [
  {
    question: 'What license?',
    answer: 'MIT.',
  },
  {
    question: 'What does it need?',
    answer:
      'Peers are solid-js and @solidjs/web 2.0 or later, and three 0.187 or later. vite 6 or later is optional, for the plugin types.',
  },
  {
    question: 'Does it support WebGPU or server rendering?',
    answer:
      'No. It is client-only and renders with WebGLRenderer, so a canvas appears after the page loads.',
  },
  {
    question: 'Is it ready to use?',
    answer:
      'It is pre-release, version 0.x, and not published to npm yet. The API can change before the first release.',
  },
];

function InstallCommand(): JSX.Element {
  return (
    <div class="install">
      <span class="pills" data-thumb="" role="group" aria-label="Package manager">
        <For each={PACKAGE_MANAGERS}>
          {(manager) => (
            <button
              type="button"
              class="pill"
              data-pm-option={manager}
              aria-pressed={manager === 'npm' ? 'true' : 'false'}
            >
              {manager}
            </button>
          )}
        </For>
      </span>
      <For each={PACKAGE_MANAGERS}>
        {(manager) => (
          <div class="install-line" data-pm-command={manager}>
            <code>{INSTALL_COMMANDS[manager]}</code>
            <CopyButton text={INSTALL_COMMANDS[manager]} />
          </div>
        )}
      </For>
    </div>
  );
}

function SectionHead(props: { id: string; title: string }): JSX.Element {
  return (
    <header class="section-head">
      <h2 class="row-title" id={props.id}>
        {props.title}
      </h2>
    </header>
  );
}

export default function Home(): JSX.Element {
  onSettled(() => {
    syncPackageManagerButtons();
    placeThumbs();
  });

  return (
    <div class="home">
      <PageMeta description={DESCRIPTION} />

      <section class="tile hero" data-tone="ink" aria-labelledby="hero-title">
        <div class="hero-copy">
          <h1 class="hero-title" id="hero-title">
            Three.js scenes as plain <em>Solid</em> 2.0 components
          </h1>
          <p class="hero-tagline">
            Build scenes from Solid components. When a signal changes, trisolid sets that one
            Three.js property, with no re-render and no custom renderer.
          </p>
          <div class="hero-actions">
            <a class="button" data-variant="primary" href={FIRST_PAGE.href}>
              Get started <ArrowRightIcon class="icon-arrow" />
            </a>
            <a
              class="button"
              data-variant="quiet"
              href={REPOSITORY_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              <GithubIcon /> GitHub
            </a>
          </div>
          <InstallCommand />
        </div>
        <HeroVisual />
      </section>

      <For each={BENEFITS}>
        {(benefit) => (
          <section aria-labelledby={`${benefit.id}-title`}>
            <SectionHead id={`${benefit.id}-title`} title={benefit.title} />
            <div class="tile benefit">
              <div class="benefit-copy">
                <p class="benefit-text">{benefit.body}</p>
                <a class="button" href={benefit.href}>
                  {benefit.link} <ArrowRightIcon class="icon-arrow" />
                </a>
              </div>
              <benefit.visual />
            </div>
          </section>
        )}
      </For>

      <section aria-labelledby="compare-title">
        <SectionHead id="compare-title" title="How it compares" />
        <div class="tile compare">
          <div class="table-wrapper">
            <table>
              <thead>
                <tr>
                  <For each={COMPARISON[0]}>{(cell) => <th scope="col">{cell}</th>}</For>
                </tr>
              </thead>
              <tbody>
                <For each={COMPARISON.slice(1)}>
                  {(row) => (
                    <tr>
                      <th scope="row">{row[0]}</th>
                      <For each={row.slice(1)}>{(cell) => <td>{cell}</td>}</For>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
          </div>
          <p class="compare-foot">
            Versions from npm on 2026-12-08. <a href="/docs/comparison">Full comparison</a>
          </p>
        </div>
      </section>

      <section aria-labelledby="faq-title" id="faq">
        <SectionHead id="faq-title" title="Questions" />
        <dl class="tile faq">
          <For each={FAQ}>
            {(item) => (
              <div class="faq-item">
                <dt>{item.question}</dt>
                <dd>{item.answer}</dd>
              </div>
            )}
          </For>
        </dl>
      </section>

      <section class="tile cta" data-tone="ink" aria-labelledby="cta-title">
        <div class="cta-copy">
          <h2 class="cta-title" id="cta-title">
            Start with one component
          </h2>
          <InstallCommand />
        </div>
        <div class="hero-actions">
          <a class="button" data-variant="primary" href={FIRST_PAGE.href}>
            Getting started <ArrowRightIcon class="icon-arrow" />
          </a>
        </div>
      </section>
    </div>
  );
}
