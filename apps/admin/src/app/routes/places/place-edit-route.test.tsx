import { delay, http, HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PlaceEditRoute } from './place-edit-route';
import { CONTENT_LOCALES } from '@/config/content-locales';
import { type PlaceInput, type UpdatePlaceInput } from '@/features/places/api/places';
import { configureApiAuth, resetApiAuth } from '@/lib/api/auth-bridge';
import {
  DA_NANG_AIRPORT,
  DA_NANG_AIRPORT_ID,
  savedPlace,
  UPLOADED_IMAGE,
} from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';
import {
  fireEvent,
  renderWithProviders,
  type RenderResultWithStore,
  screen,
  waitFor,
  within,
} from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

// The page of a place and its form (ADM-ROUT04.2–.16, the image of .8 with it; the delete area of .17, .18 is
// place-delete.test.tsx's), in English (the test i18n) unless a test says otherwise. The layout at each width is the
// E2E's: jsdom does not paint.

/** A test that fills the 6 languages of the form takes a few seconds when the whole suite runs at once. */
const FORM_TIMEOUT_MS = 15_000;
/**
 * After Save of a new place, its own page opens and loads it again: on a busy CI runner that takes longer than the 1 s
 * findBy* waits by default.
 */
const AFTER_SAVE_WAIT = { timeout: 5_000 };
const NEW_ID = '0193c1f4-7b9a-7a3c-8d2e-aa1c98dead77';
const IMAGE_HEX = '0123456789abcdef0123456789abcdef';
const SAVED_AT = /^Saved at \d{2}:\d{2} · the web updates in a few seconds$/;
const TAB_NAMES = {
  en: 'English',
  vi: 'Tiếng Việt',
  ko: '한국어',
  zh: '中文',
  ja: '日本語',
  fr: 'Français',
} as const;
type Locale = keyof typeof TAB_NAMES;

function LocationProbe() {
  const { pathname } = useLocation();
  return <p data-testid="location">{pathname}</p>;
}

function renderForm(placeId: string) {
  return renderWithProviders(
    <>
      <Routes>
        <Route path="/places/:placeId" element={<PlaceEditRoute />} />
        <Route path="/places" element={<p>Places page</p>} />
        <Route path="/access-denied" element={<p>No access page</p>} />
      </Routes>
      <LocationProbe />
    </>,
    { route: `/places/${placeId}` },
  );
}

async function renderNew() {
  const result = renderForm('new');
  await screen.findByRole('heading', { level: 1, name: 'Add place' });
  return result;
}

async function renderAirport() {
  const result = renderForm(DA_NANG_AIRPORT_ID);
  await screen.findByRole('heading', { level: 1, name: 'Edit place: Da Nang Airport' });
  return result;
}

function tab(locale: Locale) {
  return screen.getByRole('tab', { name: new RegExp(`^${TAB_NAMES[locale]}`) });
}

function panel() {
  return screen.getByRole('tabpanel');
}

function airportSwitch() {
  return screen.getByRole('switch', { name: 'This is an airport' });
}

/** Enters a name in each language, opening its tab, except in `skip`. Pasted: typing 6 names takes seconds. */
async function nameEveryLanguage(
  { user }: RenderResultWithStore,
  prefix: string,
  skip: readonly Locale[] = [],
) {
  for (const locale of CONTENT_LOCALES) {
    if (skip.includes(locale)) continue;
    await user.click(tab(locale));
    await user.click(within(panel()).getByRole('textbox', { name: 'Place name' }));
    await user.paste(`${prefix} ${locale}`);
  }
}

/** Answers POST with the place it was sent, saved as NEW_ID, and GET of NEW_ID with the last place saved. */
function captureCreate() {
  const bodies: PlaceInput[] = [];
  server.use(
    http.post('*/v1/admin/places', async ({ request }) => {
      const body = (await request.json()) as PlaceInput;
      bodies.push(body);
      return HttpResponse.json(savedPlace(NEW_ID, body), { status: 201 });
    }),
    http.get(`*/v1/admin/places/${NEW_ID}`, () => {
      const body = bodies.at(-1);
      return body
        ? HttpResponse.json(savedPlace(NEW_ID, body))
        : HttpResponse.json({ code: 'RESOURCE_NOT_FOUND' }, { status: 404 });
    }),
  );
  return bodies;
}

