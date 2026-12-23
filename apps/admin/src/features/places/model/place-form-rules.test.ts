import { describe, expect, it } from 'vitest';

import { CONTENT_LOCALES } from '@/config/content-locales';
import { type AdminPlace } from '@/features/places/api/places';

import {
  emptyPlaceForm,
  PLACE_ERROR,
  PLACE_LIMITS,
  type PlaceFormValues,
  placeFieldErrorsOf,
  placeFormOf,
  placeInputOf,
  validatePlaceForm,
} from './place-form-rules';

// The checks of the place form (ADM-ROUT04.10–.15; AC35, AC36) and the way the form becomes the body of POST and PUT
// (API Contract "Địa điểm của admin" of docs/specs/PCAR-52/plan.md). The api checks the same rules again.

const PICKUP = {
  whereDriverWaits: 'At the arrivals exit.',
  howLongWeWait: 'Up to 60 minutes.',
  ifFlightIsLate: 'We follow your flight.',
};

/** A form with a name in each of the 6 languages, nothing else. */
function namedForm(): PlaceFormValues {
  const form = emptyPlaceForm();
  for (const locale of CONTENT_LOCALES) form.translations[locale].name = `Place ${locale}`;
  return form;
}

const SAVED_AIRPORT: AdminPlace = {
  id: '01970000-0000-7000-8000-000000000104',
  isAirport: true,
  image: null,
  translations: {
    en: { name: 'Da Nang Airport', description: null, airportPickup: PICKUP },
    vi: { name: 'Sân bay Đà Nẵng', description: 'Cửa ngõ miền Trung.', airportPickup: null },
    ko: { name: '다낭공항', description: null, airportPickup: null },
    zh: { name: '岘港机场', description: null, airportPickup: null },
    ja: { name: 'ダナン空港', description: null, airportPickup: null },
    fr: { name: 'Aéroport de Da Nang', description: null, airportPickup: null },
  },
  usedByRoutes: [],
  usedByTours: [],
  version: 3,
  updatedAt: '2026-12-16T16:22:06.509087Z',
};

describe('emptyPlaceForm', () => {
  it('starts a new place as no airport, with every field of the 6 languages empty', () => {
    const form = emptyPlaceForm();

    expect(form.isAirport).toBe(false);
    expect(Object.keys(form.translations)).toEqual([...CONTENT_LOCALES]);
    expect(form.translations.ko).toEqual({
      name: '',
      description: '',
      airportPickup: { whereDriverWaits: '', howLongWeWait: '', ifFlightIsLate: '' },
    });
  });
});

describe('placeFormOf', () => {
  it('fills the form with a saved place, an empty string for each text it has not', () => {
    const form = placeFormOf(SAVED_AIRPORT);

    expect(form.isAirport).toBe(true);
    expect(form.translations.en).toEqual({
      name: 'Da Nang Airport',
      description: '',
      airportPickup: PICKUP,
    });
    expect(form.translations.vi.description).toBe('Cửa ngõ miền Trung.');
    expect(form.translations.vi.airportPickup).toEqual({
      whereDriverWaits: '',
      howLongWeWait: '',
      ifFlightIsLate: '',
    });
  });
});

