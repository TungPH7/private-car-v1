import { delay, http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { configureApiAuth, resetApiAuth } from '@/lib/api/auth-bridge';
import { ADMIN_TOURS } from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';
import { renderWithProviders, screen, waitFor, within } from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

import { TourList } from './tour-list';

// ADM-TRIP01.5–.13 and the save status line of ADM-TRIP01.2, in English (the test i18n) unless a test says otherwise.
// The layout at each width is the E2E's: jsdom does not paint.

const HUE_CITY = 'Hue City Tour – 3 Sites';
const BA_NA_HILLS = 'Ba Na Hills Tour from Da Nang';
/** The draft, named in Korean only. */
const DRAFT = '호이안 투어';

function answerTours(resolver: Parameters<typeof http.get>[1]) {
  server.use(http.get('*/v1/admin/tours', resolver));
}

function answerSave(resolver: Parameters<typeof http.put>[1]) {
  server.use(http.put('*/v1/admin/tour-order', resolver));
}

async function renderList() {
  const result = renderWithProviders(<TourList />);
  await screen.findByRole('list', { name: 'Day trip list' });
  return result;
}

/** The rows of the list, without the items of the lists inside a row (prices, languages). */
function rows() {
  return Array.from(screen.getByRole('list', { name: 'Day trip list' }).children) as HTMLElement[];
}

function row(name: string) {
  const found = rows().find((item) => within(item).queryByText(name, { exact: true }));
  if (!found) throw new Error(`No row of ${name}`);
  return found;
}

function tourNames() {
  return rows().map((item) => item.querySelector('.rows__title')?.textContent);
}

afterEach(() => {
  resetApiAuth();
});

describe('TourList', () => {
  it('AC14 shows every tour on a row, in the order of the web, hidden ones included', async () => {
    await renderList();

    expect(screen.getByRole('heading', { level: 2, name: 'Day trip list' })).toBeInTheDocument();
    expect(
      screen.getByText(
        'The order here is the order on the web and in the Popular day trips column of the footer.',
      ),
    ).toBeInTheDocument();
    expect(tourNames()).toEqual([HUE_CITY, BA_NA_HILLS, DRAFT]);
  });

  it('AC15 opens the form of a tour from its name', async () => {
    await renderList();

    expect(within(row(HUE_CITY)).getByRole('link', { name: HUE_CITY })).toHaveAttribute(
      'href',
      '/day-trips/01970000-0000-7000-8000-000000000501',
    );
  });

  it('AC14 writes the departure city, then the duration, under the name of each tour', async () => {
    await renderList();

    expect(within(row(HUE_CITY)).getByText('From Hue · 8 hours')).toBeInTheDocument();
    expect(within(row(BA_NA_HILLS)).getByText('From Da Nang · 7 hours')).toBeInTheDocument();
    expect(within(row(DRAFT)).getByText('From Hoi An · 4 hours 30 minutes')).toBeInTheDocument();
  });

  it('AC14 shows the price of the 4-seat and the 7-seat car, and "Not set" for a car with no price', async () => {
    await renderList();

    const pricesOf = (name: string) =>
      within(within(row(name)).getByRole('list', { name: 'Price per car' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent);
    expect(pricesOf(HUE_CITY)).toEqual(['4 seats₫700,000', '7 seats₫800,000']);
    expect(pricesOf(BA_NA_HILLS)).toEqual(['4 seats₫1,000,000', '7 seatsNot set']);
    expect(pricesOf(DRAFT)).toEqual(['4 seatsNot set', '7 seatsNot set']);
  });

  it('AC14 says whether each tour is visible or hidden, in words, and mutes the name of a hidden one', async () => {
    await renderList();

    expect(within(row(HUE_CITY)).getByText('Visible')).toHaveClass('pill--good');
    expect(within(row(BA_NA_HILLS)).getByText('Hidden')).not.toHaveClass('pill--good');
    expect(row(BA_NA_HILLS)).toHaveClass('rows__item--muted');
    expect(row(HUE_CITY)).not.toHaveClass('rows__item--muted');
  });

  it('AC14 lists the published languages by code, named in full for a screen reader', async () => {
    await renderList();

    const published = within(row(HUE_CITY)).getByRole('list', {
      name: 'Published in English, Tiếng Việt, 한국어',
    });
    expect(
      within(published)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['EN', 'VI', 'KO']);
    expect(within(row(DRAFT)).getByText('Not published')).toBeInTheDocument();
  });

  it('writes the names, the cities, the durations and the prices as the admin speaks, Vietnamese here', async () => {
    await testI18n.changeLanguage('vi');
    renderWithProviders(<TourList />);
    const list = await screen.findByRole('list', { name: 'Danh sách tour' });

    expect(within(list).getByText('Huế City Tour – 3 Điểm')).toBeInTheDocument();
    expect(within(list).getByText('Xuất phát: Huế · 8 giờ')).toBeInTheDocument();
    expect(within(list).getByText('Xuất phát: Hội An · 4 giờ 30 phút')).toBeInTheDocument();
    expect(within(list).getByText(/^700\.000\s₫$/)).toBeInTheDocument();
  });

  it('marks the language of a name that is not in the language of the admin', async () => {
    await testI18n.changeLanguage('vi');
    renderWithProviders(<TourList />);
    const list = await screen.findByRole('list', { name: 'Danh sách tour' });

    expect(within(list).getByText('Huế City Tour – 3 Điểm')).not.toHaveAttribute('lang');
    expect(within(list).getByText(BA_NA_HILLS)).toHaveAttribute('lang', 'en');
    expect(within(list).getByText(DRAFT)).toHaveAttribute('lang', 'ko');
  });

  it('says a tour with no name in any language has none yet', async () => {
    const names = { en: null, vi: null, ko: null, zh: null, ja: null, fr: null };
    answerTours(() => HttpResponse.json({ tours: [{ ...ADMIN_TOURS.tours[2], names }] }));

    await renderList();

    expect(tourNames()).toEqual(['(No name yet)']);
    expect(
      screen.getByRole('button', { name: 'Move the day trip (No name yet) up' }),
    ).toBeInTheDocument();
  });

  it('shows the cover of a tour, or a placeholder when it has none, both hidden from a screen reader', async () => {
    await renderList();

    const cover = row(HUE_CITY).querySelector('img');
    expect(cover).toHaveAttribute(
      'src',
      'http://localhost:3000/v1/media/5eed0000000000000000000000000010.jpg',
    );
    expect(cover).toHaveAttribute('alt', '');
    expect(row(DRAFT).querySelector('img')).toBeNull();
  });

  it('shows three skeleton rows while the tours load', async () => {
    answerTours(async () => {
      await delay('infinite');
      return HttpResponse.json(ADMIN_TOURS);
    });

    renderWithProviders(<TourList />);

    const loading = await screen.findByLabelText('Loading the day trips');
    expect(loading).toHaveAttribute('aria-busy', 'true');
    expect(loading.querySelectorAll('.skeleton--row')).toHaveLength(3);
  });

  it('says the tours did not load, and loads them again on "Try again"', async () => {
    // A 400 rather than a 5xx, which the api client tries again twice before it gives up.
    answerTours(() => HttpResponse.json({ code: 'BAD_REQUEST' }, { status: 400 }));
    const { user } = renderWithProviders(<TourList />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The day trips did not load. Check the network, then try again.',
    );
    answerTours(() => HttpResponse.json(ADMIN_TOURS));
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('list', { name: 'Day trip list' })).toBeInTheDocument();
  });

  it('signs in again when the api answers 401 to the list', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    answerTours(() => HttpResponse.json({ code: 'UNAUTHENTICATED' }, { status: 401 }));

    renderWithProviders(<TourList />);

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
  });

  it('opens the No access page when the api answers 403 to the list', async () => {
    answerTours(() => HttpResponse.json({ code: 'ACCESS_DENIED' }, { status: 403 }));

    renderWithProviders(
      <Routes>
        <Route path="/day-trips" element={<TourList />} />
        <Route path="/access-denied" element={<p>No access page</p>} />
      </Routes>,
      { route: '/day-trips' },
    );

    expect(await screen.findByText('No access page')).toBeInTheDocument();
  });

  it('shows "No day trips yet" in place of the list when there is no tour, with a way to add one and to the places', async () => {
    answerTours(() => HttpResponse.json({ tours: [] }));

    renderWithProviders(<TourList />);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'No day trips yet' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Each day trip needs a departure city/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add day trip' })).toHaveAttribute(
      'href',
      '/day-trips/new',
    );
    expect(screen.getByRole('link', { name: 'Add place' })).toHaveAttribute('href', '/places');
    expect(screen.queryByRole('list', { name: 'Day trip list' })).not.toBeInTheDocument();
  });

  it('turns off "up" on the first row and "down" on the last, and they move nothing', async () => {
    const { user } = await renderList();
    const up = screen.getByRole('button', { name: `Move the day trip ${HUE_CITY} up` });
    const down = screen.getByRole('button', { name: `Move the day trip ${DRAFT} down` });

    expect(up).toHaveAttribute('aria-disabled', 'true');
    expect(down).toHaveAttribute('aria-disabled', 'true');
    await user.click(up);
    await user.click(down);

    expect(tourNames()).toEqual([HUE_CITY, BA_NA_HILLS, DRAFT]);
    expect(screen.queryByRole('button', { name: 'Save order' })).not.toBeInTheDocument();
  });

  it('AC14 swaps a tour with the next one, keeps the focus on its button and says where it is now', async () => {
    const { user } = await renderList();
    const down = screen.getByRole('button', { name: `Move the day trip ${HUE_CITY} down` });

    await user.click(down);

    expect(tourNames()).toEqual([BA_NA_HILLS, HUE_CITY, DRAFT]);
    expect(down).toHaveFocus();
    expect(screen.getByText(`${HUE_CITY}: position 2 of 3`)).toHaveAttribute('role', 'status');
    expect(screen.getByRole('button', { name: 'Save order' })).toBeInTheDocument();
  });

  it('hides "Save order" again when the tours are back in the saved order', async () => {
    const { user } = await renderList();

    await user.click(screen.getByRole('button', { name: `Move the day trip ${DRAFT} up` }));
    await user.click(screen.getByRole('button', { name: `Move the day trip ${DRAFT} down` }));

    expect(tourNames()).toEqual([HUE_CITY, BA_NA_HILLS, DRAFT]);
    expect(screen.queryByRole('button', { name: 'Save order' })).not.toBeInTheDocument();
  });

  it('AC14 saves the new order of every tour, then shows the time of the save', async () => {
    const save = vi.fn<(body: unknown) => void>();
    answerSave(async ({ request }) => {
      save(await request.json());
      return new HttpResponse(null, { status: 204 });
    });
    const { user, store } = await renderList();

    await user.click(screen.getByRole('button', { name: `Move the day trip ${HUE_CITY} down` }));
    await user.click(screen.getByRole('button', { name: 'Save order' }));

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /Save order|Saving/ })).not.toBeInTheDocument(),
    );
    expect(save).toHaveBeenCalledWith({
      tourIds: [ADMIN_TOURS.tours[1]?.id, ADMIN_TOURS.tours[0]?.id, ADMIN_TOURS.tours[2]?.id],
    });
    expect(tourNames()).toEqual([BA_NA_HILLS, HUE_CITY, DRAFT]);
    expect(store.getState().ui.savedAt).not.toBeNull();
    expect(
      screen.getByText(/^Saved at \d{2}:\d{2} · the web updates in a few seconds$/),
    ).toBeInTheDocument();
  });

  it('says "Saving…" and does not save twice while the order saves', async () => {
    const save = vi.fn();
    answerSave(async () => {
      save();
      await delay('infinite');
      return new HttpResponse(null, { status: 204 });
    });
    const { user } = await renderList();
    await user.click(screen.getByRole('button', { name: `Move the day trip ${HUE_CITY} down` }));

    await user.click(screen.getByRole('button', { name: 'Save order' }));
    const saving = await screen.findByRole('button', { name: 'Saving…' });
    await user.click(saving);

    expect(saving).toHaveAttribute('aria-disabled', 'true');
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('AC18 says the account may not change the order when the api answers 403, and keeps the order on screen', async () => {
    answerSave(() => HttpResponse.json({ code: 'ACCESS_DENIED' }, { status: 403 }));
    const { user } = await renderList();
    await user.click(screen.getByRole('button', { name: `Move the day trip ${HUE_CITY} down` }));

    await user.click(screen.getByRole('button', { name: 'Save order' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This account may not change the order of the day trips.',
    );
    expect(tourNames()).toEqual([BA_NA_HILLS, HUE_CITY, DRAFT]);
    expect(screen.getByRole('button', { name: 'Save order' })).toBeInTheDocument();
  });

  it('AC18 signs in again when the api answers 401 to the save', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    answerSave(() => HttpResponse.json({ code: 'UNAUTHENTICATED' }, { status: 401 }));
    const { user } = await renderList();
    await user.click(screen.getByRole('button', { name: `Move the day trip ${HUE_CITY} down` }));

    await user.click(screen.getByRole('button', { name: 'Save order' }));

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('asks to press Save order again when the save fails for another reason', async () => {
    answerSave(() => HttpResponse.error());
    const { user } = await renderList();
    await user.click(screen.getByRole('button', { name: `Move the day trip ${HUE_CITY} down` }));

    await user.click(screen.getByRole('button', { name: 'Save order' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The order was not saved. Check the network, then press Save order again.',
    );
  });

  it('asks to reload a stale list, 409 TOUR_ORDER_STALE, and reloads it in the saved order', async () => {
    answerSave(() => HttpResponse.json({ status: 409, code: 'TOUR_ORDER_STALE' }, { status: 409 }));
    const { user } = await renderList();
    await user.click(screen.getByRole('button', { name: `Move the day trip ${HUE_CITY} down` }));
    await user.click(screen.getByRole('button', { name: 'Save order' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The day trips changed elsewhere, so the order was not saved. Reload the list, then order it again.',
    );
    const added = {
      ...ADMIN_TOURS.tours[0],
      id: '01970000-0000-7000-8000-000000000510',
      position: 4,
    };
    answerTours(() => HttpResponse.json({ tours: [...ADMIN_TOURS.tours, added] }));

    await user.click(screen.getByRole('button', { name: 'Reload the list' }));

    await waitFor(() => expect(rows()).toHaveLength(4));
    expect(tourNames()).toEqual([HUE_CITY, BA_NA_HILLS, DRAFT, HUE_CITY]);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save order' })).not.toBeInTheDocument();
  });
});
