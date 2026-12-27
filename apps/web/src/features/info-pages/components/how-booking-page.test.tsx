import { describe, expect, it, vi } from 'vitest';

import { type Locale } from '~/config/i18n';
import { HowBookingPage } from '~/features/info-pages/components/how-booking-page';
import { trackLead } from '~/lib/analytics/lead';
import { type InfoPageResponse } from '~/lib/info-pages/info-page-schema';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { fireEvent, renderWithProviders, screen, within } from '~/testing/render';

// How booking works (USR-INFO03 of docs/specs/PCAR-152/design.md; AC5, AC7 of Epic PCAR-152).

vi.mock('~/lib/analytics/lead', () => ({ trackLead: vi.fn() }));

const LINKS = buildContactLinks({ whatsapp: '15555550100' });

const row = (title: string) => `### ${title}\n\nAbout ${title}.`;
const AC7_BODY = [
  'The lead of {brand}.',
  '## Three steps',
  ...['Send', 'Confirm', 'Meet'].map(row),
  '## What to send',
  'The more we know.',
  ...['Date', 'Pickup', 'Passengers', 'Flight'].map(row),
  '## Good to know',
  ...['Pay', 'Ahead', 'Airport'].map(row),
  '### Cancel\n\nRead our [cancellation policy](/cancellation-policy).',
].join('\n\n');

function renderHow(
  body: string,
  {
    locale = 'en',
    contentLocale = locale,
    links = LINKS,
  }: { locale?: Locale; contentLocale?: Locale; links?: typeof LINKS } = {},
) {
  const content: InfoPageResponse = {
    page: 'how-booking-works',
    locale,
    contentLocale,
    locales: ['en'],
    title: 'How to book a driver',
    seoDescription: 'Send your trip.',
    body,
    contentUpdatedAt: '2026-12-26T18:30:00Z',
    image: null,
  };
  return renderWithProviders(
    <HowBookingPage content={content} brandName="Lantern Drivers" contactLinks={links} />,
    { locale },
  );
}

describe('<HowBookingPage />', () => {
  it('AC7 has the breadcrumb, one H1 and the lead', () => {
    renderHow(AC7_BODY);

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByText('How booking works')).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getAllByRole('heading', { level: 1 }).map((h1) => h1.textContent)).toEqual([
      'How to book a driver',
    ]);
    expect(screen.getByText('The lead of Lantern Drivers.')).toBeInTheDocument();
  });

  it('AC7 makes the first ## a list of steps numbered 1 to 3, by its ###', () => {
    renderHow(AC7_BODY);

    const steps = within(screen.getByRole('region', { name: 'Three steps' })).getAllByRole(
      'listitem',
    );
    expect(steps.map((step) => step.textContent)).toEqual([
      '1SendAbout Send.',
      '2ConfirmAbout Confirm.',
      '3MeetAbout Meet.',
    ]);
    expect(steps[0]?.parentElement?.tagName).toBe('OL');
  });

  it('AC7 makes each next ## a card with its intro and a row for each ###', () => {
    renderHow(AC7_BODY);

    const send = screen.getByRole('region', { name: 'What to send' });
    expect(within(send).getByText('The more we know.')).toBeInTheDocument();
    expect(
      within(send)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      'DateAbout Date.',
      'PickupAbout Pickup.',
      'PassengersAbout Passengers.',
      'FlightAbout Flight.',
    ]);
    const know = screen.getByRole('region', { name: 'Good to know' });
    expect(within(know).getAllByRole('heading', { level: 3 })).toHaveLength(4);
    expect(within(know).getByRole('link', { name: 'cancellation policy' })).toHaveAttribute(
      'href',
      '/en/cancellation-policy',
    );
  });

  it('AC7 shows a ## with no ### as plain paragraphs, in the steps and in a card, with every word', () => {
    renderHow('## Steps\n\nJust write.\n\n- a list\n\n## Card\n\nFirst.\n\nSecond.');

    const steps = screen.getByRole('region', { name: 'Steps' });
    expect(within(steps).getByText('Just write.').tagName).toBe('P');
    expect(within(steps).getByText('a list').tagName).toBe('LI');
    expect(steps.querySelector('ol')).toBeNull();
    const card = screen.getByRole('region', { name: 'Card' });
    expect(within(card).getByText('First.').tagName).toBe('P');
    expect(within(card).getByText('Second.').tagName).toBe('P');
    expect(within(card).queryByRole('listitem')).not.toBeInTheDocument();
  });

  it('has the head and the call to action alone for a text with no ##', () => {
    renderHow('Only a lead.');

    expect(screen.getByText('Only a lead.')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h2) => h2.textContent)).toEqual([
      'Start with one message',
    ]);
  });

  it('AC7 ends with the call to action, whose channels send how_booking_cta, and has none with no channel', () => {
    const { unmount } = renderHow(AC7_BODY);

    const band = screen.getByRole('region', { name: 'Start with one message' });
    expect(
      within(band).getByText('Pick the app you use. We reply with a price for the car.'),
    ).toBeInTheDocument();
    fireEvent.click(within(band).getByRole('link', { name: 'WhatsApp' }));
    expect(trackLead).toHaveBeenCalledWith('whatsapp', 'how_booking_cta');
    unmount();

    renderHow(AC7_BODY, { links: [] });
    expect(screen.queryByText('Start with one message')).not.toBeInTheDocument();
  });

  it('AC5 marks the English text of the admin with lang="en" on /ja', () => {
    renderHow(AC7_BODY, { locale: 'ja', contentLocale: 'en' });

    expect(screen.getByRole('heading', { level: 1 })).toHaveAttribute('lang', 'en');
    for (const name of ['Three steps', 'What to send', 'Good to know']) {
      expect(screen.getByRole('region', { name })).toHaveAttribute('lang', 'en');
    }
  });
});
