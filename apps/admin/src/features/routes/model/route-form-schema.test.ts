import { describe, expect, it } from 'vitest';

import { CONTENT_LOCALES } from '@/config/content-locales';
import { type AdminRoute, type RouteInput } from '@/features/routes/api/routes';

import {
  COVER_IMAGE_FIELD_ERROR,
  emptyRouteForm,
  formatWholeNumber,
  linesOf,
  readPrice,
  readWholeNumber,
  ROUTE_ERROR,
  ROUTE_LIMITS,
  type RouteFieldError,
  routeFieldErrorsOf,
  type RouteFormValues,
  routeFormOf,
  routeInputOf,
  SEO_GUIDE,
  slugChanged,
  slugTakenError,
  stopOf,
  validateRouteForm,
  withCoverImageError,
} from './route-form-schema';

// The rules of the route form (ADM-ROUT02.7–.24; AC40, AC41) and the way the form becomes the body of POST and PUT
// (API Contract "Tuyến của admin" of docs/specs/PCAR-52/plan.md). The api checks the same rules again (RouteInputRules of
// PCAR-92).

const HUE = '01970000-0000-7000-8000-000000000101';
const HOI_AN = '01970000-0000-7000-8000-000000000102';
const LANG_CO = '01970000-0000-7000-8000-000000000106';
const HAI_VAN = '01970000-0000-7000-8000-000000000105';
const IMAGE_HEX = '0123456789abcdef0123456789abcdef';

/** A route the api would save: Huế → Hội An, 120 km in 180 minutes, 1.200.000 ₫ for 4 seats, hidden, every language in Draft. */
function validForm(): RouteFormValues {
  const form = emptyRouteForm();
  form.originPlaceId = HUE;
  form.destinationPlaceId = HOI_AN;
  form.distanceKm = '120';
  form.durationMinutes = '180';
  form.prices['seat-4'] = '1.200.000';
  return form;
}

/** `validForm` with its English translation Published with every required field. */
function publishedForm(): RouteFormValues {
  const form = validForm();
  form.translations.en = {
    status: 'PUBLISHED',
    slug: 'hue-to-hoi-an',
    name: 'Hue to Hoi An private car',
    seoTitle: 'Hue to Hoi An Private Car with Driver',
    seoDescription: 'Hue to Hoi An by private car over the Hai Van Pass.',
    intro: '',
    included: '',
    excluded: '',
  };
  return form;
}

function errorsOf(form: RouteFormValues): Pick<RouteFieldError, 'field' | 'error'>[] {
  return validateRouteForm(form).map(({ field, error }) => ({ field, error }));
}

const EMPTY_TRANSLATION: AdminRoute['translations']['ko'] = {
  status: 'DRAFT',
  slug: null,
  name: null,
  seoTitle: null,
  seoDescription: null,
  intro: null,
  included: [],
  excluded: [],
  publishedAt: null,
};

const SAVED_ROUTE: AdminRoute = {
  id: '01a28429-7500-7de0-9836-679b944179f2',
  position: 9,
  originPlaceId: HUE,
  destinationPlaceId: HOI_AN,
  distanceKm: 120,
  durationMinutes: 180,
  prices: [
    { vehicleType: 'seat-4', vnd: 1200000 },
    { vehicleType: 'seat-7', vnd: 1500000 },
  ],
  isVisible: true,
  stopPlaceIds: [LANG_CO, HAI_VAN],
  coverImage: { id: 'img-1', key: IMAGE_HEX, width: 2048, height: 1365 },
  translations: {
    en: {
      status: 'PUBLISHED',
      slug: 'hue-to-hoi-an',
      name: 'Hue to Hoi An private car',
      seoTitle: 'Hue to Hoi An Private Car with Driver',
      seoDescription: 'Hue to Hoi An by private car.',
      intro: 'Over the Hai Van Pass.\n\nWith stops.',
      included: ['Fuel and driver', 'Tolls'],
      excluded: ['Entrance tickets'],
      publishedAt: '2026-12-17T13:20:39.127584Z',
    },
    vi: { ...EMPTY_TRANSLATION, name: 'Huế đến Hội An' },
    ko: EMPTY_TRANSLATION,
    zh: EMPTY_TRANSLATION,
    ja: EMPTY_TRANSLATION,
    fr: EMPTY_TRANSLATION,
  },
  version: 3,
  updatedAt: '2026-12-17T13:20:39.165611Z',
};

