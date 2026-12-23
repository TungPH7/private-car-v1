import { type APIRequestContext, expect } from '@playwright/test';

// What a crawler reads of a page: the response the server sends, before any script runs. The head tags, the JSON-LD and
// the sitemap, read from the text of the response (the SEO sections of the SPECs).

type Attributes = Record<string, string>;
export type JsonNode = Record<string, unknown>;
export type SitemapUrl = { loc: string; links: Record<string, string> };

/** The text of an attribute or of a title as the server wrote it, its HTML entities decoded. */
function decode(text: string): string {
  return text
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'")
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}

/** The HTML of the response of a path, with its status. */
export async function htmlOf(
  request: APIRequestContext,
  url: string,
): Promise<{ status: number; html: string }> {
  const response = await request.get(url);
  return { status: response.status(), html: await response.text() };
}

/** The `<head>` of an HTML document, as the server sent it. */
export function headOf(html: string): string {
  const end = html.indexOf('</head>');
  expect(end).toBeGreaterThan(-1);
  return html.slice(0, end);
}

/** The attributes of every `<tag …>` of the head, such as every `<meta>` or every `<link>`. */
function tagsOf(head: string, tag: 'meta' | 'link'): Attributes[] {
  return [...head.matchAll(new RegExp(`<${tag}\\s([^>]*?)/?>`, 'g'))].map(([, attributes]) =>
    Object.fromEntries(
      [...(attributes ?? '').matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, name, value]) => [
        (name ?? '').toLowerCase(),
        decode(value ?? ''),
      ]),
    ),
  );
}

/** Every `<title>` of the head. */
export function titlesOf(head: string): string[] {
  return [...head.matchAll(/<title>([^<]*)<\/title>/g)].map(([, title]) => decode(title ?? ''));
}

/** The content of each `<meta name|property="…">` of that key, in the order of the head. */
export function metaContents(head: string, key: string): string[] {
  return tagsOf(head, 'meta')
    .filter((meta) => meta.property === key || meta.name === key)
    .map((meta) => meta.content ?? '');
}

/** The href of the canonical, and the hreflang links by hreflang. */
export function linksOf(head: string): { canonical: string[]; hreflang: Record<string, string> } {
  const links = tagsOf(head, 'link');
  return {
    canonical: links.filter((link) => link.rel === 'canonical').map((link) => link.href ?? ''),
    hreflang: Object.fromEntries(
      links
        .filter((link) => link.rel === 'alternate' && link.hreflang)
        .map((link) => [link.hreflang ?? '', link.href ?? '']),
    ),
  };
}

/** The `@graph` of the one JSON-LD of a document. */
export function graphOf(html: string): JsonNode[] {
  const scripts = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(
    ([, body]) => body ?? '',
  );
  expect(scripts).toHaveLength(1);
  return (JSON.parse(scripts[0] ?? '{}') as { '@graph': JsonNode[] })['@graph'];
}

/** Every `<url>` of sitemap.xml: its `<loc>`, and its `xhtml:link` by hreflang. */
export async function sitemapUrlsOf(
  request: APIRequestContext,
  url = '/sitemap.xml',
): Promise<SitemapUrl[]> {
  const { status, html: xml } = await htmlOf(request, url);
  expect(status).toBe(200);
  return [...xml.matchAll(/<url>(.*?)<\/url>/gs)].map(([, body = '']) => ({
    loc: /<loc>([^<]+)<\/loc>/.exec(body)?.[1] ?? '',
    links: Object.fromEntries(
      [
        ...body.matchAll(
          /<xhtml:link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)"\s*\/>/g,
        ),
      ].map(([, hreflang = '', href = '']) => [hreflang, href]),
    ),
  }));
}
