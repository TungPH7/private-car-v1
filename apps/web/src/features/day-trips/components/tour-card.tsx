import { MediaImage } from '~/components/media-image';
import { useTourCard } from '~/features/day-trips/components/use-tour-card';
import { type RouteCardImageLoading } from '~/features/routes/components/route-card';
import { Link } from '~/i18n/navigation';
import { type TourSummary } from '~/lib/tours/tour-schema';

/** The logical href of the list of day trips, under which each tour page sits. */
export const DAY_TRIPS_HREF = '/day-trips';

export interface TourCardProps {
  readonly tour: TourSummary;
  /** The exchange rate of the admin, or `null` when it has none: the card shows VND only. */
  readonly vndPerUsd: number | null;
  /** H2 on the list of day trips (USR-TRIP01.8), H3 under "More day trips from {city}" (USR-TRIP02.26). */
  readonly headingLevel: 2 | 3;
  /** How wide the card shows on each screen size, from which the browser picks the width of its image. */
  readonly sizes: string;
  readonly imageLoading?: RouteCardImageLoading;
}

/**
 * The card of a day trip (USR-TRIP01.6–.10): the card of a route, `ld-route-card` of routes.css, with no "Airport
 * pickup" badge. A photo of 4:5, the cover of the tour or the ld-photo placeholder, with its text from the bottom up in
 * white on the photo-shade: the name of the tour, the start city and the duration, and the price of each car. The whole
 * card is one link to the tour page by the slug of the language: the link is on the name, and covers the card, so the
 * card has one tab stop named by the tour, and its image has an empty alt (SEO section of the SPEC, USR-TRIP01 [7]). A
 * server component.
 */
export function TourCard({
  tour,
  vndPerUsd,
  headingLevel,
  sizes,
  imageLoading = 'lazy',
}: TourCardProps) {
  const text = useTourCard(tour, vndPerUsd);
  const Heading = headingLevel === 2 ? 'h2' : 'h3';

  return (
    <article className="ld-route-card">
      {/* USR-TRIP01.7 */}
      <MediaImage
        image={tour.coverImage}
        alt=""
        sizes={sizes}
        className="ld-route-card__media"
        priority={imageLoading === 'priority'}
        eager={imageLoading === 'eager'}
      />
      <div className="ld-route-card__body">
        {/* USR-TRIP01.8 */}
        <Heading className="ld-route-card__title">
          <Link className="ld-route-card__link" href={`${DAY_TRIPS_HREF}/${tour.slug}`}>
            {tour.name}
          </Link>
        </Heading>
        {/* USR-TRIP01.9 */}
        <p className="ld-route-card__meta">{text.meta}</p>
        {/* USR-TRIP01.10: one column per car with a price. */}
        <dl className="ld-route-card__prices">
          {text.prices.map((price) => (
            <div key={price.vehicleType} className="ld-route-card__price">
              <dt className="ld-route-card__seats">{price.label}</dt>
              <dd className="ld-route-card__vnd">{price.vnd}</dd>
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
