import { useLocation } from '@solidjs/router';
import { type HeadTag, type JSX, useHead } from '@solidjs/web';
import { OG_IMAGE, SITE_NAME, toAbsoluteUrl } from '../lib/site';

function meta(key: string, props: Record<string, string>): HeadTag {
  return { tag: 'meta', key, props };
}

/**
 * Sets the page title, description, canonical link, Open Graph and Twitter card
 * tags. Each tag carries a key, so moving between pages replaces the tags rather
 * than adding to them.
 */
export default function PageMeta(props: { title?: string; description: string }): JSX.Element {
  const location = useLocation();
  useHead(() => {
    const title = props.title ? `${props.title} | ${SITE_NAME}` : SITE_NAME;
    const url = toAbsoluteUrl(location.pathname);
    const image = toAbsoluteUrl(OG_IMAGE.path);
    return [
      { tag: 'title', key: 'title', props: { children: title } },
      { tag: 'link', key: 'canonical', props: { rel: 'canonical', href: url } },
      meta('description', { name: 'description', content: props.description }),
      meta('og:type', { property: 'og:type', content: 'website' }),
      meta('og:site_name', { property: 'og:site_name', content: SITE_NAME }),
      meta('og:title', { property: 'og:title', content: title }),
      meta('og:description', { property: 'og:description', content: props.description }),
      meta('og:url', { property: 'og:url', content: url }),
      meta('og:image', { property: 'og:image', content: image }),
      meta('og:image:width', { property: 'og:image:width', content: String(OG_IMAGE.width) }),
      meta('og:image:height', { property: 'og:image:height', content: String(OG_IMAGE.height) }),
      meta('og:image:alt', { property: 'og:image:alt', content: OG_IMAGE.alt }),
      meta('twitter:card', { name: 'twitter:card', content: 'summary_large_image' }),
      meta('twitter:image', { name: 'twitter:image', content: image }),
    ];
  });
  return null;
}
