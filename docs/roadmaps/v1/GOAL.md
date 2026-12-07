---
milestones: ['0.1', '0.2']
run: parallel
review: auto
merge:
  mode: maintainer
land:
  mode: batch
branches:
budget:
release:
  publish:
  paths: []
  fence: merge
---

# trisolid v1

## Outcome

`trisolid` is a Solid 2.0 library of composable Three.js (WebGL) primitives with no custom renderer. `<Canvas>` is the only part that renders DOM. Every 3D component returns nothing, adds its object to the parent `Object3D` it reads from context, and removes it on cleanup. Every component is a thin wrapper over a hook, so the same logic works without JSX. 0.1 ships the core, pointer events, primitives and `useLoader`. 0.2 ships `trisolid/extras/*`.

## Acceptance

- `pnpm build && pnpm lint && pnpm format:check && pnpm typecheck && pnpm test` passes.
- `examples/basic` renders a lit, clickable, spinning mesh and a loaded model in a real browser (Playwright smoke test).
- Every public contract in `contracts/` is `frozen` and matches the exported types.

## Priorities

- must: needed for the 0.1 release (core, events, primitives, useLoader).
- should: makes 0.1 usable by others (example, README, Instances).
- could: 0.2 extras.
- later: anything not listed in the contracts.

## Constraints

- Solid 2.0 only (`solid-js` and `@solidjs/web` 2.0.5). No 1.x APIs, no compat code.
- WebGL only (`WebGLRenderer`). No `three/webgpu`, no TSL.
- Peer dependencies only: `solid-js`, `@solidjs/web`, `three` (`>=0.187.0`, the latest release). Extras use `three/addons` and nothing else.
- Output is untransformed JSX (`.jsx`) reached through the `solid` export condition.
- Tests run in jsdom with a fake renderer passed through `<Canvas gl={...}>`. Real WebGL only in the e2e smoke test.
- trisolid disposes only what it created. Objects passed in by the user (`<Primitive object>`, `geometry={x}` props) are never disposed.

## Package layout

One npm package, `trisolid`, with subpath exports. Approved 2026-12-07.

| Export                   | Contents                                       | Build               | Set up by                                 |
| ------------------------ | ---------------------------------------------- | ------------------- | ----------------------------------------- |
| `trisolid`               | core, events, primitives, `useLoader`, `asset` | browser, `.jsx`     | `core-contract`                           |
| `trisolid/testing`       | fake renderer, `renderCanvas`, pointer helpers | browser, `.jsx`     | `core-contract` (entry), `testing` (code) |
| `trisolid/extras/<name>` | one extra per subpath, `three/addons` only     | browser, `.jsx`     | `extras-contract`                         |
| `trisolid/vite`          | Vite plugin                                    | Node, `.js`, no JSX | `vite-plugin`                             |
| `trisolid/vite-env`      | `*.ext?three` module types                     | `.d.ts` only        | `vite-plugin`                             |

- Every browser entry is in one tsdown build, so core is one shared chunk and `ThreeContext` and `ThreeInternalsContext` exist once. Entries import core through relative paths, never `trisolid`.
- `vite` has its own tsdown config targeting Node, and pulls in no `three` or `solid-js` at runtime. `vite` is an optional peer dependency, for types only.
- Top-level `createComponent(...)` calls carry `/* @__PURE__ */`, so unused primitives are dropped from app bundles.
- Events, primitives, `Instances` and the loader stay in the main entry. They tree-shake, and moving events out would make a forgotten opt-in fail silently.

## Non-goals

- A universal or custom Solid renderer.
- WebGPU, TSL, post-processing, physics, XR.
- `Text` (needs `troika-three-text`).
- SSR. The library is client-only.

## Verification

- Fast check: `pnpm --filter trisolid test && pnpm --filter trisolid typecheck && pnpm lint`
- Full check: `pnpm build && pnpm lint && pnpm format:check && pnpm typecheck && pnpm test` (under a minute, no shared resources)

## Numbered resources

- None.

## Sources

- Design conversation of 2026-12-07 (scene graph through context, hooks plus thin components, geometry and material as children).

## Open questions

- Repo is local only. Pushing, the npm placeholder publish and trusted publishing wait for the user.

## Gates

- Public contracts need user approval before their nodes build.
- `spike-scene-tree` is gated: its findings can change `core-api`.
