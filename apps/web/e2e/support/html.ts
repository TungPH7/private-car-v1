import { type APIRequestContext, expect } from '@playwright/test';

// Reads the HTML and the sitemap the server sends, before any script runs, as a crawler does: the head, its meta and
// link tags, the JSON-LD and the headings. For the SEO specs of the pages of the web.

export type Attributes = Record<string, string>;
export type JsonNode = Record<string, unknown>;
export type SitemapUrl = { loc: string; links: Record<string, string> };

/** The origin of the base URL of the project. */
export function originOf(baseURL: string | undefined): string {
  if (!baseURL) throw new Error('baseURL is not set');
  return new URL(baseURL).origin;
}

/** The text of an attribute or of a title as the server wrote it, its HTML entities decoded. */
export function decode(text: string): string {
  return text
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'")
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}

/** The HTML of the response of a path, with its status; a redirect is not followed. */
export async function htmlOf(
  request: APIRequestContext,
  path: string,
): Promise<{ status: number; html: string }> {
  const response = await request.get(path, { maxRedirects: 0 });
  return { status: response.status(), html: await response.text() };
}

/** The `<head>` of an HTML document, as the server sent it. */
export function headOf(html: string): string {
  const end = html.indexOf('</head>');
  expect(end).toBeGreaterThan(-1);
  return html.slice(0, end);
}

/** The attributes of every `<tag …>` of a piece of HTML, such as every `<meta>`, `<link>` or `<img>`. */
export function tagsOf(html: string, tag: 'meta' | 'link' | 'img'): Attributes[] {
  return [...html.matchAll(new RegExp(`<${tag}\\s([^>]*?)/?>`, 'g'))].map(([, attributes]) =>
    Object.fromEntries(
      [...(attributes ?? '').matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, name, value]) => [
        (name ?? '').toLowerCase(),
        decode(value ?? ''),
      ]),
    ),
  );
}

/** The content of each `<meta name|property="…">` of that key, in the order of the head. */
export function metaContents(head: string, key: string): string[] {
  return tagsOf(head, 'meta')
    .filter((meta) => meta.property === key || meta.name === key)
    .map((meta) => meta.content ?? '');
}

/** The titles of the head. */
export function titlesOf(head: string): string[] {
  return [...head.matchAll(/<title>([^<]*)<\/title>/g)].map(([, title]) => decode(title ?? ''));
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

/** The level and the text of each heading of a document, in its order, as the server wrote them. */
export function headingsOf(html: string): { level: number; text: string }[] {
  return [...html.matchAll(/<h([1-6])[\s>][^]*?<\/h\1>/g)].map(([heading, level]) => ({
    level: Number(level),
    text: decode(heading.replace(/<[^>]+>/g, '')).trim(),
  }));
}

/** The body of every `<script type="application/ld+json">` of the document. */
export function jsonLdScriptsOf(html: string): string[] {
  return [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(
    ([, body]) => body ?? '',
  );
}

/** The `@graph` of the one JSON-LD of a document. */
export function graphOf(html: string): JsonNode[] {
  const scripts = jsonLdScriptsOf(html);
  expect(scripts).toHaveLength(1);
  return (JSON.parse(scripts[0] ?? '{}') as { '@graph': JsonNode[] })['@graph'];
}

/** The node of a type in a graph. */
export function nodeOf(graph: readonly JsonNode[], type: string): JsonNode | undefined {
  return graph.find((node) => node['@type'] === type);
}

/** Every `<url>` of a sitemap: its `<loc>`, and its `xhtml:link` by hreflang. */
export function sitemapUrlsOf(xml: string): SitemapUrl[] {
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
