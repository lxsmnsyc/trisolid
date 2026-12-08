# website

The trisolid docs site: Solid 2.0 in start mode, prerendered to static HTML.

## Commands

- `pnpm dev`: the dev server.
- `pnpm build`: build the site and prerender every page into `dist/client`. It also writes `llms.txt`, `llms-full.txt` and a Markdown copy of each doc.
- `node scripts/og-image.ts`: rewrite the share image `public/og.png` from the built hero. Run it after `pnpm build` when the hero changes.

## Deploy on Cloudflare Pages

The site is served at https://trisolid.pages.dev. `src/lib/site.ts` holds that URL, so change it there if the domain changes.

Create a Pages project named `trisolid` connected to the GitHub repo, with these build settings:

| Setting                | Value                                             |
| ---------------------- | ------------------------------------------------- |
| Production branch      | `main`                                            |
| Root directory         | `website`                                         |
| Build command          | `pnpm --filter "website^..." build && pnpm build` |
| Build output directory | `dist/client`                                     |
| Environment variable   | `NODE_VERSION` = `22.18.0` or later               |

`wrangler.toml` sets the project name and the output directory. `public/_headers` caches the hashed files under `/assets` for a year. Pages serves `docs/install.html` at `/docs/install`, and `404.html` for paths with no page.

Under Settings, Builds, set preview deployments to "None", so only `main` deploys.
