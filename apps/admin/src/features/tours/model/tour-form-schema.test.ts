import { describe, expect, it } from 'vitest';

import { CONTENT_LOCALES } from '@/config/content-locales';
import { type AdminTour, ITINERARY_KIND, type TourInput } from '@/features/tours/api/tours';

import {
  emptyTourForm,
  formatTime,
  itineraryRowOf,
  readTime,
  TOUR_ERROR,
  TOUR_LIMITS,
  type TourFieldError,
  tourFieldErrorsOf,
  type TourFormValues,
  tourFormOf,
  tourInputOf,
  validateTourForm,
  withTourCoverError,
} from './tour-form-schema';

// The rules of the tour form (ADM-TRIP02.7–.24; AC15, AC16) and the way the form becomes the body of POST and PUT (API
// Contract "Tour của admin" of docs/specs/PCAR-104/plan.md). The api checks the same rules again (TourInputRules of
// PCAR-125). The rules of the prices and of the translations are those of a route, tested in route-form-schema.test.ts:
// here is that a tour has them.

const HUE = '01970000-0000-7000-8000-000000000103';
const CITADEL = '01970000-0000-7000-8000-000000000401';
const NO_TEXTS = { en: '', vi: '', ko: '', zh: '', ja: '', fr: '' };

/** A tour the api would save: from Huế, 480 minutes, hidden, no price, no itinerary, every language in Draft. */
function validForm(): TourFormValues {
  const form = emptyTourForm();
  form.startPlaceId = HUE;
  form.durationMinutes = '480';
  return form;
}

/** `validForm` with the translation of `locale` Published with every required field. */
function publishedForm(locale: 'en' | 'vi' = 'en'): TourFormValues {
  const form = validForm();
  form.translations[locale] = {
    status: 'PUBLISHED',
    slug: 'hue-city-tour-3-sites',
    name: 'Hue City Tour – 3 Sites',
    seoTitle: 'Hue City Tour by Private Car',
    seoDescription: 'Hue City Tour by private car: three sites in one day.',
    intro: '',
    included: '',
    excluded: '',
  };
  return form;
}

function placeRow(placeId: string, time = '') {
  return { ...itineraryRowOf(ITINERARY_KIND.place), placeId, time };
}

function textRow(texts: Partial<typeof NO_TEXTS>, time = '') {
  return { ...itineraryRowOf(ITINERARY_KIND.text), texts: { ...NO_TEXTS, ...texts }, time };
}

function errorsOf(form: TourFormValues): Pick<TourFieldError, 'field' | 'error'>[] {
  return validateTourForm(form).map(({ field, error }) => ({ field, error }));
}

describe('readTime (ADM-TRIP02.14)', () => {
  it.each([
    ['08:30', '08:30'],
    ['8:00', '08:00'],
    [' 23:59 ', '23:59'],
    ['00:00', '00:00'],
    // The number pad of an iPhone has no colon.
    ['0830', '08:30'],
    ['830', '08:30'],
  ])('reads "%s" as %s', (text, value) => {
    expect(readTime(text)).toEqual({ status: 'valid', value });
  });

  it('reads an empty field as no time', () => {
    expect(readTime('  ')).toEqual({ status: 'empty' });
  });

  it.each(['24:00', '08:60', '8h', '8h30', '08:3', '8', '08.30', '2460', '08:30:00', 'noon'])(
    'reads "%s" as no time of day',
    (text) => {
      expect(readTime(text)).toEqual({ status: 'invalid' });
    },
  );

  it('writes a time that reads well as HH:MM, and leaves any other text as typed', () => {
    expect(formatTime('8:00')).toBe('08:00');
    expect(formatTime('8h')).toBe('8h');
    expect(formatTime('')).toBe('');
  });
});

describe('the form of a new tour', () => {
  it('AC15 starts hidden, with no line, every language an empty Draft', () => {
    const form = emptyTourForm();

    expect(form.isVisible).toBe(false);
    expect(form.itinerary).toEqual([]);
    expect(CONTENT_LOCALES.map((locale) => form.translations[locale].status)).toEqual(
      CONTENT_LOCALES.map(() => 'DRAFT'),
    );
  });
});