describe('readPrice (ADM-ROUT02.11)', () => {
  it.each([
    ['1200000', 1_200_000],
    ['1.200.000', 1_200_000],
    ['1,200,000', 1_200_000],
    ['  800.000 ', 800_000],
    ['1.000', 1_000],
    ['100.000.000', 100_000_000],
  ])('reads "%s" as %d', (text, value) => {
    expect(readPrice(text)).toEqual({ status: 'valid', value });
  });

  it('reads an empty field as no price', () => {
    expect(readPrice('   ')).toEqual({ status: 'empty' });
  });

  it.each(['abc', '1.200,000', '12.00', '1.2', '-1000', '1200000.5', '1 200 000'])(
    'reads "%s" as no number',
    (text) => {
      expect(readPrice(text)).toEqual({ status: 'notNumber' });
    },
  );

  it.each(['999', '0', '100.000.001', '99999999999999999999'])(
    'reads "%s" as a number out of the bounds of 1.000 to 100.000.000',
    (text) => {
      expect(readPrice(text)).toEqual({ status: 'outOfRange' });
    },
  );
});

describe('readWholeNumber', () => {
  it('reads the digits of the field, with or without groups', () => {
    expect(readWholeNumber('120')).toEqual({ status: 'valid', value: 120 });
    expect(readWholeNumber('1.250')).toEqual({ status: 'valid', value: 1250 });
    expect(readWholeNumber('')).toEqual({ status: 'empty' });
    expect(readWholeNumber('1.5')).toEqual({ status: 'invalid' });
  });
});

describe('formatWholeNumber', () => {
  it('writes a price in the digit groups of the language of the admin', () => {
    expect(formatWholeNumber(1_200_000, 'vi')).toBe('1.200.000');
    expect(formatWholeNumber(1_200_000, 'en')).toBe('1,200,000');
  });
});

describe('linesOf (ADM-ROUT02.23, .24)', () => {
  it('splits the text by line, trims each line and leaves out the empty ones', () => {
    expect(linesOf('  Fuel and driver \n\n\r\nTolls\n   \n')).toEqual(['Fuel and driver', 'Tolls']);
  });

  it('reads an empty field as no line', () => {
    expect(linesOf('  \n ')).toEqual([]);
  });
});

describe('emptyRouteForm', () => {
  it('starts a new route hidden, with no place, price or stop, and every language an empty Draft', () => {
    const form = emptyRouteForm();

    expect(form).toMatchObject({
      originPlaceId: '',
      destinationPlaceId: '',
      distanceKm: '',
      durationMinutes: '',
      prices: { 'seat-4': '', 'seat-7': '' },
      isVisible: false,
      stops: [],
    });
    expect(Object.keys(form.translations)).toEqual([...CONTENT_LOCALES]);
    expect(form.translations.ja).toEqual({
      status: 'DRAFT',
      slug: '',
      name: '',
      seoTitle: '',
      seoDescription: '',
      intro: '',
      included: '',
      excluded: '',
    });
  });
});