describe('validatePlaceForm', () => {
  it('accepts a place named in the 6 languages, with nothing else', () => {
    expect(validatePlaceForm(namedForm())).toEqual([]);
  });

  it('AC35 asks for the name in each language that has none, a blank name too', () => {
    const form = namedForm();
    form.translations.ko.name = '';
    form.translations.fr.name = '   ';

    expect(validatePlaceForm(form)).toEqual([
      { field: 'translations.ko.name', locale: 'ko', error: PLACE_ERROR.nameRequired },
      { field: 'translations.fr.name', locale: 'fr', error: PLACE_ERROR.nameRequired },
    ]);
  });

  it('refuses a name over 100 characters, counted as characters and not UTF-16 units, after trimming', () => {
    const form = namedForm();
    form.translations.en.name = `  ${'a'.repeat(PLACE_LIMITS.name)}  `;
    form.translations.ja.name = '😀'.repeat(PLACE_LIMITS.name);
    form.translations.zh.name = '岘'.repeat(PLACE_LIMITS.name + 1);

    expect(validatePlaceForm(form)).toEqual([
      { field: 'translations.zh.name', locale: 'zh', error: PLACE_ERROR.nameTooLong },
    ]);
  });

  it('refuses a short description over 300 characters', () => {
    const form = namedForm();
    form.translations.vi.description = 'a'.repeat(PLACE_LIMITS.description);
    form.translations.en.description = 'a'.repeat(PLACE_LIMITS.description + 1);

    expect(validatePlaceForm(form)).toEqual([
      { field: 'translations.en.description', locale: 'en', error: PLACE_ERROR.descriptionTooLong },
    ]);
  });

  it('AC36 accepts an airport with the 3 pickup items in a language and none in the others', () => {
    const form = namedForm();
    form.isAirport = true;
    form.translations.en.airportPickup = { ...PICKUP };

    expect(validatePlaceForm(form)).toEqual([]);
  });

  it('AC36 asks for every empty item of a language where only 1 or 2 of the 3 pickup items have text', () => {
    const form = namedForm();
    form.isAirport = true;
    form.translations.vi.airportPickup = { ...PICKUP, howLongWeWait: ' ', ifFlightIsLate: '' };
    form.translations.ja.airportPickup = { ...PICKUP, whereDriverWaits: '' };

    expect(validatePlaceForm(form)).toEqual([
      {
        field: 'translations.vi.airportPickup.howLongWeWait',
        locale: 'vi',
        error: PLACE_ERROR.pickupIncomplete,
      },
      {
        field: 'translations.vi.airportPickup.ifFlightIsLate',
        locale: 'vi',
        error: PLACE_ERROR.pickupIncomplete,
      },
      {
        field: 'translations.ja.airportPickup.whereDriverWaits',
        locale: 'ja',
        error: PLACE_ERROR.pickupIncomplete,
      },
    ]);
  });

  it('refuses a pickup item over 1,000 characters', () => {
    const form = namedForm();
    form.isAirport = true;
    form.translations.fr.airportPickup = {
      ...PICKUP,
      ifFlightIsLate: 'a'.repeat(PLACE_LIMITS.pickupItem + 1),
    };

    expect(validatePlaceForm(form)).toEqual([
      {
        field: 'translations.fr.airportPickup.ifFlightIsLate',
        locale: 'fr',
        error: PLACE_ERROR.pickupTooLong,
      },
    ]);
  });

  it('does not check the pickup text kept in the form of a place that is no longer an airport', () => {
    const form = namedForm();
    form.isAirport = false;
    form.translations.vi.airportPickup = { ...PICKUP, howLongWeWait: '' };

    expect(validatePlaceForm(form)).toEqual([]);
  });

  it('lists the errors language by language, in the order of the tabs, then field by field', () => {
    const form = namedForm();
    form.isAirport = true;
    form.translations.ko.airportPickup = { ...PICKUP, whereDriverWaits: '' };
    form.translations.ko.name = '';
    form.translations.en.description = 'a'.repeat(PLACE_LIMITS.description + 1);

    expect(validatePlaceForm(form).map((error) => error.field)).toEqual([
      'translations.en.description',
      'translations.ko.name',
      'translations.ko.airportPickup.whereDriverWaits',
    ]);
  });
});

