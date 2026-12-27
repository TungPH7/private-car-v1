import { CONTENT_LOCALES, type ContentLocale, isContentLocale } from '@/config/content-locales';
import { type ApiFieldError } from '@/features/places/api/places';

import {
  type AdminContactSettings,
  CONTACT_CHANNELS,
  type ContactChannel,
  type ContactSettingsInput,
} from '../api/contact-settings';
import { isChannelValue, isNumberChannel } from './contact-links';

// The rules of the form of the contact channels (ADM-SET03; AC23 and AC32 of PCAR-152): the values of the form, their
// checks, the body of PUT made from them, and the field errors of a 400 of the api. The api checks the same rules
// (ContactSettingsInputRules of PCAR-173). Lengths count as `length` of JavaScript does, after trimming, as the api and
// the web do.

export const CONTACT_LIMITS = { message: 300, address: 200, mapEmbedUrl: 2000 } as const;

/** The embed URL of Google Maps, the same pattern as in the api and the web. */
const MAP_EMBED_PATTERN = /^https:\/\/www\.google\.com\/maps\/embed\?pb=[^\s"'<>\\#]+$/;

const HOURS_PER_DAY = 24;
const twoDigits = (value: number) => String(value).padStart(2, '0');

/** The times of the two selects, "00:00" to "23:30", every 30 minutes. */
export const REPLY_TIMES: readonly string[] = Array.from({ length: HOURS_PER_DAY }, (_, hour) => [
  `${twoDigits(hour)}:00`,
  `${twoDigits(hour)}:30`,
]).flat();

/** What is wrong with a field: the form turns each into its message, in the language of the admin. */
export const CONTACT_ERROR = {
  numberRequired: 'numberRequired',
  idRequired: 'idRequired',
  number: 'number',
  id: 'id',
  /** A wrong value of a channel that is off, whose field takes no text until the channel is on. */
  offWrong: 'offWrong',
  messageRequired: 'messageRequired',
  messageTooLong: 'messageTooLong',
  addressTooLong: 'addressTooLong',
  map: 'map',
  hoursIncomplete: 'hoursIncomplete',
  hoursOrder: 'hoursOrder',
  /** The image field is wrong: it says why itself. */
  image: 'image',
  /** A field the form does not show: said in the error summary only. */
  invalid: 'invalid',
} as const;
export type ContactErrorCode = (typeof CONTACT_ERROR)[keyof typeof CONTACT_ERROR];

/** The QR code of WeChat (ADM-SET03.3). */
export const QR_FIELD = 'wechatQrImageId';

export type ChannelField = `channels.${ContactChannel}.value`;
export type MessageField = `openingMessages.${ContentLocale}`;

/** The name of a field of the form, which is also the `field` of the api for it. */
export type ContactField =
  | typeof QR_FIELD
  | ChannelField
  | MessageField
  | 'address'
  | 'mapEmbedUrl'
  | 'replyHours.from'
  | 'replyHours.to';

export interface ContactFieldError {
  /** The wrong field, or null for one the form does not show. */
  field: ContactField | null;
  /** The language of the field, whose tab carries the error mark, or null. */
  locale: ContentLocale | null;
  error: ContactErrorCode;
}

/** The error of the QR code in the summary of the form; the field itself says why. */
export const QR_FIELD_ERROR: ContactFieldError = {
  field: QR_FIELD,
  locale: null,
  error: CONTACT_ERROR.image,
};

/** What the fields hold: empty strings for what has no value. */
export interface ContactFormValues {
  channels: Record<ContactChannel, { value: string; isEnabled: boolean }>;
  openingMessages: Record<ContentLocale, string>;
  address: string;
  /** The URL, or the embed code just pasted. */
  mapEmbedUrl: string;
  replyFrom: string;
  replyTo: string;
}

function byChannel<T>(make: (channel: ContactChannel) => T): Record<ContactChannel, T> {
  const entries = CONTACT_CHANNELS.map((channel) => [channel, make(channel)] as const);
  return Object.fromEntries(entries) as Record<ContactChannel, T>;
}

/** The form of the saved settings. */
export function contactFormOf(settings: AdminContactSettings): ContactFormValues {
  return {
    channels: byChannel((channel) => {
      const { value, isEnabled } = settings.channels[channel];
      return { value: value ?? '', isEnabled };
    }),
    openingMessages: { ...settings.openingMessages },
    address: settings.address ?? '',
    mapEmbedUrl: settings.mapEmbedUrl ?? '',
    replyFrom: settings.replyHours?.from ?? '',
    replyTo: settings.replyHours?.to ?? '',
  };
}

/** Whether a field differs from the saved ones. */
export function hasChanges(values: ContactFormValues, saved: ContactFormValues): boolean {
  return (
    CONTACT_CHANNELS.some(
      (channel) =>
        values.channels[channel].value !== saved.channels[channel].value ||
        values.channels[channel].isEnabled !== saved.channels[channel].isEnabled,
    ) ||
    CONTENT_LOCALES.some(
      (locale) => values.openingMessages[locale] !== saved.openingMessages[locale],
    ) ||
    (['address', 'mapEmbedUrl', 'replyFrom', 'replyTo'] as const).some(
      (field) => values[field] !== saved[field],
    )
  );
}

/** The length of a message or an address, the spaces around it left out. */
export function messageLengthOf(text: string): number {
  return text.trim().length;
}

/**
 * The URL of a map from what was pasted: the `src` of the embed code of Google Maps, or the text itself (AC32). Any
 * other HTML stays, for the check to refuse. DOMParser loads and runs nothing.
 */
export function mapEmbedUrlOf(text: string): string {
  const trimmed = text.trim();
  if (!trimmed.includes('<')) return trimmed;
  const frame = new DOMParser().parseFromString(trimmed, 'text/html').querySelector('iframe');
  const src = frame?.getAttribute('src')?.trim() ?? '';
  return src === '' ? trimmed : src;
}

function channelErrorOf(
  channel: ContactChannel,
  { value, isEnabled }: ContactFormValues['channels'][ContactChannel],
): ContactErrorCode | null {
  const trimmed = value.trim();
  const isNumber = isNumberChannel(channel);
  if (trimmed === '') {
    if (!isEnabled) return null;
    return isNumber ? CONTACT_ERROR.numberRequired : CONTACT_ERROR.idRequired;
  }
  if (isChannelValue(channel, trimmed)) return null;
  if (!isEnabled) return CONTACT_ERROR.offWrong;
  return isNumber ? CONTACT_ERROR.number : CONTACT_ERROR.id;
}

function messageErrorOf(message: string): ContactErrorCode | null {
  const length = messageLengthOf(message);
  if (length === 0) return CONTACT_ERROR.messageRequired;
  return length > CONTACT_LIMITS.message ? CONTACT_ERROR.messageTooLong : null;
}

function mapErrorOf(text: string): ContactErrorCode | null {
  const url = mapEmbedUrlOf(text);
  if (url === '') return null;
  const accepted = url.length <= CONTACT_LIMITS.mapEmbedUrl && MAP_EMBED_PATTERN.test(url);
  return accepted ? null : CONTACT_ERROR.map;
}

/** The hours are both there, the end after the start, or both left out. */
function hoursErrorOf({ replyFrom, replyTo }: ContactFormValues): ContactFieldError | null {
  if (replyFrom === '' && replyTo === '') return null;
  if (replyFrom === '')
    return { field: 'replyHours.from', locale: null, error: CONTACT_ERROR.hoursIncomplete };
  if (replyTo === '')
    return { field: 'replyHours.to', locale: null, error: CONTACT_ERROR.hoursIncomplete };
  // "HH:mm" sorts as time does.
  if (replyTo > replyFrom) return null;
  return { field: 'replyHours.to', locale: null, error: CONTACT_ERROR.hoursOrder };
}

/** What is wrong with the form, in the order of its fields; empty when nothing is. */
export function validateContactSettings(values: ContactFormValues): ContactFieldError[] {
  const found: (ContactFieldError | null)[] = [
    ...CONTACT_CHANNELS.map((channel) => {
      const error = channelErrorOf(channel, values.channels[channel]);
      return error && { field: `channels.${channel}.value` as const, locale: null, error };
    }),
    ...CONTENT_LOCALES.map((locale) => {
      const error = messageErrorOf(values.openingMessages[locale]);
      return error && { field: `openingMessages.${locale}` as const, locale, error };
    }),
    messageLengthOf(values.address) > CONTACT_LIMITS.address
      ? { field: 'address', locale: null, error: CONTACT_ERROR.addressTooLong }
      : null,
  ];
  const map = mapErrorOf(values.mapEmbedUrl);
  if (map !== null) found.push({ field: 'mapEmbedUrl', locale: null, error: map });
  found.push(hoursErrorOf(values));
  return found.filter((error) => error !== null);
}

/** The body of PUT: trimmed texts, the URL alone of the map, and null for what has no value. */
export function contactInputOf(
  values: ContactFormValues,
  wechatQrImageId: string | null,
  version: number,
): ContactSettingsInput {
  const { replyFrom, replyTo } = values;
  const messages = CONTENT_LOCALES.map(
    (locale) => [locale, values.openingMessages[locale].trim()] as const,
  );
  return {
    channels: byChannel((channel) => {
      const { value, isEnabled } = values.channels[channel];
      return { value: value.trim() || null, isEnabled };
    }),
    wechatQrImageId,
    openingMessages: Object.fromEntries(messages) as Record<ContentLocale, string>,
    address: values.address.trim() || null,
    mapEmbedUrl: mapEmbedUrlOf(values.mapEmbedUrl) || null,
    replyHours: replyFrom === '' || replyTo === '' ? null : { from: replyFrom, to: replyTo },
    version,
  };
}

const CHANNEL_FIELD_PATTERN = /^channels\.([a-z]+)\.value$/;
const MESSAGE_FIELD_PATTERN = /^openingMessages\.([a-z]{2})$/;

/** The channel of a field, or null for a field of none. */
export function channelOf(field: string): ContactChannel | null {
  const name = CHANNEL_FIELD_PATTERN.exec(field)?.[1];
  return CONTACT_CHANNELS.find((channel) => channel === name) ?? null;
}

/** The one error the api finds in each of the other fields. */
const REFUSED_FIELDS: Partial<Record<string, ContactFieldError>> = {
  [QR_FIELD]: QR_FIELD_ERROR,
  address: { field: 'address', locale: null, error: CONTACT_ERROR.addressTooLong },
  mapEmbedUrl: { field: 'mapEmbedUrl', locale: null, error: CONTACT_ERROR.map },
  'replyHours.from': {
    field: 'replyHours.from',
    locale: null,
    error: CONTACT_ERROR.hoursIncomplete,
  },
  'replyHours.to': { field: 'replyHours.to', locale: null, error: CONTACT_ERROR.hoursOrder },
};

function refusedFieldOf({ field, rejectedValue }: ApiFieldError): ContactFieldError {
  const isBlank = typeof rejectedValue !== 'string' || rejectedValue.trim() === '';

  const channel = channelOf(field);
  if (channel !== null) {
    const [required, wrong] = isNumberChannel(channel)
      ? [CONTACT_ERROR.numberRequired, CONTACT_ERROR.number]
      : [CONTACT_ERROR.idRequired, CONTACT_ERROR.id];
    return {
      field: `channels.${channel}.value`,
      locale: null,
      error: isBlank ? required : wrong,
    };
  }

  const locale = MESSAGE_FIELD_PATTERN.exec(field)?.[1];
  if (locale !== undefined && isContentLocale(locale)) {
    const error = isBlank ? CONTACT_ERROR.messageRequired : CONTACT_ERROR.messageTooLong;
    return { field: `openingMessages.${locale}`, locale, error };
  }

  return REFUSED_FIELDS[field] ?? { field: null, locale: null, error: CONTACT_ERROR.invalid };
}

/**
 * The field errors of a 400 VALIDATION_FAILED, in the terms of the form. An error of the QR code is an image the api no
 * longer has, as one left unsaved for 24 hours; a field the form does not know is an error of no field.
 */
export function contactFieldErrorsOf(errors: readonly ApiFieldError[]): ContactFieldError[] {
  return errors.map(refusedFieldOf);
}