describe('validateRouteForm (AC41)', () => {
  it('finds nothing wrong with a route that has every required field', () => {
    expect(validateRouteForm(validForm())).toEqual([]);
    expect(validateRouteForm(publishedForm())).toEqual([]);
  });

  it('asks for the origin, the destination, the distance and the duration, even of a hidden route', () => {
    expect(errorsOf(emptyRouteForm())).toEqual([
      { field: 'originPlaceId', error: ROUTE_ERROR.originRequired },
      { field: 'destinationPlaceId', error: ROUTE_ERROR.destinationRequired },
      { field: 'distanceKm', error: ROUTE_ERROR.distanceRequired },
      { field: 'durationMinutes', error: ROUTE_ERROR.durationRequired },
    ]);
  });

  it('puts the error of a destination equal to the origin on the destination', () => {
    const form = validForm();
    form.destinationPlaceId = HUE;

    expect(errorsOf(form)).toEqual([
      { field: 'destinationPlaceId', error: ROUTE_ERROR.sameAsOrigin },
    ]);
  });

  it.each([
    ['0', 'distanceKm'],
    ['2001', 'distanceKm'],
    ['1.5', 'distanceKm'],
  ] as const)('refuses a distance of "%s"', (text, field) => {
    const form = validForm();
    form.distanceKm = text;

    expect(errorsOf(form)).toEqual([{ field, error: ROUTE_ERROR.distanceOutOfRange }]);
  });

  it('accepts a distance of 2.000 km and a duration of 2.880 minutes, and refuses one minute more', () => {
    const form = validForm();
    form.distanceKm = String(ROUTE_LIMITS.distanceKm.max);
    form.durationMinutes = String(ROUTE_LIMITS.durationMinutes.max);
    expect(validateRouteForm(form)).toEqual([]);

    form.durationMinutes = '2881';
    expect(errorsOf(form)).toEqual([
      { field: 'durationMinutes', error: ROUTE_ERROR.durationOutOfRange },
    ]);
  });

  it('refuses a price that is no number, or out of 1.000 to 100.000.000 ₫, on its own car', () => {
    const form = validForm();
    form.prices['seat-4'] = 'a lot';
    form.prices['seat-7'] = '999';

    expect(errorsOf(form)).toEqual([
      { field: 'prices.seat-4', error: ROUTE_ERROR.priceNotNumber },
      { field: 'prices.seat-7', error: ROUTE_ERROR.priceOutOfRange },
    ]);
  });

  it('asks a visible route for at least one price, under the switch', () => {
    const form = validForm();
    form.prices['seat-4'] = '';
    form.isVisible = true;

    expect(errorsOf(form)).toEqual([{ field: 'isVisible', error: ROUTE_ERROR.visibleNeedsPrice }]);
  });

  it('saves a hidden route with no price, and a visible one with only the 7-seat car', () => {
    const form = validForm();
    form.prices['seat-4'] = '';
    expect(validateRouteForm(form)).toEqual([]);

    form.isVisible = true;
    form.prices['seat-7'] = '1.500.000';
    expect(validateRouteForm(form)).toEqual([]);
  });

  it('asks a stop row with no place to have one, and refuses more than 20 stops', () => {
    const form = validForm();
    form.stops = [stopOf(LANG_CO), stopOf('')];
    expect(errorsOf(form)).toEqual([{ field: 'stopPlaceIds[1]', error: ROUTE_ERROR.stopRequired }]);

    form.stops = Array.from({ length: ROUTE_LIMITS.stops + 1 }, () => stopOf(LANG_CO));
    expect(errorsOf(form)).toEqual([{ field: 'stopPlaceIds', error: ROUTE_ERROR.tooManyStops }]);
  });

  it('asks a Published translation for its slug, name, title and meta description, in the tab of its language', () => {
    const form = validForm();
    form.translations.vi.status = 'PUBLISHED';

    expect(validateRouteForm(form)).toEqual([
      { field: 'translations.vi.slug', locale: 'vi', error: ROUTE_ERROR.slugRequired },
      { field: 'translations.vi.name', locale: 'vi', error: ROUTE_ERROR.nameRequired },
      { field: 'translations.vi.seoTitle', locale: 'vi', error: ROUTE_ERROR.seoTitleRequired },
      {
        field: 'translations.vi.seoDescription',
        locale: 'vi',
        error: ROUTE_ERROR.seoDescriptionRequired,
      },
    ]);
  });

  it('saves a Draft that has none of them', () => {
    const form = validForm();
    form.translations.ko.name = '다낭에서 호이안까지';

    expect(validateRouteForm(form)).toEqual([]);
  });

  it('saves a Published translation with no introduction and no lines of what the price includes or not (AC41)', () => {
    const form = publishedForm();
    form.isVisible = true;

    expect(validateRouteForm(form)).toEqual([]);
  });

  it.each(['Hue To Hoi An', 'hue_to_hoi_an', 'huế-đi-hội-an', 'hue--hoi-an', '-hue', 'hue-'])(
    'refuses the slug "%s", even of a Draft',
    (slug) => {
      const form = validForm();
      form.translations.fr.slug = slug;

      expect(errorsOf(form)).toEqual([
        { field: 'translations.fr.slug', error: ROUTE_ERROR.slugFormat },
      ]);
    },
  );

  it('accepts a Latin slug in Korean, Chinese and Japanese too (ADR-0005)', () => {
    const form = validForm();
    for (const locale of ['ko', 'zh', 'ja'] as const)
      form.translations[locale].slug = 'hue-to-hoi-an-2';

    expect(validateRouteForm(form)).toEqual([]);
  });

  it('refuses a text longer than the hard limit of the api, counted in characters after trimming', () => {
    const form = validForm();
    form.translations.en.slug = 'a'.repeat(ROUTE_LIMITS.slug + 1);
    form.translations.en.name = ` ${'名'.repeat(ROUTE_LIMITS.name)} `;
    form.translations.en.seoTitle = 'x'.repeat(ROUTE_LIMITS.seoTitle + 1);
    form.translations.en.seoDescription = '😀'.repeat(ROUTE_LIMITS.seoDescription + 1);
    form.translations.en.intro = 'y'.repeat(ROUTE_LIMITS.intro + 1);

    expect(errorsOf(form)).toEqual([
      { field: 'translations.en.slug', error: ROUTE_ERROR.tooLong },
      { field: 'translations.en.seoTitle', error: ROUTE_ERROR.tooLong },
      { field: 'translations.en.seoDescription', error: ROUTE_ERROR.tooLong },
      { field: 'translations.en.intro', error: ROUTE_ERROR.tooLong },
    ]);
  });

  it('refuses more than 30 lines of what the price includes, or a line longer than 200 characters', () => {
    const form = validForm();
    form.translations.ja.included = Array.from({ length: ROUTE_LIMITS.lines + 1 }, (_, i) =>
      String(i),
    ).join('\n');
    form.translations.ja.excluded = `Tolls\n${'z'.repeat(ROUTE_LIMITS.line + 1)}\n\n`;

    expect(errorsOf(form)).toEqual([
      { field: 'translations.ja.included', error: ROUTE_ERROR.tooManyLines },
      { field: 'translations.ja.excluded', error: ROUTE_ERROR.lineTooLong },
    ]);
  });

  it('counts 30 lines once the empty ones are left out', () => {
    const form = validForm();
    form.translations.ja.included = Array.from({ length: ROUTE_LIMITS.lines }, String).join('\n\n');

    expect(validateRouteForm(form)).toEqual([]);
  });

  it('lists the errors in the order of the form: general fields, stops, then language by language', () => {
    const form = validForm();
    form.translations.fr.status = 'PUBLISHED';
    form.translations.fr.slug = 'a-a';
    form.translations.fr.name = 'A';
    form.translations.fr.seoTitle = 'A';
    form.translations.en.slug = 'A';
    form.stops = [stopOf('')];
    form.originPlaceId = '';

    expect(validateRouteForm(form).map((error) => error.field)).toEqual([
      'originPlaceId',
      'stopPlaceIds[0]',
      'translations.en.slug',
      'translations.fr.seoDescription',
    ]);
  });
});

