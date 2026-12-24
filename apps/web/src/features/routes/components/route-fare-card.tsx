import { ClockIcon, RouteIcon } from '~/components/icon';
import { MediaImage } from '~/components/media-image';
import { useRouteCard } from '~/features/routes/components/use-route-card';
import { VndLines } from '~/features/routes/components/vnd-lines';
import { Link } from '~/i18n/navigation';
import { type RouteSummary } from '~/lib/routes/route-schema';

export interface RouteFareCardProps {
  readonly route: RouteSummary;
  /** The exchange rate of the admin, or `null` when it has none: the card shows VND only. */
  readonly vndPerUsd: number | null;
  /** How wide the card shows on each screen size, from which the browser picks the width of its image. */
  readonly sizes: string;
}

/**
 * The white card of another route from the same origin, under "More routes from …" (USR-ROUT02.18 of PCAR-140, AC20;
 * `ld-card` and `ld-fare` of routes.css): the cover of the route or the ld-photo placeholder, then its name, its time
 * and distance, and the price of each car with one. It has no "Airport pickup" badge, as every card of the row starts
 * at the same place. The whole card is one link to the route page, as the card of the route list: the link is on the
 * name, an H3, and covers the card, so the card is one tab stop named by the route. The image is lazy, with an empty
 * alt, as the cover is the one image of the page that loads first (NFR3). A server component.
 */
export function RouteFareCard({ route, vndPerUsd, sizes }: RouteFareCardProps) {
  const text = useRouteCard(route, vndPerUsd);

  return (
    <article className="ld-card">
      <MediaImage image={route.coverImage} alt="" sizes={sizes} className="ld-card__media" />
      <div className="ld-card__body">
        <h3 className="ld-card__title">
          <Link className="ld-card__link" href={`/routes/${route.slug}`}>
            {text.title}
          </Link>
        </h3>
        <p className="ld-card__meta">
          <span>
            <ClockIcon />
            {text.duration}
          </span>{' '}
          <span>
            <RouteIcon />
            {text.distance}
          </span>
        </p>
        <dl className="ld-fares">
          {text.prices.map((price) => (
            <div key={price.vehicleType} className="ld-fare">
              <dt className="ld-fare__label">{price.label}</dt>
              <VndLines {...price.vndParts} />
              {price.usd === null ? null : (
                <dd className="ld-fare__usd" aria-label={price.usd.label}>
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
