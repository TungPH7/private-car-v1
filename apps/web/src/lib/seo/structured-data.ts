import {
  type AboutPage,
  type BreadcrumbList,
  type CollectionPage,
  type ContactPage,
  type Graph,
  type Offer,
  type Organization,
  type Product,
  type Thing,
  type WebPage,
  type WebSite,
} from 'schema-dts';

import { localeSettings, locales } from '~/config/i18n';
import { getSiteUrl } from '~/lib/seo/site-url';

// schema-dts (the schema.org types Google publishes) checks every @type and property at typecheck. Each page has one
// `<script type="application/ld+json">` holding one `@graph`, whose entities point at one another by an absolute and
// fixed `@id` (SEO section of the SPEC of PCAR-8, "Chung cho mọi trang của web" and USR-HOME01 "Technical").

const CONTEXT = 'https://schema.org';

/** The one currency of an Offer: the prices of the admin are in VND, and an Offer has one currency (USR-ROUT02). */
const OFFER_CURRENCY = 'VND';

/** One step of the breadcrumb of a page, from the home page to the page itself. */
export interface BreadcrumbLdItem {
  /** The name of the step in the language of the page, such as "Home" or "Routes". */
  name: string;
  /** The absolute URL of the step. */
  url: string;
}

/** An image of a page at its absolute URL, with its size in pixels. */
export interface ImageLdInput {
  /** The absolute URL of the image on the host of the web, such as `{origin}/media/<key>.jpg`. */
  url: string;
  width: number;
  height: number;
}

/** One Offer of a Product: one car with a price (USR-ROUT02 "Technical"). */
export interface OfferLdInput {
  /** The name of the car in the language of the page, such as "4-seat car". */
  name: string;
  /** What the price is in the language of the page, such as "Price per car. Fits up to 3 passengers.". */
  description: string;
  /** The price in whole VND, as the page shows it. */
  priceVnd: number;
}

/** The Product a page is about, such as the private car of a route (USR-ROUT02 "Technical"). */
export interface ProductLdInput {
  /** The name of the product: the H1 of the page. */
  name: string;
  /** The meta description of the page. */
  description: string;
  /** One Offer per car with a price, in the order of the page. */
  offers: readonly OfferLdInput[];
}

/** The WebPage of an indexed page: its canonical URL, its title without the brand, its meta description. */
export interface WebPageLdInput {
  /**
   * `WebPage` by default; `CollectionPage` for a page that lists other pages, such as the route list (USR-ROUT01);
   * `AboutPage` for About us, and `ContactPage` for the Contact page (USR-INFO01, USR-INFO02 of PCAR-152). Only the
   * WebPage of the home page (USR-HOME01 of PCAR-8), the AboutPage and the ContactPage are `about` the Organization.
   */
  type?: 'WebPage' | 'CollectionPage' | 'AboutPage' | 'ContactPage';
  /** The breadcrumb of the page, its own step last: a BreadcrumbList in the graph, which the page points at. */
  breadcrumb?: readonly BreadcrumbLdItem[];
  /** The absolute canonical URL of the page, such as `https://…/en`. */
  url: string;
  /** The title of the page, the `%s` of its `<title>`, without the brand. */
  name: string;
  /** The meta description of the page. */
  description: string;
  /** The BCP 47 tag of the language of the page, as its `<html lang>`. */
  inLanguage: string;
  /** The Product the page is about, its `mainEntity`, such as on a route page. The WebPage is then not `about` the Organization. */
  product?: ProductLdInput | undefined;
  /** The main image of the page, its `primaryImageOfPage`, and the `image` of its Product: the cover of a route. */
  primaryImage?: ImageLdInput | undefined;
}

export interface SiteGraphLdInput {
  /** The brand name of the configuration (AC30). */
  brandName: string;
  /** The phone channel in E.164 form, only when it has a well-formed value (AC31). */
  telephone?: string | undefined;
  /** The email of the admin, on the page that shows it only: the Contact page (USR-INFO02 of PCAR-152). */
  email?: string | undefined;
  /** The address of the admin, word for word, on the page that shows it only: the Contact page. */
  address?: string | undefined;
  /** The WebPage of an indexed page; none on a page that is not indexed, such as the 404 page. */
  webPage?: WebPageLdInput | undefined;
}

/**
 * The ImageObject of the main image of a page. schema-dts types `width` and `height` as a Distance, a text; the SPEC of
 * PCAR-52 writes the pixels as numbers, as the examples of Google do, so this one node has a type of its own.
 */
export interface PixelImageObject {
  '@type': 'ImageObject';
  '@id': string;
  url: string;
  width: number;
  height: number;
}

/** The JSON-LD document of a page: one `@graph` of schema.org entities. */
export interface SiteGraph extends Omit<Graph, '@graph'> {
  '@graph': readonly (Thing | PixelImageObject)[];
}

/**
 * The `@graph` of a page of the web: the Organization and the WebSite, the same on every page, and the WebPage of an
 * indexed page.
 *  - The Organization and the WebSite are named after the brand of the configuration (AC30), and their `url` is the
 *    root of the domain, `{origin}/`: Google reads the site name at the domain level only.
 *  - The Organization has a `telephone` only when the phone channel has a value (AC31). No `logo` yet (the wordmark is
 *    text, and `/icon.svg` of the template is not the logo of the brand), no `sameAs`, and never a rating or a review.
 *  - The Contact page alone adds the `email` and the `address` it shows, and no LocalBusiness nor opening hours.
 */