describe('validateTourForm: the general card (AC16)', () => {
  it('finds nothing wrong with a hidden tour that has its city and its duration', () => {
    expect(errorsOf(validForm())).toEqual([]);
  });

  it('asks for the departure city and the duration, even of a hidden tour', () => {
    expect(errorsOf(emptyTourForm())).toEqual([
      { field: 'startPlaceId', error: TOUR_ERROR.startRequired },
      { field: 'durationMinutes', error: TOUR_ERROR.durationRequired },
    ]);
  });

  it.each(['0', '1441', '1.5', 'one day', '-5'])('refuses a duration of "%s"', (text) => {
    const form = validForm();
    form.durationMinutes = text;
    expect(errorsOf(form)).toEqual([
      { field: 'durationMinutes', error: TOUR_ERROR.durationOutOfRange },
    ]);
  });

  it.each(['1', '1440', '1.440'])('takes a duration of "%s"', (text) => {
    const form = validForm();
    form.durationMinutes = text;
    expect(errorsOf(form)).toEqual([]);
  });

  it('refuses a price that is no number or out of 1,000 to 100,000,000, on its own field', () => {
    const form = validForm();
    form.prices = { 'seat-4': 'cheap', 'seat-7': '999' };
    expect(errorsOf(form)).toEqual([
      { field: 'prices.seat-4', error: TOUR_ERROR.priceNotNumber },
      { field: 'prices.seat-7', error: TOUR_ERROR.priceOutOfRange },
    ]);
  });

  it('asks a visible tour for at least one price, under the switch', () => {
    const form = validForm();
    form.isVisible = true;
    expect(errorsOf(form)).toEqual([{ field: 'isVisible', error: TOUR_ERROR.visibleNeedsPrice }]);

    form.prices['seat-7'] = '800.000';
    expect(errorsOf(form)).toEqual([]);
  });
});

describe('validateTourForm: the itinerary (AC16)', () => {
  it('takes a tour with a place line and a free text line, each with a time or none', () => {
    const form = validForm();
    form.itinerary = [textRow({ en: 'Pick-up' }, '8:00'), placeRow(CITADEL)];
    expect(errorsOf(form)).toEqual([]);
  });

  it('asks a place line for its place', () => {
    const form = validForm();
    form.itinerary = [placeRow(CITADEL), placeRow('')];
    expect(errorsOf(form)).toEqual([
      { field: 'itinerary[1].placeId', error: TOUR_ERROR.itemPlaceRequired },
    ]);
  });

  it('refuses a time that is not HH:MM, whatever the kind of the line', () => {
    const form = validForm();
    form.itinerary = [placeRow(CITADEL, '25:00'), textRow({ vi: 'Ăn trưa' }, '12h')];
    expect(errorsOf(form)).toEqual([
      { field: 'itinerary[0].time', error: TOUR_ERROR.timeFormat },
      { field: 'itinerary[1].time', error: TOUR_ERROR.timeFormat },
    ]);
  });

  it('asks a free text line for a text in at least one language, Drafts included', () => {
    const form = validForm();
    form.itinerary = [textRow({ en: '  ' })];
    expect(errorsOf(form)).toEqual([
      { field: 'itinerary[0].texts', error: TOUR_ERROR.itemTextRequired },
    ]);

    // A text in a Draft is enough.
    form.itinerary = [textRow({ fr: 'Déjeuner' })];
    expect(errorsOf(form)).toEqual([]);
  });

  it('saves a line with its English text Published while the Vietnamese Draft has none, then asks for it once Vietnamese is Published', () => {
    const form = publishedForm('en');
    form.itinerary = [textRow({ en: 'Lunch' })];
    expect(errorsOf(form)).toEqual([]);

    form.translations.vi = { ...form.translations.en, slug: 'hue-city-tour-3-diem' };
    expect(validateTourForm(form)).toEqual([
      { field: 'itinerary[0].texts.vi', locale: 'vi', error: TOUR_ERROR.itemTextMissing },
    ]);
  });

  it('does not ask for the text a line kept from before it became a place', () => {
    const form = publishedForm('en');
    form.itinerary = [{ ...textRow({}), kind: ITINERARY_KIND.place, placeId: CITADEL }];
    expect(errorsOf(form)).toEqual([]);
  });

  it('takes a text of 120 characters and refuses one of 121, in the tab of its language', () => {
    const form = validForm();
    form.itinerary = [textRow({ ko: '점'.repeat(TOUR_LIMITS.itemText) })];
    expect(errorsOf(form)).toEqual([]);

    form.itinerary = [textRow({ ko: '점'.repeat(TOUR_LIMITS.itemText + 1) })];
    expect(validateTourForm(form)).toEqual([
      { field: 'itinerary[0].texts.ko', locale: 'ko', error: TOUR_ERROR.tooLong },
    ]);
  });

  it('takes 20 lines and refuses 21', () => {
    const form = validForm();
    form.itinerary = Array.from({ length: TOUR_LIMITS.items }, () => placeRow(CITADEL));
    expect(errorsOf(form)).toEqual([]);

    form.itinerary = [...form.itinerary, placeRow(CITADEL)];
    expect(errorsOf(form)).toEqual([{ field: 'itinerary', error: TOUR_ERROR.tooManyItems }]);
  });
});

