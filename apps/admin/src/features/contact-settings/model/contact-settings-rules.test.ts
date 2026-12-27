import { describe, expect, it } from 'vitest';

import { CONTACT_SETTINGS } from '@/testing/api-fixtures';
import { contactExamples } from '@/testing/contact-examples';

import {
  CONTACT_ERROR,
  contactFieldErrorsOf,
  contactFormOf,
  type ContactFormValues,
  contactInputOf,
  hasChanges,
  mapEmbedUrlOf,
  messageLengthOf,
  REPLY_TIMES,
  validateContactSettings,
} from './contact-settings-rules';

// The rules of the form of the contact channels (ADM-SET03; AC23 and AC32 of PCAR-152): what a save refuses, and the
// URL taken out of the embed code of Google Maps.

const SAVED = contactFormOf(CONTACT_SETTINGS);
const MAP_URL = 'https://www.google.com/maps/embed?pb=!1m14!1m12!1m3!1d3826.3!2d107.5779!3d16.4698';

function withChannel(
  channel: keyof ContactFormValues['channels'],
  change: Partial<ContactFormValues['channels']['whatsapp']>,
): ContactFormValues {
  return {
    ...SAVED,
    channels: { ...SAVED.channels, [channel]: { ...SAVED.channels[channel], ...change } },
  };
}

function errorsOf(values: ContactFormValues) {
  return validateContactSettings(values).map(({ field, error }) => [field, error]);
}

describe('validateContactSettings', () => {
  it('AC23 accepts what the api gave', () => {
    expect(validateContactSettings(SAVED)).toEqual([]);
  });

  it.each([
    ['whatsapp', CONTACT_ERROR.numberRequired],
    ['zalo', CONTACT_ERROR.numberRequired],
    ['phone', CONTACT_ERROR.numberRequired],
    ['messenger', CONTACT_ERROR.idRequired],
    ['wechat', CONTACT_ERROR.idRequired],
  ] as const)('AC23 refuses %s on with no value', (channel, error) => {
    expect(errorsOf(withChannel(channel, { value: ' ', isEnabled: true }))).toEqual([
      [`channels.${channel}.value`, error],
    ]);
  });

  it('AC22 accepts a channel off with no value', () => {
    expect(errorsOf(withChannel('phone', { value: '', isEnabled: false }))).toEqual([]);
  });

  it.each(contactExamples.channelValues.filter(({ value }) => value !== ''))(
    'AC23 checks a value as the api does: $channel "$value" is accepted: $accepted',
    ({ channel, value, accepted }) => {
      const isNumber = ['whatsapp', 'zalo', 'phone'].includes(channel);
      expect(errorsOf(withChannel(channel, { value, isEnabled: true }))).toEqual(
        accepted
          ? []
          : [[`channels.${channel}.value`, isNumber ? CONTACT_ERROR.number : CONTACT_ERROR.id]],
      );
    },
  );

  it('AC23 refuses a wrong value of a channel that is off, as the api does, and says to turn it on', () => {
    expect(errorsOf(withChannel('line', { value: '@lantern', isEnabled: false }))).toEqual([
      ['channels.line.value', CONTACT_ERROR.offWrong],
    ]);
  });

  it('AC23 refuses a blank message and one of 301 characters, counted as JavaScript does', () => {
    const openingMessages = {
      ...SAVED.openingMessages,
      ko: ' \n',
      ja: 'a'.repeat(301),
      fr: ` ${'a'.repeat(300)} `,
      zh: `${'a'.repeat(299)}🚗`,
    };
    expect(validateContactSettings({ ...SAVED, openingMessages })).toEqual([
      { field: 'openingMessages.ko', locale: 'ko', error: CONTACT_ERROR.messageRequired },
      { field: 'openingMessages.zh', locale: 'zh', error: CONTACT_ERROR.messageTooLong },
      { field: 'openingMessages.ja', locale: 'ja', error: CONTACT_ERROR.messageTooLong },
    ]);
    expect(messageLengthOf(' ab🚗 ')).toBe(4);
  });

  it('AC23 refuses an address of 201 characters', () => {
    expect(errorsOf({ ...SAVED, address: 'a'.repeat(201) })).toEqual([
      ['address', CONTACT_ERROR.addressTooLong],
    ]);
  });

  it.each(contactExamples.mapEmbedUrls.filter(({ value }) => value !== '' && !value.includes('<')))(
    'AC32 checks a map as the api does: "$value" is accepted: $accepted',
    ({ value, accepted }) => {
      expect(errorsOf({ ...SAVED, mapEmbedUrl: value })).toEqual(
        accepted ? [] : [['mapEmbedUrl', CONTACT_ERROR.map]],
      );
    },
  );

  it('AC32 refuses a map URL of more than 2,000 characters', () => {
    expect(errorsOf({ ...SAVED, mapEmbedUrl: `${MAP_URL}${'a'.repeat(2000)}` })).toEqual([
      ['mapEmbedUrl', CONTACT_ERROR.map],
    ]);
  });

  it.each(['08:00', '07:30'])('AC23 refuses hours from 08:00 to %s', (replyTo) => {
    expect(errorsOf({ ...SAVED, replyFrom: '08:00', replyTo })).toEqual([
      ['replyHours.to', CONTACT_ERROR.hoursOrder],
    ]);
  });

  it('AC23 refuses one hour without the other', () => {
    expect(errorsOf({ ...SAVED, replyFrom: '' })).toEqual([
      ['replyHours.from', CONTACT_ERROR.hoursIncomplete],
    ]);
    expect(errorsOf({ ...SAVED, replyTo: '' })).toEqual([
      ['replyHours.to', CONTACT_ERROR.hoursIncomplete],
    ]);
  });

  it('AC23 accepts no address, no map and no hours', () => {
    expect(
      errorsOf({ ...SAVED, address: '', mapEmbedUrl: ' ', replyFrom: '', replyTo: '' }),
    ).toEqual([]);
  });

  it('AC23 reports every wrong field, in the order of the form', () => {
    expect(
      errorsOf({
        ...withChannel('zalo', { value: '0905' }),
        openingMessages: { ...SAVED.openingMessages, en: '' },
        mapEmbedUrl: 'https://www.google.com/search',
        replyTo: '',
      }).map(([field]) => field),
    ).toEqual(['channels.zalo.value', 'openingMessages.en', 'mapEmbedUrl', 'replyHours.to']);
  });
});

