// @vitest-environment node
import { describe, expect, test } from 'vitest';

import { siteGraphLd } from '~/lib/seo/structured-data';

// The JSON-LD of the web: one `@graph` per page, with Organization, WebSite and, on an indexed page, WebPage, each with
// an absolute and fixed `@id` (SEO section of the SPEC of PCAR-8, USR-HOME01 "Technical"). Checked on the serialized
// JSON, what a crawler reads. The origin is the server variable SITE_URL of vitest.config.ts: t3-env refuses to read a
// server variable where there is a window, hence the node environment.

const ORIGIN = 'https://site.example.test';

type Node = Record<string, unknown>;

/** The graph as a crawler reads it: serialized, then parsed. */
function parsed(graph: unknown): { '@context': string; '@graph': Node[] } {
  return JSON.parse(JSON.stringify(graph)) as { '@context': string; '@graph': Node[] };
}

function nodeOf(graph: unknown, type: string): Node | undefined {
  return parsed(graph)['@graph'].find((node) => node['@type'] === type);
}

const HOME_EN = {
  url: `${ORIGIN}/en`,
  name: 'Private car with driver in Central Vietnam',
  description:
    'Private car with driver in Central Vietnam: Da Nang, Hoi An, Hue. Airport transfers, Hai Van Pass, day trips, fixed price per car. Chat with us to book.',
  inLanguage: 'en',
};

