import { expect, test } from '@playwright/test';

// Epic PCAR-152. AC31, the part of the contact channels (PCAR-156): Development has the seven test channels, an opening
// message in the six languages, the address, the map, the reply hours, the email and the QR code of WeChat. The seed
// runs only there and on this machine; Staging and Production stay empty until the owner enters the real values.
// The shape of the public settings (API Contract "Cài đặt site công khai") holds on every environment.

const PATH = '/api/v1/site-settings';
const CHANNELS = ['whatsapp', 'zalo', 'messenger', 'kakaotalk', 'line', 'wechat', 'phone'];
const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'];

type SiteSettings = {
  brandName: string;
  holidayTheme: string;
  contactChannels: Record<string, string>;
  wechatQr: { key: string; width: number; height: number } | null;
  openingMessages: Record<string, string>;
  contactInfo: {
    address: string | null;
    mapEmbedUrl: string | null;
    replyHours: { from: string; to: string } | null;
    email: string | null;
  };
  updatedAt: string;
};

test('PCAR-156 the public site settings keep the four old fields and add the contact info', async ({ request }) => {
  const response = await request.get(PATH);

  expect(response.status()).toBe(200);
  const settings = (await response.json()) as SiteSettings;
  expect(Object.keys(settings).sort()).toEqual(
    ['brandName', 'contactChannels', 'contactInfo', 'holidayTheme', 'openingMessages', 'updatedAt', 'wechatQr'].sort(),
  );
  expect(CHANNELS).toEqual(expect.arrayContaining(Object.keys(settings.contactChannels)));
  if (!('wechat' in settings.contactChannels)) expect(settings.wechatQr).toBeNull();
  expect(Object.keys(settings.openingMessages)).toEqual(LOCALES);
  expect(Object.keys(settings.contactInfo).sort()).toEqual(['address', 'email', 'mapEmbedUrl', 'replyHours']);
});

test('AC31 Development shows the seven channels, the contact info and the QR code of WeChat', async ({
  request,
  baseURL,
}) => {
  test.skip(/-staging\./.test(baseURL ?? ''), 'Staging has no test contact channel'); // reason: AC31 leaves it empty

  const settings = (await (await request.get(PATH)).json()) as SiteSettings;

  expect(Object.keys(settings.contactChannels)).toEqual(CHANNELS);
  for (const locale of LOCALES) expect(settings.openingMessages[locale]).toContain('{brand}');
  expect(settings.contactInfo.address).toBeTruthy();
  expect(settings.contactInfo.mapEmbedUrl).toMatch(/^https:\/\/www\.google\.com\/maps\/embed\?pb=/);
  expect(settings.contactInfo.replyHours).toEqual({ from: '06:00', to: '22:00' });
  expect(settings.contactInfo.email).toMatch(/\.test$/);
  expect(settings.wechatQr).not.toBeNull();
  const image = await request.get(`/api/v1/media/${settings.wechatQr?.key}.jpg`);
  expect(image.status()).toBe(200);
  expect(image.headers()['content-type']).toBe('image/jpeg');
});
