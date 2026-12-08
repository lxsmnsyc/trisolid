/**
 * Prerenders every page of the built site into static HTML. `vite build`
 * writes the server handler to `dist/server`. This calls it for each page and
 * writes the answer into `dist/client`, which Cloudflare Pages serves.
 * The client then hydrates the HTML.
 *
 * A doc at `/docs/api` is written to `docs/api.html`, which Cloudflare Pages
 * serves at `/docs/api`. Paths without a page get `404.html`.
 *
 * It also writes the files for agents: `llms.txt` lists every doc,
 * `llms-full.txt` holds them all, and each doc is copied to `docs/<slug>.md`.
 *
 * Usage: `node scripts/prerender.ts` after `vite build`. `pnpm build` runs it.
 */
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse } from 'yaml';
import { SIDEBAR } from '../src/content/sidebar.ts';
import { SITE_NAME, toAbsoluteUrl } from '../src/lib/site.ts';

const ROOT = path.join(import.meta.dirname, '..');
const CLIENT = path.join(ROOT, 'dist', 'client');
const SERVER = path.join(ROOT, 'dist', 'server', 'server.js');
const DOCS = path.join(ROOT, 'src', 'content', 'docs');
const DOC_FILE = /^([\w-]+)\.md$/;

interface Handler {
  handleRequest(request: Request, options?: { renderMode?: 'stream' | 'async' }): Promise<Response>;
}

function isHandler(value: unknown): value is Handler {
  return (
    typeof value === 'object' &&
    value !== null &&
    'handleRequest' in value &&
    typeof value.handleRequest === 'function'
  );
}

/** Every page of the site, with the file it is written to. */
async function listPages(): Promise<{ path: string; file: string }[]> {
  const pages = [
    { path: '/', file: 'index.html' },
    { path: '/404', file: '404.html' },
  ];
  for (const name of await readdir(DOCS)) {
    const match = DOC_FILE.exec(name);
    if (match) {
      pages.push({ path: `/docs/${match[1]}`, file: `docs/${match[1]}.html` });
    }
  }
  return pages;
}

/** Renders one page and writes it to its file. */
async function prerenderPage(page: { path: string; file: string }, render: Handler): Promise<void> {
  // `async` waits for every boundary, so the file holds the whole page and
  // no streaming scripts.
  const response = await render.handleRequest(new Request(new URL(page.path, 'http://localhost')), {
    renderMode: 'async',
  });
  if (!response.ok) {
    throw new Error(`Prerendering ${page.path} failed: the handler answered ${response.status}`);
  }
  const file = path.join(CLIENT, page.file);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, await response.text());
  process.stdout.write(`Wrote ${path.relative(ROOT, file)}\n`);
}

const handler: unknown = await import(pathToFileURL(SERVER).href);
if (!isHandler(handler)) {
  throw new TypeError(`${SERVER} has no handleRequest`);
}

const jobs: Promise<void>[] = [];
for (const page of await listPages()) {
  jobs.push(prerenderPage(page, handler));
}
await Promise.all(jobs);

interface Doc {
  slug: string;
  title: string;
  description: string;
  body: string;
}

const FRONTMATTER = /^---\n([\s\S]*?)\n---\n/;

/** Reads one doc and splits its frontmatter from its Markdown body. */
async function readDoc(slug: string): Promise<Doc> {
  const source = await readFile(path.join(DOCS, `${slug}.md`), 'utf8');
  const match = FRONTMATTER.exec(source);
  if (!match) {
    throw new Error(`${slug}.md has no frontmatter`);
  }
  const data: unknown = parse(match[1]);
  if (
    typeof data !== 'object' ||
    data === null ||
    !('title' in data) ||
    typeof data.title !== 'string' ||
    !('description' in data) ||
    typeof data.description !== 'string'
  ) {
    throw new Error(`${slug}.md needs a title and a description`);
  }
  return {
    slug,
    title: data.title,
    description: data.description,
    body: source.slice(match[0].length).trim(),
  };
}

/** One doc as plain Markdown, headed by its title and description. */
function toMarkdown(doc: Doc): string {
  return `# ${doc.title}\n\n> ${doc.description}\n\n${doc.body}\n`;
}

/** Writes llms.txt, llms-full.txt and a Markdown copy of each doc, in sidebar order. */
async function writeAgentFiles(): Promise<void> {
  const index = [
    `# ${SITE_NAME}`,
    '',
    '> Three.js scenes as plain Solid 2.0 components. When a signal changes, trisolid sets that one Three.js property, with no re-render and no custom renderer.',
    '',
    'Each link below is the Markdown source of one docs page.',
  ];
  const full: string[] = [];
  for (const section of SIDEBAR) {
    index.push('', `## ${section.title}`, '');
    for (const slug of section.pages) {
      // Each doc goes in the index, in the full file, and in a file of its own.
      const doc = await readDoc(slug);
      const markdown = toMarkdown(doc);
      index.push(`- [${doc.title}](${toAbsoluteUrl(`/docs/${slug}.md`)}): ${doc.description}`);
      full.push(markdown);
      await writeFile(path.join(CLIENT, 'docs', `${slug}.md`), markdown);
    }
  }
  await writeFile(path.join(CLIENT, 'llms.txt'), `${index.join('\n')}\n`);
  await writeFile(path.join(CLIENT, 'llms-full.txt'), full.join('\n---\n\n'));
  process.stdout.write('Wrote dist/client/llms.txt, llms-full.txt and docs/*.md\n');
}

await writeAgentFiles();