function captureUpdate() {
  const bodies: UpdatePlaceInput[] = [];
  server.use(
    http.put('*/v1/admin/places/:placeId', async ({ request }) => {
      const body = (await request.json()) as UpdatePlaceInput;
      bodies.push(body);
      return HttpResponse.json({
        ...savedPlace(DA_NANG_AIRPORT_ID, body, body.version + 1),
        usedByRoutes: DA_NANG_AIRPORT.usedByRoutes,
      });
    }),
  );
  return bodies;
}

function answerUpdate(resolver: Parameters<typeof http.put>[1]) {
  server.use(http.put('*/v1/admin/places/:placeId', resolver));
}

afterEach(() => {
  resetApiAuth();
});

describe('the form of a new place', { timeout: FORM_TIMEOUT_MS }, () => {
  it('has the way back to Places, the title, General with the airport switch off, and the content by language', async () => {
    await renderNew();

    expect(screen.getByRole('link', { name: 'Places' })).toHaveAttribute('href', '/places');
    expect(screen.getByRole('heading', { level: 2, name: 'General' })).toBeInTheDocument();
    expect(airportSwitch()).toHaveAttribute('aria-checked', 'false');
    expect(
      screen.getByText(/^Routes from this airport get the Airport pickup badge/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Content by language' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('tab').map((element) => element.textContent)).toEqual([
      'EN',
      'VI',
      'KO',
      'ZH',
      'JA',
      'FR',
    ]);
  });

  it('opens on the English tab, with the name and the short description of that language', async () => {
    await renderNew();

    expect(tab('en')).toHaveAttribute('aria-selected', 'true');
    expect(panel()).toHaveAttribute('lang', 'en');
    expect(within(panel()).getByRole('textbox', { name: 'Place name' })).toHaveAttribute(
      'placeholder',
      'For example Da Nang Airport',
    );
    expect(
      within(panel()).getByRole('textbox', { name: 'Short description (optional)' }),
    ).toBeInTheDocument();
    expect(
      within(panel()).queryByRole('group', { name: 'Airport pickup' }),
    ).not.toBeInTheDocument();
  });

  it('marks each tab "No name yet" until it has a name, then "Named"', async () => {
    const { user } = await renderNew();

    expect(screen.getByRole('tab', { name: 'English, No name yet' })).toBeInTheDocument();
    await user.type(within(panel()).getByRole('textbox', { name: 'Place name' }), 'Hai Van Pass');

    expect(screen.getByRole('tab', { name: 'English, Named' })).toBeInTheDocument();
  });

  it('AC36 shows the 3 items of "Airport pickup" in each tab once the place is an airport', async () => {
    const { user } = await renderNew();

    await user.click(airportSwitch());

    expect(airportSwitch()).toHaveAttribute('aria-checked', 'true');
    const pickup = within(panel()).getByRole('group', { name: 'Airport pickup' });
    expect(
      within(pickup).getByText(
        'Shown on the page of every route from this airport. Fill in all 3 items, or leave all 3 empty.',
      ),
    ).toBeInTheDocument();
    expect(within(pickup).getAllByRole('textbox')).toHaveLength(3);
    for (const label of ['Where the driver waits', 'How long we wait', 'If the flight is late'])
      expect(within(pickup).getByRole('textbox', { name: label })).toBeInTheDocument();
  });

  it('keeps the pickup text in the form when the airport switch goes off and on again', async () => {
    const { user } = await renderNew();
    await user.click(airportSwitch());
    await user.type(
      within(panel()).getByRole('textbox', { name: 'How long we wait' }),
      'Up to 60 minutes.',
    );

    await user.click(airportSwitch());
    expect(
      within(panel()).queryByRole('group', { name: 'Airport pickup' }),
    ).not.toBeInTheDocument();
    await user.click(airportSwitch());

    expect(within(panel()).getByRole('textbox', { name: 'How long we wait' })).toHaveValue(
      'Up to 60 minutes.',
    );
  });

  it('AC35 saves a place named in the 6 languages, as an airport with a short description, then opens its own page', async () => {
    const bodies = captureCreate();
    const result = await renderNew();
    const { user } = result;
    await user.click(airportSwitch());
    await nameEveryLanguage(result, 'Chu Lai Airport');
    await user.click(tab('vi'));
    await user.type(
      within(panel()).getByRole('textbox', { name: 'Short description (optional)' }),
      '  Sân bay nhỏ ở Quảng Nam.  ',
    );

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'Edit place: Chu Lai Airport en' },
        AFTER_SAVE_WAIT,
      ),
    ).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(`/places/${NEW_ID}`);
    expect(bodies).toHaveLength(1);
    expect(bodies[0]?.isAirport).toBe(true);
    expect(bodies[0]?.imageId).toBeNull();
    expect(bodies[0]?.translations.vi).toEqual({
      name: 'Chu Lai Airport vi',
      description: 'Sân bay nhỏ ở Quảng Nam.',
      airportPickup: null,
    });
    expect(Object.keys(bodies[0]?.translations ?? {})).toEqual([...CONTENT_LOCALES]);
    expect(screen.getByText(SAVED_AT)).toBeInTheDocument();
  });

  it('AC35 saves nothing when a language has no name, and says so in the summary, on the tab and under the field', async () => {
    const bodies = captureCreate();
    const result = await renderNew();
    await nameEveryLanguage(result, 'Hai Van Pass', ['ko']);

    await result.user.click(screen.getByRole('button', { name: 'Save' }));

    const summary = await screen.findByRole('alert');
    expect(summary).toHaveClass('alert', 'alert-summary');
    expect(summary).toHaveFocus();
    expect(within(summary).getByText('1 error, nothing saved.')).toBeInTheDocument();
    expect(within(summary).getByRole('link')).toHaveTextContent(
      'Korean, Place name: Enter the name in Korean.',
    );
    expect(
      screen.getByRole('tab', { name: '한국어, No name yet, has errors' }),
    ).toBeInTheDocument();
    expect(bodies).toHaveLength(0);
  });

  it('opens the tab of a wrong field and puts the focus on it from its link in the summary', async () => {
    const result = await renderNew();
    await nameEveryLanguage(result, 'Hai Van Pass', ['ja']);
    await result.user.click(screen.getByRole('button', { name: 'Save' }));

    await result.user.click(
      within(await screen.findByRole('alert')).getByRole('link', { name: /^Japanese, Place name/ }),
    );

    expect(tab('ja')).toHaveAttribute('aria-selected', 'true');
    const name = within(panel()).getByRole('textbox', { name: 'Place name' });
    expect(name).toHaveFocus();
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name).toHaveAccessibleDescription('Enter the name in Japanese.');
  });

  it('clears the error of a field once it is right', async () => {
    const result = await renderNew();
    await nameEveryLanguage(result, 'Hai Van Pass', ['fr']);
    await result.user.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByRole('alert');

    await result.user.click(tab('fr'));
    await result.user.click(within(panel()).getByRole('textbox', { name: 'Place name' }));
    await result.user.paste('Col de Hai Van');

    expect(within(panel()).getByRole('textbox', { name: 'Place name' })).not.toHaveAttribute(
      'aria-invalid',
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('AC36 saves nothing when a language has only 1 or 2 of the 3 pickup items, and marks each empty one', async () => {
    const bodies = captureCreate();
    const result = await renderNew();
    await result.user.click(airportSwitch());
    await nameEveryLanguage(result, 'Phu Bai Airport');
    await result.user.click(tab('vi'));
    await result.user.click(
      within(panel()).getByRole('textbox', { name: 'Where the driver waits' }),
    );
    await result.user.paste('Cửa ra ga đến.');

    await result.user.click(screen.getByRole('button', { name: 'Save' }));

    const summary = await screen.findByRole('alert');
    expect(within(summary).getByText('2 errors, nothing saved.')).toBeInTheDocument();
    expect(
      within(summary)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual([
      'Vietnamese, How long we wait: Fill in all 3 items, or clear the text of this language.',
      'Vietnamese, If the flight is late: Fill in all 3 items, or clear the text of this language.',
    ]);
    expect(within(panel()).getByRole('textbox', { name: 'How long we wait' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(
      within(panel()).getByRole('textbox', { name: 'Where the driver waits' }),
    ).not.toHaveAttribute('aria-invalid');
    expect(bodies).toHaveLength(0);
  });

  it('says what is wrong in Vietnamese when the admin speaks it', async () => {
    await testI18n.changeLanguage('vi');
    const { user } = renderForm('new');
    await screen.findByRole('heading', { level: 1, name: 'Thêm địa điểm' });

    for (const locale of CONTENT_LOCALES) {
      if (locale === 'ko') continue;
      await user.click(screen.getByRole('tab', { name: new RegExp(`^${TAB_NAMES[locale]}`) }));
      await user.click(within(panel()).getByRole('textbox', { name: 'Tên địa điểm' }));
      await user.paste(`Tên ${locale}`);
    }
    await user.click(screen.getByRole('button', { name: 'Lưu' }));

    const summary = await screen.findByRole('alert');
    expect(within(summary).getByText('Có 1 lỗi, chưa lưu.')).toBeInTheDocument();
    expect(within(summary).getByRole('link')).toHaveTextContent(
      'Tiếng Hàn, Tên địa điểm: Nhập tên tiếng Hàn.',
    );
  });
});

describe('the form of a saved place', { timeout: FORM_TIMEOUT_MS }, () => {
  it('fills the form with the place, the airport switch on and its pickup in English', async () => {
    await renderAirport();

    expect(airportSwitch()).toHaveAttribute('aria-checked', 'true');
    expect(within(panel()).getByRole('textbox', { name: 'Place name' })).toHaveValue(
      'Da Nang Airport',
    );
    expect(within(panel()).getByRole('textbox', { name: 'How long we wait' })).toHaveValue(
      'We wait free of charge for up to 60 minutes.',
    );
  });

  it('AC36 saves the pickup of a language with the version it read, keeps the image of the place, and shows the time', async () => {
    const bodies = captureUpdate();
    const { user } = await renderAirport();
    const wait = within(panel()).getByRole('textbox', { name: 'How long we wait' });
    await user.clear(wait);
    await user.type(wait, 'We wait up to 90 minutes.');

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText(SAVED_AT)).toBeInTheDocument();
    expect(bodies).toHaveLength(1);
    expect(bodies[0]?.version).toBe(4);
    expect(bodies[0]?.imageId).toBeNull();
    expect(bodies[0]?.translations.en.airportPickup).toEqual({
      whereDriverWaits: 'Your driver waits at the arrivals exit.',
      howLongWeWait: 'We wait up to 90 minutes.',
      ifFlightIsLate: 'We follow your flight number.',
    });
    expect(bodies[0]?.translations.vi.airportPickup).toBeNull();
    expect(screen.getByTestId('location')).toHaveTextContent(`/places/${DA_NANG_AIRPORT_ID}`);
  });

  it('sends the version of the last save on the next one', async () => {
    const bodies = captureUpdate();
    const { user } = await renderAirport();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText(SAVED_AT);

    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1]?.version).toBe(5);
  });

  it('keeps the image the place has when it saves', async () => {
    const bodies = captureUpdate();
    server.use(
      http.get(`*/v1/admin/places/${DA_NANG_AIRPORT_ID}`, () =>
        HttpResponse.json({
          ...DA_NANG_AIRPORT,
          image: {
            id: '0193c1f4-7b9a-7a3c-8d2e-aa1c98dead99',
            key: IMAGE_HEX,
            width: 2048,
            height: 1365,
          },
        }),
      ),
    );
    const { user } = await renderAirport();

    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]?.imageId).toBe('0193c1f4-7b9a-7a3c-8d2e-aa1c98dead99');
  });

  it('warns that the routes from an airport in use lose its pickup when the switch goes off, and sends no pickup', async () => {
    const bodies = captureUpdate();
    const { user } = await renderAirport();
    expect(
      screen.queryByText('The routes from here will lose the Airport pickup badge and section.'),
    ).not.toBeInTheDocument();

    await user.click(airportSwitch());

    expect(
      screen.getByText('The routes from here will lose the Airport pickup badge and section.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]?.isAirport).toBe(false);
    expect(bodies[0]?.translations.en.airportPickup).toBeNull();
  });

  it('says "Saving…" and does not save twice while it saves', async () => {
    let calls = 0;
    answerUpdate(async () => {
      calls += 1;
      await delay('infinite');
      return HttpResponse.json(DA_NANG_AIRPORT);
    });
    const { user } = await renderAirport();

    await user.click(screen.getByRole('button', { name: 'Save' }));
    const saving = await screen.findByRole('button', { name: 'Saving…' });
    expect(saving).toHaveAttribute('aria-disabled', 'true');
    await user.click(saving);

    expect(calls).toBe(1);
  });

  it('says the place was saved elsewhere on 409 OPTIMISTIC_LOCK_CONFLICT, and reloads it on request', async () => {
    answerUpdate(() =>
      HttpResponse.json({ code: 'OPTIMISTIC_LOCK_CONFLICT', status: 409 }, { status: 409 }),
    );
    const { user } = await renderAirport();
    const name = within(panel()).getByRole('textbox', { name: 'Place name' });
    await user.clear(name);
    await user.type(name, 'DAD');

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This place was saved elsewhere after you opened the form, so it was not saved. Reload it to see the new version, then edit it again.',
    );
    server.use(
      http.get(`*/v1/admin/places/${DA_NANG_AIRPORT_ID}`, () =>
        HttpResponse.json({
          ...DA_NANG_AIRPORT,
          translations: {
            ...DA_NANG_AIRPORT.translations,
            en: { ...DA_NANG_AIRPORT.translations.en, name: 'Da Nang International Airport' },
          },
          version: 5,
        }),
      ),
    );
    await user.click(screen.getByRole('button', { name: 'Reload the place' }));

    await waitFor(() =>
      expect(within(panel()).getByRole('textbox', { name: 'Place name' })).toHaveValue(
        'Da Nang International Airport',
      ),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('puts the field errors of a 400 VALIDATION_FAILED under their fields, and saves nothing', async () => {
    answerUpdate(() =>
      HttpResponse.json(
        {
          code: 'VALIDATION_FAILED',
          status: 400,
          errors: [
            { field: 'translations.zh.name', rejectedValue: 'x'.repeat(101), message: 'too long' },
          ],
        },
        { status: 400 },
      ),
    );
    const { user } = await renderAirport();

    await user.click(screen.getByRole('button', { name: 'Save' }));

    const summary = await screen.findByRole('alert');
    expect(within(summary).getByRole('link')).toHaveTextContent(
      'Chinese, Place name: A name has at most 100 characters.',
    );
    expect(screen.getByRole('tab', { name: /^中文, Named, has errors/ })).toBeInTheDocument();
  });

  it('AC44 says the account may not edit places when the api answers 403', async () => {
    answerUpdate(() => HttpResponse.json({ code: 'ACCESS_DENIED' }, { status: 403 }));
    const { user } = await renderAirport();

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('This account may not edit places.');
  });

  it('asks to press Save again when the save fails for another reason, the text kept', async () => {
    answerUpdate(() => HttpResponse.error());
    const { user } = await renderAirport();

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('alert', {}, { timeout: 5000 })).toHaveTextContent(
      'The place was not saved. Check the network, then press Save again.',
    );
    expect(within(panel()).getByRole('textbox', { name: 'Place name' })).toHaveValue(
      'Da Nang Airport',
    );
  });

  it('signs in again when the api answers 401 to the save', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    answerUpdate(() => HttpResponse.json({ code: 'UNAUTHENTICATED' }, { status: 401 }));
    const { user } = await renderAirport();

    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
  });
});

describe('the image of a place', { timeout: FORM_TIMEOUT_MS }, () => {
  const IMAGE_HINT =
    'JPEG or PNG, up to 10 MB. Best about 3,000 px on the long side; the system scales it down to 2,048 px.';
  const UNREADABLE =
    'The image cannot be read; the file may be damaged. Open the image, save it again as a JPEG, then upload it.';
  const SAVED_IMAGE = {
    id: '0193c1f4-7b9a-7a3c-8d2e-aa1c98dead99',
    key: IMAGE_HEX,
    width: 2048,
    height: 1365,
  };

  function imageInput() {
    return screen.getByTestId<HTMLInputElement>('image-upload-input');
  }

  function chooseImage(
    file = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'beach.jpg', { type: 'image/jpeg' }),
  ) {
    fireEvent.change(imageInput(), { target: { files: [file] } });
  }

  function answerUpload(resolver: Parameters<typeof http.post>[1]) {
    server.use(http.post('*/v1/admin/images', resolver));
  }

  function summary() {
    return screen.getByText(/(nothing saved|chưa lưu)\.$/).closest('.alert-summary');
  }

  function answerAirportWithImage() {
    server.use(
      http.get(`*/v1/admin/places/${DA_NANG_AIRPORT_ID}`, () =>
        HttpResponse.json({ ...DA_NANG_AIRPORT, image: SAVED_IMAGE }),
      ),
    );
  }

  it('AC35 has the field "Image" in General, with what it is for and the line of limits', async () => {
    await renderNew();

    const general = screen.getByRole('region', { name: 'General' });
    const field = within(general).getByRole('group', { name: 'Image' });
    expect(field).toHaveAccessibleDescription('Shown at the stop on a route page. Optional.');
    expect(within(field).getByText('No image yet')).toBeInTheDocument();
    expect(within(field).getByRole('button', { name: 'Choose image' })).toBeInTheDocument();
    expect(within(field).getByText(IMAGE_HINT)).toBeInTheDocument();
  });

  it('AC35 saves a new place with the image just uploaded, then shows it from the api', async () => {
    const bodies = captureCreate();
    const result = await renderNew();
    chooseImage();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Change image' })).toBeInTheDocument(),
    );
    await nameEveryLanguage(result, 'My Son Sanctuary');

    await result.user.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'Edit place: My Son Sanctuary en' },
        AFTER_SAVE_WAIT,
      ),
    ).toBeInTheDocument();
    expect(bodies[0]?.imageId).toBe(UPLOADED_IMAGE.id);
    expect(screen.getByRole('img', { name: 'Preview of the image' })).toHaveAttribute(
      'src',
      `http://localhost:3000/v1/media/${UPLOADED_IMAGE.key}.jpg`,
    );
  });

  it('holds Save while the image uploads, and saves nothing until it is done', async () => {
    const bodies = captureUpdate();
    answerUpload(async () => {
      await delay(100);
      return HttpResponse.json(UPLOADED_IMAGE, { status: 201 });
    });
    const { user } = await renderAirport();
    chooseImage();

    const save = screen.getByRole('button', { name: 'Save' });
    expect(save).toHaveAttribute('aria-disabled', 'true');
    await user.click(save);
    expect(bodies).toHaveLength(0);

    await waitFor(() => expect(save).not.toHaveAttribute('aria-disabled'));
    await user.click(save);
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]?.imageId).toBe(UPLOADED_IMAGE.id);
  });

  it('AC41 saves nothing while the image is refused, says so in the summary, and links to Choose image', async () => {
    const bodies = captureUpdate();
    answerUpload(() => HttpResponse.json({ code: 'IMAGE_UNREADABLE' }, { status: 400 }));
    const { user } = await renderAirport();
    chooseImage();
    await screen.findByText(UNREADABLE);

    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(summary()).toHaveFocus());
    expect(
      within(summary() as HTMLElement).getByText('1 error, nothing saved.'),
    ).toBeInTheDocument();
    const link = within(summary() as HTMLElement).getByRole('link');
    expect(link).toHaveTextContent(`Image: ${UNREADABLE}`);
    expect(bodies).toHaveLength(0);

    await user.click(link);
    expect(screen.getByRole('button', { name: 'Choose image' })).toHaveFocus();
  });

  it('AC41 saves once the refused image is removed, with no image, and the summary goes', async () => {
    const bodies = captureUpdate();
    answerUpload(() => HttpResponse.json({ code: 'IMAGE_DIMENSIONS_TOO_LARGE' }, { status: 400 }));
    const { user } = await renderAirport();
    chooseImage();
    await screen.findByText(/^The image is too large/);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(summary()).toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: 'Remove image' }));
    expect(screen.queryByText(/nothing saved\.$/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]?.imageId).toBeNull();
  });

  it('AC41 refuses a WebP on the form of a place, before it sends anything', async () => {
    const bodies = captureCreate();
    const result = await renderNew();
    await nameEveryLanguage(result, 'Ba Na Hills');
    chooseImage(new File([new Uint8Array(4)], 'hills.webp', { type: 'image/webp' }));

    await result.user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(within(summary() as HTMLElement).getByRole('link')).toHaveTextContent(
        /^Image: This image format is not supported\./,
      ),
    );
    expect(bodies).toHaveLength(0);
  });

  it('shows the image a place has, and sends no image once it is removed', async () => {
    const bodies = captureUpdate();
    answerAirportWithImage();
    const { user } = await renderAirport();

    expect(screen.getByRole('img', { name: 'Preview of the image' })).toHaveAttribute(
      'src',
      `http://localhost:3000/v1/media/${IMAGE_HEX}.jpg`,
    );
    await user.click(screen.getByRole('button', { name: 'Remove image' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]?.imageId).toBeNull();
    expect(screen.getByText('No image yet')).toBeInTheDocument();
  });

  it('replaces the image a place has with a new one, and shows the saved one after the save', async () => {
    const bodies = captureUpdate();
    answerAirportWithImage();
    const { user } = await renderAirport();
    chooseImage();
    await waitFor(() =>
      expect(screen.getByRole('img', { name: 'Preview of the image' })).toHaveAttribute(
        'src',
        expect.stringMatching(/^blob:/),
      ),
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Save' })).not.toHaveAttribute('aria-disabled'),
    );

    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]?.imageId).toBe(UPLOADED_IMAGE.id);
    await waitFor(() =>
      expect(screen.getByRole('img', { name: 'Preview of the image' })).toHaveAttribute(
        'src',
        `http://localhost:3000/v1/media/${UPLOADED_IMAGE.key}.jpg`,
      ),
    );
  });

  it('asks to choose the image again when the api no longer has it (400 on imageId)', async () => {
    answerAirportWithImage();
    answerUpdate(() =>
      HttpResponse.json(
        {
          code: 'VALIDATION_FAILED',
          status: 400,
          errors: [{ field: 'imageId', rejectedValue: SAVED_IMAGE.id, message: 'gone' }],
        },
        { status: 400 },
      ),
    );
    const { user } = await renderAirport();

    await user.click(screen.getByRole('button', { name: 'Save' }));

    const words = 'The chosen image can no longer be used. Choose it again.';
    await waitFor(() =>
      expect(within(summary() as HTMLElement).getByRole('link')).toHaveTextContent(
        `Image: ${words}`,
      ),
    );
    // The field says it too, under Choose image.
    expect(screen.getByText(words)).toHaveClass('field__error');
    expect(screen.queryByRole('img', { name: 'Preview of the image' })).not.toBeInTheDocument();
  });

  it('takes the image as saved now when the place is reloaded after a 409', async () => {
    answerUpdate(() =>
      HttpResponse.json({ code: 'OPTIMISTIC_LOCK_CONFLICT', status: 409 }, { status: 409 }),
    );
    const { user } = await renderAirport();
    chooseImage();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Save' })).not.toHaveAttribute('aria-disabled'),
    );
    await user.click(screen.getByRole('button', { name: 'Save' }));
    answerAirportWithImage();

    await user.click(await screen.findByRole('button', { name: 'Reload the place' }));

    await waitFor(() =>
      expect(screen.getByRole('img', { name: 'Preview of the image' })).toHaveAttribute(
        'src',
        `http://localhost:3000/v1/media/${IMAGE_HEX}.jpg`,
      ),
    );
  });

  it('names the field and its errors in Vietnamese', async () => {
    await testI18n.changeLanguage('vi');
    answerUpload(() => HttpResponse.json({ code: 'IMAGE_TOO_LARGE' }, { status: 413 }));
    const result = renderForm('new');
    await screen.findByRole('heading', { level: 1, name: 'Thêm địa điểm' });

    const field = screen.getByRole('group', { name: 'Ảnh' });
    expect(field).toHaveAccessibleDescription('Hiện ở điểm dừng của trang tuyến. Không bắt buộc.');
    expect(within(field).getByText('Chưa có ảnh')).toBeInTheDocument();
    chooseImage();
    await screen.findByText('Ảnh lớn hơn 10 MB.');
    await result.user.click(screen.getByRole('button', { name: 'Lưu' }));

    // The image comes first, as in the form, before the names the new place still lacks.
    await waitFor(() =>
      expect(within(summary() as HTMLElement).getAllByRole('link')[0]).toHaveTextContent(
        /^Ảnh: Ảnh lớn hơn 10 MB\.$/,
      ),
    );
  });
});

