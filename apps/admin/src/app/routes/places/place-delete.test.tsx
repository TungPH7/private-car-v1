import { delay, http, HttpResponse } from 'msw';
import { createMemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PlaceEditRoute } from './place-edit-route';
import { PlaceListRoute } from './place-list-route';
import { TopBar } from '@/components/shell/top-bar';
import { adminPlacesKeys } from '@/features/places/api/places';
import { configureApiAuth, resetApiAuth } from '@/lib/api/auth-bridge';
import { DA_NANG_AIRPORT, DA_NANG_AIRPORT_ID, HAI_VAN_PASS_ID } from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';
import { renderWithProviders, renderWithRouter, screen, waitFor, within } from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

// The delete area of the page of a place (ADM-ROUT04.17) and its message when routes or tours use the place
// (ADM-ROUT04.18), AC37 of PCAR-52 and AC17 of PCAR-104: a place in use is not deleted and the page names the routes and
// the tours, each a link to its form; a place nothing uses is deleted after the confirmation, and the Places page says
// so on the status line. In English (the test i18n) unless a test says otherwise. The focus inside the dialog is
// confirm-dialog.test.tsx's.

/** The routes using the place, as the 409 of a delete that lost the race with a new route names them. */
const HUE_TO_HAI_VAN = {
  id: '01970000-0000-7000-8000-000000000299',
  origin: { en: 'Hue', vi: 'Huế', ko: '후에', zh: '顺化', ja: 'フエ', fr: 'Hué' },
  destination: {
    en: 'Hai Van Pass',
    vi: 'Đèo Hải Vân',
    ko: '하이반 고개',
    zh: '海云关',
    ja: 'ハイヴァン峠',
    fr: 'Col de Hai Van',
  },
};

/** Tours as `usedByTours` and the 409 name them: one named in every language of the admin, one in English only. */
const HUE_CITY_TOUR = {
  id: '01970000-0000-7000-8000-000000000501',
  names: {
    en: 'Hue City Tour – 3 Sites',
    vi: 'Huế City Tour – 3 Điểm',
    ko: null,
    zh: null,
    ja: null,
    fr: null,
  },
};
const DMZ_TOUR = {
  id: '01970000-0000-7000-8000-000000000504',
  names: { en: 'DMZ Tour from Hue', vi: null, ko: null, zh: null, ja: null, fr: null },
};

/** Answers the page of Da Nang Airport with these uses in place of those of the fixture. */
function answerAirport(uses: { usedByRoutes?: unknown[]; usedByTours?: unknown[] }) {
  server.use(
    http.get(`*/v1/admin/places/${DA_NANG_AIRPORT_ID}`, () =>
      HttpResponse.json({ ...DA_NANG_AIRPORT, ...uses }),
    ),
  );
}

function LocationProbe() {
  const { pathname } = useLocation();
  return <p data-testid="location">{pathname}</p>;
}

function renderPage(placeId: string) {
  return renderWithProviders(
    <>
      <TopBar webUrl={null} />
      <Routes>
        <Route path="/places/:placeId" element={<PlaceEditRoute />} />
        <Route path="/places" element={<PlaceListRoute />} />
        <Route path="/access-denied" element={<p>No access page</p>} />
      </Routes>
      <LocationProbe />
    </>,
    { route: `/places/${placeId}` },
  );
}

async function renderHaiVanPass() {
  const result = renderPage(HAI_VAN_PASS_ID);
  await screen.findByRole('heading', { level: 1, name: 'Edit place: Hai Van Pass' });
  return result;
}

async function renderAirport() {
  const result = renderPage(DA_NANG_AIRPORT_ID);
  await screen.findByRole('heading', { level: 1, name: 'Edit place: Da Nang Airport' });
  return result;
}

function deleteArea() {
  const heading = screen.getByRole('heading', { level: 2, name: 'Delete place' });
  const card = heading.closest('section');
  if (!card) throw new Error('The delete area is no section');
  return card;
}

function deleteButton() {
  return within(deleteArea()).getByRole('button', { name: 'Delete place' });
}

/** The status line of the Places page itself, the one below 761px; the other is in the top bar. */
function pageStatus() {
  const banner = screen.getByRole('banner');
  const line = screen.getAllByRole('status').find((element) => !banner.contains(element));
  if (!line) throw new Error('The page has no status line');
  return line;
}

function dialog() {
  return screen.queryByRole('alertdialog');
}

