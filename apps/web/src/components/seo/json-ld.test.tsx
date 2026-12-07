import { render } from '@testing-library/react';
import { type Graph, type WebSite, type WithContext } from 'schema-dts';
import { describe, expect, test } from 'vitest';

import { JsonLd } from '~/components/seo/json-ld';

describe('JsonLd', () => {
  test('renders a <script type="application/ld+json"> with serialized data', () => {
    const data: WithContext<WebSite> = {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'X',
      url: 'https://x',
    };
    const { container } = render(<JsonLd data={data} />);
    const script = container.querySelector('script[type="application/ld+json"]');
    expect(script).not.toBeNull();
    expect(script?.textContent).toContain('"@type":"WebSite"');
  });

  test('escapes "<" so a "</script>" payload cannot break out of the tag (XSS guard)', () => {
    const data: WithContext<WebSite> = {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: '</script><b>pwn',
      url: 'https://x',
    };
    const { container } = render(<JsonLd data={data} />);
    // Raw breakout sequence must NOT appear in the serialized HTML…
    expect(container.innerHTML).not.toContain('</script><b>');
    // …because every "<" is escaped to < inside the script text.
    const script = container.querySelector('script[type="application/ld+json"]');
    expect(script?.textContent).toContain('\\u003c');
  });

  test('renders a whole @graph in one tag (SEO section of the SPEC of PCAR-8)', () => {
    const data: Graph = {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'Organization', '@id': 'https://x/#organization', name: 'X' },
        { '@type': 'WebSite', '@id': 'https://x/#website', name: 'X' },
      ],
    };
    const { container } = render(<JsonLd data={data} />);
    const scripts = container.querySelectorAll('script[type="application/ld+json"]');

    expect(scripts).toHaveLength(1);
    expect(JSON.parse(scripts[0]?.textContent ?? '{}')).toEqual(data);
  });
});