describe('the page of a place that does not load', () => {
  it('shows the loading state while the place loads', async () => {
    server.use(
      http.get(`*/v1/admin/places/${DA_NANG_AIRPORT_ID}`, async () => {
        await delay('infinite');
        return HttpResponse.json(DA_NANG_AIRPORT);
      }),
    );

    renderForm(DA_NANG_AIRPORT_ID);

    expect(await screen.findByLabelText('Loading the place')).toHaveAttribute('aria-busy', 'true');
  });

  it('says the place does not exist on 404', async () => {
    server.use(
      http.get('*/v1/admin/places/:placeId', () =>
        HttpResponse.json({ code: 'RESOURCE_NOT_FOUND' }, { status: 404 }),
      ),
    );

    renderForm('0193c1f4-7b9a-7a3c-8d2e-aa1c98dead00');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This place does not exist. It may have been deleted.',
    );
    expect(screen.getByRole('link', { name: 'Places' })).toHaveAttribute('href', '/places');
  });

  it('says the place did not load, and loads it again on "Try again"', async () => {
    server.use(
      http.get(`*/v1/admin/places/${DA_NANG_AIRPORT_ID}`, () =>
        HttpResponse.json({ code: 'BAD_REQUEST' }, { status: 400 }),
      ),
    );
    const { user } = renderForm(DA_NANG_AIRPORT_ID);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The place did not load. Check the network, then try again.',
    );
    server.use(
      http.get(`*/v1/admin/places/${DA_NANG_AIRPORT_ID}`, () => HttpResponse.json(DA_NANG_AIRPORT)),
    );
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Edit place: Da Nang Airport' }),
    ).toBeInTheDocument();
  });

  it('opens the No access page when the api answers 403 to the place', async () => {
    server.use(
      http.get(`*/v1/admin/places/${DA_NANG_AIRPORT_ID}`, () =>
        HttpResponse.json({ code: 'ACCESS_DENIED' }, { status: 403 }),
      ),
    );

    renderForm(DA_NANG_AIRPORT_ID);

    expect(await screen.findByText('No access page')).toBeInTheDocument();
  });

  it('signs in again when the api answers 401 to the place', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    server.use(
      http.get(`*/v1/admin/places/${DA_NANG_AIRPORT_ID}`, () =>
        HttpResponse.json({ code: 'UNAUTHENTICATED' }, { status: 401 }),
      ),
    );

    renderForm(DA_NANG_AIRPORT_ID);

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
  });
});