describe('withCoverImageError', () => {
  const cover = COVER_IMAGE_FIELD_ERROR;

  it('puts the error of the cover after the general fields, before the stops and the languages', () => {
    const errors: RouteFieldError[] = [
      { field: 'isVisible', locale: null, error: ROUTE_ERROR.visibleNeedsPrice },
      { field: 'stopPlaceIds[0]', locale: null, error: ROUTE_ERROR.stopRequired },
      { field: 'translations.en.slug', locale: 'en', error: ROUTE_ERROR.slugFormat },
    ];

    expect(withCoverImageError(errors).map((error) => error.field)).toEqual([
      'isVisible',
      'coverImageId',
      'stopPlaceIds[0]',
      'translations.en.slug',
    ]);
  });

  it('puts it last when no stop or language is wrong, and alone when nothing else is', () => {
    expect(withCoverImageError([])).toEqual([cover]);
    const general: RouteFieldError = {
      field: 'distanceKm',
      locale: null,
      error: ROUTE_ERROR.distanceRequired,
    };
    expect(withCoverImageError([general])).toEqual([general, cover]);
  });
});

describe('routeInputOf', () => {
  it('makes the body of POST and PUT: numbers, prices by car, stops in order, and the 6 languages trimmed', () => {
    const form = publishedForm();
    form.prices['seat-7'] = '1,500,000';
    form.isVisible = true;
    form.stops = [stopOf(LANG_CO), stopOf(HAI_VAN)];
    form.translations.en.intro = '  Over the pass.\n\nWith stops.  ';
    form.translations.en.included = 'Fuel and driver\n\n  Tolls  \n';
    form.translations.vi.name = '  Huế đến Hội An ';

    const input = routeInputOf(form, 'img-1');

    expect(input).toMatchObject({
      originPlaceId: HUE,
      destinationPlaceId: HOI_AN,
      distanceKm: 120,
      durationMinutes: 180,
      prices: [
        { vehicleType: 'seat-4', vnd: 1_200_000 },
        { vehicleType: 'seat-7', vnd: 1_500_000 },
      ],
      isVisible: true,
      coverImageId: 'img-1',
      stopPlaceIds: [LANG_CO, HAI_VAN],
    });
    expect(Object.keys(input.translations)).toEqual([...CONTENT_LOCALES]);
    expect(input.translations.en).toEqual({
      status: 'PUBLISHED',
      slug: 'hue-to-hoi-an',
      name: 'Hue to Hoi An private car',
      seoTitle: 'Hue to Hoi An Private Car with Driver',
      seoDescription: 'Hue to Hoi An by private car over the Hai Van Pass.',
      intro: 'Over the pass.\n\nWith stops.',
      included: ['Fuel and driver', 'Tolls'],
      excluded: [],
    });
    expect(input.translations.vi).toEqual({
      status: 'DRAFT',
      slug: null,
      name: 'Huế đến Hội An',
      seoTitle: null,
      seoDescription: null,
      intro: null,
      included: [],
      excluded: [],
    });
  });

  it('sends no price for a car whose field is empty, and no cover', () => {
    const input = routeInputOf(validForm(), null);

    expect(input.prices).toEqual([{ vehicleType: 'seat-4', vnd: 1_200_000 }]);
    expect(input.coverImageId).toBeNull();
  });
});

