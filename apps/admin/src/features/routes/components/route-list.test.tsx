import { delay, http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { configureApiAuth, resetApiAuth } from '@/lib/api/auth-bridge';
import { ADMIN_ROUTES } from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';
import { renderWithProviders, screen, waitFor, within } from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

import { RouteList } from './route-list';

// ADM-ROUT01.5–.13 and the save status line of ADM-SET01.10, in English (the test i18n) unless a test says otherwise.
// The layout at each width is the E2E's: jsdom does not paint.

const HUE_HOI_AN = 'Hue → Hoi An';
const DA_NANG_HOI_AN = 'Da Nang → Hoi An';
const HUE_DA_NANG = 'Hue → Da Nang';

function answerRoutes(resolver: Parameters<typeof http.get>[1]) {
  server.use(http.get('*/v1/admin/routes', resolver));
}

function answerSave(resolver: Parameters<typeof http.put>[1]) {
  server.use(http.put('*/v1/admin/route-order', resolver));
}

async function renderList() {
  const result = renderWithProviders(<RouteList />);
  await screen.findByRole('list', { name: 'Route list' });
  return result;
}

function list() {
  return screen.getByRole('list', { name: 'Route list' });
}

/** The rows of the list, without the items of the lists inside a row (prices, languages). */
function rows() {
  return Array.from(list().children) as HTMLElement[];
}

function row(name: string) {
  const found = rows().find((item) => within(item).queryByText(name, { exact: true }));
  if (!found) throw new Error(`No row of ${name}`);
  return found;
}

function routeNames() {
  return rows().map((item) => item.querySelector('.rows__title')?.textContent);
}

afterEach(() => {
  resetApiAuth();
});

describe('RouteList', () => {
  it('AC39 shows every route on a row, in the order of the web, hidden ones included', async () => {
    await renderList();

    expect(screen.getByRole('heading', { level: 2, name: 'Route list' })).toBeInTheDocument();
    expect(screen.getByText('The order here is the order on the web.')).toBeInTheDocument();
    expect(routeNames()).toEqual([HUE_HOI_AN, DA_NANG_HOI_AN, HUE_DA_NANG]);
  });

  it('AC39 shows the price of the 4-seat and the 7-seat car, and "Not set" for a car with no price', async () => {
    await renderList();

    const prices = within(row(HUE_HOI_AN)).getByRole('list', { name: 'Price per car' });
    expect(
      within(prices)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['4 seats₫1,200,000', '7 seats₫1,500,000']);
    const missing = within(row(DA_NANG_HOI_AN)).getByRole('list', { name: 'Price per car' });
    expect(
      within(missing)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['4 seats₫800,000', '7 seatsNot set']);
  });

  it('AC39 says whether each route is visible or hidden, in words, and mutes the name of a hidden one', async () => {
    await renderList();

    expect(within(row(HUE_HOI_AN)).getByText('Visible')).toHaveClass('pill--good');
    expect(within(row(DA_NANG_HOI_AN)).getByText('Hidden')).not.toHaveClass('pill--good');
    expect(row(DA_NANG_HOI_AN)).toHaveClass('rows__item--muted');
    expect(row(HUE_HOI_AN)).not.toHaveClass('rows__item--muted');
  });

  it('AC39 lists the published languages by code, named in full for a screen reader', async () => {
    await renderList();

    const published = within(row(HUE_HOI_AN)).getByRole('list', {
      name: 'Published in English, Tiếng Việt, 한국어',
    });
    expect(
      within(published)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['EN', 'VI', 'KO']);
    expect(within(row(HUE_DA_NANG)).getByText('Not published')).toBeInTheDocument();
  });

  it('shows the cover of a route, or a placeholder when it has none, both hidden from a screen reader', async () => {
    await renderList();

    const cover = row(HUE_HOI_AN).querySelector('img');
    expect(cover).toHaveAttribute(
      'src',
      'http://localhost:3000/v1/media/5eed0000000000000000000000000001.jpg',
    );
    expect(cover).toHaveAttribute('alt', '');
    expect(row(HUE_DA_NANG).querySelector('img')).toBeNull();
  });

  it('names the places in the language of the admin, and writes the prices as it does', async () => {
    await testI18n.changeLanguage('vi');
    renderWithProviders(<RouteList />);
    const routeList = await screen.findByRole('list', { name: 'Danh sách tuyến' });

    expect(within(routeList).getByText('Huế → Hội An')).toBeInTheDocument();
    expect(within(routeList).getAllByText(/1\.200\.000\s₫/)).toHaveLength(1);
  });

  it('writes the distance, then the duration, under the name of each route', async () => {
    await renderList();

    expect(within(row(HUE_HOI_AN)).getByText('120 km · 3 hours')).toBeInTheDocument();
    expect(within(row(DA_NANG_HOI_AN)).getByText('30 km · 45 minutes')).toBeInTheDocument();
    expect(within(row(HUE_DA_NANG)).getByText('100 km · 2 hours 30 minutes')).toBeInTheDocument();
  });

  it('writes the distance and the duration in Vietnamese when the admin speaks it', async () => {
    await testI18n.changeLanguage('vi');
    renderWithProviders(<RouteList />);
    const routeList = await screen.findByRole('list', { name: 'Danh sách tuyến' });

    expect(within(routeList).getByText('120 km · 3 giờ')).toBeInTheDocument();
    expect(within(routeList).getByText('100 km · 2 giờ 30 phút')).toBeInTheDocument();
  });

  it('shows three skeleton rows while the routes load', async () => {
    answerRoutes(async () => {
      await delay('infinite');
      return HttpResponse.json(ADMIN_ROUTES);
    });

    renderWithProviders(<RouteList />);

    const loading = await screen.findByLabelText('Loading the routes');
    expect(loading).toHaveAttribute('aria-busy', 'true');
    expect(loading.querySelectorAll('.skeleton--row')).toHaveLength(3);
  });

  it('says the routes did not load, and loads them again on "Try again"', async () => {
    // A 400 rather than a 5xx, which the api client tries again twice before it gives up.
    answerRoutes(() => HttpResponse.json({ code: 'BAD_REQUEST' }, { status: 400 }));
    const { user } = renderWithProviders(<RouteList />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The routes did not load. Check the network, then try again.',
    );
    answerRoutes(() => HttpResponse.json(ADMIN_ROUTES));
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('list', { name: 'Route list' })).toBeInTheDocument();
  });

  it('signs in again when the api answers 401 to the list', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    answerRoutes(() => HttpResponse.json({ code: 'UNAUTHENTICATED' }, { status: 401 }));

    renderWithProviders(<RouteList />);

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
  });

  it('opens the No access page when the api answers 403 to the list', async () => {
    answerRoutes(() => HttpResponse.json({ code: 'ACCESS_DENIED' }, { status: 403 }));

    renderWithProviders(
      <Routes>
        <Route path="/routes" element={<RouteList />} />
        <Route path="/access-denied" element={<p>No access page</p>} />
      </Routes>,
      { route: '/routes' },
    );

    expect(await screen.findByText('No access page')).toBeInTheDocument();
  });

  it('shows "No routes yet" in place of the list when there is no route', async () => {
    answerRoutes(() => HttpResponse.json({ routes: [] }));

    renderWithProviders(<RouteList />);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'No routes yet' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Add the first route so customers see its prices/)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Route list' })).not.toBeInTheDocument();
  });

  it('AC40 offers to add the first route, and to add places first, when there is no route', async () => {
    answerRoutes(() => HttpResponse.json({ routes: [] }));

    renderWithProviders(<RouteList />);

    expect(await screen.findByRole('link', { name: 'Add route' })).toHaveAttribute(
      'href',
      '/routes/new',
    );
    expect(screen.getByRole('link', { name: 'Add place' })).toHaveAttribute('href', '/places');
  });

  it('opens the form of a route from its name, and only from its name', async () => {
    await renderList();

    const [first] = rows();
    const link = within(first!).getByRole('link', { name: HUE_HOI_AN });
    expect(link).toHaveAttribute('href', `/routes/${ADMIN_ROUTES.routes[0]?.id ?? ''}`);
    expect(within(first!).getAllByRole('link')).toHaveLength(1);
  });

  it('turns off "up" on the first row and "down" on the last, and they move nothing', async () => {
    const { user } = await renderList();
    const up = screen.getByRole('button', { name: `Move the route ${HUE_HOI_AN} up` });
    const down = screen.getByRole('button', { name: `Move the route ${HUE_DA_NANG} down` });

    expect(up).toHaveAttribute('aria-disabled', 'true');
    expect(down).toHaveAttribute('aria-disabled', 'true');
    await user.click(up);
    await user.click(down);

    expect(routeNames()).toEqual([HUE_HOI_AN, DA_NANG_HOI_AN, HUE_DA_NANG]);
    expect(screen.queryByRole('button', { name: 'Save order' })).not.toBeInTheDocument();
  });

  it('AC39 swaps a route with the next one, keeps the focus on its button and says where it is now', async () => {
    const { user } = await renderList();
    const down = screen.getByRole('button', { name: `Move the route ${HUE_HOI_AN} down` });

    await user.click(down);

    expect(routeNames()).toEqual([DA_NANG_HOI_AN, HUE_HOI_AN, HUE_DA_NANG]);
    expect(down).toHaveFocus();
    expect(screen.getByText(`${HUE_HOI_AN}: position 2 of 3`)).toHaveAttribute('role', 'status');
    expect(screen.getByRole('button', { name: 'Save order' })).toBeInTheDocument();
  });

  it('hides "Save order" again when the routes are back in the saved order', async () => {
    const { user } = await renderList();

    await user.click(screen.getByRole('button', { name: `Move the route ${HUE_DA_NANG} up` }));
    await user.click(screen.getByRole('button', { name: `Move the route ${HUE_DA_NANG} down` }));

    expect(routeNames()).toEqual([HUE_HOI_AN, DA_NANG_HOI_AN, HUE_DA_NANG]);
    expect(screen.queryByRole('button', { name: 'Save order' })).not.toBeInTheDocument();
  });

  it('AC39 saves the new order of every route, then shows the time of the save', async () => {
    const save = vi.fn<(body: unknown) => void>();
    answerSave(async ({ request }) => {
      save(await request.json());
      return new HttpResponse(null, { status: 204 });
    });
    const { user, store } = await renderList();

    await user.click(screen.getByRole('button', { name: `Move the route ${HUE_HOI_AN} down` }));
    await user.click(screen.getByRole('button', { name: 'Save order' }));

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /Save order|Saving/ })).not.toBeInTheDocument(),
    );
    expect(save).toHaveBeenCalledWith({
      routeIds: [
        ADMIN_ROUTES.routes[1]?.id,
        ADMIN_ROUTES.routes[0]?.id,
        ADMIN_ROUTES.routes[2]?.id,
      ],
    });
    expect(routeNames()).toEqual([DA_NANG_HOI_AN, HUE_HOI_AN, HUE_DA_NANG]);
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
    await user.click(screen.getByRole('button', { name: `Move the route ${HUE_HOI_AN} down` }));

    await user.click(screen.getByRole('button', { name: 'Save order' }));
    const saving = await screen.findByRole('button', { name: 'Saving…' });
    await user.click(saving);

    expect(saving).toHaveAttribute('aria-disabled', 'true');
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('AC44 says the account may not change the order when the api answers 403, and keeps the order on screen', async () => {
    answerSave(() => HttpResponse.json({ code: 'ACCESS_DENIED' }, { status: 403 }));
    const { user } = await renderList();
    await user.click(screen.getByRole('button', { name: `Move the route ${HUE_HOI_AN} down` }));

    await user.click(screen.getByRole('button', { name: 'Save order' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This account may not change the order of the routes.',
    );
    expect(routeNames()).toEqual([DA_NANG_HOI_AN, HUE_HOI_AN, HUE_DA_NANG]);
    expect(screen.getByRole('button', { name: 'Save order' })).toBeInTheDocument();
  });

  it('asks to press Save order again when the save fails for another reason', async () => {
    answerSave(() => HttpResponse.error());
    const { user } = await renderList();
    await user.click(screen.getByRole('button', { name: `Move the route ${HUE_HOI_AN} down` }));

    await user.click(screen.getByRole('button', { name: 'Save order' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The order was not saved. Check the network, then press Save order again.',
    );
  });

  it('signs in again when the api answers 401 to the save', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    answerSave(() => HttpResponse.json({ code: 'UNAUTHENTICATED' }, { status: 401 }));
    const { user } = await renderList();
    await user.click(screen.getByRole('button', { name: `Move the route ${HUE_HOI_AN} down` }));

    await user.click(screen.getByRole('button', { name: 'Save order' }));

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('asks to reload a stale list, 409 ROUTE_ORDER_STALE, and reloads it in the saved order', async () => {
    answerSave(() =>
      HttpResponse.json({ status: 409, code: 'ROUTE_ORDER_STALE' }, { status: 409 }),
    );
    const { user } = await renderList();
    await user.click(screen.getByRole('button', { name: `Move the route ${HUE_HOI_AN} down` }));
    await user.click(screen.getByRole('button', { name: 'Save order' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The routes changed elsewhere, so the order was not saved. Reload the list, then order it again.',
    );
    const added = {
      ...ADMIN_ROUTES.routes[2],
      id: '01970000-0000-7000-8000-000000000304',
      position: 4,
    };
    answerRoutes(() => HttpResponse.json({ routes: [...ADMIN_ROUTES.routes, added] }));

    await user.click(screen.getByRole('button', { name: 'Reload the list' }));

    await waitFor(() => expect(rows()).toHaveLength(4));
    expect(routeNames()).toEqual([HUE_HOI_AN, DA_NANG_HOI_AN, HUE_DA_NANG, HUE_DA_NANG]);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save order' })).not.toBeInTheDocument();
  });
});