describe('placeInputOf', () => {
  it('sends the trimmed names, a null description when empty, and no pickup for a place that is no airport', () => {
    const form = namedForm();
    form.translations.vi.name = '  Đèo Hải Vân  ';
    form.translations.vi.description = '  Con đèo đẹp nhất miền Trung.  ';
    form.translations.en.description = '   ';
    form.translations.en.airportPickup = { ...PICKUP };

    const input = placeInputOf(form, null);

    expect(input.isAirport).toBe(false);
    expect(input.imageId).toBeNull();
    expect(input.translations.vi).toEqual({
      name: 'Đèo Hải Vân',
      description: 'Con đèo đẹp nhất miền Trung.',
      airportPickup: null,
    });
    expect(input.translations.en).toEqual({
      name: 'Place en',
      description: null,
      airportPickup: null,
    });
    expect(Object.keys(input.translations)).toEqual([...CONTENT_LOCALES]);
  });

  it('sends the 3 trimmed pickup items of an airport, and null for a language where all 3 are empty', () => {
    const form = namedForm();
    form.isAirport = true;
    form.translations.en.airportPickup = {
      ...PICKUP,
      whereDriverWaits: `  ${PICKUP.whereDriverWaits}\n`,
    };
    form.translations.ko.airportPickup = {
      whereDriverWaits: ' ',
      howLongWeWait: '',
      ifFlightIsLate: '',
    };

    const input = placeInputOf(form, '0193c1f4-7b9a-7a3c-8d2e-aa1c98dead99');

    expect(input.isAirport).toBe(true);
    expect(input.imageId).toBe('0193c1f4-7b9a-7a3c-8d2e-aa1c98dead99');
    expect(input.translations.en.airportPickup).toEqual(PICKUP);
    expect(input.translations.ko.airportPickup).toBeNull();
  });
});

describe('placeFieldErrorsOf', () => {
  it('turns the field errors of a 400 VALIDATION_FAILED into errors of the fields of the form', () => {
    expect(
      placeFieldErrorsOf([
        { field: 'translations.ko.name', rejectedValue: '  ' },
        { field: 'translations.vi.name', rejectedValue: 'a'.repeat(101) },
        { field: 'translations.en.description', rejectedValue: 'a'.repeat(301) },
        { field: 'translations.vi.airportPickup.howLongWeWait', rejectedValue: '' },
        { field: 'translations.vi.airportPickup.ifFlightIsLate', rejectedValue: null },
        {
          field: 'translations.fr.airportPickup.whereDriverWaits',
          rejectedValue: 'a'.repeat(1001),
        },
      ]),
    ).toEqual([
      { field: 'translations.ko.name', locale: 'ko', error: PLACE_ERROR.nameRequired },
      { field: 'translations.vi.name', locale: 'vi', error: PLACE_ERROR.nameTooLong },
      { field: 'translations.en.description', locale: 'en', error: PLACE_ERROR.descriptionTooLong },
      {
        field: 'translations.vi.airportPickup.howLongWeWait',
        locale: 'vi',
        error: PLACE_ERROR.pickupIncomplete,
      },
      {
        field: 'translations.vi.airportPickup.ifFlightIsLate',
        locale: 'vi',
        error: PLACE_ERROR.pickupIncomplete,
      },
      {
        field: 'translations.fr.airportPickup.whereDriverWaits',
        locale: 'fr',
        error: PLACE_ERROR.pickupTooLong,
      },
    ]);
  });

  it('puts an error of the image on the image field, as an image that can no longer be used', () => {
    expect(placeFieldErrorsOf([{ field: 'imageId', rejectedValue: 'nope' }])).toEqual([
      { field: 'imageId', locale: null, error: PLACE_ERROR.image },
    ]);
  });

  it('keeps an error of a field the form does not show as an error of no field', () => {
    expect(
      placeFieldErrorsOf([
        { field: 'version', rejectedValue: null },
        { field: 'translations.xx.name', rejectedValue: '' },
      ]),
    ).toEqual([
      { field: null, locale: null, error: PLACE_ERROR.invalid },
      { field: null, locale: null, error: PLACE_ERROR.invalid },
    ]);
  });
});
