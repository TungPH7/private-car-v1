import { describe, expect, it, vi } from 'vitest';

import { type Locale } from '~/config/i18n';
import { CarSection, type CarSectionProps } from '~/features/fleet/components/car-section';
import { openChooser } from '~/lib/chat/chooser';
import { renderWithProviders, screen, within } from '~/testing/render';
import { carOf, COMPLETE_CAR, EMPTY_CAR } from '~/testing/vehicle-types';

// Epic PCAR-154, Story PCAR-179. The block of one vehicle type on /cars (USR-FLT01.3–.8): the photo with the seats, the
// name, the model, the numbers, the amenities, the "From" price (AC2) and "Ask for this car" (AC4); and the same block
// while the admin has not filled the vehicle type in (AC3).

vi.mock('~/lib/chat/chooser', () => ({ openChooser: vi.fn().mockResolvedValue(undefined) }));
vi.mock('~/i18n/navigation', async () => {
  const { useLocale } = await import('next-intl');
  return {
    getPathname: ({ href, locale }: { href: string; locale: string }) => `/${locale}${href}`,
    Link: ({ href, ...props }: { href: string }) => (
      <a href={`/${useLocale()}${href}`} {...props} />
    ),
  };
});

/** What the page gives the block of a 4-seat car, all filled in. */
const PROPS: CarSectionProps = {
  car: COMPLETE_CAR,
  fromPrice: 450_000,
  vndPerUsd: 26_000,
  canAsk: true,
  askMessage: 'Hello\n• Car: 4-seat car',
};

function renderCar(changes: Partial<CarSectionProps> = {}, locale: Locale = 'en') {
  const { user } = renderWithProviders(<CarSection {...PROPS} {...changes} />, { locale });
  return { user, section: screen.getByRole('region') };
}

/** The text on one line, with the spaces of Intl as plain spaces. */
const textOf = (element: Element) => (element.textContent ?? '').replace(/\s+/g, ' ').trim();
const itemsOf = (list: HTMLElement | undefined) =>
  list === undefined ? [] : within(list).getAllByRole('listitem').map(textOf);

describe('<CarSection /> all filled in', () => {
  it('AC1 is a section named by its H2, with the vehicle type as its id for the jump button', () => {
    const { section } = renderCar();

    expect(section).toHaveAccessibleName('4-seat car');
    expect(section).toHaveAttribute('id', 'seat-4');
    expect(within(section).getByRole('heading', { level: 2 })).toHaveTextContent('4-seat car');
  });

  it('AC1 has the photo, its alt made of the car and the model, and the seats', () => {
    renderCar();

    const photo = screen.getByRole('img', {
      name: '4-seat car: Toyota Vios, Hyundai Accent or similar',
    });
    expect(photo).toHaveAttribute('width', '1280');
    expect(photo).toHaveAttribute('height', '720');
    expect(screen.getByText('4 seats')).toHaveClass('ld-chip');
  });

  it('NFR3 loads the photo late, but the one of the first block first', () => {
    const { unmount } = renderWithProviders(<CarSection {...PROPS} />);
    expect(screen.getByRole('img')).toHaveAttribute('loading', 'lazy');
    unmount();

    renderCar({ priority: true });
    expect(screen.getByRole('img')).toHaveAttribute('loading', 'eager');
    expect(screen.getByRole('img')).toHaveAttribute('fetchpriority', 'high');
  });

  it('AC1 has the model, the passengers and the luggage, singular and plural', () => {
    const { section } = renderCar();

    expect(within(section).getByText('Toyota Vios, Hyundai Accent or similar')).not.toHaveAttribute(
      'lang',
    );
    expect(itemsOf(within(section).getAllByRole('list')[0])).toEqual([
      '3 passengers',
      '2 large suitcases',
      '1 small bag',
    ]);
  });

  it('AC1 has the amenities that are on, in the order of the api', () => {
    renderCar({ car: carOf({ amenities: ['air-conditioning', 'wifi'] }) });

    expect(itemsOf(screen.getByRole('list', { name: 'Amenities' }))).toEqual([
      'Air-conditioning',
      'Wi-Fi',
    ]);
  });

  it('AC1 names the five amenities', () => {
    renderCar();

    expect(itemsOf(screen.getByRole('list', { name: 'Amenities' }))).toEqual([
      'Air-conditioning',
      'Bottled water',
      'Phone charger',
      'Wi-Fi',
      'Child seat on request',
    ]);
  });

  it('AC3 marks the English model as English on a page in another language', () => {
    renderCar({}, 'fr');

    expect(screen.getByText('Toyota Vios, Hyundai Accent or similar')).toHaveAttribute(
      'lang',
      'en',
    );
  });

  it('AC1 shows a number of 0', () => {
    renderCar({ car: carOf({ largeSuitcases: 0, smallBags: 0 }) });

    expect(screen.getByText('large suitcases').parentElement).toHaveTextContent(
      '0 large suitcases',
    );
    expect(screen.getByText('small bags').parentElement).toHaveTextContent('0 small bags');
  });
});

