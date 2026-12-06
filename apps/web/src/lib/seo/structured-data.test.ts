// @vitest-environment node
import { describe, expect, test } from 'vitest';

import { breadcrumbLd, itemListLd, organizationLd, webSiteLd } from '~/lib/seo/structured-data';

// Test trên CHUỖI JSON đã serialize = đúng thứ crawler đọc + né type rộng của schema-dts (SchemaValue
// = T | T[]) khi index mảng. The site URL is the server variable SITE_URL of vitest.config.ts: t3-env refuses to read
// a server variable where there is a window, hence the node environment.
describe('structured-data builders → JSON-LD output', () => {
  test('organizationLd is named after the brand of the configuration (AC30)', () => {
    const json = JSON.stringify(organizationLd({ brandName: 'Hoi An Cars' }));
    expect(json).toContain('"@context":"https://schema.org"');
    expect(json).toContain('"@type":"Organization"');
    expect(json).toContain('"name":"Hoi An Cars"');
    expect(json).toMatch(/"url":"https:\/\//);
  });

  test('organizationLd has no logo: the wordmark is text, and /icon.svg is not the logo of the brand', () => {
    expect(organizationLd({ brandName: 'Lantern Drivers' })).not.toHaveProperty('logo');
  });

  test('organizationLd has the telephone of the phone channel in E.164 form', () => {
    expect(
      organizationLd({ brandName: 'Lantern Drivers', telephone: '+15555550102' }),
    ).toHaveProperty('telephone', '+15555550102');
  });

  test('organizationLd has no telephone when the phone channel has no value (AC31)', () => {
    expect(organizationLd({ brandName: 'Lantern Drivers' })).not.toHaveProperty('telephone');
  });

  test('webSiteLd is named after the brand of the configuration (AC30)', () => {
    const json = JSON.stringify(webSiteLd('Hoi An Cars'));
    expect(json).toContain('"@type":"WebSite"');
    expect(json).toContain('"name":"Hoi An Cars"');
    expect(json).toMatch(/"url":"https:\/\//);
  });

  test('itemListLd numbers items from 1 and omits url when absent', () => {
    const json = JSON.stringify(itemListLd([{ name: 'Alpha' }, { name: 'Beta' }], 'Products'));
    expect(json).toContain('"@type":"ItemList"');
    expect(json).toContain('"name":"Products"');
    expect(json).toContain('"position":1');
    expect(json).toContain('"position":2');
    expect(json).toContain('"name":"Alpha"');
    expect(json).not.toContain('"url"'); // không truyền url → KHÔNG có field url
  });

  test('itemListLd includes url when provided', () => {
    const json = JSON.stringify(itemListLd([{ name: 'A', url: 'https://x/a' }], 'L'));
    expect(json).toContain('"url":"https://x/a"');
  });

  test('breadcrumbLd uses `item` for url + sequential positions', () => {
    const json = JSON.stringify(
      breadcrumbLd([
        { name: 'Home', url: 'https://x/en' },
        { name: 'Products', url: 'https://x/en/products' },
      ]),
    );
    expect(json).toContain('"@type":"BreadcrumbList"');
    expect(json).toContain('"item":"https://x/en/products"');
    expect(json).toContain('"position":2');
    expect(json).toContain('"name":"Products"');
  });
});