describe('mapEmbedUrlOf', () => {
  it('AC32 takes the URL out of the embed code of Google Maps, its entities read', () => {
    expect(
      mapEmbedUrlOf(
        `<iframe src="${MAP_URL}&amp;hl=vi" width="600" height="450" style="border:0;" allowfullscreen="" loading="lazy"></iframe>`,
      ),
    ).toBe(`${MAP_URL}&hl=vi`);
  });

  it('AC32 leaves a link as it is, without the spaces around it', () => {
    expect(mapEmbedUrlOf(` ${MAP_URL} `)).toBe(MAP_URL);
    expect(mapEmbedUrlOf('')).toBe('');
  });

  it.each(['<b>Huế</b>', '<iframe></iframe>', '<iframe src=" "></iframe>'])(
    'AC32 keeps other HTML, %s, for the check to refuse',
    (html) => {
      expect(mapEmbedUrlOf(html)).toBe(html);
      expect(errorsOf({ ...SAVED, mapEmbedUrl: html })).toEqual([
        ['mapEmbedUrl', CONTACT_ERROR.map],
      ]);
    },
  );
});

describe('contactInputOf', () => {
  it('AC22 sends the form with its version, trimmed, and null for what has no value', () => {
    const values: ContactFormValues = {
      ...withChannel('phone', { value: ' ', isEnabled: false }),
      address: '  ',
      mapEmbedUrl: `<iframe src="${MAP_URL}"></iframe>`,
      openingMessages: { ...SAVED.openingMessages, fr: ' Bonjour ' },
      replyFrom: '',
      replyTo: '',
    };

    const input = contactInputOf(values, null, 7);

    expect(input).toMatchObject({
      wechatQrImageId: null,
      address: null,
      mapEmbedUrl: MAP_URL,
      replyHours: null,
      version: 7,
    });
    expect(input.channels.phone).toEqual({ value: null, isEnabled: false });
    expect(input.channels.whatsapp).toEqual(CONTACT_SETTINGS.channels.whatsapp);
    expect(input.openingMessages.fr).toBe('Bonjour');
  });

  it('AC22 gives back the form it read', () => {
    const { channels, wechatQr, openingMessages, address, mapEmbedUrl, replyHours, version } =
      CONTACT_SETTINGS;
    expect(contactInputOf(SAVED, wechatQr.id, version)).toEqual({
      channels,
      wechatQrImageId: wechatQr.id,
      openingMessages,
      address,
      mapEmbedUrl,
      replyHours,
      version,
    });
  });
});