describe('<CarSection /> the "From" price', () => {
  it('AC2 writes the price as the list of routes does, about how much in USD, and links to it', () => {
    renderCar();

    expect(screen.getByText('From')).toBeInTheDocument();
    expect(textOf(screen.getByText(/VND/))).toBe('450,000 VND');
    expect(screen.getByText('~$17')).toHaveAttribute('aria-label', 'about 17 US dollars');
    expect(screen.getByRole('link', { name: 'See routes and prices' })).toHaveAttribute(
      'href',
      '/en/routes',
    );
  });

  it('AC2 shows VND only while the admin has no exchange rate', () => {
    renderCar({ vndPerUsd: null });

    expect(screen.getByText(/VND/)).toBeInTheDocument();
    expect(screen.queryByText(/\$/)).not.toBeInTheDocument();
  });

  it('AC2 has neither the price nor the link when no route has a price for the car', () => {
    renderCar({ fromPrice: null });

    expect(screen.queryByText('From')).not.toBeInTheDocument();
    expect(screen.queryByText(/VND/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ask for this car: 4-seat car' })).toBeVisible();
  });
});

describe('<CarSection /> "Ask for this car"', () => {
  it('AC4 opens the app chooser with the message of the car, and its own lead_location', async () => {
    const { user } = renderCar();
    const button = screen.getByRole('button', { name: 'Ask for this car: 4-seat car' });
    expect(button).toHaveAttribute('aria-haspopup', 'dialog');
    expect(button).toHaveTextContent('Ask for this car');

    await user.click(button);

    expect(openChooser).toHaveBeenCalledExactlyOnceWith(
      { location: 'cars_ask', opener: button, wechat: false, message: 'Hello\n• Car: 4-seat car' },
      '/en/contact',
    );
  });

  it('has no button when no channel shows', () => {
    renderCar({ canAsk: false });

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('From')).toBeInTheDocument();
  });
});

describe('<CarSection /> not filled in yet', () => {
  it('AC3 still has the name, the seats, the passengers and the button', () => {
    const { section } = renderCar({ car: EMPTY_CAR, fromPrice: null });

    expect(section).toHaveAccessibleName('7-seat car');
    expect(screen.getByText('7 seats')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ask for this car: 7-seat car' })).toBeVisible();
    expect(within(section).getAllByRole('list')).toHaveLength(1);
    expect(itemsOf(within(section).getAllByRole('list')[0])).toEqual(['6 passengers']);
  });

  it('AC3 has a band of colour in the place of the photo, for no screen reader', () => {
    const { section } = renderCar({ car: EMPTY_CAR });

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(section.querySelector('span[aria-hidden="true"]')).toBeInTheDocument();
  });

  it('has the name of the car alone as the alt while it has a photo but no model', () => {
    renderCar({ car: carOf({ model: null }) });

    expect(screen.getByRole('img')).toHaveAccessibleName('4-seat car');
  });

  it('has no empty foot with neither a price nor a channel', () => {
    const { section } = renderCar({ fromPrice: null, canAsk: false });

    expect(section).not.toHaveTextContent(/From|Ask/);
    expect(section.querySelector('ul:last-child')).toHaveAccessibleName('Amenities');
  });
});
