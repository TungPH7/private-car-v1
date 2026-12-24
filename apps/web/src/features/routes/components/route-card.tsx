import { PlaneIcon } from '~/components/icon';
import { MediaImage } from '~/components/media-image';
import { useRouteCard } from '~/features/routes/components/use-route-card';
import { VndLines } from '~/features/routes/components/vnd-lines';
import { Link } from '~/i18n/navigation';
import { type RouteSummary } from '~/lib/routes/route-schema';

/** How the image of a card loads: first (the first card), at once (the second one), or lazily (every other one). */
export type RouteCardImageLoading = 'priority' | 'eager' | 'lazy';

export interface RouteCardProps {
  readonly route: RouteSummary;
  /** The exchange rate of the admin, or `null` when it has none: the card shows VND only (AC25). */
  readonly vndPerUsd: number | null;
  /** H2 on the list of routes (USR-ROUT01.9), H3 under "More routes from …" (USR-ROUT02.18); both look the same. */
  readonly headingLevel: 2 | 3;
  /** How wide the card shows on each screen size, from which the browser picks the width of its image. */
  readonly sizes: string;
  readonly imageLoading?: RouteCardImageLoading;
}

/**
 * The card of a route (USR-ROUT01.6–.11, `ld-route-card` of routes.css): a photo of 4:5, the cover of the route or the
 * ld-photo placeholder, with its text from the bottom up in white on the photo-shade. The whole card is one link to the
 * route page by the slug of the language: the link is on the name, and covers the card, so the card has one tab stop
 * named by the route, and its image has an empty alt (SEO section of the SPEC, USR-ROUT01 [7]). A server component.
 */
export function RouteCard({
  route,
  vndPerUsd,
  headingLevel,
  sizes,
  imageLoading = 'lazy',
}: RouteCardProps) {
  const text = useRouteCard(route, vndPerUsd);
  const Heading = headingLevel === 2 ? 'h2' : 'h3';

  return (
    <article className="ld-route-card">
      {/* USR-ROUT01.7 */}
      <MediaImage
        image={route.coverImage}
        alt=""
        sizes={sizes}
        className="ld-route-card__media"
        priority={imageLoading === 'priority'}
        eager={imageLoading === 'eager'}
      />
      {/* USR-ROUT01.8: only when the origin is an airport. */}
      {text.badge === null ? null : (
        <span className="ld-route-card__badge ld-glass-thick">
          <PlaneIcon />
          {text.badge}
        </span>
      )}
      <div className="ld-route-card__body">
        {/* USR-ROUT01.9 */}
        <Heading className="ld-route-card__title">
          <Link className="ld-route-card__link" href={`/routes/${route.slug}`}>
            {text.title}
          </Link>
        </Heading>
        {/* USR-ROUT01.10 */}
        <p className="ld-route-card__meta">{text.meta}</p>
        {/* USR-ROUT01.11: one column per car with a price (AC24), "VND" under its number. */}
        <dl className="ld-route-card__prices">
          {text.prices.map((price) => (
            <div key={price.vehicleType} className="ld-route-card__price">
              <dt className="ld-route-card__seats">{price.label}</dt>
              <VndLines {...price.vndParts} />
              {price.usd === null ? null : (
                <dd className="ld-route-card__usd" aria-label={price.usd.label}>
                  {price.usd.text}
                </dd>
              )}
            </div>
          ))}
        </dl>
      </div>
    </article>
  );
}
