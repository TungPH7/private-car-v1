import { delay, http, HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RouteEditRoute } from './route-edit-route';
import { CONTENT_LOCALES } from '@/config/content-locales';
import { type RouteInput, type UpdateRouteInput } from '@/features/routes/api/routes';
import { configureApiAuth, resetApiAuth } from '@/lib/api/auth-bridge';
import {
  AIRPORT_ROUTE,
  AIRPORT_ROUTE_ID,
  DA_NANG_AIRPORT_ID,
  HAI_VAN_ID,
  HOI_AN_ID,
  savedRoute,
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

// The page of a route and its form (ADM-ROUT02.2–.25; AC40–AC44 as the admin sees them), in English (the test i18n)
// unless a test says otherwise. The places come from ADMIN_PLACES: Hoi An, Da Nang Airport and Hai Van Pass. The layout
// at each width, and the web once saved, are the E2E's: jsdom does not paint.

/** A test that fills the form takes a few seconds when the whole suite runs at once. */
const FORM_TIMEOUT_MS = 15_000;
/**
 * After Save of a new route, its own page opens and loads it again: on a busy CI runner that takes longer than the 1 s
 * findBy* waits by default.
 */
const AFTER_SAVE_WAIT = { timeout: 5_000 };
const NEW_ID = '0193c1f4-7b9a-7a3c-8d2e-aa1c98dead88';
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
const FIELD = {
  distance: 'Distance, km',
  duration: 'Duration, min',
  seat4: 'Price of the 4-seat car, dong',
  seat7: 'Price of the 7-seat car, dong',
  slug: 'Slug',
  name: 'Route name (the H1 of the page)',
  seoTitle: 'Title (shown on Google)',
  seoDescription: 'Meta description',
  intro: 'Introduction',
  included: 'Included in the price',
  excluded: 'Not included in the price',
} as const;

function LocationProbe() {
  const { pathname } = useLocation();
  return <p data-testid="location">{pathname}</p>;
}

function renderForm(routeId: string) {
  return renderWithProviders(
    <>
      <Routes>
        <Route path="/routes/:routeId" element={<RouteEditRoute />} />
        <Route path="/routes" element={<p>Routes page</p>} />
        <Route path="/access-denied" element={<p>No access page</p>} />
      </Routes>
      <LocationProbe />
    </>,
    { route: `/routes/${routeId}` },
  );
}

async function renderNew() {
  const result = renderForm('new');
  await screen.findByRole('heading', { level: 1, name: 'Add route' });
  // The form shows once the places it chooses from are there.
  await screen.findByRole('button', { name: 'Save' });
  return result;
}

async function renderAirportRoute() {
  const result = renderForm(AIRPORT_ROUTE_ID);
  await screen.findByRole('heading', {
    level: 1,
    name: 'Edit route: Da Nang Airport → Hoi An',
  });
  return result;
}

function tab(locale: Locale) {
  return screen.getByRole('tab', { name: new RegExp(`^${TAB_NAMES[locale]}`) });
}

function panel() {
  return screen.getByRole('tabpanel');
}

function field(name: string, scope: HTMLElement = document.body) {
  return within(scope).getByRole('textbox', { name });
}

/** Sets a text field at once: typing every character of a form this long takes seconds. */
function fill(name: string, text: string, scope?: HTMLElement) {
  fireEvent.change(field(name, scope), { target: { value: text } });
}

function visibleSwitch() {
  return screen.getByRole('switch', { name: 'Visible on the web' });
}

function save({ user }: RenderResultWithStore) {
  return user.click(screen.getByRole('button', { name: 'Save' }));
}

function summary() {
  return screen.getByText(/(nothing saved|chưa lưu)\.$/).closest<HTMLElement>('.alert-summary')!;
}

/** The lines of the error summary, once it shows. */
async function summaryLines(): Promise<string[]> {
  await screen.findByText(/(nothing saved|chưa lưu)\.$/);
  return within(summary())
    .getAllByRole('listitem')
    .map((item) => item.textContent);
}

/** Da Nang Airport → Hoi An, 30 km in 45 minutes, 800,000 dong for 4 seats. */
async function fillGeneral({ user }: RenderResultWithStore) {
  await user.selectOptions(screen.getByRole('combobox', { name: 'Origin' }), DA_NANG_AIRPORT_ID);
  await user.selectOptions(screen.getByRole('combobox', { name: 'Destination' }), HOI_AN_ID);
  fill(FIELD.distance, '30');
  fill(FIELD.duration, '45');
  fill(FIELD.seat4, '800000');
}

/** Publishes the language of the tab in view with every field its SEO needs. */
async function publish({ user }: RenderResultWithStore, slug: string) {
  await user.click(within(panel()).getByRole('button', { name: 'Published' }));
  fill(FIELD.slug, slug, panel());
  fill(FIELD.name, 'Da Nang Airport to Hoi An private transfer', panel());
  fill(FIELD.seoTitle, 'Da Nang Airport to Hoi An Private Transfer', panel());
  fill(FIELD.seoDescription, 'Da Nang Airport to Hoi An private transfer.', panel());
}

/** Answers POST with the route it was sent, saved as NEW_ID, and GET of NEW_ID with the last route saved. */
function captureCreate() {
  const bodies: RouteInput[] = [];
  server.use(
    http.post('*/v1/admin/routes', async ({ request }) => {
      const body = (await request.json()) as RouteInput;
      bodies.push(body);
      return HttpResponse.json(savedRoute(NEW_ID, body), { status: 201 });
    }),
    http.get(`*/v1/admin/routes/${NEW_ID}`, () => {
      const body = bodies.at(-1);
      return body
        ? HttpResponse.json(savedRoute(NEW_ID, body))
        : HttpResponse.json({ code: 'RESOURCE_NOT_FOUND' }, { status: 404 });
    }),
  );
  return bodies;
}

function captureUpdate() {
  const bodies: UpdateRouteInput[] = [];
  server.use(
    http.put('*/v1/admin/routes/:routeId', async ({ request }) => {
      const body = (await request.json()) as UpdateRouteInput;
      bodies.push(body);
      return HttpResponse.json(savedRoute(AIRPORT_ROUTE_ID, body, body.version + 1));
    }),
  );
  return bodies;
}

function answerUpdate(resolver: Parameters<typeof http.put>[1]) {
  server.use(http.put('*/v1/admin/routes/:routeId', resolver));
}

function answerCreate(resolver: Parameters<typeof http.post>[1]) {
  server.use(http.post('*/v1/admin/routes', resolver));
}

function validationFailed(errors: { field: string; rejectedValue: unknown }[]) {
  return HttpResponse.json(
    {
      code: 'VALIDATION_FAILED',
      status: 400,
      errors: errors.map((error) => ({ ...error, message: 'invalid' })),
    },
    { status: 400 },
  );
}

afterEach(() => {
  resetApiAuth();
});

describe('the form of a new route', { timeout: FORM_TIMEOUT_MS }, () => {
  it('has the way back to Routes, the title and its description, and the four cards', async () => {
    await renderNew();

    expect(screen.getByRole('link', { name: 'Routes' })).toHaveAttribute('href', '/routes');
    expect(
      screen.getByText(
        'Prices and stops are the same in every language; the text of each language goes in the last card.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(['General', 'Cover image', 'Stops', 'Content by language']);
    expect(screen.getAllByRole('tab').map((element) => element.textContent)).toEqual([
      'EN',
      'VI',
      'KO',
      'ZH',
      'JA',
      'FR',
    ]);
  });

  it('AC40 starts hidden, every language a Draft, on the English tab', async () => {
    await renderNew();

    expect(visibleSwitch()).toHaveAttribute('aria-checked', 'false');
    expect(visibleSwitch()).toHaveAccessibleDescription(
      'A hidden route is not on the web in any language. The admin does not delete routes: to take one down, hide it.',
    );
    expect(tab('en')).toHaveAttribute('aria-selected', 'true');
    expect(tab('en')).toHaveAccessibleName('English, Draft');
    expect(panel()).toHaveAttribute('lang', 'en');
    expect(within(panel()).getByRole('button', { name: 'Draft' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(
      within(panel()).getByText('Only a Published translation is on the web.'),
    ).toBeInTheDocument();
  });

  it('offers every place A to Z after "Choose a place", with a link to the places', async () => {
    await renderNew();

    const origin = screen.getByRole('combobox', { name: 'Origin' });
    expect(
      within(origin)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Choose a place', 'Da Nang Airport', 'Hai Van Pass', 'Hoi An']);
    expect(screen.getAllByRole('link', { name: 'Add place' })[0]).toHaveAttribute(
      'href',
      '/places',
    );
  });

  it('says there is no place yet, and links to add one first', async () => {
    server.use(http.get('*/v1/admin/places', () => HttpResponse.json({ places: [] })));
    await renderNew();

    expect(screen.getAllByText('No places yet.')).toHaveLength(2);
    expect(screen.getAllByRole('link', { name: 'Add a place first.' })[0]).toHaveAttribute(
      'href',
      '/places',
    );
  });

  it('shows the duration as the web writes it, and each unit in the name of its field', async () => {
    await renderNew();

    fill(FIELD.duration, '150');

    expect(field(FIELD.duration)).toHaveAccessibleDescription('The web shows ≈ 2 hours 30 minutes');
    expect(field(FIELD.distance)).toHaveAttribute('inputmode', 'numeric');
    expect(field(FIELD.seat4)).toHaveAccessibleDescription(
      'Leave it empty and this car is not on the web.',
    );
  });

  it('AC41 reads a price written "1200000", "1.200.000" or "1,200,000", and writes it "1,200,000" once the field is left', async () => {
    const { user } = await renderNew();

    for (const text of ['1200000', '1.200.000', '1,200,000']) {
      await user.clear(field(FIELD.seat4));
      await user.type(field(FIELD.seat4), text);
      await user.tab();
      expect(field(FIELD.seat4)).toHaveValue('1,200,000');
    }
  });

  it('AC40 saves a new hidden route with the English translation Published, then opens its own page', async () => {
    const bodies = captureCreate();
    const result = await renderNew();
    await fillGeneral(result);
    await publish(result, 'da-nang-airport-to-hoi-an-e2e');
    fill(FIELD.included, 'Fuel and driver\n\n  Tolls  ', panel());
    await result.user.click(tab('vi'));
    fill(FIELD.name, '  Sân bay Đà Nẵng đi Hội An ', panel());

    await save(result);

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'Edit route: Da Nang Airport → Hoi An' },
        AFTER_SAVE_WAIT,
      ),
    ).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(`/routes/${NEW_ID}`);
    expect(screen.getByText(SAVED_AT)).toBeInTheDocument();
    expect(bodies).toHaveLength(1);
    const [body] = bodies;
    expect(body).toMatchObject({
      originPlaceId: DA_NANG_AIRPORT_ID,
      destinationPlaceId: HOI_AN_ID,
      distanceKm: 30,
      durationMinutes: 45,
      prices: [{ vehicleType: 'seat-4', vnd: 800000 }],
      isVisible: false,
      coverImageId: null,
      stopPlaceIds: [],
    });
    expect(Object.keys(body?.translations ?? {})).toEqual([...CONTENT_LOCALES]);
    expect(body?.translations.en).toMatchObject({
      status: 'PUBLISHED',
      slug: 'da-nang-airport-to-hoi-an-e2e',
      included: ['Fuel and driver', 'Tolls'],
      excluded: [],
      intro: null,
    });
    expect(body?.translations.vi).toEqual({
      status: 'DRAFT',
      slug: null,
      name: 'Sân bay Đà Nẵng đi Hội An',
      seoTitle: null,
      seoDescription: null,
      intro: null,
      included: [],
      excluded: [],
    });
    // The form of the saved route: hidden, English Published.
    expect(visibleSwitch()).toHaveAttribute('aria-checked', 'false');
    expect(tab('en')).toHaveAccessibleName('English, Published');
  });

  it('keeps the text of every tab when another tab opens', async () => {
    const { user } = await renderNew();
    fill(FIELD.name, 'Hue to Hoi An private car', panel());
    await user.click(tab('ko'));
    fill(FIELD.name, '후에에서 호이안까지 단독 차량', panel());

    await user.click(tab('en'));
    expect(field(FIELD.name, panel())).toHaveValue('Hue to Hoi An private car');
    await user.click(tab('ko'));
    expect(field(FIELD.name, panel())).toHaveValue('후에에서 호이안까지 단독 차량');
    expect(panel()).toHaveAttribute('lang', 'ko');
  });

  it('AC41 saves nothing without the origin, the destination, the distance and the duration, and focuses the summary', async () => {
    const bodies = captureCreate();
    const result = await renderNew();

    await save(result);

    expect(await summaryLines()).toEqual([
      'Origin: Choose the origin.',
      'Destination: Choose the destination.',
      'Distance: Enter the distance in km.',
      'Duration: Enter the duration in minutes.',
    ]);
    expect(summary()).toHaveFocus();
    expect(within(summary()).getByText('4 errors, nothing saved.')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Origin' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(screen.getByRole('combobox', { name: 'Origin' })).toHaveAccessibleDescription(
      'Choose the origin.',
    );
    expect(bodies).toHaveLength(0);
  });

  it('AC41 puts the error of a destination equal to the origin under the destination', async () => {
    const result = await renderNew();
    await fillGeneral(result);
    await result.user.selectOptions(
      screen.getByRole('combobox', { name: 'Destination' }),
      DA_NANG_AIRPORT_ID,
    );

    await save(result);

    expect(await summaryLines()).toEqual([
      'Destination: The destination must differ from the origin.',
    ]);
    expect(screen.getByRole('combobox', { name: 'Destination' })).toHaveAccessibleDescription(
      'The destination must differ from the origin.',
    );
  });

  it('AC41 refuses a price that is no number or out of 1,000 to 100,000,000 ₫, on its own field', async () => {
    const result = await renderNew();
    await fillGeneral(result);
    fill(FIELD.seat4, 'a lot');
    fill(FIELD.seat7, '999');

    await save(result);

    expect(await summaryLines()).toEqual([
      'Price of the 4-seat car: The price must be a number.',
      'Price of the 7-seat car: Enter a price from 1,000 to 100,000,000 ₫.',
    ]);
    expect(field(FIELD.seat7)).toHaveAttribute('aria-invalid', 'true');
  });

  it('AC41 refuses a distance or a duration out of its bounds', async () => {
    const result = await renderNew();
    await fillGeneral(result);
    fill(FIELD.distance, '2001');
    fill(FIELD.duration, '0');

    await save(result);

    expect(await summaryLines()).toEqual([
      'Distance: Enter the distance in km, a whole number from 1 to 2,000.',
      'Duration: Enter the duration in minutes, a whole number from 1 to 2,880.',
    ]);
  });

  it('AC41 asks a visible route for at least one price, under the switch', async () => {
    const result = await renderNew();
    await fillGeneral(result);
    fill(FIELD.seat4, '');
    await result.user.click(visibleSwitch());

    await save(result);

    expect(await summaryLines()).toEqual([
      'Visible on the web: A visible route needs at least one price.',
    ]);
    expect(screen.getByText('A visible route needs at least one price.')).toHaveClass(
      'field__error',
    );
  });

  it('AC41 asks a Published translation for its slug, name, title and meta description, and opens its tab from the summary', async () => {
    const result = await renderNew();
    await fillGeneral(result);
    await result.user.click(tab('vi'));
    await result.user.click(within(panel()).getByRole('button', { name: 'Published' }));
    await result.user.click(tab('en'));

    await save(result);

    expect(await summaryLines()).toEqual([
      'Vietnamese, Slug: Enter the slug.',
      'Vietnamese, Route name (the H1 of the page): Enter the route name.',
      'Vietnamese, Title (shown on Google): Enter the title.',
      'Vietnamese, Meta description: Enter the meta description.',
    ]);
    expect(
      screen.getByRole('tab', { name: 'Tiếng Việt, Published, has errors' }),
    ).toBeInTheDocument();
    await result.user.click(within(summary()).getByRole('link', { name: /^Vietnamese, Slug/ }));
    expect(tab('vi')).toHaveAttribute('aria-selected', 'true');
    expect(field(FIELD.slug, panel())).toHaveFocus();
  });

  it('AC41 refuses a slug with other characters than lowercase letters, digits and hyphens, even of a Draft', async () => {
    const result = await renderNew();
    await fillGeneral(result);
    await result.user.click(tab('fr'));
    fill(FIELD.slug, 'Da Nang à Hoi An', panel());

    await save(result);

    expect(await summaryLines()).toEqual([
      'French, Slug: A slug has only lowercase letters without accents, digits and hyphens.',
    ]);
    expect(field(FIELD.slug, panel())).toHaveAccessibleDescription(
      '/fr/routes/ Lowercase letters without accents, digits and hyphens. A slug has only lowercase letters without accents, digits and hyphens.',
    );
  });

  it('AC41 saves a visible route with no cover, Published with no introduction and nothing included or not', async () => {
    const bodies = captureCreate();
    const result = await renderNew();
    await fillGeneral(result);
    await result.user.click(visibleSwitch());
    await publish(result, 'da-nang-airport-to-hoi-an-bare');

    await save(result);

    await screen.findByText(SAVED_AT, {}, AFTER_SAVE_WAIT);
    expect(screen.queryByText(/nothing saved\.$/)).not.toBeInTheDocument();
    expect(bodies[0]).toMatchObject({ isVisible: true, coverImageId: null });
    expect(bodies[0]?.translations.en).toMatchObject({ intro: null, included: [], excluded: [] });
  });

  it('AC41 says a slug another route uses, 409 ROUTE_SLUG_TAKEN, under the slug of its language', async () => {
    answerCreate(() =>
      HttpResponse.json(
        { status: 409, code: 'ROUTE_SLUG_TAKEN', locale: 'en', slug: 'da-nang-to-hoi-an' },
        { status: 409 },
      ),
    );
    const result = await renderNew();
    await fillGeneral(result);
    await publish(result, 'da-nang-to-hoi-an');

    await save(result);

    expect(await summaryLines()).toEqual(['English, Slug: Another route already uses this slug.']);
    expect(field(FIELD.slug, panel())).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByTestId('location')).toHaveTextContent('/routes/new');
    expect(screen.queryByText(SAVED_AT)).not.toBeInTheDocument();
  });

  it('AC41 shows the errors of a 400 of the api under their fields, in the words of the admin', async () => {
    answerCreate(() =>
      validationFailed([
        { field: 'prices[0].vnd', rejectedValue: 800000 },
        { field: 'translations.ja.included[0]', rejectedValue: 'x' },
        { field: 'version', rejectedValue: null },
      ]),
    );
    const result = await renderNew();
    await fillGeneral(result);

    await save(result);

    expect(await summaryLines()).toEqual([
      'Price of the 4-seat car: Enter a price from 1,000 to 100,000,000 ₫.',
      'Japanese, Included in the price: Each line has at most 200 characters.',
      'Some data is not valid. Reload the page, then try again.',
    ]);
    expect(screen.getByRole('tab', { name: '日本語, Draft, has errors' })).toBeInTheDocument();
  });

  it('clears an error once its field is right', async () => {
    const result = await renderNew();
    await fillGeneral(result);
    fill(FIELD.distance, '');
    await save(result);
    await summaryLines();

    fill(FIELD.distance, '30');

    expect(field(FIELD.distance)).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByText(/nothing saved\.$/)).not.toBeInTheDocument();
  });

  it('names the fields and their errors in Vietnamese', async () => {
    await testI18n.changeLanguage('vi');
    const result = await (async () => {
      const rendered = renderForm('new');
      await screen.findByRole('button', { name: 'Lưu' });
      return rendered;
    })();
    fill('Giá xe 4 chỗ, đồng', '999');

    await result.user.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(await summaryLines()).toEqual([
      'Điểm đi: Chọn điểm đi.',
      'Điểm đến: Chọn điểm đến.',
      'Quãng đường: Nhập quãng đường bằng km.',
      'Thời gian: Nhập thời gian bằng phút.',
      'Giá xe 4 chỗ: Nhập giá từ 1.000 đến 100.000.000 ₫.',
    ]);
    expect(screen.getByText('Có 5 lỗi, chưa lưu.')).toBeInTheDocument();
  });
});

describe('the SEO fields of a language', { timeout: FORM_TIMEOUT_MS }, () => {
  it('counts the title against 42 characters in English, and says "Too long" past it without stopping the save', async () => {
    const bodies = captureCreate();
    const result = await renderNew();
    await fillGeneral(result);
    await publish(result, 'hue-to-hoi-an-long-title');
    const title = 'Hue to Hoi An Private Car with Driver and Stops';

    fill(FIELD.seoTitle, title, panel());

    const counter = within(panel()).getByText(`${String(title.length)}/42 · Too long`);
    expect(counter).toHaveClass('field__counter', 'field__counter--over');
    expect(field(FIELD.seoTitle, panel())).toHaveAccessibleDescription(
      `${String(title.length)}/42 · Too long`,
    );
    expect(
      within(panel()).getByText('Title (shown on Google): too long, best at most 42 characters.'),
    ).toHaveAttribute('role', 'status');
    await save(result);
    await screen.findByText(SAVED_AT, {}, AFTER_SAVE_WAIT);
    expect(bodies[0]?.translations.en.seoTitle).toBe(title);
  });

  it('counts about half in Korean: 20 for the title, 80 for the meta description', async () => {
    const { user } = await renderNew();
    await user.click(tab('ko'));

    expect(within(panel()).getByText('0/20')).toBeInTheDocument();
    expect(within(panel()).getByText('0/80')).toBeInTheDocument();
  });

  it('puts "/<language>/routes/" before the slug of each tab', async () => {
    const { user } = await renderNew();

    expect(within(panel()).getByText('/en/routes/')).toBeInTheDocument();
    await user.click(tab('ja'));
    expect(within(panel()).getByText('/ja/routes/')).toBeInTheDocument();
  });
});

describe('the stops of a route', { timeout: FORM_TIMEOUT_MS }, () => {
  it('says there is no stop yet, then adds an empty row with the focus on it', async () => {
    const { user } = await renderNew();
    expect(screen.getByText('No stops yet')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add stop' }));

    const stop = screen.getByRole('combobox', { name: 'Stop 1' });
    expect(stop).toHaveFocus();
    expect(stop).toHaveValue('');
  });

  it('AC41 asks a row with no place to have one, or to be removed', async () => {
    const result = await renderNew();
    await fillGeneral(result);
    await result.user.click(screen.getByRole('button', { name: 'Add stop' }));

    await save(result);

    expect(await summaryLines()).toEqual(['Stop 1: Choose a place, or remove this stop.']);
  });

  it('moves a stop up and down, names its buttons after its place, and sends the stops in their order', async () => {
    const bodies = captureCreate();
    const result = await renderNew();
    const { user } = result;
    await fillGeneral(result);
    await user.click(screen.getByRole('button', { name: 'Add stop' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Stop 1' }), HAI_VAN_ID);
    await user.click(screen.getByRole('button', { name: 'Add stop' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Stop 2' }), HOI_AN_ID);

    expect(screen.getByRole('button', { name: 'Move Hai Van Pass up' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    const down = screen.getByRole('button', { name: 'Move Hai Van Pass down' });
    await user.click(down);
    expect(down).toHaveFocus();
    expect(screen.getByRole('combobox', { name: 'Stop 1' })).toHaveValue(HOI_AN_ID);
    expect(screen.getByRole('button', { name: 'Move Hai Van Pass down' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );

    await save(result);

    await screen.findByText(SAVED_AT, {}, AFTER_SAVE_WAIT);
    expect(bodies[0]?.stopPlaceIds).toEqual([HOI_AN_ID, HAI_VAN_ID]);
  });

  it('moves the last stop up with Up, the focus staying on it', async () => {
    const { user } = await renderNew();
    await user.click(screen.getByRole('button', { name: 'Add stop' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Stop 1' }), HOI_AN_ID);
    await user.click(screen.getByRole('button', { name: 'Add stop' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Stop 2' }), HAI_VAN_ID);

    const up = screen.getByRole('button', { name: 'Move Hai Van Pass up' });
    await user.click(up);

    expect(up).toHaveFocus();
    expect(up).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('combobox', { name: 'Stop 1' })).toHaveValue(HAI_VAN_ID);
    expect(screen.getByRole('combobox', { name: 'Stop 2' })).toHaveValue(HOI_AN_ID);
  });

  it('removes a row at once and puts the focus on the row now in its place, or on "Add stop"', async () => {
    const { user } = await renderNew();
    await user.click(screen.getByRole('button', { name: 'Add stop' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Stop 1' }), HAI_VAN_ID);
    await user.click(screen.getByRole('button', { name: 'Add stop' }));

    await user.click(screen.getByRole('button', { name: 'Remove Hai Van Pass' }));
    expect(screen.getByRole('combobox', { name: 'Stop 1' })).toHaveFocus();
    expect(screen.getByRole('combobox', { name: 'Stop 1' })).toHaveValue('');
    await user.click(screen.getByRole('button', { name: 'Remove Stop 1' }));

    expect(screen.getByRole('button', { name: 'Add stop' })).toHaveFocus();
    expect(screen.getByText('No stops yet')).toBeInTheDocument();
  });
});

describe('the form of a saved route', { timeout: FORM_TIMEOUT_MS }, () => {
  it('opens the route as saved: its places, numbers, prices, switch, stop and translations', async () => {
    await renderAirportRoute();

    expect(screen.getByRole('combobox', { name: 'Origin' })).toHaveValue(DA_NANG_AIRPORT_ID);
    expect(screen.getByRole('combobox', { name: 'Destination' })).toHaveValue(HOI_AN_ID);
    expect(field(FIELD.distance)).toHaveValue('30');
    expect(field(FIELD.seat4)).toHaveValue('800,000');
    expect(field(FIELD.seat7)).toHaveValue('1,000,000');
    expect(visibleSwitch()).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('combobox', { name: 'Stop 1' })).toHaveValue(HAI_VAN_ID);
    expect(tab('en')).toHaveAccessibleName('English, Published');
    expect(field(FIELD.included, panel())).toHaveValue('Fuel and driver\nTolls');
    expect(tab('vi')).toHaveAccessibleName('Tiếng Việt, Draft');
  });

  it('AC42 saves a new 7-seat price with the version it read, and the 6 translations as they were', async () => {
    const bodies = captureUpdate();
    const result = await renderAirportRoute();

    fill(FIELD.seat7, '1.100.000');
    await save(result);

    await screen.findByText(SAVED_AT);
    expect(bodies).toHaveLength(1);
    expect(bodies[0]?.version).toBe(AIRPORT_ROUTE.version);
    expect(bodies[0]?.prices).toEqual([
      { vehicleType: 'seat-4', vnd: 800000 },
      { vehicleType: 'seat-7', vnd: 1100000 },
    ]);
    const { publishedAt, ...english } = AIRPORT_ROUTE.translations.en;
    expect(publishedAt).not.toBeNull();
    expect(bodies[0]?.translations.en).toEqual(english);
    expect(bodies[0]?.translations.vi).toMatchObject({ name: 'Sân bay Đà Nẵng đi Hội An' });
    expect(field(FIELD.seat7)).toHaveValue('1,100,000');

    // The next save sends the version the api gave this one.
    await save(result);
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1]?.version).toBe(AIRPORT_ROUTE.version + 1);
  });

  it('AC43 hides a visible route, and turns one language back to Draft, keeping its text', async () => {
    const bodies = captureUpdate();
    const result = await renderAirportRoute();

    await result.user.click(visibleSwitch());
    await result.user.click(within(panel()).getByRole('button', { name: 'Draft' }));
    await save(result);

    await screen.findByText(SAVED_AT);
    expect(bodies[0]?.isVisible).toBe(false);
    expect(bodies[0]?.translations.en).toMatchObject({
      status: 'DRAFT',
      slug: 'da-nang-airport-to-hoi-an',
    });
    expect(tab('en')).toHaveAccessibleName('English, Draft');
  });

  it('says the old URL moves to the new one once the slug of a published language changes', async () => {
    const { user } = await renderAirportRoute();
    const note = 'Change the slug and the old URL moves to the new one by itself.';
    expect(screen.queryByText(note)).not.toBeInTheDocument();

    fill(FIELD.slug, 'da-nang-airport-to-hoi-an-private-transfer', panel());
    expect(within(panel()).getByText(note)).toBeInTheDocument();

    await user.click(tab('vi'));
    fill(FIELD.slug, 'san-bay-da-nang-di-hoi-an', panel());
    // Never published in Vietnamese: no URL to move.
    expect(within(panel()).queryByText(note)).not.toBeInTheDocument();
  });

  it('NFR10 says the route was saved elsewhere on a 409, and reloads it as saved now', async () => {
    answerUpdate(() =>
      HttpResponse.json({ status: 409, code: 'OPTIMISTIC_LOCK_CONFLICT' }, { status: 409 }),
    );
    const result = await renderAirportRoute();
    fill(FIELD.seat7, '1.100.000');
    await save(result);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This route was saved somewhere else after you opened the form, so nothing was saved. Reload it to see the new version, then edit it again.',
    );
    server.use(
      http.get(`*/v1/admin/routes/${AIRPORT_ROUTE_ID}`, () =>
        HttpResponse.json({
          ...AIRPORT_ROUTE,
          prices: [{ vehicleType: 'seat-4', vnd: 900000 }],
          version: 8,
        }),
      ),
    );
    const bodies = captureUpdate();
    await result.user.click(screen.getByRole('button', { name: 'Reload the route' }));

    await waitFor(() => expect(field(FIELD.seat4)).toHaveValue('900,000'));
    expect(field(FIELD.seat7)).toHaveValue('');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await save(result);
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]?.version).toBe(8);
  });

  it('AC44 says the account may not edit routes when the api answers 403', async () => {
    answerUpdate(() => HttpResponse.json({ code: 'ACCESS_DENIED' }, { status: 403 }));
    const result = await renderAirportRoute();

    await save(result);

    expect(await screen.findByRole('alert')).toHaveTextContent('This account may not edit routes.');
  });

  it('asks to press Save again when the save fails for another reason, the text kept', async () => {
    answerUpdate(() => HttpResponse.error());
    const result = await renderAirportRoute();
    fill(FIELD.seat7, '1.100.000');

    await save(result);

    expect(await screen.findByRole('alert', {}, { timeout: 5000 })).toHaveTextContent(
      'The route was not saved. Check the network, then press Save again.',
    );
    expect(field(FIELD.seat7)).toHaveValue('1.100.000');
  });

  it('holds Save while it saves, and says so', async () => {
    answerUpdate(async ({ request }) => {
      await delay(100);
      const body = (await request.json()) as UpdateRouteInput;
      return HttpResponse.json(savedRoute(AIRPORT_ROUTE_ID, body, body.version + 1));
    });
    const result = await renderAirportRoute();

    await save(result);

    expect(screen.getByRole('button', { name: 'Saving…' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await screen.findByText(SAVED_AT);
  });

  it('signs in again when the api answers 401 to the save', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    answerUpdate(() => HttpResponse.json({ code: 'UNAUTHENTICATED' }, { status: 401 }));
    const result = await renderAirportRoute();

    await save(result);

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
  });
});

describe('the cover of a route', { timeout: FORM_TIMEOUT_MS }, () => {
  const UNREADABLE =
    'The image cannot be read; the file may be damaged. Open the image, save it again as a JPEG, then upload it.';

  function chooseImage(
    file = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'pass.jpg', { type: 'image/jpeg' }),
  ) {
    fireEvent.change(screen.getByTestId<HTMLInputElement>('image-upload-input'), {
      target: { files: [file] },
    });
  }

  function answerUpload(resolver: Parameters<typeof http.post>[1]) {
    server.use(http.post('*/v1/admin/images', resolver));
  }

  it('has the field "Image" in the card "Cover image", with what it is for', async () => {
    await renderNew();

    const card = screen.getByRole('region', { name: 'Cover image' });
    const group = within(card).getByRole('group', { name: 'Image' });
    expect(group).toHaveAccessibleDescription(
      'Shown on the route card and at the top of the route page. Optional, even for a visible route.',
    );
    expect(
      within(group).getByText('No image: the web shows a colour band instead'),
    ).toBeInTheDocument();
  });

  it('AC40 saves a new route with the cover just uploaded', async () => {
    const bodies = captureCreate();
    const result = await renderNew();
    chooseImage();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Change image' })).toBeInTheDocument(),
    );
    await fillGeneral(result);

    await save(result);

    await screen.findByText(SAVED_AT, {}, AFTER_SAVE_WAIT);
    expect(bodies[0]?.coverImageId).toBe(UPLOADED_IMAGE.id);
  });

  it('AC41 saves nothing while the cover is refused, and says so in the summary', async () => {
    const bodies = captureCreate();
    answerUpload(() => HttpResponse.json({ code: 'IMAGE_UNREADABLE' }, { status: 400 }));
    const result = await renderNew();
    await fillGeneral(result);
    chooseImage();
    await screen.findByText(UNREADABLE);

    await save(result);

    expect(await summaryLines()).toEqual([`Cover image: ${UNREADABLE}`]);
    await result.user.click(within(summary()).getByRole('link'));
    expect(screen.getByRole('button', { name: 'Choose image' })).toHaveFocus();
    expect(bodies).toHaveLength(0);
  });

  it('puts the error of the cover after the general card and before the stops in the summary', async () => {
    answerUpload(() => HttpResponse.json({ code: 'IMAGE_UNREADABLE' }, { status: 400 }));
    const result = await renderNew();
    await fillGeneral(result);
    fill(FIELD.distance, '');
    await result.user.click(screen.getByRole('button', { name: 'Add stop' }));
    chooseImage();
    await screen.findByText(UNREADABLE);

    await save(result);

    expect(await summaryLines()).toEqual([
      'Distance: Enter the distance in km.',
      `Cover image: ${UNREADABLE}`,
      'Stop 1: Choose a place, or remove this stop.',
    ]);
  });

  it('asks to choose the cover again when the api no longer has it (400 on coverImageId)', async () => {
    answerCreate(() =>
      validationFailed([{ field: 'coverImageId', rejectedValue: UPLOADED_IMAGE.id }]),
    );
    const result = await renderNew();
    chooseImage();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Change image' })).toBeInTheDocument(),
    );
    await fillGeneral(result);

    await save(result);

    const words = 'The chosen image can no longer be used. Choose it again.';
    expect(await summaryLines()).toEqual([`Cover image: ${words}`]);
    expect(screen.getByText(words)).toHaveClass('field__error');
  });

  it('shows the cover a route has, and sends it again unless it is removed', async () => {
    server.use(
      http.get(`*/v1/admin/routes/${AIRPORT_ROUTE_ID}`, () =>
        HttpResponse.json({ ...AIRPORT_ROUTE, coverImage: { ...UPLOADED_IMAGE, id: 'cover-1' } }),
      ),
    );
    const bodies = captureUpdate();
    const result = await renderAirportRoute();
    expect(screen.getByRole('img', { name: 'Preview of the image' })).toHaveAttribute(
      'src',
      `http://localhost:3000/v1/media/${UPLOADED_IMAGE.key}.jpg`,
    );

    await save(result);
    await waitFor(() => expect(bodies).toHaveLength(1));
    await result.user.click(screen.getByRole('button', { name: 'Remove image' }));
    await save(result);
    await waitFor(() => expect(bodies).toHaveLength(2));

    expect(bodies.map((body) => body.coverImageId)).toEqual(['cover-1', null]);
  });
});

describe('the page of a route that does not load', () => {
  it('shows the loading state while the route loads', async () => {
    server.use(
      http.get(`*/v1/admin/routes/${AIRPORT_ROUTE_ID}`, async () => {
        await delay('infinite');
        return HttpResponse.json(AIRPORT_ROUTE);
      }),
    );
    renderForm(AIRPORT_ROUTE_ID);

    expect(await screen.findByLabelText('Loading the route')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('heading', { level: 1, name: 'Edit route' })).toBeInTheDocument();
  });

  it('says the route does not exist on 404', async () => {
    server.use(
      http.get(`*/v1/admin/routes/${AIRPORT_ROUTE_ID}`, () =>
        HttpResponse.json({ code: 'RESOURCE_NOT_FOUND' }, { status: 404 }),
      ),
    );
    renderForm(AIRPORT_ROUTE_ID);

    expect(await screen.findByRole('alert')).toHaveTextContent('There is no such route.');
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  });

  it('says the route did not load, and loads it again on "Try again"', async () => {
    let calls = 0;
    server.use(
      http.get(`*/v1/admin/routes/${AIRPORT_ROUTE_ID}`, () => {
        calls += 1;
        // A 400, which the api client does not retry, so the page shows its message at once.
        return calls === 1
          ? HttpResponse.json({ code: 'BAD_REQUEST' }, { status: 400 })
          : HttpResponse.json(AIRPORT_ROUTE);
      }),
    );
    const { user } = renderForm(AIRPORT_ROUTE_ID);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The route did not load. Check the network, then try again.',
    );
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Edit route: Da Nang Airport → Hoi An',
      }),
    ).toBeInTheDocument();
  });

  it('says the places did not load, as no place can be chosen without them', async () => {
    let calls = 0;
    server.use(
      http.get('*/v1/admin/places', () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json({ code: 'BAD_REQUEST' }, { status: 400 })
          : HttpResponse.json({ places: [] });
      }),
    );
    const { user } = renderForm('new');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The places did not load, so the origin, the destination and the stops cannot be chosen.',
    );
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('button', { name: 'Save' })).toBeInTheDocument();
  });

  it('opens the No access page when the api answers 403 to the route', async () => {
    server.use(
      http.get(`*/v1/admin/routes/${AIRPORT_ROUTE_ID}`, () =>
        HttpResponse.json({ code: 'ACCESS_DENIED' }, { status: 403 }),
      ),
    );
    renderForm(AIRPORT_ROUTE_ID);

    expect(await screen.findByText('No access page')).toBeInTheDocument();
  });

  it('signs in again when the api answers 401 to the route', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    server.use(
      http.get(`*/v1/admin/routes/${AIRPORT_ROUTE_ID}`, () =>
        HttpResponse.json({ code: 'UNAUTHENTICATED' }, { status: 401 }),
      ),
    );
    renderForm(AIRPORT_ROUTE_ID);

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
  });
});