describe('routeFormOf', () => {
  it('opens a saved route with its prices in the digit groups of the admin and its lines one per line', () => {
    const form = routeFormOf(SAVED_ROUTE, 'vi');

    expect(form).toMatchObject({
      originPlaceId: HUE,
      destinationPlaceId: HOI_AN,
      distanceKm: '120',
      durationMinutes: '180',
      prices: { 'seat-4': '1.200.000', 'seat-7': '1.500.000' },
      isVisible: true,
    });
    expect(form.stops.map((stop) => stop.placeId)).toEqual([LANG_CO, HAI_VAN]);
    expect(form.translations.en).toEqual({
      status: 'PUBLISHED',
      slug: 'hue-to-hoi-an',
      name: 'Hue to Hoi An private car',
      seoTitle: 'Hue to Hoi An Private Car with Driver',
      seoDescription: 'Hue to Hoi An by private car.',
      intro: 'Over the Hai Van Pass.\n\nWith stops.',
      included: 'Fuel and driver\nTolls',
      excluded: 'Entrance tickets',
    });
    expect(form.translations.vi).toMatchObject({
      status: 'DRAFT',
      slug: '',
      name: 'Huế đến Hội An',
    });
  });

  it('gives each stop its own key, so two stops at one place stay two rows', () => {
    const form = routeFormOf({ ...SAVED_ROUTE, stopPlaceIds: [LANG_CO, LANG_CO] }, 'en');

    const [first, second] = form.stops;
    expect(first?.key).not.toBe(second?.key);
    expect(form.prices['seat-4']).toBe('1,200,000');
  });

  it('round-trips: a saved route, opened and saved again, sends what the api has', () => {
    const input = routeInputOf(routeFormOf(SAVED_ROUTE, 'vi'), SAVED_ROUTE.coverImage?.id ?? null);

    expect(input.prices).toEqual(SAVED_ROUTE.prices);
    expect(input.stopPlaceIds).toEqual(SAVED_ROUTE.stopPlaceIds);
    expect(input.coverImageId).toBe('img-1');
    const { publishedAt, ...english } = SAVED_ROUTE.translations.en;
    expect(publishedAt).not.toBeNull();
    expect(input.translations.en).toEqual(english);
    expect(input.translations.ko).toEqual({
      status: 'DRAFT',
      slug: null,
      name: null,
      seoTitle: null,
      seoDescription: null,
      intro: null,
      included: [],
      excluded: [],
    });
  });
});