export function siteGraphLd({
  brandName,
  telephone,
  email,
  address,
  webPage,
}: SiteGraphLdInput): SiteGraph {
  const origin = getSiteUrl();
  const organizationId = `${origin}/#organization`;
  const webSiteId = `${origin}/#website`;

  const organization: Organization = {
    '@type': 'Organization',
    '@id': organizationId,
    name: brandName,
    url: `${origin}/`,
    ...(telephone ? { telephone } : {}),
    ...(email ? { email } : {}),
    ...(address ? { address } : {}),
  };
  const webSite: WebSite = {
    '@type': 'WebSite',
    '@id': webSiteId,
    name: brandName,
    url: `${origin}/`,
    inLanguage: locales.map((locale) => localeSettings[locale].languageTag),
    publisher: { '@id': organizationId },
  };
  const page = webPage ? pageLd(webPage, webSiteId, organizationId, brandName) : [];

  return { '@context': CONTEXT, '@graph': [organization, webSite, ...page] };
}

/**
 * The page entity of an indexed page, then its BreadcrumbList, the ImageObject of its main image and its Product, each
 * when the page has one:
 *  - a WebPage `about` the Organization, as the home page of PCAR-8;
 *  - or a CollectionPage, as the route list (USR-ROUT01 "Technical"): `@id` `{url}#webpage`, `name`, `description`,
 *    `inLanguage` and `breadcrumb`, and no ItemList, for which Google shows no rich result on this kind of page;
 *  - or a WebPage whose `mainEntity` is a Product, as a route page (USR-ROUT02 "Technical"), with its
 *    `primaryImageOfPage` when it has a cover;
 *  - or a ContactPage `about` the Organization, with its breadcrumb (USR-INFO02 of PCAR-152);
 *  - or a WebPage with its breadcrumb alone, as a policy (USR-INFO05 of PCAR-152);
 *  - or an AboutPage `about` the Organization, with its breadcrumb, and its `primaryImageOfPage` when it has a photo
 *    (USR-INFO01 of PCAR-152);
 *  - the BreadcrumbList `{url}#breadcrumb`, with the positions 1, 2… and the absolute URL of each step.
 */
function pageLd(
  webPage: WebPageLdInput,
  webSiteId: string,
  organizationId: string,
  brandName: string,
): (
  | WebPage
  | CollectionPage
  | AboutPage
  | ContactPage
  | BreadcrumbList
  | PixelImageObject
  | Product
)[] {
  const breadcrumbId = `${webPage.url}#breadcrumb`;
  const productId = `${webPage.url}#product`;
  const imageId = `${webPage.url}#primaryimage`;
  const { product, primaryImage } = webPage;
  const common = {
    '@id': `${webPage.url}#webpage`,
    url: webPage.url,
    name: webPage.name,
    description: webPage.description,
    inLanguage: webPage.inLanguage,
    isPartOf: { '@id': webSiteId },
    ...(webPage.breadcrumb ? { breadcrumb: { '@id': breadcrumbId } } : {}),
    ...(product ? { mainEntity: { '@id': productId } } : {}),
    ...(primaryImage ? { primaryImageOfPage: { '@id': imageId } } : {}),
  };
  const type = webPage.type ?? 'WebPage';
  const isAboutOrganization =
    type === 'AboutPage' ||
    type === 'ContactPage' ||
    (type === 'WebPage' && !product && !webPage.breadcrumb);
  const page: WebPage | CollectionPage | AboutPage | ContactPage = {
    '@type': type,
    ...common,
    ...(isAboutOrganization ? { about: { '@id': organizationId } } : {}),
  };

  const breadcrumb: BreadcrumbList[] = webPage.breadcrumb
    ? [
        {
          '@type': 'BreadcrumbList',
          '@id': breadcrumbId,
          itemListElement: webPage.breadcrumb.map((step, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: step.name,
            item: step.url,
          })),
        },
      ]
    : [];
  const image: PixelImageObject[] = primaryImage
    ? [{ '@type': 'ImageObject', '@id': imageId, ...primaryImage }]
    : [];
  const products: Product[] = product
    ? [
        productLd(product, {
          id: productId,
          url: webPage.url,
          image: primaryImage?.url,
          brandName,
          organizationId,
        }),
      ]
    : [];
  return [page, ...breadcrumb, ...image, ...products];
}

/**
 * The Product of a page (USR-ROUT02 "Technical"): its name, the meta description, the cover when there is one, the brand
 * of the configuration, and one Offer per car with a price. Each Offer has the price in VND as the page shows it, and
 * the Organization as seller: no USD (one currency per Offer), no `availability` (a car is free or not by the date the
 * guest asks), and never a rating or a review.
 */
function productLd(
  product: ProductLdInput,
  page: {
    id: string;
    url: string;
    image: string | undefined;
    brandName: string;
    organizationId: string;
  },
): Product {
  const offers: Offer[] = product.offers.map((offer) => ({
    '@type': 'Offer',
    name: offer.name,
    description: offer.description,
    price: String(offer.priceVnd),
    priceCurrency: OFFER_CURRENCY,
    url: page.url,
    seller: { '@id': page.organizationId },
  }));
  return {
    '@type': 'Product',
    '@id': page.id,
    name: product.name,
    description: product.description,
    ...(page.image ? { image: page.image } : {}),
    brand: { '@type': 'Brand', name: page.brandName },
    offers,
  };
}