describe('hasChanges', () => {
  it('AC22 sees a change of any field, and none in the form as it was read', () => {
    expect(hasChanges(SAVED, contactFormOf(CONTACT_SETTINGS))).toBe(false);
    for (const changed of [
      withChannel('zalo', { isEnabled: false }),
      withChannel('zalo', { value: '1' }),
      { ...SAVED, openingMessages: { ...SAVED.openingMessages, ja: 'x' } },
      { ...SAVED, address: 'x' },
      { ...SAVED, mapEmbedUrl: 'x' },
      { ...SAVED, replyFrom: '05:00' },
      { ...SAVED, replyTo: '23:00' },
    ]) {
      expect(hasChanges(changed, SAVED)).toBe(true);
    }
  });
});

describe('contactFieldErrorsOf', () => {
  it('AC23 puts each refusal of the api on its field', () => {
    expect(
      contactFieldErrorsOf([
        { field: 'channels.whatsapp.value', rejectedValue: null },
        { field: 'channels.zalo.value', rejectedValue: '0905' },
        { field: 'channels.line.value', rejectedValue: '@x' },
        { field: 'channels.wechat.value', rejectedValue: null },
        { field: 'wechatQrImageId', rejectedValue: 'x' },
        { field: 'openingMessages.vi', rejectedValue: ' ' },
        { field: 'openingMessages.ja', rejectedValue: 'too long' },
        { field: 'address', rejectedValue: 'x' },
        { field: 'mapEmbedUrl', rejectedValue: 'x' },
        { field: 'replyHours.from', rejectedValue: '06:10' },
        { field: 'replyHours.to', rejectedValue: '05:00' },
      ]),
    ).toEqual([
      { field: 'channels.whatsapp.value', locale: null, error: CONTACT_ERROR.numberRequired },
      { field: 'channels.zalo.value', locale: null, error: CONTACT_ERROR.number },
      { field: 'channels.line.value', locale: null, error: CONTACT_ERROR.id },
      { field: 'channels.wechat.value', locale: null, error: CONTACT_ERROR.idRequired },
      { field: 'wechatQrImageId', locale: null, error: CONTACT_ERROR.image },
      { field: 'openingMessages.vi', locale: 'vi', error: CONTACT_ERROR.messageRequired },
      { field: 'openingMessages.ja', locale: 'ja', error: CONTACT_ERROR.messageTooLong },
      { field: 'address', locale: null, error: CONTACT_ERROR.addressTooLong },
      { field: 'mapEmbedUrl', locale: null, error: CONTACT_ERROR.map },
      { field: 'replyHours.from', locale: null, error: CONTACT_ERROR.hoursIncomplete },
      { field: 'replyHours.to', locale: null, error: CONTACT_ERROR.hoursOrder },
    ]);
  });

  it.each([
    'version',
    'channels',
    'channels.fax.value',
    'openingMessages.de',
    'channels.zalo.isEnabled',
  ])('has no field for %s, which the form does not show', (field) => {
    expect(contactFieldErrorsOf([{ field, rejectedValue: null }])).toEqual([
      { field: null, locale: null, error: CONTACT_ERROR.invalid },
    ]);
  });
});

describe('REPLY_TIMES', () => {
  it('AC23 goes from 00:00 to 23:30 in steps of 30 minutes', () => {
    expect(REPLY_TIMES).toHaveLength(48);
    expect([REPLY_TIMES[0], REPLY_TIMES[13], REPLY_TIMES[47]]).toEqual(['00:00', '06:30', '23:30']);
  });
});