/** Counts the DELETE requests, and answers them with `resolver`. */
function captureDelete(
  resolver: Parameters<typeof http.delete>[1] = () => new HttpResponse(null, { status: 204 }),
) {
  const ids: string[] = [];
  server.use(
    http.delete('*/v1/admin/places/:placeId', (info) => {
      ids.push(String(info.params['placeId']));
      return resolver(info);
    }),
  );
  return ids;
}

afterEach(() => {
  resetApiAuth();
});

describe('the delete area of a place (ADM-ROUT04.17)', () => {
  it('is not on the form of a new place', async () => {
    renderPage('new');
    await screen.findByRole('heading', { level: 1, name: 'Add place' });

    expect(
      screen.queryByRole('heading', { level: 2, name: 'Delete place' }),
    ).not.toBeInTheDocument();
  });

  it('closes the page of a saved place with its heading, what it allows, and the danger button', async () => {
    await renderHaiVanPass();

    expect(
      within(deleteArea()).getByText('Only a place no route or day trip uses can be deleted.'),
    ).toBeInTheDocument();
    expect(deleteButton()).toHaveClass('btn', 'btn--danger');
  });

  it('AC37 asks before deleting a place no route uses, with Cancel focused', async () => {
    const { user } = await renderHaiVanPass();

    await user.click(deleteButton());

    const confirm = await screen.findByRole('alertdialog', { name: 'Delete "Hai Van Pass"?' });
    expect(confirm).toHaveAccessibleDescription('This cannot be undone.');
    expect(within(confirm).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    expect(within(confirm).getByRole('button', { name: 'Delete' })).toHaveClass('btn--danger');
  });

  it('AC37 deletes nothing on Cancel, and gives the focus back to the button', async () => {
    const ids = captureDelete();
    const { user } = await renderHaiVanPass();
    await user.click(deleteButton());

    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }),
    );

    await waitFor(() => expect(dialog()).not.toBeInTheDocument());
    expect(deleteButton()).toHaveFocus();
    expect(ids).toHaveLength(0);
  });

  it('does not load the deleted place again while Places loads, as its chunk does in the app', async () => {
    captureDelete();
    const loads: string[] = [];
    // As src/app/routes.tsx: the Places page is a lazy route, so the page of the place stays while its chunk loads.
    const router = createMemoryRouter(
      [
        { path: '/places/:placeId', element: <PlaceEditRoute /> },
        {
          path: '/places',
          lazy: async () => {
            await delay(100);
            return { Component: PlaceListRoute };
          },
        },
      ],
      { initialEntries: [`/places/${HAI_VAN_PASS_ID}`] },
    );
    const { user, queryClient } = renderWithRouter(router);
    await screen.findByRole('heading', { level: 1, name: 'Edit place: Hai Van Pass' });
    server.use(
      http.get(`*/v1/admin/places/${HAI_VAN_PASS_ID}`, () => {
        loads.push(HAI_VAN_PASS_ID);
        return HttpResponse.json({ code: 'RESOURCE_NOT_FOUND' }, { status: 404 });
      }),
    );
    await user.click(deleteButton());

    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
    );

    expect(await screen.findByRole('heading', { level: 1, name: 'Places' })).toBeInTheDocument();
    expect(loads).toEqual([]);
    // Once its page closed, the cache forgets it: a way back to its URL finds it gone.
    await waitFor(() =>
      expect(queryClient.getQueryData(adminPlacesKeys.detail(HAI_VAN_PASS_ID))).toBeUndefined(),
    );
  });

  it('AC37 deletes a place no route uses, then opens Places with "Place deleted" on the status line', async () => {
    const ids = captureDelete();
    const { user } = await renderHaiVanPass();
    await user.click(deleteButton());

    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
    );

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/places$/));
    expect(ids).toEqual([HAI_VAN_PASS_ID]);
    expect(await screen.findByRole('heading', { level: 1, name: 'Places' })).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByRole('status')).toHaveTextContent(
      'Place deleted',
    );
    // Below 761px the top bar has no status line: the page says it under its title (ADM-SET01.10).
    expect(pageStatus()).toHaveTextContent('Place deleted');
  });

  it('sends the delete once while it runs, however often Delete is pressed', async () => {
    const ids = captureDelete(async () => {
      await delay(50);
      return new HttpResponse(null, { status: 204 });
    });
    const { user } = await renderHaiVanPass();
    await user.click(deleteButton());
    const confirmButton = within(await screen.findByRole('alertdialog')).getByRole('button', {
      name: 'Delete',
    });

    await user.click(confirmButton);
    await user.click(confirmButton);

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/places$/));
    expect(ids).toHaveLength(1);
  });

  it('says nothing on the status line of Places when it opens another way', async () => {
    const { user } = renderPage('new');

    await user.click(await screen.findByRole('link', { name: 'Places' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Places' })).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByRole('status')).toBeEmptyDOMElement();
    expect(pageStatus()).toBeEmptyDOMElement();
  });

  it('opens Places as deleted when the place was already deleted elsewhere (404)', async () => {
    captureDelete(() => HttpResponse.json({ code: 'RESOURCE_NOT_FOUND' }, { status: 404 }));
    const { user } = await renderHaiVanPass();
    await user.click(deleteButton());

    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
    );

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/places$/));
  });
});