describe('validateTourForm: the translations (AC16)', () => {
  it('asks a Published translation for its slug, name, title and meta description', () => {
    const form = validForm();
    form.translations.vi.status = 'PUBLISHED';
    expect(errorsOf(form)).toEqual([
      { field: 'translations.vi.slug', error: TOUR_ERROR.slugRequired },
      { field: 'translations.vi.name', error: TOUR_ERROR.nameRequired },
      { field: 'translations.vi.seoTitle', error: TOUR_ERROR.seoTitleRequired },
      { field: 'translations.vi.seoDescription', error: TOUR_ERROR.seoDescriptionRequired },
    ]);
  });

  it('takes a Published translation with no introduction and nothing included or not', () => {
    expect(errorsOf(publishedForm())).toEqual([]);
  });

  it('refuses a slug with other characters than lowercase letters, digits and hyphens', () => {
    const form = validForm();
    form.translations.en.slug = 'Huế-City';
    expect(errorsOf(form)).toEqual([
      { field: 'translations.en.slug', error: TOUR_ERROR.slugFormat },
    ]);
  });

  it('lists the errors in the order of the form: general, itinerary, then each tab with its lines last', () => {
    const form = emptyTourForm();
    form.startPlaceId = HUE;
    form.itinerary = [textRow({}, '8h'), placeRow('')];
    form.translations.en.status = 'PUBLISHED';
    form.translations.fr.slug = 'Hué';

    expect(validateTourForm(form).map(({ field }) => field)).toEqual([
      'durationMinutes',
      'itinerary[0].time',
      'itinerary[0].texts',
      'itinerary[1].placeId',
      'translations.en.slug',
      'translations.en.name',
      'translations.en.seoTitle',
      'translations.en.seoDescription',
      'itinerary[0].texts.en',
      'translations.fr.slug',
    ]);
  });
});

describe('withTourCoverError (ADM-TRIP02.5, .12)', () => {
  const at = (field: TourFieldError['field'], locale: 'en' | null = null): TourFieldError => ({
    field,
    locale,
    error: TOUR_ERROR.invalid,
  });

  it('puts the cover after the general card, before the itinerary and the tabs', () => {
    const fields = (errors: TourFieldError[]) => withTourCoverError(errors).map((e) => e.field);

    expect(fields([at('startPlaceId'), at('itinerary[0].time')])).toEqual([
      'startPlaceId',
      'coverImageId',
      'itinerary[0].time',
    ]);
    expect(fields([at('translations.en.slug', 'en')])).toEqual([
      'coverImageId',
      'translations.en.slug',
    ]);
    expect(fields([at('durationMinutes')])).toEqual(['durationMinutes', 'coverImageId']);
  });
});

