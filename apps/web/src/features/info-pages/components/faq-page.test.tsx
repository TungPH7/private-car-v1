import { describe, expect, it, vi } from 'vitest';

import { type Locale } from '~/config/i18n';
import { FaqPage } from '~/features/info-pages/components/faq-page';
import { trackLead } from '~/lib/analytics/lead';
import { type FaqGroup, type FaqItem, type FaqResponse } from '~/lib/info-pages/faq-schema';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { fireEvent, renderWithProviders, screen, within } from '~/testing/render';

// The FAQ (USR-INFO04 of docs/specs/PCAR-152/design.md; AC8, AC9 of Epic PCAR-152).

vi.mock('~/lib/analytics/lead', () => ({ trackLead: vi.fn() }));

const LINKS = buildContactLinks({ whatsapp: '15555550100', phone: '15555550102' });

const item = (group: FaqGroup, question: string, answer = `Answer to ${question}`): FaqItem => ({
  id: question,
  group,
  question,
  answer,
});
const ITEMS = [
  item('booking', 'How do I book {brand}?', 'Write to **{brand}**. See [how](/how-booking-works).'),
  item('booking', 'Can I book for today?'),
  item('prices', 'How do I pay?'),
  item('changes', 'Can I cancel?'),
];

function renderFaq(
  items: FaqItem[],
  {
    locale = 'en',
    contentLocale = locale,
    links = LINKS,
  }: { locale?: Locale; contentLocale?: Locale; links?: typeof LINKS } = {},
) {
  const content: FaqResponse = { locale, contentLocale, locales: ['en'], items };
  return renderWithProviders(
    <FaqPage content={content} brandName="Lantern Drivers" contactLinks={links} />,
    { locale },
  );
}

describe('<FaqPage />', () => {
  it('AC8 has the breadcrumb, the H1 and the lead of the web', () => {
    renderFaq(ITEMS);

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByText('FAQ')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Private driver questions and answers',
    );
    expect(screen.getByText(/^Short answers about booking a private driver/)).toBeInTheDocument();
  });

  it('AC8 has a chip for each group with a question, which goes to the title of the group', () => {
    const { container } = renderFaq(ITEMS);

    const chips = within(
      screen.getByRole('navigation', { name: 'Groups of questions' }),
    ).getAllByRole('link');
    expect(chips.map((chip) => chip.textContent)).toEqual([
      'Booking',
      'Prices and payment',
      'Cancellation and changes',
    ]);
    for (const chip of chips) {
      const target = container.querySelector(chip.getAttribute('href') ?? '');
      expect(target?.tagName).toBe('H2');
      expect(target).toHaveTextContent(chip.textContent ?? '');
    }
    expect(screen.queryByText('Airport pickup')).not.toBeInTheDocument();
  });

  it('AC8 has each question in a native details, the first one of the page open and no other', () => {
    const { container } = renderFaq(ITEMS);

    const questions = [...container.querySelectorAll('details')];
    expect(questions.map((details) => details.querySelector('summary')?.textContent)).toEqual([
      'How do I book Lantern Drivers?',
      'Can I book for today?',
      'How do I pay?',
      'Can I cancel?',
    ]);
    expect(questions.map((details) => details.open)).toEqual([true, false, false, false]);
  });

  it('AC8 draws the Markdown of an answer, with the brand and its link in the language of the page', () => {
    renderFaq(ITEMS, { locale: 'fr' });

    expect(screen.getByText('Lantern Drivers', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'how' })).toHaveAttribute(
      'href',
      '/fr/how-booking-works',
    );
  });

  it('AC8 has the channels that show in "Still have a question?", whose click sends faq_contact', () => {
    renderFaq(ITEMS);

    const ask = screen.getByRole('complementary', { name: 'Still have a question?' });
    expect(
      within(ask)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['WhatsApp', 'Call']);
    fireEvent.click(within(ask).getByRole('link', { name: 'WhatsApp' }));
    expect(trackLead).toHaveBeenCalledWith('whatsapp', 'faq_contact');
  });

  it('AC8 has no box "Still have a question?" with no channel', () => {
    renderFaq(ITEMS, { links: [] });

    expect(screen.queryByText('Still have a question?')).not.toBeInTheDocument();
  });

  it('AC9 marks the English questions with lang="en" on /fr, and keeps the groups in French', () => {
    const { container } = renderFaq(ITEMS, { locale: 'fr', contentLocale: 'en' });

    for (const details of container.querySelectorAll('details')) {
      expect(details.closest('[lang]')).toHaveAttribute('lang', 'en');
    }
    expect(screen.getByRole('heading', { name: 'Réservation' })).not.toHaveAttribute('lang');
    expect(
      screen.getByRole('heading', { name: 'Réservation' }).closest('[lang]:not(html)'),
    ).toBeNull();
  });

  it('AC9 has no chip and no question when none shows, and still the way to ask', () => {
    const { container } = renderFaq([]);

    expect(screen.queryByRole('navigation', { name: 'Groups of questions' })).toBeNull();
    expect(container.querySelector('details')).toBeNull();
    expect(screen.getByText('Still have a question?')).toBeInTheDocument();
  });
});
