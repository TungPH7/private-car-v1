import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { type Page } from '@playwright/test';

// Epic PCAR-140 (Story PCAR-145): the data of route-journey.spec.ts, the stops of a route page on a stub site.

/** The configuration of the stub api: two chat channels. */
export const JOURNEY_SETTINGS = {
  brandName: 'Lantern Drivers',
  holidayTheme: 'default',
  contactChannels: { whatsapp: '15555550100', phone: '15555550102' },
  updatedAt: '2026-12-25T10:00:00Z',
};

/** The key of an image of the stub: 32 hex digits, low in entropy. */
const imageRef = (digit: number) => ({ key: String(digit).repeat(32), width: 1200, height: 800 });

/** Three stops with everything, in an order that is not that of the alphabet. */
export const FULL_STOPS = [
  {
    id: 'place-lang-co',
    name: 'Lang Co',
    description: 'A quiet lagoon and a long white beach below the mountains.',
    image: imageRef(1),
  },
  {
    id: 'place-hai-van',
    name: 'Hai Van Pass',
    description: 'The mountain road between Hue and Da Nang, with the bay below from the top.',
    image: imageRef(2),
  },
  {
    id: 'place-marble',
    name: 'Marble Mountains',
    description: 'Five limestone hills with caves and pagodas, just before Hoi An.',
    image: imageRef(3),
  },
];

/** The slugs of the stub: a route with three full stops, one with a stop with no photo and no text, one with none. */
export const JOURNEY_SLUGS = {
  full: 'hue-to-hoi-an',
  bare: 'da-nang-to-hoi-an',
  none: 'da-nang-to-hue',
} as const;

const STOPS_OF: Readonly<Record<string, readonly unknown[]>> = {
  [JOURNEY_SLUGS.full]: FULL_STOPS,
  [JOURNEY_SLUGS.bare]: [FULL_STOPS[0], { ...FULL_STOPS[2], description: null, image: null }],
  [JOURNEY_SLUGS.none]: [],
};

/** The answer of `GET /api/v1/routes/{slug}?locale=`, from Hue to Hoi An for every slug, or `null` for another slug. */
export function journeyRoute(locale: string, slug: string): unknown {
  const stops = STOPS_OF[slug];
  if (stops === undefined) return null;
  return {
    locale,
    vndPerUsd: 26_000,
    route: {
      id: `stub-route-${slug}`,
      slug,
      name: 'Hue to Hoi An private car',
      origin: { id: 'place-hue', name: 'Hue', nameEn: 'Hue', isAirport: false },
      destination: { id: 'place-hoi-an', name: 'Hoi An', nameEn: 'Hoi An', isAirport: false },
      distanceKm: 120,
      durationMinutes: 180,
      prices: [{ vehicleType: 'seat-4', vnd: 1_200_000 }],
      coverImage: null,
      alternates: [{ locale, slug }],
      seoTitle: 'Hue to Hoi An Private Car with Driver',
      seoDescription: 'Hue to Hoi An by private car.',
      intro: null,
      included: ['Fuel and driver'],
      excluded: [],
      stops,
      airportPickup: null,
    },
  };
}

/** Answers every image of a page with a photo of 3:2 here, as the stub api has none. */
export async function stubPhotos(page: Page, webDir: string): Promise<void> {
  const body = readFileSync(join(webDir, 'scripts', 'perf', 'fixtures', 'stop-my-khe-beach.jpg'));
  await page.route('**/_next/image?*', (route) =>
    route.fulfill({ contentType: 'image/jpeg', body }),
  );
}
