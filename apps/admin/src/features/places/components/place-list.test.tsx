import { delay, http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { configureApiAuth, resetApiAuth } from '@/lib/api/auth-bridge';
import { ADMIN_PLACES, DA_NANG_AIRPORT_ID } from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';
import { renderWithProviders, screen, waitFor, within } from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

import { PlaceList } from './place-list';

// The list of the Places page (ADM-ROUT03.5–.9), in English (the test i18n) unless a test says otherwise. The layout at
// each width is the E2E's: jsdom does not paint.

function answerPlaces(resolver: Parameters<typeof http.get>[1]) {
  server.use(http.get('*/v1/admin/places', resolver));
}

async function renderList() {
  const result = renderWithProviders(<PlaceList />);
  await screen.findByRole('list', { name: 'Place list' });
  return result;
}

function rows() {
  return Array.from(screen.getByRole('list', { name: 'Place list' }).children) as HTMLElement[];
}

function row(name: string) {
  const found = rows().find((item) => within(item).queryByRole('link', { name }));
  if (!found) throw new Error(`No row of ${name}`);
  return found;
}

afterEach(() => {
  resetApiAuth();
});

describe('PlaceList', () => {
  it('AC35 lists every place by its name in the language of the admin, A to Z', async () => {
    await renderList();

    expect(screen.getByRole('heading', { level: 2, name: 'Place list' })).toBeInTheDocument();
    expect(rows().map((item) => item.querySelector('.rows__title')?.textContent)).toEqual([
      'Da Nang Airport',
      'Hai Van Pass',
      'Hoi An',
    ]);
  });

  it('AC35 sorts and names the places in Vietnamese when the admin speaks it, with the English name under each', async () => {
    await testI18n.changeLanguage('vi');
    renderWithProviders(<PlaceList />);

    const list = await screen.findByRole('list', { name: 'Danh sách địa điểm' });
    const items = Array.from(list.children) as HTMLElement[];
    expect(items.map((item) => item.querySelector('.rows__title')?.textContent)).toEqual([
      'Đèo Hải Vân',
      'Hội An',
      'Sân bay Đà Nẵng',
    ]);
    const [first] = items;
    if (!first) throw new Error('No row');
    expect(within(first).getByText('Hai Van Pass')).toBeInTheDocument();
  });

  it('shows the name in the other language of the admin under each name', async () => {
    await renderList();

    expect(within(row('Hoi An')).getByText('Hội An')).toBeInTheDocument();
  });

  it('AC35 links each name to the form of its place', async () => {
    await renderList();

    expect(screen.getByRole('link', { name: 'Da Nang Airport' })).toHaveAttribute(
      'href',
      `/places/${DA_NANG_AIRPORT_ID}`,
    );
  });

  it('AC35 marks an airport with the "Airport" badge, and only an airport', async () => {
    await renderList();

    expect(within(row('Da Nang Airport')).getByText('Airport')).toHaveClass('pill', 'pill--info');
    expect(within(row('Hoi An')).queryByText('Airport')).not.toBeInTheDocument();
  });

  it('AC17 says how many routes and day trips use each place, or that none does (ADM-ROUT03.8)', async () => {
    await renderList();

    expect(within(row('Hoi An')).getByText('Used by 3 routes, 2 day trips')).toBeInTheDocument();
    expect(within(row('Da Nang Airport')).getByText('Used by 1 route')).toBeInTheDocument();
    expect(within(row('Hai Van Pass')).getByText('Not used')).toBeInTheDocument();
  });

  it('AC17 says so in Vietnamese, for a place only a day trip uses too', async () => {
    await testI18n.changeLanguage('vi');
    const [hoiAn, airport, haiVanPass] = ADMIN_PLACES.places;
    answerPlaces(() =>
      HttpResponse.json({
        places: [
          { ...hoiAn, routeCount: 2, tourCount: 3 },
          airport,
          { ...haiVanPass, tourCount: 1 },
        ],
      }),
    );

    renderWithProviders(<PlaceList />);

    await screen.findByRole('list', { name: 'Danh sách địa điểm' });
    expect(screen.getByText('Dùng ở 2 tuyến, 3 tour')).toBeInTheDocument();
    expect(screen.getByText('Dùng ở 1 tuyến')).toBeInTheDocument();
    expect(screen.getByText('Dùng ở 1 tour')).toBeInTheDocument();
  });

  it('shows a pin in place of the image of each place, hidden from a screen reader', async () => {
    await renderList();

    const thumbnail = row('Hoi An').querySelector('[aria-hidden="true"] svg');
    expect(thumbnail).not.toBeNull();
  });

  it('shows three skeleton rows while the places load', async () => {
    answerPlaces(async () => {
      await delay('infinite');
      return HttpResponse.json(ADMIN_PLACES);
    });

    renderWithProviders(<PlaceList />);

    const loading = await screen.findByLabelText('Loading the places');
    expect(loading).toHaveAttribute('aria-busy', 'true');
    expect(loading.querySelectorAll('.skeleton--row')).toHaveLength(3);
  });

  it('says the places did not load, and loads them again on "Try again"', async () => {
    answerPlaces(() => HttpResponse.json({ code: 'BAD_REQUEST' }, { status: 400 }));
    const { user } = renderWithProviders(<PlaceList />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The places did not load. Check the network, then try again.',
    );
    answerPlaces(() => HttpResponse.json(ADMIN_PLACES));
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('list', { name: 'Place list' })).toBeInTheDocument();
  });

  it('signs in again when the api answers 401 to the list', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    answerPlaces(() => HttpResponse.json({ code: 'UNAUTHENTICATED' }, { status: 401 }));

    renderWithProviders(<PlaceList />);

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('opens the No access page when the api answers 403 to the list', async () => {
    answerPlaces(() => HttpResponse.json({ code: 'ACCESS_DENIED' }, { status: 403 }));

    renderWithProviders(
      <Routes>
        <Route path="/places" element={<PlaceList />} />
        <Route path="/access-denied" element={<p>No access page</p>} />
      </Routes>,
      { route: '/places' },
    );

    expect(await screen.findByText('No access page')).toBeInTheDocument();
  });

  it('shows "No places yet" with "Add place" in place of the list when there is no place', async () => {
    answerPlaces(() => HttpResponse.json({ places: [] }));

    renderWithProviders(<PlaceList />);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'No places yet' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Add the cities, airports and sights you drive through; then build routes from them.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add place' })).toHaveAttribute('href', '/places/new');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});