describe('a place that routes use (ADM-ROUT04.18)', () => {
  it('AC37 deletes nothing and opens no dialog, and names the routes using it', async () => {
    const ids = captureDelete();
    const { user } = await renderAirport();

    await user.click(deleteButton());

    const message = within(deleteArea()).getByRole('alert');
    expect(message).toHaveTextContent(
      '"Da Nang Airport" was not deleted: it is used by route Da Nang Airport → Hoi An.',
    );
    expect(dialog()).not.toBeInTheDocument();
    expect(ids).toHaveLength(0);
    expect(screen.getByTestId('location')).toHaveTextContent(DA_NANG_AIRPORT_ID);
  });

  it('AC37 names every route, in the language of the admin, in Vietnamese', async () => {
    await testI18n.changeLanguage('vi');
    answerAirport({ usedByRoutes: [...DA_NANG_AIRPORT.usedByRoutes, HUE_TO_HAI_VAN] });
    const { user } = renderPage(DA_NANG_AIRPORT_ID);
    await screen.findByRole('heading', { level: 1, name: 'Sửa địa điểm: Sân bay Đà Nẵng' });

    await user.click(screen.getByRole('button', { name: 'Xóa địa điểm' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chưa xóa được "Sân bay Đà Nẵng" vì đang dùng ở: tuyến Sân bay Đà Nẵng → Hội An; tuyến Huế → Đèo Hải Vân.',
    );
  });

  it('AC37 names the routes of a 409 PLACE_IN_USE when a route took the place after the page opened', async () => {
    captureDelete(() =>
      HttpResponse.json(
        { code: 'PLACE_IN_USE', status: 409, routes: [HUE_TO_HAI_VAN], tours: [] },
        { status: 409 },
      ),
    );
    const { user } = await renderHaiVanPass();
    await user.click(deleteButton());

    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
    );

    expect(await within(deleteArea()).findByRole('alert')).toHaveTextContent(
      '"Hai Van Pass" was not deleted: it is used by route Hue → Hai Van Pass.',
    );
    await waitFor(() => expect(dialog()).not.toBeInTheDocument());
    expect(screen.getByTestId('location')).toHaveTextContent(HAI_VAN_PASS_ID);
  });
});

describe('a place that tours use (ADM-ROUT04.18)', () => {
  it('AC17 deletes nothing and opens no dialog, and names the routes and the tours using it, in Vietnamese', async () => {
    await testI18n.changeLanguage('vi');
    const ids = captureDelete();
    answerAirport({ usedByTours: [HUE_CITY_TOUR, DMZ_TOUR] });
    const { user } = renderPage(DA_NANG_AIRPORT_ID);
    await screen.findByRole('heading', { level: 1, name: 'Sửa địa điểm: Sân bay Đà Nẵng' });

    await user.click(screen.getByRole('button', { name: 'Xóa địa điểm' }));

    // The DMZ tour has no Vietnamese name: it shows its English one, as on the Day trips page (ADM-TRIP01.8).
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chưa xóa được "Sân bay Đà Nẵng" vì đang dùng ở: tuyến Sân bay Đà Nẵng → Hội An; tour Huế City Tour – 3 Điểm; tour DMZ Tour from Hue.',
    );
    expect(dialog()).not.toBeInTheDocument();
    expect(ids).toHaveLength(0);
  });

  it('AC17 links each name to its form, a route to ADM-ROUT02 and a tour to ADM-TRIP02', async () => {
    answerAirport({ usedByTours: [HUE_CITY_TOUR] });
    const { user } = await renderAirport();

    await user.click(deleteButton());

    const links = within(within(deleteArea()).getByRole('alert')).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Da Nang Airport → Hoi An', `/routes/${DA_NANG_AIRPORT.usedByRoutes[0]?.id ?? ''}`],
      ['Hue City Tour – 3 Sites', `/day-trips/${HUE_CITY_TOUR.id}`],
    ]);
  });

  it('marks the language of a tour name that is not in the language of the admin', async () => {
    await testI18n.changeLanguage('vi');
    answerAirport({ usedByTours: [HUE_CITY_TOUR, DMZ_TOUR] });
    const { user } = renderPage(DA_NANG_AIRPORT_ID);
    await user.click(await screen.findByRole('button', { name: 'Xóa địa điểm' }));

    expect(await screen.findByRole('link', { name: 'DMZ Tour from Hue' })).toHaveAttribute(
      'lang',
      'en',
    );
    expect(screen.getByRole('link', { name: 'Huế City Tour – 3 Điểm' })).not.toHaveAttribute(
      'lang',
    );
  });

  it('names a tour that has no name in any language "(No name yet)", still a link', async () => {
    const unnamed = {
      id: '01970000-0000-7000-8000-000000000599',
      names: { en: null, vi: null, ko: null, zh: null, ja: null, fr: null },
    };
    answerAirport({ usedByRoutes: [], usedByTours: [unnamed] });
    const { user } = await renderAirport();

    await user.click(deleteButton());

    expect(within(deleteArea()).getByRole('link', { name: '(No name yet)' })).toHaveAttribute(
      'href',
      `/day-trips/${unnamed.id}`,
    );
  });

  it('shows a name with the signs of HTML as it was typed', async () => {
    const name = 'Tour <b>A</b> & {{name}} <route>';
    answerAirport({
      usedByRoutes: [],
      usedByTours: [{ ...HUE_CITY_TOUR, names: { ...HUE_CITY_TOUR.names, en: name } }],
    });
    const { user } = await renderAirport();

    await user.click(deleteButton());

    expect(within(deleteArea()).getByRole('link').textContent).toBe(name);
  });

  it('AC17 names the tours of a 409 PLACE_IN_USE when a tour took the place after the page opened', async () => {
    captureDelete(() =>
      HttpResponse.json(
        { code: 'PLACE_IN_USE', status: 409, routes: [], tours: [HUE_CITY_TOUR] },
        { status: 409 },
      ),
    );
    const { user } = await renderHaiVanPass();
    await user.click(deleteButton());

    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
    );

    expect(await within(deleteArea()).findByRole('alert')).toHaveTextContent(
      '"Hai Van Pass" was not deleted: it is used by day trip Hue City Tour – 3 Sites.',
    );
    await waitFor(() => expect(dialog()).not.toBeInTheDocument());
    expect(screen.getByTestId('location')).toHaveTextContent(HAI_VAN_PASS_ID);
  });
});

