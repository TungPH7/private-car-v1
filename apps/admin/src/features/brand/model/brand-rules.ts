import { type AdminBrand, type UpdateBrandInput } from '@/features/brand/api/brand';
import { type ApiFieldError } from '@/features/places/api/places';

// The rules of the form of the brand (ADM-SET04.2, .3; AC26 of PCAR-152), framework-free: the values of the form, their
// checks, the body of PUT made from them, the field errors of a 400 of the api, and the parts of the wordmark. The api
// checks the same rules (BrandInputRules of PCAR-175). The length of the name counts UTF-16 units, so an emoji is two:
// the web refuses every setting of the site when the name is over 60 of them.

export const BRAND_NAME_MAX = 60;
const EMAIL_MAX = 254;

/** What is wrong with a field: the form turns each into its message, in the language of the admin. */
export const BRAND_ERROR = {
  nameRequired: 'nameRequired',
  nameTooLong: 'nameTooLong',
  emailInvalid: 'emailInvalid',
  /** A refusal of the api the form cannot name. */
  invalid: 'invalid',
} as const;
export type BrandErrorCode = (typeof BRAND_ERROR)[keyof typeof BRAND_ERROR];

/** The fields of the form, which are also the `field` of the api for them. */
export type BrandField = 'brandName' | 'email';

export interface BrandFieldError {
  /** The wrong field, or null for one the form does not show. */
  field: BrandField | null;
  error: BrandErrorCode;
}

/** The two texts of the form; an empty email is no email. */
export type BrandFormValues = Record<BrandField, string>;

/** A character one can see: neither a space nor a control or zero-width character. */
const VISIBLE = /[^\s\p{Z}\p{Cc}\p{Cf}]/u;
/** Tabs and the like, which a paste may bring: the name is one line of text. */
const CONTROLS = /\p{Cc}+/gu;
/** One address: no space, and none of the signs that add a second address or a header to a `mailto:` link (NFR9). */
const EMAIL = /^[^\s\p{Z}\p{Cc}\p{Cf}@?&%#,;:<>()"\\]+@[^\s\p{Z}\p{Cc}\p{Cf}@?&%#,;:<>()"\\]+$/u;

function nameOf(text: string): string {
  return text.replace(CONTROLS, ' ').trim();
}

/** The length of a name as the api and the web count it. */
export function nameLength(text: string): number {
  return nameOf(text).length;
}

function nameErrorOf(text: string): BrandErrorCode | null {
  if (!VISIBLE.test(text)) return BRAND_ERROR.nameRequired;
  return nameLength(text) > BRAND_NAME_MAX ? BRAND_ERROR.nameTooLong : null;
}

function emailErrorOf(text: string): BrandErrorCode | null {
  const email = text.trim();
  if (email === '') return null;
  return email.length > EMAIL_MAX || !EMAIL.test(email) ? BRAND_ERROR.emailInvalid : null;
}

/** What is wrong with the form, field by field in its order; empty when it can be saved. */
export function validateBrand(values: BrandFormValues): BrandFieldError[] {
  const errors: [BrandField, BrandErrorCode | null][] = [
    ['brandName', nameErrorOf(values.brandName)],
    ['email', emailErrorOf(values.email)],
  ];
  return errors.flatMap(([field, error]) => (error === null ? [] : [{ field, error }]));
}

/** The form of the saved brand. */
export function brandFormOf(brand: AdminBrand): BrandFormValues {
  return { brandName: brand.brandName, email: brand.email ?? '' };
}

/** Whether the form differs from what is saved. */
export function isBrandChanged(values: BrandFormValues, saved: AdminBrand): boolean {
  const { brandName, email } = brandFormOf(saved);
  return values.brandName !== brandName || values.email !== email;
}

/** The body of PUT: trimmed, and null for no email. */
export function brandInputOf(values: BrandFormValues, version: number): UpdateBrandInput {
  return {
    brandName: nameOf(values.brandName),
    email: values.email.trim() || null,
    version,
  };
}

/** The field errors of a 400 VALIDATION_FAILED, in the terms of the form. */
export function brandFieldErrorsOf(errors: readonly ApiFieldError[]): BrandFieldError[] {
  return errors.map(({ field, rejectedValue }): BrandFieldError => {
    if (field === 'email') return { field, error: BRAND_ERROR.emailInvalid };
    if (field !== 'brandName') return { field: null, error: BRAND_ERROR.invalid };
    const refused = typeof rejectedValue === 'string' ? rejectedValue : '';
    return { field, error: nameErrorOf(refused) ?? BRAND_ERROR.invalid };
  });
}

export interface WordmarkParts {
  /** Every word but the last, with a space after it; empty for a name of one word. */
  lead: string;
  accent: string;
}

/** The wordmark of a name as the web draws it: the last word is blue (splitWordmark of apps/web). */
export function splitWordmark(brandName: string): WordmarkParts {
  const words = brandName.trim().split(/\s+/);
  const accent = words.pop() ?? '';
  return { lead: words.length > 0 ? `${words.join(' ')} ` : '', accent };
}
