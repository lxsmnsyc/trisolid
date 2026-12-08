# website

The trisolid docs site: Solid 2.0 in start mode, prerendered to static HTML.

## Commands

- `pnpm dev`: the dev server.
- `pnpm build`: build the site and prerender every page into `dist/client`. It also writes `llms.txt`, `llms-full.txt` and a Markdown copy of each doc.
- `pnpm typecheck`: check the site's types.
- `pnpm check:samples`: type-check every code sample in the docs against the built `trisolid` package. Build `trisolid` first.
- `pnpm test:words`: fail when the built landing page has more than 600 visible words in `<main>`. Run it after `pnpm build`.
- `pnpm og`: render `scripts/og.html` to the share image `public/og.png` with headless Chrome. Run it after changing the card, the logo or the 3D block. Set `CHROME` to use a Chrome binary outside `/Applications`.

Add `?tune` to the home page URL to show a panel of sliders for the hero blocks' look and light. The defaults live in `src/components/hero/look.ts`.

## Generated files

These files are committed. Run the script that writes one after changing what it reads.

| File                                     | Script                                                                 | Reads                                                              |
| ---------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `public/og.png`                          | `pnpm og`                                                              | `scripts/og.html`, `src/lib/logo.ts`, `src/assets/solid-block.glb` |
| `public/favicon.svg`                     | `node scripts/favicon.ts`                                              | `src/lib/logo.ts`                                                  |
| `src/assets/solid-block.glb`             | `node scripts/export-block.ts`                                         | `src/components/hero/look.ts`, `solid-block.ts`                    |
| `src/assets/sky.hdr`, `grid.png`         | `node scripts/make-extras-assets.ts`                                   | the script itself                                                  |
| `src/assets/extras-sizes.json`           | `node scripts/measure-extras.ts`, after `pnpm --filter trisolid build` | `packages/trisolid/dist/extras`                                    |
| `src/assets/block-click-test-output.txt` | `node scripts/capture-test-output.ts`                                  | `examples/basic/test/block-click.test.tsx`                         |

After a change to the logo or the block's look, run the scripts in order: `favicon.ts`, `export-block.ts`, then `pnpm og`, since the card shows the block.

## Deploy on Cloudflare Pages

The site is served at https://trisolid.pages.dev. `src/lib/site.ts` holds that URL, so change it there if the domain changes.

Create a Pages project named `trisolid` connected to the GitHub repo, with these build settings. The root directory stays at the repo root, so Pages finds `pnpm-lock.yaml` and installs the whole workspace with pnpm.

| Setting                | Value                                                              |
| ---------------------- | ------------------------------------------------------------------ |
| Production branch      | `main`                                                             |
| Framework preset       | None                                                               |
| Root directory         | empty (the repo root)                                              |
| Build command          | `pnpm --filter "website^..." build && pnpm --filter website build` |
| Build output directory | `website/dist/client`                                              |
| Environment variables  | `NODE_VERSION` = `24`, `PNPM_VERSION` = `12.26.0`                  |

`wrangler.toml` sets the project name and the output directory for `wrangler pages deploy` run from `website/`. `public/_headers` caches the hashed files under `/assets` for a year. Pages serves `docs/install.html` at `/docs/install`, and `404.html` for paths with no page.

Under Settings, Builds, set preview deployments to "None", so only `main` deploys.