describe('slugChanged (ADM-ROUT02.18)', () => {
  it('is true once the slug of a translation published before differs from the saved one', () => {
    const saved = SAVED_ROUTE.translations.en;

    expect(slugChanged(saved, 'hue-to-hoi-an')).toBe(false);
    expect(slugChanged(saved, ' hue-to-hoi-an ')).toBe(false);
    expect(slugChanged(saved, 'hue-to-hoi-an-private-car')).toBe(true);
  });

  it('is false for a translation never published, or a new route', () => {
    expect(slugChanged(SAVED_ROUTE.translations.vi, 'hue-di-hoi-an')).toBe(false);
    expect(slugChanged(undefined, 'hue-to-hoi-an')).toBe(false);
  });
});

describe('SEO_GUIDE', () => {
  it('guides a title of 42 characters and a meta description of 160 in Latin languages, about half in CJK', () => {
    expect(SEO_GUIDE.seoTitle).toEqual({ en: 42, vi: 42, fr: 42, ko: 20, zh: 20, ja: 20 });
    expect(SEO_GUIDE.seoDescription).toEqual({ en: 160, vi: 160, fr: 160, ko: 80, zh: 80, ja: 80 });
  });
});

describe('routeFieldErrorsOf (400 VALIDATION_FAILED of the api)', () => {
  const sent: RouteInput = routeInputOf(
    (() => {
      const form = publishedForm();
      form.prices['seat-7'] = '1.500.000';
      return form;
    })(),
    null,
  );

  it('turns the fields of the api into those of the form, the price by its car', () => {
    const errors = routeFieldErrorsOf(
      [
        { field: 'originPlaceId', rejectedValue: null },
        { field: 'destinationPlaceId', rejectedValue: HUE },
        { field: 'distanceKm', rejectedValue: 0 },
        { field: 'durationMinutes', rejectedValue: null },
        { field: 'prices[1].vnd', rejectedValue: 999 },
        { field: 'isVisible', rejectedValue: true },
        { field: 'stopPlaceIds[0]', rejectedValue: LANG_CO },
        { field: 'stopPlaceIds', rejectedValue: 21 },
        { field: 'translations.vi.slug', rejectedValue: 'Hue To Hoi An' },
        { field: 'translations.vi.name', rejectedValue: null },
        { field: 'translations.vi.seoTitle', rejectedValue: '   ' },
        { field: 'translations.fr.seoDescription', rejectedValue: 'x'.repeat(321) },
        { field: 'translations.fr.intro', rejectedValue: 'y'.repeat(5001) },
        { field: 'translations.ja.included[2]', rejectedValue: 'z'.repeat(201) },
        { field: 'translations.ja.excluded', rejectedValue: 31 },
      ],
      { ...sent, originPlaceId: HUE, destinationPlaceId: HUE },
    );

    expect(errors).toEqual([
      { field: 'originPlaceId', locale: null, error: ROUTE_ERROR.originRequired },
      { field: 'destinationPlaceId', locale: null, error: ROUTE_ERROR.sameAsOrigin },
      { field: 'distanceKm', locale: null, error: ROUTE_ERROR.distanceOutOfRange },
      { field: 'durationMinutes', locale: null, error: ROUTE_ERROR.durationRequired },
      { field: 'prices.seat-7', locale: null, error: ROUTE_ERROR.priceOutOfRange },
      { field: 'isVisible', locale: null, error: ROUTE_ERROR.visibleNeedsPrice },
      { field: 'stopPlaceIds[0]', locale: null, error: ROUTE_ERROR.placeGone },
      { field: 'stopPlaceIds', locale: null, error: ROUTE_ERROR.tooManyStops },
      { field: 'translations.vi.slug', locale: 'vi', error: ROUTE_ERROR.slugFormat },
      { field: 'translations.vi.name', locale: 'vi', error: ROUTE_ERROR.nameRequired },
      { field: 'translations.vi.seoTitle', locale: 'vi', error: ROUTE_ERROR.seoTitleRequired },
      { field: 'translations.fr.seoDescription', locale: 'fr', error: ROUTE_ERROR.tooLong },
      { field: 'translations.fr.intro', locale: 'fr', error: ROUTE_ERROR.tooLong },
      { field: 'translations.ja.included', locale: 'ja', error: ROUTE_ERROR.lineTooLong },
      { field: 'translations.ja.excluded', locale: 'ja', error: ROUTE_ERROR.tooManyLines },
    ]);
  });

  it('reads a place the api no longer has, a missing slug, a slug too long and a gone cover image', () => {
    expect(
      routeFieldErrorsOf(
        [
          { field: 'originPlaceId', rejectedValue: HUE },
          { field: 'destinationPlaceId', rejectedValue: null },
          { field: 'stopPlaceIds[1]', rejectedValue: null },
          { field: 'translations.en.slug', rejectedValue: null },
          { field: 'translations.ko.slug', rejectedValue: 'a'.repeat(101) },
          { field: 'coverImageId', rejectedValue: 'img-gone' },
        ],
        sent,
      ),
    ).toEqual([
      { field: 'originPlaceId', locale: null, error: ROUTE_ERROR.placeGone },
      { field: 'destinationPlaceId', locale: null, error: ROUTE_ERROR.destinationRequired },
      { field: 'stopPlaceIds[1]', locale: null, error: ROUTE_ERROR.stopRequired },
      { field: 'translations.en.slug', locale: 'en', error: ROUTE_ERROR.slugRequired },
      { field: 'translations.ko.slug', locale: 'ko', error: ROUTE_ERROR.tooLong },
      COVER_IMAGE_FIELD_ERROR,
    ]);
  });

  it('keeps one error per field, the first the api names', () => {
    expect(
      routeFieldErrorsOf(
        [
          { field: 'destinationPlaceId', rejectedValue: 'unknown' },
          { field: 'destinationPlaceId', rejectedValue: HUE },
        ],
        sent,
      ),
    ).toEqual([{ field: 'destinationPlaceId', locale: null, error: ROUTE_ERROR.placeGone }]);
  });

  it('makes a field the form does not show an error of no field', () => {
    expect(
      routeFieldErrorsOf(
        [
          { field: 'version', rejectedValue: null },
          { field: 'translations.de', rejectedValue: null },
          { field: 'translations.en.status', rejectedValue: 'LIVE' },
          { field: 'prices[0].vehicleType', rejectedValue: 'bus' },
          { field: 'prices[5].vnd', rejectedValue: 1 },
          { field: 'isVisible', rejectedValue: null },
        ],
        sent,
      ),
    ).toEqual(
      Array.from({ length: 6 }, () => ({ field: null, locale: null, error: ROUTE_ERROR.invalid })),
    );
  });
});

describe('slugTakenError (409 ROUTE_SLUG_TAKEN)', () => {
  it('puts the error on the slug of the language the api names', () => {
    expect(slugTakenError('vi')).toEqual({
      field: 'translations.vi.slug',
      locale: 'vi',
      error: ROUTE_ERROR.slugTaken,
    });
  });

  it('makes a language the admin does not know an error of no field', () => {
    expect(slugTakenError('de')).toEqual({ field: null, locale: null, error: ROUTE_ERROR.invalid });
  });
});
