import { expect, test, type APIRequestContext } from '@playwright/test';

// Epic PCAR-152, the part of the api (PCAR-165): the drafts of the five information pages that V26 loads on every
// environment, read without a token as the web does. InfoPageDraftsJdbcTest covers every condition of the SPEC on every
// page, and PublicInfoPageIntegrationTest the page without a translation (AC5), which no environment has here.
// The page, the number of its languages and the conditions hold as long as the owner keeps them in the admin.

const LOCALES = ['en', 'vi', 'ko', 'zh', 'ja', 'fr'] as const;
const PAGES = ['about', 'how-booking-works', 'cancellation-policy', 'privacy-policy', 'terms'] as const;

type Locale = (typeof LOCALES)[number];
type InfoPage = {
  page: string;
  locale: string;
  contentLocale: string;
  locales: string[];
  title: string;
  seoDescription: string;
  body: string;
  contentUpdatedAt: string;
  image: { key: string; width: number; height: number } | null;
};

async function read(request: APIRequestContext, page: string, locale: Locale): Promise<InfoPage> {
  const response = await request.get(`/api/v1/info-pages/${page}?locale=${locale}`);
  expect(response.status()).toBe(200);
  return (await response.json()) as InfoPage;
}

for (const page of PAGES) {
  test(`AC31 the ${page} page has its content in the six languages`, async ({ request }) => {
    const titles = new Set<string>();
    for (const locale of LOCALES) {
      const content = await read(request, page, locale);

      expect(Object.keys(content).sort()).toEqual(
        ['body', 'contentLocale', 'contentUpdatedAt', 'image', 'locale', 'locales', 'page', 'seoDescription', 'title'],
      );
      expect(content).toMatchObject({ page, locale, contentLocale: locale, locales: [...LOCALES] });
      expect(content.body).toMatch(/^## /m);
      expect(content.seoDescription).not.toBe('');
      expect(Number.isNaN(Date.parse(content.contentUpdatedAt))).toBe(false);
      titles.add(content.title);
    }
    expect(titles.size).toBe(LOCALES.length);
  });
}

test('AC31 the cancellation policy states the conditions of the SPEC in the six languages', async ({ request }) => {
  for (const locale of LOCALES) {
    const { body } = await read(request, 'cancellation-policy', locale);
    const numbers = new Set(body.match(/\d+/g));

    expect([...numbers].sort(), locale).toEqual(['24', '30', '60']);
  }
});

test('AC3 the privacy page names Google Analytics, Google Ads and Google Maps, and links to Contact', async ({
  request,
}) => {
  const visitorsOfEurope: Record<Locale, RegExp> = {
    en: /European Economic Area, the United Kingdom or Switzerland/,
    vi: /Khu vực Kinh tế châu Âu, Vương quốc Anh hoặc Thụy Sĩ/,
    ko: /유럽경제지역, 영국 또는 스위스/,
    zh: /欧洲经济区、英国或瑞士/,
    ja: /欧州経済領域、英国、スイス/,
    fr: /Espace économique européen, au Royaume-Uni ou en Suisse/,
  };
  const noAccount: Record<Locale, RegExp> = {
    en: /no accounts and no forms that send us data/,
    vi: /không có tài khoản, và không có form nào gửi dữ liệu/,
    ko: /계정이 없고, 저희에게 데이터를 보내는 양식도 없습니다/,
    zh: /没有账户，也没有向我们发送数据的表单/,
    ja: /アカウントはなく、データを当方に送信するフォームもありません/,
    fr: /ni compte ni formulaire qui nous envoie des données/,
  };
  for (const locale of LOCALES) {
    const { body } = await read(request, 'privacy-policy', locale);

    for (const name of ['Google Analytics', 'Google Ads', 'Google Maps', '](/contact)']) {
      expect(body, locale).toContain(name);
    }
    expect(body).toMatch(visitorsOfEurope[locale]);
    expect(body).toMatch(noAccount[locale]);
  }
});

test('PCAR-165 an unknown language gets 400 and an unknown page 404', async ({ request }) => {
  const language = await request.get('/api/v1/info-pages/terms?locale=de');
  expect(language.status()).toBe(400);
  expect(await language.json()).toMatchObject({ code: 'VALIDATION_FAILED', errors: [{ field: 'locale' }] });

  const page = await request.get('/api/v1/info-pages/contact?locale=en');
  expect(page.status()).toBe(404);
  expect((await page.json()).code).toBe('RESOURCE_NOT_FOUND');
});