const EMPTY_TRANSLATION: AdminTour['translations']['ko'] = {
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

const SAVED_TOUR: AdminTour = {
  id: '01970000-0000-7000-8000-000000000501',
  position: 1,
  startPlaceId: HUE,
  durationMinutes: 480,
  prices: [{ vehicleType: 'seat-7', vnd: 800000 }],
  isVisible: true,
  coverImage: null,
  itinerary: [
    { kind: 'TEXT', time: '08:00', texts: { en: 'Pick-up', vi: 'Đón khách' } },
    { kind: 'PLACE', time: null, placeId: CITADEL },
  ],
  translations: {
    en: {
      status: 'PUBLISHED',
      slug: 'hue-city-tour-3-sites',
      name: 'Hue City Tour – 3 Sites',
      seoTitle: 'Hue City Tour by Private Car',
      seoDescription: 'Hue City Tour by private car.',
      intro: 'One.\n\nTwo.',
      included: ['Private car', 'Fuel'],
      excluded: [],
      publishedAt: '2026-12-17T13:20:39.127584Z',
    },
    vi: { ...EMPTY_TRANSLATION, name: 'Huế City Tour' },
    ko: EMPTY_TRANSLATION,
    zh: EMPTY_TRANSLATION,
    ja: EMPTY_TRANSLATION,
    fr: EMPTY_TRANSLATION,
  },
  version: 3,
  updatedAt: '2026-12-17T13:20:39.165611Z',
};

describe('tourFormOf and tourInputOf', () => {
  it('opens a saved tour, its price in the digit groups of the admin', () => {
    const form = tourFormOf(SAVED_TOUR, 'vi');

    expect(form).toMatchObject({
      startPlaceId: HUE,
      durationMinutes: '480',
      prices: { 'seat-4': '', 'seat-7': '800.000' },
      isVisible: true,
      itinerary: [
        {
          kind: 'TEXT',
          time: '08:00',
          placeId: '',
          texts: { ...NO_TEXTS, en: 'Pick-up', vi: 'Đón khách' },
        },
        { kind: 'PLACE', time: '', placeId: CITADEL, texts: NO_TEXTS },
      ],
    });
    expect(form.translations.en.included).toBe('Private car\nFuel');
    expect(new Set(form.itinerary.map((row) => row.key)).size).toBe(2);
  });

  it('sends back what it opened', () => {
    const input = tourInputOf(tourFormOf(SAVED_TOUR, 'en'), null);

    expect(input).toMatchObject({
      startPlaceId: HUE,
      durationMinutes: 480,
      prices: [{ vehicleType: 'seat-7', vnd: 800000 }],
      isVisible: true,
      coverImageId: null,
      itinerary: SAVED_TOUR.itinerary,
    });
    expect(Object.keys(input.translations)).toEqual([...CONTENT_LOCALES]);
    expect(input.translations.en).not.toHaveProperty('publishedAt');
  });

  it('sends only the value of the kind a line has: the other one is dropped by the save (ADM-TRIP02.14)', () => {
    const form = validForm();
    form.itinerary = [
      { ...placeRow(CITADEL, '8:30'), texts: { ...NO_TEXTS, en: 'Typed before' } },
      { ...textRow({ en: ' Lunch ', vi: ' ' }), placeId: CITADEL },
    ];

    expect(tourInputOf(form, null).itinerary).toEqual([
      { kind: 'PLACE', time: '08:30', placeId: CITADEL },
      { kind: 'TEXT', time: null, texts: { en: 'Lunch' } },
    ]);
  });
});

describe('tourFieldErrorsOf (400 VALIDATION_FAILED)', () => {
  const sent = { prices: [{ vehicleType: 'seat-7', vnd: 1 }] } as TourInput;

  it.each<[string, unknown, TourFieldError]>([
    ['startPlaceId', null, { field: 'startPlaceId', locale: null, error: 'startRequired' }],
    ['startPlaceId', HUE, { field: 'startPlaceId', locale: null, error: 'placeGone' }],
    [
      'durationMinutes',
      null,
      { field: 'durationMinutes', locale: null, error: 'durationRequired' },
    ],
    ['durationMinutes', 0, { field: 'durationMinutes', locale: null, error: 'durationOutOfRange' }],
    ['prices[0].vnd', 1, { field: 'prices.seat-7', locale: null, error: 'priceOutOfRange' }],
    ['isVisible', true, { field: 'isVisible', locale: null, error: 'visibleNeedsPrice' }],
    ['coverImageId', HUE, { field: 'coverImageId', locale: null, error: 'image' }],
    ['itinerary', 21, { field: 'itinerary', locale: null, error: 'tooManyItems' }],
    ['itinerary[0].time', '8h', { field: 'itinerary[0].time', locale: null, error: 'timeFormat' }],
    [
      'itinerary[2].placeId',
      null,
      { field: 'itinerary[2].placeId', locale: null, error: 'itemPlaceRequired' },
    ],
    [
      'itinerary[2].placeId',
      HUE,
      { field: 'itinerary[2].placeId', locale: null, error: 'placeGone' },
    ],
    [
      'itinerary[1].texts',
      null,
      { field: 'itinerary[1].texts', locale: null, error: 'itemTextRequired' },
    ],
    [
      'itinerary[1].texts.vi',
      null,
      { field: 'itinerary[1].texts.vi', locale: 'vi', error: 'itemTextMissing' },
    ],
    [
      'itinerary[1].texts.vi',
      'a'.repeat(121),
      { field: 'itinerary[1].texts.vi', locale: 'vi', error: 'tooLong' },
    ],
    [
      'translations.ja.name',
      null,
      { field: 'translations.ja.name', locale: 'ja', error: 'nameRequired' },
    ],
    ['itinerary[1].texts.de', null, { field: null, locale: null, error: 'invalid' }],
    ['itinerary[1].kind', 'X', { field: null, locale: null, error: 'invalid' }],
    ['itinerary', null, { field: null, locale: null, error: 'invalid' }],
    ['version', null, { field: null, locale: null, error: 'invalid' }],
  ])('puts the error of %s (%j) at its field', (field, rejectedValue, error) => {
    expect(tourFieldErrorsOf([{ field, rejectedValue }], sent)).toEqual([error]);
  });

  it('keeps one error per field, the first the api names', () => {
    expect(
      tourFieldErrorsOf(
        [
          { field: 'startPlaceId', rejectedValue: null },
          { field: 'startPlaceId', rejectedValue: HUE },
        ],
        sent,
      ),
    ).toEqual([{ field: 'startPlaceId', locale: null, error: 'startRequired' }]);
  });
});
