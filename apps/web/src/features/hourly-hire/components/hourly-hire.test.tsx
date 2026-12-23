import { describe, expect, it, vi } from 'vitest';

import { HourlyHire } from '~/features/hourly-hire/components/hourly-hire';
import { trackLead } from '~/lib/analytics/lead';
import { buildContactLinks } from '~/lib/site-settings/contact-links';
import { type HourlyPackage } from '~/lib/tours/tour-schema';
import { fireEvent, renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-104, Story PCAR-118. The page of the hourly car hire (USR-TRIP03; AC11): the label, the one H1, the
// description and the service area, the packages with the form under them, what the price includes and the call to
// action; or, with no package, the state that says so, with the chat buttons of the configuration.

// The chat buttons send generate_lead through lead.ts, whose own test reads the data layer.
vi.mock('~/lib/analytics/lead', () => ({ trackLead: vi.fn() }));

const CHANNELS = buildContactLinks({ whatsapp: '15555550100', zalo: '84901234567' });

const PACKAGES: HourlyPackage[] = [
  {
    id: 'package-8-hours',
    hours: 8,
    kmLimit: 100,
    prices: [{ vehicleType: 'seat-4', vnd: 1_300_000, extraHourVnd: null, extraKmVnd: null }],
  },
];

describe('<HourlyHire /> with packages', () => {
  it('AC11 has the label, the one H1 and the description of the SEO section of the SPEC', () => {
    renderWithProviders(
      <HourlyHire packages={PACKAGES} vndPerUsd={26_000} contactLinks={CHANNELS} />,
    );

    expect(screen.getByText('Hourly car hire', { selector: 'p' })).toHaveClass('ld-eyebrow');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Hourly car hire with a driver',
    );
    expect(
      screen.getByText(
        'Choose a package of hours and kilometres in Da Nang, Hoi An or Hue, then go wherever you like in the area. The price is fixed per car, in a 4-seat or 7-seat car, with a local driver.',
      ),
    ).toBeInTheDocument();
  });

  it('AC11 names the three cities of the service area', () => {
    renderWithProviders(
      <HourlyHire packages={PACKAGES} vndPerUsd={26_000} contactLinks={CHANNELS} />,
      { locale: 'vi' },
    );

    const area = screen.getByRole('list', { name: 'Khu vực phục vụ' });

    expect(
      within(area)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Huế', 'Đà Nẵng', 'Hội An']);
  });

  it('AC11 says what the price includes and what it does not', () => {
    renderWithProviders(
      <HourlyHire packages={PACKAGES} vndPerUsd={26_000} contactLinks={CHANNELS} />,
    );

    const section = screen.getByRole('region', { name: "What's included" });
    const lists = within(section)
      .getAllByRole('list')
      .map((list) =>
        within(list)
          .getAllByRole('listitem')
          .map((item) => item.textContent),
      );

    expect(
      within(section)
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(['Included', 'Not included']);
    expect(lists).toEqual([
      ['Private car and driver', 'Fuel', 'Tolls and parking fees'],
      ['Entrance tickets', 'Meals and drinks', 'Tour guide', 'Extra hours or extra kilometres'],
    ]);
  });

  it('has the form of the page among the packages, before what the price includes', () => {
    renderWithProviders(
      <HourlyHire packages={PACKAGES} vndPerUsd={26_000} contactLinks={CHANNELS}>
        <form aria-label="Book a package" />
      </HourlyHire>,
    );

    expect(
      within(screen.getByRole('region', { name: 'Packages and prices' })).getByRole('form'),
    ).toBeInTheDocument();
  });

  it('has the call to action at its end, whose buttons send hourly_hire_cta', () => {
    renderWithProviders(
      <HourlyHire packages={PACKAGES} vndPerUsd={26_000} contactLinks={CHANNELS} />,
    );

    const band = screen.getByRole('region', { name: 'Ready to book? Message us.' });
    expect(
      within(band).getByText('Tell us the date and the number of passengers.'),
    ).toBeInTheDocument();
    fireEvent.click(within(band).getByRole('link', { name: 'WhatsApp' }));

    expect(trackLead).toHaveBeenCalledWith('whatsapp', 'hourly_hire_cta');
  });

  it('has no call to action when no channel has a value', () => {
    renderWithProviders(<HourlyHire packages={PACKAGES} vndPerUsd={26_000} contactLinks={[]} />);

    expect(screen.queryByRole('region', { name: 'Ready to book? Message us.' })).toBeNull();
  });
});

describe('<HourlyHire /> with no package', () => {
  it('AC11 says there is no package yet, with an H2 and a line of text, and none of the other blocks', () => {
    renderWithProviders(
      <HourlyHire packages={[]} vndPerUsd={26_000} contactLinks={CHANNELS}>
        <form aria-label="Đặt một gói" />
      </HourlyHire>,
      { locale: 'vi' },
    );

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(['Chưa có gói nào']);
    expect(
      screen.getByText('Các gói thuê theo giờ sẽ sớm có. Hãy nhắn cho chúng tôi kế hoạch của bạn.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('form')).toBeNull();
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('AC11 has the chat buttons of the configuration, which send hourly_hire_empty', () => {
    renderWithProviders(<HourlyHire packages={[]} vndPerUsd={null} contactLinks={CHANNELS} />);

    expect(
      screen.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['WhatsApp', 'https://wa.me/15555550100'],
      ['Zalo', 'https://zalo.me/84901234567'],
    ]);
    fireEvent.click(screen.getByRole('link', { name: 'Zalo' }));

    expect(trackLead).toHaveBeenCalledWith('zalo', 'hourly_hire_empty');
  });

  it('has the text alone, and no empty list, when no channel has a value', () => {
    renderWithProviders(<HourlyHire packages={[]} vndPerUsd={26_000} contactLinks={[]} />);

    expect(screen.getByRole('heading', { level: 2, name: 'No packages yet' })).toBeInTheDocument();
    expect(screen.queryByRole('list')).toBeNull();
  });
});
