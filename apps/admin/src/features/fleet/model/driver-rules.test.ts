import { describe, expect, it } from 'vitest';

import { type AdminDriver } from '@/features/fleet/api/drivers';
import { byLocale } from '@/features/info-pages/model/info-page-rules';
import { DEMO_AN, DEMO_CHI } from '@/testing/api-fixtures';
import { driverTextExamples } from '@/testing/driver-text-examples';

import {
  driverFieldErrorsOf,
  driverFormOf,
  type DriverFormValues,
  driverInputOf,
  EMPTY_DRIVER_FORM,
  firstNameErrorOf,
  hasChanges,
  hasFullIntroduction,
  hasPhoneNumber,
  lastDrivingYear,
  oneLine,
  textOnly,
  validateDriver,
  withLanguage,
} from './driver-rules';

// The rules of the form of a driver (ADM-FLT04; AC15, AC16 and AC22 of PCAR-154).

const LAST_YEAR = 2025;
const AN = driverFormOf(DEMO_AN as AdminDriver);

/** A hidden driver with a name alone. */
const NAMED: DriverFormValues = { ...EMPTY_DRIVER_FORM, firstName: 'Demo' };

const errorsOf = (values: DriverFormValues, hasPhoto = true) =>
  validateDriver(values, { hasPhoto, lastYear: LAST_YEAR }).map(({ field, error }) => [
    field,
    error,
  ]);

const withText = (
  values: DriverFormValues,
  locale: 'en' | 'fr',
  text: Partial<DriverFormValues['translations']['en']>,
): DriverFormValues => ({
  ...values,
  translations: {
    ...values.translations,
    [locale]: { ...values.translations[locale], ...text },
  },
});

describe('the rule of the phone numbers', () => {
  it.each(driverTextExamples.texts)('AC16 agrees with the api on "$name"', ({ text, accepted }) => {
    expect(hasPhoneNumber(text)).toBe(!accepted);
  });
});

describe('the rule of the first name', () => {
  it.each(driverTextExamples.firstNames)(
    'AC16 agrees with the api on "$name"',
    ({ text, accepted }) => {
      expect(firstNameErrorOf(text) === null).toBe(accepted);
    },
  );

  it.each([
    ['  ', 'firstNameRequired'],
    ['a'.repeat(41), 'firstNameTooLong'],
    ['Demo 7', 'firstNameDigit'],
  ])('AC16 says what is wrong with "%s"', (text, error) => {
    expect(firstNameErrorOf(text)).toBe(error);
  });
});

describe('validateDriver', () => {
  it('AC22 lets a hidden driver be saved with a name alone', () => {
    expect(errorsOf(NAMED, false)).toEqual([]);
  });

  it('AC15 lists every condition a shown driver misses, in the order of the form', () => {
    expect(errorsOf({ ...EMPTY_DRIVER_FORM, isVisible: true }, false)).toEqual([
      ['photoId', 'photoRequired'],
      ['firstName', 'firstNameRequired'],
      ['drivingSince', 'yearRequired'],
      ['homePlace', 'homePlaceRequired'],
      ['languages', 'languagesRequired'],
      ['hasConsent', 'consentRequired'],
      ['translations.en.highlight', 'highlightRequired'],
      ['translations.en.introduction', 'introductionRequired'],
    ]);
  });

  it('AC15 lets a shown driver that has it all be saved, other languages left empty', () => {
    expect(errorsOf(driverFormOf(DEMO_CHI as AdminDriver))).toEqual([]);
  });

  it.each(['1959', '2026', '0', '19', '2012.5', '-2012', 'abc', '20 12'])(
    'AC16 refuses %s as the first year of driving',
    (drivingSince) => {
      expect(errorsOf({ ...NAMED, drivingSince })).toEqual([['drivingSince', 'yearOutOfRange']]);
    },
  );

  it.each(['1960', '2025', ' 2012 '])('AC16 accepts %s as the first year', (drivingSince) => {
    expect(errorsOf({ ...NAMED, drivingSince })).toEqual([]);
  });

  it('AC16 refuses a text that is too long or has a phone number, in any language', () => {
    const values = withText(
      withText(NAMED, 'en', { highlight: 'a'.repeat(141), introduction: 'Demo 0900 000 000' }),
      'fr',
      { highlight: '0900000000', introduction: 'a'.repeat(601) },
    );

    expect(
      validateDriver(values, { hasPhoto: true, lastYear: LAST_YEAR }).map((one) => one),
    ).toEqual([
      { field: 'translations.en.highlight', locale: 'en', error: 'highlightTooLong' },
      { field: 'translations.en.introduction', locale: 'en', error: 'phoneNumber' },
      { field: 'translations.fr.highlight', locale: 'fr', error: 'phoneNumber' },
      { field: 'translations.fr.introduction', locale: 'fr', error: 'introductionTooLong' },
    ]);
  });

  it('counts characters, not UTF-16 units, without the spaces around', () => {
    const values = withText(NAMED, 'en', {
      highlight: ` ${'𠮷'.repeat(140)} `,
      introduction: '𠮷'.repeat(600),
    });

    expect(errorsOf(values)).toEqual([]);
  });
});