describe('siteGraphLd', () => {
  test('gives the graph of the home page /en of the SPEC, word for word', () => {
    expect(
      parsed(
        siteGraphLd({ brandName: 'Lantern Drivers', telephone: '+84905000000', webPage: HOME_EN }),
      ),
    ).toEqual({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Organization',
          '@id': `${ORIGIN}/#organization`,
          name: 'Lantern Drivers',
          url: `${ORIGIN}/`,
          telephone: '+84905000000',
        },
        {
          '@type': 'WebSite',
          '@id': `${ORIGIN}/#website`,
          name: 'Lantern Drivers',
          url: `${ORIGIN}/`,
          inLanguage: ['en', 'vi', 'ko', 'zh-Hans', 'ja', 'fr'],
          publisher: { '@id': `${ORIGIN}/#organization` },
        },
        {
          '@type': 'WebPage',
          '@id': `${ORIGIN}/en#webpage`,
          url: `${ORIGIN}/en`,
          name: 'Private car with driver in Central Vietnam',
          description: HOME_EN.description,
          inLanguage: 'en',
          isPartOf: { '@id': `${ORIGIN}/#website` },
          about: { '@id': `${ORIGIN}/#organization` },
        },
      ],
    });
  });

  test('AC30 names the Organization and the WebSite after the brand of the configuration', () => {
    const graph = siteGraphLd({ brandName: 'Hoi An Cars' });

    expect(nodeOf(graph, 'Organization')).toMatchObject({ name: 'Hoi An Cars' });
    expect(nodeOf(graph, 'WebSite')).toMatchObject({ name: 'Hoi An Cars' });
  });

  test('AC31 leaves the telephone out when the phone channel has no value', () => {
    expect(
      nodeOf(siteGraphLd({ brandName: 'Lantern Drivers' }), 'Organization'),
    ).not.toHaveProperty('telephone');
  });

  test('has no WebPage on a page that is not indexed, such as the 404 page', () => {
    const graph = parsed(siteGraphLd({ brandName: 'Lantern Drivers' }));

    expect(graph['@graph'].map((node) => node['@type'])).toEqual(['Organization', 'WebSite']);
  });

  test('gives the WebPage of /vi its own @id, url and language, and leaves the site-wide entities alike', () => {
    const graph = siteGraphLd({
      brandName: 'Lantern Drivers',
      webPage: { ...HOME_EN, url: `${ORIGIN}/vi`, inLanguage: 'vi' },
    });

    expect(nodeOf(graph, 'WebPage')).toMatchObject({
      '@id': `${ORIGIN}/vi#webpage`,
      url: `${ORIGIN}/vi`,
      inLanguage: 'vi',
    });
    expect(nodeOf(graph, 'WebSite')).toMatchObject({ '@id': `${ORIGIN}/#website` });
  });

  test('points every @id it refers to at an entity of the graph', () => {
    const graph = parsed(siteGraphLd({ brandName: 'Lantern Drivers', webPage: HOME_EN }));
    const ids = new Set(graph['@graph'].map((node) => node['@id']));
    const references = JSON.stringify(graph['@graph'])
      .match(/\{"@id":"[^"]+"\}/g)
      ?.map((reference) => (JSON.parse(reference) as { '@id': string })['@id']);

    expect(references).toHaveLength(3);
    for (const reference of references ?? []) expect(ids).toContain(reference);
  });

  // Epic PCAR-52, the route list (USR-ROUT01 "Technical"): CollectionPage and BreadcrumbList Home → Routes, no ItemList.
  const ROUTES_EN = {
    type: 'CollectionPage' as const,
    url: `${ORIGIN}/en/routes`,
    name: 'Private car routes: Da Nang, Hoi An, Hue',
    description:
      'Fixed price per car on every route between Da Nang, Hoi An and Hue, in 4- or 7-seat cars. See prices in VND and USD, then message us to book your ride.',
    inLanguage: 'en',
    breadcrumb: [
      { name: 'Home', url: `${ORIGIN}/en` },
      { name: 'Routes', url: `${ORIGIN}/en/routes` },
    ],
  };

  test('gives the route list a CollectionPage of the SPEC, with its breadcrumb', () => {
    const graph = siteGraphLd({ brandName: 'Lantern Drivers', webPage: ROUTES_EN });

    expect(nodeOf(graph, 'CollectionPage')).toEqual({
      '@type': 'CollectionPage',
      '@id': `${ORIGIN}/en/routes#webpage`,
      url: `${ORIGIN}/en/routes`,
      name: ROUTES_EN.name,
      description: ROUTES_EN.description,
      inLanguage: 'en',
      isPartOf: { '@id': `${ORIGIN}/#website` },
      breadcrumb: { '@id': `${ORIGIN}/en/routes#breadcrumb` },
    });
    expect(nodeOf(graph, 'WebPage')).toBeUndefined();
  });

  test('gives the route list a BreadcrumbList Home → Routes, at positions 1 and 2, with absolute URLs', () => {
    const graph = siteGraphLd({ brandName: 'Lantern Drivers', webPage: ROUTES_EN });

    expect(nodeOf(graph, 'BreadcrumbList')).toEqual({
      '@type': 'BreadcrumbList',
      '@id': `${ORIGIN}/en/routes#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${ORIGIN}/en` },
        { '@type': 'ListItem', position: 2, name: 'Routes', item: `${ORIGIN}/en/routes` },
      ],
    });
  });

  test('gives the route list the Organization and the WebSite, and no ItemList', () => {
    const types = parsed(siteGraphLd({ brandName: 'Lantern Drivers', webPage: ROUTES_EN }))[
      '@graph'
    ].map((node) => node['@type']);

    expect(types).toEqual(['Organization', 'WebSite', 'CollectionPage', 'BreadcrumbList']);
  });

  test('points every @id of the route list at an entity of the graph', () => {
    const graph = parsed(siteGraphLd({ brandName: 'Lantern Drivers', webPage: ROUTES_EN }));
    const ids = new Set(graph['@graph'].map((node) => node['@id']));
    const references = JSON.stringify(graph['@graph'])
      .match(/\{"@id":"[^"]+"\}/g)
      ?.map((reference) => (JSON.parse(reference) as { '@id': string })['@id']);

    expect(references).toHaveLength(3);
    for (const reference of references ?? []) expect(ids).toContain(reference);
  });

  test('never has a rating, a review, or a logo of the template', () => {
    const json = JSON.stringify(
      siteGraphLd({ brandName: 'Lantern Drivers', telephone: '+84905000000', webPage: HOME_EN }),
    );

    expect(json).not.toMatch(/aggregateRating|"review"|"logo"|icon\.svg/);
  });
});