describe('a delete that fails', () => {
  it('says the place was not deleted when the network fails, and keeps the page', async () => {
    captureDelete(() => HttpResponse.error());
    const { user } = await renderHaiVanPass();
    await user.click(deleteButton());

    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
    );

    expect(await within(deleteArea()).findByRole('alert')).toHaveTextContent(
      'The place was not deleted. Check the network, then try again.',
    );
    await waitFor(() => expect(dialog()).not.toBeInTheDocument());
    expect(screen.getByTestId('location')).toHaveTextContent(HAI_VAN_PASS_ID);
  });

  it('says the account may not delete places on 403', async () => {
    captureDelete(() => HttpResponse.json({ code: 'ACCESS_DENIED' }, { status: 403 }));
    const { user } = await renderHaiVanPass();
    await user.click(deleteButton());

    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
    );

    expect(await within(deleteArea()).findByRole('alert')).toHaveTextContent(
      'This account may not delete places.',
    );
  });

  it('signs in again on 401, with no message of its own', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    captureDelete(() => HttpResponse.json({ code: 'UNAUTHENTICATED' }, { status: 401 }));
    const { user } = await renderHaiVanPass();
    await user.click(deleteButton());

    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
    );

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    expect(within(deleteArea()).queryByRole('alert')).not.toBeInTheDocument();
  });
});
