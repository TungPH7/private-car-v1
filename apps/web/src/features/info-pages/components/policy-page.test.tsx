import { describe, expect, it } from 'vitest';

import { type Locale } from '~/config/i18n';
import { PolicyPage } from '~/features/info-pages/components/policy-page';
import { type InfoPageResponse, type PolicyCode } from '~/lib/info-pages/info-page-schema';
import { renderWithProviders, screen, within } from '~/testing/render';

// The template of the three policies (USR-INFO05 of docs/specs/PCAR-152/design.md; AC1, AC2, AC5 of Epic PCAR-152).

const BRAND = 'Lantern Drivers';

function contentOf(page: PolicyCode, change: Partial<InfoPageResponse> = {}): InfoPageResponse {
  return {
    page,
    locale: 'en',
    contentLocale: 'en',
    locales: ['en', 'vi', 'ko', 'zh', 'ja', 'fr'],
    title: 'Cancellation policy for {brand} rides',
    seoDescription: 'Free up to 24 hours before pickup.',
    body: 'Lead.\n\n## Free cancellation\n\nText\n\n## No-show\n\nSee [contact us](/contact).',
    contentUpdatedAt: '2026-12-26T18:30:00Z',
    image: null,
    ...change,
  };
}

const renderPolicy = (content: InfoPageResponse, page: PolicyCode, locale: Locale = 'en') =>
  renderWithProviders(<PolicyPage page={page} content={content} brandName={BRAND} />, { locale });

describe('<PolicyPage />', () => {
  it('AC1 has the breadcrumb Home / Cancellation policy, and one H1 with the title of the admin and the brand', () => {
    renderPolicy(contentOf('cancellation-policy'), 'cancellation-policy');

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/en');
    expect(within(breadcrumb).getByText('Cancellation policy')).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getAllByRole('heading', { level: 1 }).map((h1) => h1.textContent)).toEqual([
      'Cancellation policy for Lantern Drivers rides',
    ]);
  });

  it.each<[Locale, string]>([
    ['en', 'Last updated: December 27, 2026'],
    ['vi', 'Cập nhật: 27 tháng 12, 2026'],
    ['ko', '최종 업데이트: 2026년 12월 27일'],
    ['zh', '最后更新：2026年12月27日'],
    ['ja', '最終更新日：2026年12月27日'],
    ['fr', 'Dernière mise à jour : 27 décembre 2026'],
  ])(
    'AC1 in %s, writes the day of the last save in Vietnam, in the long date of the language',
    (locale, text) => {
      const { container } = renderPolicy(contentOf('terms'), 'terms', locale);

      const time = container.querySelector('time');
      expect(time).toHaveAttribute('datetime', '2026-12-27');
      expect(time?.parentElement?.textContent).toBe(text);
    },
  );

  it('AC1 links the three policies in the language of the page, and marks the one in view', () => {
    renderPolicy(contentOf('privacy-policy'), 'privacy-policy', 'vi');

    const links = within(screen.getByRole('navigation', { name: 'Các chính sách' })).getAllByRole(
      'link',
    );
    expect(
      links.map((link) => [
        link.textContent,
        link.getAttribute('href'),
        link.getAttribute('aria-current'),
      ]),
    ).toEqual([
      ['Chính sách hủy', '/vi/cancellation-policy', null],
      ['Chính sách quyền riêng tư', '/vi/privacy-policy', 'page'],
      ['Điều khoản', '/vi/terms', null],
    ]);
  });

  it('AC1 has a table of contents with a link to each section of the text', () => {
    const { container } = renderPolicy(contentOf('terms'), 'terms');

    const links = within(screen.getByRole('navigation', { name: 'On this page' })).getAllByRole(
      'link',
    );
    expect(links.map((link) => link.textContent)).toEqual(['Free cancellation', 'No-show']);
    for (const link of links) {
      const target = container.querySelector(link.getAttribute('href') ?? '');
      expect(target?.tagName).toBe('H2');
      expect(target?.textContent).toBe(link.textContent);
    }
  });

  it('has no table of contents for a text with no ##', () => {
    renderPolicy(contentOf('terms', { body: 'Only a text.' }), 'terms');

    expect(screen.queryByRole('navigation', { name: 'On this page' })).not.toBeInTheDocument();
    expect(screen.getByText('Only a text.')).toBeInTheDocument();
  });

  it.each<[PolicyCode, string]>([
    ['cancellation-policy', 'Questions about this policy?'],
    ['privacy-policy', 'Questions about this policy?'],
    ['terms', 'Questions about these terms?'],
  ])('AC1 ends %s with "%s" and a link to Contact', (page, question) => {
    renderPolicy(contentOf(page), page);

    const note = screen.getByText(question).parentElement as HTMLElement;
    expect(within(note).getByRole('link', { name: 'Contact us' })).toHaveAttribute(
      'href',
      '/en/contact',
    );
  });

  it('AC5 marks the English text on a page in Japanese with lang="en", and keeps the interface in Japanese', () => {
    renderPolicy(contentOf('terms', { locale: 'ja' }), 'terms', 'ja');

    expect(screen.getByRole('heading', { level: 1 })).toHaveAttribute('lang', 'en');
    expect(
      screen.getByRole('heading', { level: 2, name: 'No-show' }).closest('[lang]'),
    ).toHaveAttribute('lang', 'en');
    const contents = screen.getByRole('navigation', { name: 'このページの内容' });
    expect(contents.closest('[lang="en"]')).toBeNull();
    expect(
      within(contents).getByRole('link', { name: 'No-show' }).closest('[lang]'),
    ).toHaveAttribute('lang', 'en');
    expect(screen.getByRole('link', { name: 'お問い合わせ' }).closest('[lang]')).toBeNull();
    // The links of the text still open the pages in the language of the web page.
    expect(screen.getByRole('link', { name: 'contact us' })).toHaveAttribute('href', '/ja/contact');
  });

  it('AC5 sets no lang on a text in the language of the page', () => {
    const { container } = renderPolicy(
      contentOf('terms', { locale: 'ko', contentLocale: 'ko' }),
      'terms',
      'ko',
    );

    expect(container.querySelectorAll('[lang]')).toHaveLength(0);
  });
});
