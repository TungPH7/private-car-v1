import { describe, expect, it } from 'vitest';

import { type AdminBrand } from '../api/brand';
import {
  brandFieldErrorsOf,
  brandFormOf,
  brandInputOf,
  isBrandChanged,
  nameLength,
  splitWordmark,
  validateBrand,
} from './brand-rules';

const SAVED: AdminBrand = {
  brandName: 'Lantern Drivers',
  email: 'hello@lanterndrivers.test',
  version: 4,
  savedAt: null,
};
const RIGHT = { brandName: 'Lantern Drivers', email: 'hello@lanterndrivers.test' };

describe('validateBrand', () => {
  it('AC26 accepts a name with an email, and a name with none', () => {
    expect(validateBrand(RIGHT)).toEqual([]);
    expect(validateBrand({ ...RIGHT, email: '' })).toEqual([]);
    expect(validateBrand({ ...RIGHT, email: '   ' })).toEqual([]);
  });

  it.each(['', '   ', '\t', '\u200b'])(
    'AC26 asks for a name when it shows nothing: %j',
    (brandName) => {
      expect(validateBrand({ ...RIGHT, brandName })).toEqual([
        { field: 'brandName', error: 'nameRequired' },
      ]);
    },
  );

  it('AC26 takes a name of 60 characters, not of 61, the spaces around it left out', () => {
    expect(validateBrand({ ...RIGHT, brandName: ` ${'a'.repeat(60)} ` })).toEqual([]);
    expect(validateBrand({ ...RIGHT, brandName: 'a'.repeat(61) })).toEqual([
      { field: 'brandName', error: 'nameTooLong' },
    ]);
  });

  it('counts an emoji as two, as the api and the web do', () => {
    expect(nameLength('🏮')).toBe(2);
    expect(validateBrand({ ...RIGHT, brandName: '🏮'.repeat(31) })).toEqual([
      { field: 'brandName', error: 'nameTooLong' },
    ]);
  });

  it.each([
    'hello',
    'hello@',
    '@lanterndrivers.test',
    'he llo@lanterndrivers.test',
    'hello@lanterndrivers.test?bcc=x@evil.test',
    'hello@lanterndrivers.test&cc=x',
    'hello%0A@lanterndrivers.test',
    'a@b.test,c@d.test',
    `${'a'.repeat(250)}@b.test`,
  ])('AC26 refuses an email that is not one plain address: %s', (email) => {
    expect(validateBrand({ ...RIGHT, email })).toEqual([{ field: 'email', error: 'emailInvalid' }]);
  });

  it('reports both fields, in the order of the form', () => {
    expect(validateBrand({ brandName: '', email: 'x' }).map(({ field }) => field)).toEqual([
      'brandName',
      'email',
    ]);
  });
});

describe('the values of the form', () => {
  it('shows a brand with no email as an empty field', () => {
    expect(brandFormOf({ ...SAVED, email: null })).toEqual({ ...RIGHT, email: '' });
  });

  it('sends trimmed values on one line, with the version, and null for no email', () => {
    expect(brandInputOf({ brandName: ' Night\tLantern ', email: ' a@b.test ' }, 4)).toEqual({
      brandName: 'Night Lantern',
      email: 'a@b.test',
      version: 4,
    });
    expect(brandInputOf({ brandName: 'Night Lantern', email: ' ' }, 4).email).toBeNull();
  });

  it('tells a change from what is saved', () => {
    expect(isBrandChanged(RIGHT, SAVED)).toBe(false);
    expect(isBrandChanged({ ...RIGHT, brandName: 'Night Lantern' }, SAVED)).toBe(true);
    expect(isBrandChanged({ ...RIGHT, email: '' }, SAVED)).toBe(true);
  });
});

describe('brandFieldErrorsOf', () => {
  it('AC26 puts each error of a 400 at its field', () => {
    expect(
      brandFieldErrorsOf([
        { field: 'brandName', rejectedValue: ' ' },
        { field: 'email', rejectedValue: 'x' },
      ]),
    ).toEqual([
      { field: 'brandName', error: 'nameRequired' },
      { field: 'email', error: 'emailInvalid' },
    ]);
    expect(brandFieldErrorsOf([{ field: 'brandName', rejectedValue: 'a'.repeat(61) }])).toEqual([
      { field: 'brandName', error: 'nameTooLong' },
    ]);
  });

  it('says that the data is wrong for a refusal the form cannot name', () => {
    expect(
      brandFieldErrorsOf([
        { field: 'version', rejectedValue: null },
        { field: 'brandName', rejectedValue: 'Lantern' },
      ]),
    ).toEqual([
      { field: null, error: 'invalid' },
      { field: 'brandName', error: 'invalid' },
    ]);
  });
});

describe('splitWordmark', () => {
  it('AC26 gives the last word of the name to the blue of the wordmark, as the web does', () => {
    expect(splitWordmark('Lantern Drivers')).toEqual({ lead: 'Lantern ', accent: 'Drivers' });
    expect(splitWordmark('  Hoi  An Night ')).toEqual({ lead: 'Hoi An ', accent: 'Night' });
    expect(splitWordmark('Lantern')).toEqual({ lead: '', accent: 'Lantern' });
  });
});
