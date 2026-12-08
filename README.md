# trisolid

Three.js components and hooks for Solid 2.0, built on Solid's own fine-grained reactivity.

trisolid is pre-release (0.x) and not yet published to npm.

- [Package README](packages/trisolid/README.md): install, the first scene, and the API.
- [License](LICENSE): MIT.

## Repository layout

| Path                | Contents                                 |
| ------------------- | ---------------------------------------- |
| `packages/trisolid` | The `trisolid` package.                  |
| `docs/roadmaps`     | Roadmaps and API contracts for releases. |

## Development

```sh
pnpm install
pnpm build
pnpm test
```

The browser test in `e2e/` runs `examples/basic` in headless Chromium with WebGL. It is not part of `pnpm test`. Install the browser once, then run it:

```sh
pnpm --filter e2e install-browser
pnpm e2e
```

Before you open a pull request, run the full check:

```sh
pnpm build
pnpm lint
pnpm format:check
pnpm typecheck
pnpm test
```
