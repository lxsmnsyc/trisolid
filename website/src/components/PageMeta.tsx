import { type HeadTag, type JSX, useHead } from '@solidjs/web';

const SITE = 'trisolid';

function meta(key: string, props: Record<string, string>): HeadTag {
  return { tag: 'meta', key, props };
}

/**
 * Sets the page title and description and the Open Graph tags. Each tag carries a key, so moving between pages replaces the tags
 * rather than adding to them.
 */
export default function PageMeta(props: { title?: string; description: string }): JSX.Element {
  useHead(() => {
    const title = props.title ? `${props.title} | ${SITE}` : SITE;
    return [
      { tag: 'title', key: 'title', props: { children: title } },
      meta('description', { name: 'description', content: props.description }),
      meta('og:type', { property: 'og:type', content: 'website' }),
      meta('og:site_name', { property: 'og:site_name', content: SITE }),
      meta('og:title', { property: 'og:title', content: title }),
      meta('og:description', {
        property: 'og:description',
        content: props.description,
      }),
    ];
  });
  return null;
}
