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

  // Epic PCAR-152, About us (USR-INFO01 of the SEO section): AboutPage `about` the Organization, with its breadcrumb,
  // and the photo of the page when it has one.
  const ABOUT_EN = {
    type: 'AboutPage' as const,
    url: `${ORIGIN}/en/about`,
    name: 'About our local drivers in Central Vietnam',
    description: 'Meet the local drivers behind your private car.',
    inLanguage: 'en',
    breadcrumb: [
      { name: 'Home', url: `${ORIGIN}/en` },
      { name: 'About us', url: `${ORIGIN}/en/about` },
    ],
  };

  test('AC28 gives About us an AboutPage about the Organization, with its breadcrumb and no image', () => {
    const graph = siteGraphLd({ brandName: 'Lantern Drivers', webPage: ABOUT_EN });

    expect(nodeOf(graph, 'AboutPage')).toEqual({
      '@type': 'AboutPage',
      '@id': `${ORIGIN}/en/about#webpage`,
      url: `${ORIGIN}/en/about`,
      name: ABOUT_EN.name,
      description: ABOUT_EN.description,
      inLanguage: 'en',
      isPartOf: { '@id': `${ORIGIN}/#website` },
      breadcrumb: { '@id': `${ORIGIN}/en/about#breadcrumb` },
      about: { '@id': `${ORIGIN}/#organization` },
    });
    expect(nodeOf(graph, 'WebPage')).toBeUndefined();
    expect(nodeOf(graph, 'ImageObject')).toBeUndefined();
  });

  test('AC28 points About us at its photo, an ImageObject with its real size', () => {
    const primaryImage = { url: `${ORIGIN}/media/photo.jpg`, width: 1600, height: 1200 };
    const graph = siteGraphLd({
      brandName: 'Lantern Drivers',
      webPage: { ...ABOUT_EN, primaryImage },
    });

    expect(nodeOf(graph, 'AboutPage')).toMatchObject({
      primaryImageOfPage: { '@id': `${ORIGIN}/en/about#primaryimage` },
    });
    expect(nodeOf(graph, 'ImageObject')).toEqual({
      '@type': 'ImageObject',
      '@id': `${ORIGIN}/en/about#primaryimage`,
      ...primaryImage,
    });
  });

  // Epic PCAR-52, the route page (USR-ROUT02 "Technical"): WebPage with mainEntity → Product, breadcrumb →
  // BreadcrumbList Home → Routes → the route, primaryImageOfPage → ImageObject; Product with one Offer per car with a
  // price, in VND only, and no availability, rating or review.
  const ROUTE_URL = `${ORIGIN}/en/routes/da-nang-to-hoi-an`;
  const ROUTE_DESCRIPTION =
    'Da Nang to Hoi An by private car: about 1 hour, 30 km. Fixed price per car in a 4- or 7-seat car, with a local driver. Message us to book your ride today.';
  const ROUTE_EN = {
    url: ROUTE_URL,
    name: 'Da Nang to Hoi An Private Car with Driver',
    description: ROUTE_DESCRIPTION,
    inLanguage: 'en',
    breadcrumb: [
      { name: 'Home', url: `${ORIGIN}/en` },
      { name: 'Routes', url: `${ORIGIN}/en/routes` },
      { name: 'Da Nang to Hoi An private car', url: ROUTE_URL },
    ],
    primaryImage: { url: `${ORIGIN}/media/${'a'.repeat(32)}.jpg`, width: 1200, height: 630 },
    product: {
      name: 'Da Nang to Hoi An private car',
      description: ROUTE_DESCRIPTION,
      offers: [
        {
          name: '4-seat car',
          description: 'Price per car. Fits up to 3 passengers.',
          priceVnd: 1_200_000,
        },
        {
          name: '7-seat car',
          description: 'Price per car. Fits up to 6 passengers.',
          priceVnd: 1_500_000,
        },
      ],
    },
  };

  test('gives the route page /en of Da Nang → Hoi An the graph of the SPEC, word for word', () => {
    const coverUrl = ROUTE_EN.primaryImage.url;

    expect(
      parsed(siteGraphLd({ brandName: 'Lantern Drivers', webPage: ROUTE_EN }))['@graph'].slice(2),
    ).toEqual([
      {
        '@type': 'WebPage',
        '@id': `${ROUTE_URL}#webpage`,
        url: ROUTE_URL,
        name: 'Da Nang to Hoi An Private Car with Driver',
        description: ROUTE_DESCRIPTION,
        inLanguage: 'en',
        isPartOf: { '@id': `${ORIGIN}/#website` },
        breadcrumb: { '@id': `${ROUTE_URL}#breadcrumb` },
        mainEntity: { '@id': `${ROUTE_URL}#product` },
        primaryImageOfPage: { '@id': `${ROUTE_URL}#primaryimage` },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${ROUTE_URL}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${ORIGIN}/en` },
          { '@type': 'ListItem', position: 2, name: 'Routes', item: `${ORIGIN}/en/routes` },
          {
            '@type': 'ListItem',
            position: 3,
            name: 'Da Nang to Hoi An private car',
            item: ROUTE_URL,
          },
        ],
      },
      {
        '@type': 'ImageObject',
        '@id': `${ROUTE_URL}#primaryimage`,
        url: coverUrl,
        width: 1200,
        height: 630,
      },
      {
        '@type': 'Product',
        '@id': `${ROUTE_URL}#product`,
        name: 'Da Nang to Hoi An private car',
        description: ROUTE_DESCRIPTION,
        image: coverUrl,
        brand: { '@type': 'Brand', name: 'Lantern Drivers' },
        offers: [
          {
            '@type': 'Offer',
            name: '4-seat car',
            description: 'Price per car. Fits up to 3 passengers.',
            price: '1200000',
            priceCurrency: 'VND',
            url: ROUTE_URL,
            seller: { '@id': `${ORIGIN}/#organization` },
          },
          {
            '@type': 'Offer',
            name: '7-seat car',
            description: 'Price per car. Fits up to 6 passengers.',
            price: '1500000',
            priceCurrency: 'VND',
            url: ROUTE_URL,
            seller: { '@id': `${ORIGIN}/#organization` },
          },
        ],
      },
    ]);
  });

  test('names the brand of the Product after the brand of the configuration', () => {
    expect(
      nodeOf(siteGraphLd({ brandName: 'Hoi An Cars', webPage: ROUTE_EN }), 'Product'),
    ).toMatchObject({ brand: { '@type': 'Brand', name: 'Hoi An Cars' } });
  });

  test('leaves out the ImageObject, the image of the Product and primaryImageOfPage for a route with no cover', () => {
    const { primaryImage: _cover, ...noCover } = ROUTE_EN;
    const graph = siteGraphLd({ brandName: 'Lantern Drivers', webPage: noCover });

    expect(parsed(graph)['@graph'].map((node) => node['@type'])).toEqual([
      'Organization',
      'WebSite',
      'WebPage',
      'BreadcrumbList',
      'Product',
    ]);
    expect(nodeOf(graph, 'WebPage')).not.toHaveProperty('primaryImageOfPage');
    expect(nodeOf(graph, 'Product')).not.toHaveProperty('image');
  });

  test('gives a route with one price one Offer', () => {
    const graph = siteGraphLd({
      brandName: 'Lantern Drivers',
      webPage: {
        ...ROUTE_EN,
        product: { ...ROUTE_EN.product, offers: ROUTE_EN.product.offers.slice(0, 1) },
      },
    });

    expect(nodeOf(graph, 'Product')?.offers).toHaveLength(1);
  });

  test('AC28 is not about the Organization on a policy, which has a breadcrumb: only the home page is', () => {
    const graph = siteGraphLd({
      brandName: 'Lantern Drivers',
      webPage: {
        url: `${ORIGIN}/en/terms`,
        name: 'Terms of service for private car bookings',
        description: 'Prices, payment, changes.',
        inLanguage: 'en',
        breadcrumb: [
          { name: 'Home', url: `${ORIGIN}/en` },
          { name: 'Terms', url: `${ORIGIN}/en/terms` },
        ],
      },
    })['@graph'];

    expect(graph.map((node) => (node as { '@type': string })['@type'])).toEqual([
      'Organization',
      'WebSite',
      'WebPage',
      'BreadcrumbList',
    ]);
    expect(graph[2]).not.toHaveProperty('about');
  });

  test('AC28 is a ContactPage about the Organization on the Contact page, with its email and its address there only', () => {
    const contactPage = {
      type: 'ContactPage',
      url: `${ORIGIN}/en/contact`,
      name: 'Contact our drivers in Da Nang and Hoi An',
      description: 'Chat on the app you already use.',
      inLanguage: 'en',
      breadcrumb: [
        { name: 'Home', url: `${ORIGIN}/en` },
        { name: 'Contact', url: `${ORIGIN}/en/contact` },
      ],
    } as const;
    const withDetails = siteGraphLd({
      brandName: 'Lantern Drivers',
      email: 'hello@example.com',
      address: '1 Example Street, Da Nang',
      webPage: contactPage,
    });

    expect(nodeOf(withDetails, 'Organization')).toMatchObject({
      email: 'hello@example.com',
      address: '1 Example Street, Da Nang',
    });
    expect(nodeOf(withDetails, 'ContactPage')).toMatchObject({
      '@id': `${ORIGIN}/en/contact#webpage`,
      about: { '@id': `${ORIGIN}/#organization` },
      breadcrumb: { '@id': `${ORIGIN}/en/contact#breadcrumb` },
    });
    expect(nodeOf(withDetails, 'BreadcrumbList')?.itemListElement).toHaveLength(2);

    const without = nodeOf(
      siteGraphLd({ brandName: 'Lantern Drivers', webPage: contactPage }),
      'Organization',
    );
    expect(without).not.toHaveProperty('email');
    expect(without).not.toHaveProperty('address');
  });

  test('is not about the Organization on a route page, whose main entity is the Product', () => {
    expect(
      nodeOf(siteGraphLd({ brandName: 'Lantern Drivers', webPage: ROUTE_EN }), 'WebPage'),
    ).not.toHaveProperty('about');
  });

  test('points every @id of the route page at an entity of the graph', () => {
    const graph = parsed(siteGraphLd({ brandName: 'Lantern Drivers', webPage: ROUTE_EN }));
    const ids = new Set(graph['@graph'].map((node) => node['@id']));
    const references = JSON.stringify(graph['@graph'])
      .match(/\{"@id":"[^"]+"\}/g)
      ?.map((reference) => (JSON.parse(reference) as { '@id': string })['@id']);

    // publisher, isPartOf, breadcrumb, mainEntity, primaryImageOfPage and the seller of each of the two Offers.
    expect(references).toHaveLength(7);
    for (const reference of references ?? []) expect(ids).toContain(reference);
  });

  test('has no availability, rating, review, FAQ or USD price on a route page', () => {
    const json = JSON.stringify(siteGraphLd({ brandName: 'Lantern Drivers', webPage: ROUTE_EN }));

    expect(json).not.toMatch(/availability|aggregateRating|"review"|FAQPage|"USD"/);
  });

  test('never has a rating, a review, or a logo of the template', () => {
    const json = JSON.stringify(
      siteGraphLd({ brandName: 'Lantern Drivers', telephone: '+84905000000', webPage: HOME_EN }),
    );

    expect(json).not.toMatch(/aggregateRating|"review"|"logo"|icon\.svg/);
  });
});
