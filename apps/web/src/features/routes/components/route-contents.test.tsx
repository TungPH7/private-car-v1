import { describe, expect, it } from 'vitest';

import { type Locale } from '~/config/i18n';
import { RouteContents } from '~/features/routes/components/route-contents';
import { type RouteSectionId } from '~/features/routes/components/route-section';
import { renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-140, Story PCAR-149. The list of sections beside the introduction of a route page (USR-ROUT02.22): a named
// navigation with a plain link per section of the page (AC9, AC10), in the language of the page. Its place, its width of
// 900px and more, and where each link goes are e2e/route-contents.spec.ts.

const EVERY_SECTION: readonly RouteSectionId[] = ['prices', 'included', 'airport', 'stops', 'more'];

const links = (name: string) =>
  within(screen.getByRole('navigation', { name }))
    .getAllByRole('link')
    .map((link) => [link.textContent, link.getAttribute('href')]);

describe('<RouteContents />', () => {
  it('AC9 is a navigation named "On this page" with a link to the id of each section', () => {
    renderWithProviders(<RouteContents sections={EVERY_SECTION} />);

    expect(links('On this page')).toEqual([
      ['Prices', '#prices'],
      ["What's included", '#included'],
      ['Airport pickup', '#airport'],
      ['Stops along the way', '#stops'],
      ['More routes', '#more'],
    ]);
  });

  it('AC10 has a row for the sections of the page only', () => {
    renderWithProviders(<RouteContents sections={['prices', 'included', 'more']} />);

    expect(links('On this page').map(([text]) => text)).toEqual([
      'Prices',
      "What's included",
      'More routes',
    ]);
  });

  it('shows its name as text, not as a heading', () => {
    renderWithProviders(<RouteContents sections={EVERY_SECTION} />);

    expect(screen.getByText('On this page')).toBeInTheDocument();
    expect(screen.queryByRole('heading')).toBeNull();
  });

  // The table of new strings of the SPEC; the ids are the same in every language (NFR7).
  it.each<[Locale, string, string[]]>([
    [
      'vi',
      'Trong trang này',
      ['Giá xe', 'Giá đã gồm gì', 'Đón sân bay', 'Điểm dừng dọc đường', 'Các tuyến khác'],
    ],
    [
      'fr',
      'Sur cette page',
      ['Tarifs', 'Ce qui est inclus', 'Accueil à l’aéroport', 'Arrêts en chemin', 'Autres trajets'],
    ],
    [
      'ja',
      'このページの内容',
      ['料金', '料金に含まれるもの', '空港お出迎え', '途中の立ち寄り先', 'その他のルート'],
    ],
    [
      'ko',
      '이 페이지의 내용',
      ['요금', '요금 포함 사항', '공항 픽업', '가는 길의 정차 지점', '다른 노선'],
    ],
    ['zh', '本页内容', ['价格', '价格包含什么', '机场接机', '沿途停靠点', '更多路线']],
  ])('AC9 is in the language of /%s, with the same ids', (locale, name, texts) => {
    renderWithProviders(<RouteContents sections={EVERY_SECTION} />, { locale });

    expect(links(name)).toEqual(texts.map((text, index) => [text, `#${EVERY_SECTION[index]}`]));
  });
});