describe('lastDrivingYear', () => {
  it('is the year before the one it is in Vietnam', () => {
    // 00:30 on 1 January 2027 in Vietnam, still 2026 in UTC.
    expect(lastDrivingYear(new Date('2026-12-31T17:30:00Z'))).toBe(2026);
    expect(lastDrivingYear(new Date('2026-12-31T16:30:00Z'))).toBe(2025);
  });
});

describe('the values of the form', () => {
  it('opens on a saved driver, empty texts for what there is not', () => {
    expect(AN).toMatchObject({
      firstName: 'Demo An',
      drivingSince: '2012',
      homePlace: 'hue',
      languages: ['en', 'vi'],
      hasConsent: true,
      isVisible: true,
    });
    const chi = driverFormOf(DEMO_CHI as AdminDriver);
    expect(chi.translations.ko).toEqual({
      highlight: DEMO_CHI.translations.ko.highlight,
      introduction: '',
    });
    expect(
      driverFormOf({ ...(DEMO_AN as AdminDriver), drivingSince: null, homePlace: null }),
    ).toMatchObject({ drivingSince: '', homePlace: '' });
  });

  it('sees every kind of change, and none in the same values', () => {
    expect(hasChanges(driverFormOf(DEMO_AN as AdminDriver), AN)).toBe(false);
    for (const changed of [
      { ...AN, firstName: 'Demo' },
      { ...AN, drivingSince: '2013' },
      { ...AN, homePlace: '' as const },
      { ...AN, languages: ['en' as const] },
      { ...AN, hasConsent: false },
      { ...AN, isVisible: false },
      withText(AN, 'fr', { highlight: 'Autre' }),
      withText(AN, 'fr', { introduction: 'Autre' }),
    ])
      expect(hasChanges(changed, AN)).toBe(true);
  });

  it('keeps the languages in the order of the web', () => {
    expect(withLanguage(['vi'], 'en', true)).toEqual(['en', 'vi']);
    expect(withLanguage(['en', 'vi'], 'en', false)).toEqual(['vi']);
  });

  it('has a full introduction with both texts only', () => {
    expect(hasFullIntroduction({ highlight: 'a', introduction: 'b' })).toBe(true);
    expect(hasFullIntroduction({ highlight: 'a', introduction: ' ' })).toBe(false);
    expect(hasFullIntroduction({ highlight: null, introduction: 'b' })).toBe(false);
  });

  it('makes one line of a pasted text, and keeps the lines of an introduction', () => {
    expect(oneLine('Demo\r\nAn\tB')).toBe('Demo An B');
    expect(textOnly('One\ntwo\tthree\u0000')).toBe('One\ntwo\tthree');
  });

  it('AC22 sends trimmed texts, and null for whatever is empty', () => {
    const values = withText(
      { ...NAMED, firstName: '  Demo  ', drivingSince: ' 2012 ', homePlace: 'hue' },
      'fr',
      { highlight: ' Bonjour ' },
    );
    const nothing = { highlight: null, introduction: null };

    expect(driverInputOf(values, null)).toEqual({
      firstName: 'Demo',
      photoId: null,
      drivingSince: 2012,
      homePlace: 'hue',
      languages: [],
      hasConsent: false,
      isVisible: false,
      translations: {
        ...byLocale(() => nothing),
        fr: { highlight: 'Bonjour', introduction: null },
      },
    });
    expect(driverInputOf(EMPTY_DRIVER_FORM, 'photo-1')).toMatchObject({
      photoId: 'photo-1',
      drivingSince: null,
      homePlace: null,
    });
  });
});

describe('driverFieldErrorsOf', () => {
  it('AC16 puts each error of the api at its field, and one of no field in the summary alone', () => {
    const errors = [
      'photoId',
      'firstName',
      'drivingSince',
      'homePlace',
      'languages',
      'hasConsent',
      'translations.vi.highlight',
      'translations.ko.introduction',
      'translations.vi',
      'translations.de.highlight',
      'version',
    ].map((field) => ({ field, rejectedValue: null }));

    expect(driverFieldErrorsOf(errors)).toEqual([
      { field: 'photoId', locale: null, error: 'image' },
      { field: 'firstName', locale: null, error: 'firstNameDigit' },
      { field: 'drivingSince', locale: null, error: 'yearOutOfRange' },
      { field: 'homePlace', locale: null, error: 'homePlaceRequired' },
      { field: 'languages', locale: null, error: 'languagesRequired' },
      { field: 'hasConsent', locale: null, error: 'consentRequired' },
      { field: 'translations.vi.highlight', locale: 'vi', error: 'phoneNumber' },
      { field: 'translations.ko.introduction', locale: 'ko', error: 'phoneNumber' },
      { field: null, locale: null, error: 'invalid' },
      { field: null, locale: null, error: 'invalid' },
      { field: null, locale: null, error: 'invalid' },
    ]);
  });
});
