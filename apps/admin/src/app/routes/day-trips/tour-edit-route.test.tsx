import { delay, http, HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TourEditRoute } from './tour-edit-route';
import { CONTENT_LOCALES } from '@/config/content-locales';
import { type TourInput, type UpdateTourInput } from '@/features/tours/api/tours';
import { configureApiAuth, resetApiAuth } from '@/lib/api/auth-bridge';
import {
  CITY_TOUR,
  CITY_TOUR_ID,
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

// The page of a tour and its form (ADM-TRIP02.2–.25; AC9, AC15 and AC16 as the admin sees them), in English (the test
// i18n) unless a test says otherwise. The places come from ADMIN_PLACES: Hoi An, Da Nang Airport and Hai Van Pass. What
// the form shares with that of a route is tested in full there. The layout at each width, and the web once saved, are
// the E2E's: jsdom does not paint.

/** A test that fills the form takes a few seconds when the whole suite runs at once. */
const FORM_TIMEOUT_MS = 15_000;
/** After Save of a new tour, its own page opens and loads it again: longer than the 1 s of findBy* on a busy runner. */
const AFTER_SAVE_WAIT = { timeout: 5_000 };
const NEW_ID = '0193c1f4-7b9a-7a3c-8d2e-aa1c98dead99';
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
  duration: 'Duration, min',
  seat4: 'Price of the 4-seat car, dong',
  seat7: 'Price of the 7-seat car, dong',
  slug: 'Slug',
  name: 'Day trip name (the H1 of the page)',
  seoTitle: 'Title (shown on Google)',
  seoDescription: 'Meta description',
  included: 'Included in the price',
} as const;

function LocationProbe() {
  const { pathname } = useLocation();
  return <p data-testid="location">{pathname}</p>;
}

function renderForm(tourId: string) {
  return renderWithProviders(
    <>
      <Routes>
        <Route path="/day-trips/:tourId" element={<TourEditRoute />} />
        <Route path="/day-trips" element={<p>Day trips page</p>} />
        <Route path="/access-denied" element={<p>No access page</p>} />
      </Routes>
      <LocationProbe />
    </>,
    { route: `/day-trips/${tourId}` },
  );
}

async function renderNew() {
  const result = renderForm('new');
  await screen.findByRole('heading', { level: 1, name: 'Add day trip' });
  await screen.findByRole('button', { name: 'Save' });
  return result;
}

async function renderCityTour() {
  const result = renderForm(CITY_TOUR_ID);
  await screen.findByRole('heading', { level: 1, name: 'Edit day trip: Hue City Tour – 3 Sites' });
  await screen.findByRole('button', { name: 'Save' });
  return result;
}

function tab(locale: Locale) {
  return screen.getByRole('tab', { name: new RegExp(`^${TAB_NAMES[locale]}`) });
}

function panel() {
  return screen.getByRole('tabpanel');
}

function general() {
  return screen.getByRole('region', { name: 'General' });
}

/**
 * A text field of the card or the panel it is in. A query of the whole page also works out the names of the fields of
 * the five hidden languages, which takes jsdom about half a second each time (PCAR-138).
 */
function field(name: string, scope: HTMLElement) {
  return within(scope).getByRole('textbox', { name });
}

/** Sets a text field at once: typing every character of a form this long takes seconds. */
function fill(name: string, text: string, scope: HTMLElement) {
  fireEvent.change(field(name, scope), { target: { value: text } });
}

/**
 * Sets several text fields of one card or panel. It finds them all before it changes the first: each change makes jsdom
 * work out the labels of the page again for the next query by name (PCAR-138).
 */
function fillAll(scope: HTMLElement, texts: readonly (readonly [name: string, text: string])[]) {
  const found = texts.map(([name, text]) => ({ element: field(name, scope), text }));
  found.forEach(({ element, text }) => fireEvent.change(element, { target: { value: text } }));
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

function itinerary() {
  return screen.getByRole('list', { name: 'Itinerary' });
}

/** What each line of the itinerary shows, by its time and its place or its text. */
function lines(): string[] {
  return (Array.from(itinerary().children) as HTMLElement[]).map((line) => {
    const time = within(line).getByRole<HTMLInputElement>('textbox').value;
    const place = within(line).queryByRole<HTMLSelectElement>('combobox');
    const content = place
      ? place.selectedOptions[0]?.textContent
      : within(line).queryByText(/^“.*”$/)?.textContent;
    return `${time} ${content ?? ''}`.trim();
  });
}

function addLine({ user }: RenderResultWithStore) {
  const card = screen.getByRole('region', { name: 'Itinerary' });
  return user.click(within(card).getByRole('button', { name: 'Add line' }));
}

/** From Hoi An, 8 hours, 700,000 dong for 4 seats. */
async function fillGeneral({ user }: RenderResultWithStore) {
  await user.selectOptions(screen.getByRole('combobox', { name: 'Departure city' }), HOI_AN_ID);
  fillAll(general(), [
    [FIELD.duration, '480'],
    [FIELD.seat4, '700000'],
  ]);
}

/** Publishes the language of the tab in view with every field its SEO needs. */
async function publish({ user }: RenderResultWithStore, slug: string) {
  await user.click(within(panel()).getByRole('button', { name: 'Published' }));
  fillAll(panel(), [
    [FIELD.slug, slug],
    [FIELD.name, 'Marble Mountains Half Day'],
    [FIELD.seoTitle, 'Marble Mountains Half Day Tour'],
    [FIELD.seoDescription, 'Marble Mountains by private car in half a day.'],
  ]);
}

/** Answers POST with the tour it was sent, saved as NEW_ID, and GET of NEW_ID with the last tour saved. */
function captureCreate() {
  const bodies: TourInput[] = [];
  server.use(
    http.post('*/v1/admin/tours', async ({ request }) => {
      const body = (await request.json()) as TourInput;
      bodies.push(body);
      return HttpResponse.json(savedRoute(NEW_ID, body), { status: 201 });
    }),
    http.get(`*/v1/admin/tours/${NEW_ID}`, () => {
      const body = bodies.at(-1);
      return body
        ? HttpResponse.json(savedRoute(NEW_ID, body))
        : HttpResponse.json({ code: 'RESOURCE_NOT_FOUND' }, { status: 404 });
    }),
  );
  return bodies;
}

/** Answers PUT with the tour it was sent, its version raised by `step`: one save may raise it by more than 1. */
function captureUpdate(step = 1) {
  const bodies: UpdateTourInput[] = [];
  server.use(
    http.put('*/v1/admin/tours/:tourId', async ({ request }) => {
      const body = (await request.json()) as UpdateTourInput;
      bodies.push(body);
      return HttpResponse.json(savedRoute(CITY_TOUR_ID, body, body.version + step));
    }),
  );
  return bodies;
}

function answerUpdate(resolver: Parameters<typeof http.put>[1]) {
  server.use(http.put('*/v1/admin/tours/:tourId', resolver));
}

function answerCreate(resolver: Parameters<typeof http.post>[1]) {
  server.use(http.post('*/v1/admin/tours', resolver));
}

function answerTour(resolver: Parameters<typeof http.get>[1]) {
  server.use(http.get(`*/v1/admin/tours/${CITY_TOUR_ID}`, resolver));
}

/** The errors of a 400, by field, each with the value the api refused. */
function validationFailed(refused: Record<string, unknown>) {
  return HttpResponse.json(
    {
      code: 'VALIDATION_FAILED',
      status: 400,
      errors: Object.entries(refused).map(([name, rejectedValue]) => ({
        field: name,
        message: 'invalid',
        rejectedValue,
      })),
    },
    { status: 400 },
  );
}

afterEach(() => {
  resetApiAuth();
});

describe('the form of a new tour', { timeout: FORM_TIMEOUT_MS }, () => {
  it('has the way back to Day trips, the title and its description, and the four cards', async () => {
    await renderNew();

    expect(screen.getByRole('link', { name: 'Day trips' })).toHaveAttribute('href', '/day-trips');
    expect(
      screen.getByText(
        /^The departure city, the duration, the prices, the image and the itinerary/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(['General', 'Cover image', 'Itinerary', 'Content by language']);
    expect(screen.getAllByRole('tab').map((element) => element.textContent)).toEqual([
      'EN',
      'VI',
      'KO',
      'ZH',
      'JA',
      'FR',
    ]);
  });

  it('AC15 starts hidden, every language a Draft, with no line in the itinerary', async () => {
    await renderNew();

    expect(visibleSwitch()).toHaveAttribute('aria-checked', 'false');
    expect(visibleSwitch()).toHaveAccessibleDescription(
      'A hidden day trip is not on the web in any language. The admin does not delete day trips: to take one down, hide it.',
    );
    expect(tab('en')).toHaveAccessibleName('English, Draft');
    expect(within(panel()).getByText('/en/day-trips/')).toBeInTheDocument();
    expect(screen.getByText('No lines yet')).toBeInTheDocument();
    expect(
      within(panel()).getByText('The itinerary has no free text line yet.'),
    ).toBeInTheDocument();
  });

  it('AC15 saves a new hidden tour, Published in English, then opens its own page', async () => {
    const bodies = captureCreate();
    const result = await renderNew();
    await fillGeneral(result);
    await publish(result, 'marble-mountains-half-day');

    await save(result);

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'Edit day trip: Marble Mountains Half Day' },
        AFTER_SAVE_WAIT,
      ),
    ).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(`/day-trips/${NEW_ID}`);
    expect(screen.getByText(SAVED_AT)).toBeInTheDocument();
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toMatchObject({
      startPlaceId: HOI_AN_ID,
      durationMinutes: 480,
      prices: [{ vehicleType: 'seat-4', vnd: 700000 }],
      isVisible: false,
      coverImageId: null,
    });
    expect(Object.keys(bodies[0]?.translations ?? {})).toEqual([...CONTENT_LOCALES]);
    expect(bodies[0]?.translations.en).toMatchObject({
      status: 'PUBLISHED',
      slug: 'marble-mountains-half-day',
    });
    expect(visibleSwitch()).toHaveAttribute('aria-checked', 'false');
    expect(tab('en')).toHaveAccessibleName('English, Published');
  });

  it('AC15 saves a new hidden tour with a place line and a free text line, in their order', async () => {
    const bodies = captureCreate();
    const result = await renderNew();
    const { user } = result;
    await fillGeneral(result);
    await addLine(result);
    fill('Time, line 1', '08:30', itinerary());
    await user.selectOptions(screen.getByRole('combobox', { name: 'Place, line 1' }), HAI_VAN_ID);
    await addLine(result);
    await user.click(
      within(screen.getByRole('group', { name: 'Kind of line, line 2' })).getByRole('button', {
        name: 'Free text',
      }),
    );
    fill('Line 2', '  Lunch ', panel());

    await save(result);

    await screen.findByText(SAVED_AT, {}, AFTER_SAVE_WAIT);
    expect(bodies).toHaveLength(1);
    expect(bodies[0]?.isVisible).toBe(false);
    expect(bodies[0]?.itinerary).toEqual([
      { kind: 'PLACE', time: '08:30', placeId: HAI_VAN_ID },
      { kind: 'TEXT', time: null, texts: { en: 'Lunch' } },
    ]);
  });

  it('AC16 saves nothing without the departure city and the duration, and focuses the summary', async () => {
    const bodies = captureCreate();
    const result = await renderNew();

    await save(result);

    expect(await summaryLines()).toEqual([
      'Departure city: Choose the departure city.',
      'Duration: Enter a duration from 1 to 1,440 minutes.',
    ]);
    expect(summary()).toHaveFocus();
    expect(screen.getByRole('combobox', { name: 'Departure city' })).toHaveAccessibleDescription(
      'Choose the departure city.',
    );
    expect(bodies).toHaveLength(0);
  });

  it('AC16 refuses a duration and prices out of their bounds, each under its own field', async () => {
    const result = await renderNew();
    await fillGeneral(result);
    fill(FIELD.duration, '1441', general());
    fill(FIELD.seat4, 'a lot', general());
    fill(FIELD.seat7, '999', general());

    await save(result);

    expect(await summaryLines()).toEqual([
      'Duration: Enter a duration from 1 to 1,440 minutes.',
      'Price of the 4-seat car: The price must be a number.',
      'Price of the 7-seat car: Enter a price from 1,000 to 100,000,000 ₫.',
    ]);
    expect(field(FIELD.seat7, general())).toHaveAttribute('aria-invalid', 'true');
  });

  it('AC16 asks a visible tour for at least one price, under the switch', async () => {
    const result = await renderNew();
    await fillGeneral(result);
    fill(FIELD.seat4, '', general());
    await result.user.click(visibleSwitch());

    await save(result);

    expect(await summaryLines()).toEqual([
      'Visible on the web: A visible day trip needs at least one price.',
    ]);
    expect(screen.getByText('A visible day trip needs at least one price.')).toHaveClass(
      'field__error',
    );
  });

  it('AC16 asks a Published language for its slug, name, title and meta description, and opens its tab', async () => {
    const result = await renderNew();
    await fillGeneral(result);
    await result.user.click(tab('vi'));
    await result.user.click(within(panel()).getByRole('button', { name: 'Published' }));
    await result.user.click(tab('en'));

    await save(result);

    expect(await summaryLines()).toEqual([
      'Vietnamese, Slug: Enter the slug.',
      'Vietnamese, Day trip name (the H1 of the page): Enter the day trip name.',
      'Vietnamese, Title (shown on Google): Enter the title.',
      'Vietnamese, Meta description: Enter the meta description.',
    ]);
    await result.user.click(within(summary()).getByRole('link', { name: /^Vietnamese, Slug/ }));
    expect(tab('vi')).toHaveAttribute('aria-selected', 'true');
    expect(field(FIELD.slug, panel())).toHaveFocus();
  });

  it('AC16 saves a visible tour with no cover, Published with no introduction and nothing included or not', async () => {
    const bodies = captureCreate();
    const result = await renderNew();
    await fillGeneral(result);
    await result.user.click(visibleSwitch());
    await publish(result, 'marble-mountains-bare');

    await save(result);

    await screen.findByText(SAVED_AT, {}, AFTER_SAVE_WAIT);
    expect(bodies[0]).toMatchObject({ isVisible: true, coverImageId: null, itinerary: [] });
    expect(bodies[0]?.translations.en).toMatchObject({ intro: null, included: [], excluded: [] });
  });

  it('AC16 says a slug another tour uses, 409 TOUR_SLUG_TAKEN, under the slug of its language', async () => {
    answerCreate(() =>
      HttpResponse.json(
        { status: 409, code: 'TOUR_SLUG_TAKEN', locale: 'en', slug: 'hue-city-tour-3-sites' },
        { status: 409 },
      ),
    );
    const result = await renderNew();
    await fillGeneral(result);
    await publish(result, 'hue-city-tour-3-sites');

    await save(result);

    expect(await summaryLines()).toEqual([
      'English, Slug: Another day trip already uses this slug.',
    ]);
    expect(field(FIELD.slug, panel())).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByTestId('location')).toHaveTextContent('/day-trips/new');
    expect(screen.queryByText(SAVED_AT)).not.toBeInTheDocument();
  });

  it('AC16 shows the errors of a 400 of the api under their fields, in the words of the admin', async () => {
    answerCreate(() =>
      validationFailed({
        startPlaceId: HOI_AN_ID,
        'prices[0].vnd': 700000,
        'itinerary[0].placeId': HAI_VAN_ID,
        'translations.ja.included[0]': 'x',
        version: null,
      }),
    );
    const result = await renderNew();
    await fillGeneral(result);
    await addLine(result);
    await result.user.selectOptions(
      screen.getByRole('combobox', { name: 'Place, line 1' }),
      HAI_VAN_ID,
    );

    await save(result);

    expect(await summaryLines()).toEqual([
      'Departure city: This place no longer exists. Choose another place.',
      'Price of the 4-seat car: Enter a price from 1,000 to 100,000,000 ₫.',
      'Itinerary, line 1: This place no longer exists. Choose another place.',
      'Japanese, Included in the price: Each line has at most 200 characters.',
      'Some data is not valid. Reload the page, then try again.',
    ]);
    expect(screen.getByRole('combobox', { name: 'Place, line 1' })).toHaveAccessibleDescription(
      'This place no longer exists. Choose another place.',
    );
  });

  it('NFR9 names the bound of each text that is too long', async () => {
    const bodies = captureCreate();
    const result = await renderNew();
    await fillGeneral(result);
    await addLine(result);
    await result.user.click(screen.getByRole('button', { name: 'Free text' }));
    fill(FIELD.name, 'n'.repeat(121), panel());
    fill(FIELD.included, Array.from({ length: 31 }, () => 'Fuel').join('\n'), panel());
    fill('Line 1', 'l'.repeat(121), panel());

    await save(result);

    expect(await summaryLines()).toEqual([
      'English, Day trip name (the H1 of the page): At most 120 characters.',
      'English, Included in the price: At most 30 lines.',
      'English, Line 1: At most 120 characters.',
    ]);
    expect(bodies).toHaveLength(0);
  });

  it('asks to choose the cover again when the api no longer has it (400 on coverImageId)', async () => {
    answerCreate(() => validationFailed({ coverImageId: UPLOADED_IMAGE.id }));
    const result = await renderNew();
    fireEvent.change(screen.getByTestId<HTMLInputElement>('image-upload-input'), {
      target: {
        files: [new File([new Uint8Array([0xff, 0xd8, 0xff])], 'hue.jpg', { type: 'image/jpeg' })],
      },
    });
    await screen.findByRole('button', { name: 'Change image' });
    await fillGeneral(result);

    await save(result);

    expect(await summaryLines()).toEqual([
      'Cover image: The chosen image can no longer be used. Choose it again.',
    ]);
  });

  it('AC16 names the fields and their errors in Vietnamese', async () => {
    await testI18n.changeLanguage('vi');
    const { user } = renderForm('new');
    await user.click(await screen.findByRole('button', { name: 'Thêm dòng' }));
    await user.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(await summaryLines()).toEqual([
      'Xuất phát: Chọn thành phố xuất phát.',
      'Thời lượng: Nhập thời lượng từ 1 đến 1.440 phút.',
      'Lịch trình, dòng 1: Chọn địa điểm.',
    ]);
    expect(screen.getByText('Có 3 lỗi, chưa lưu.')).toBeInTheDocument();
  });
});

describe('the itinerary of a tour', { timeout: FORM_TIMEOUT_MS }, () => {
  it('adds a place line with the focus on its time', async () => {
    const result = await renderNew();

    await addLine(result);

    expect(field('Time, line 1', itinerary())).toHaveFocus();
    expect(field('Time, line 1', itinerary())).toHaveAttribute('inputmode', 'numeric');
    expect(screen.getByRole('combobox', { name: 'Place, line 1' })).toHaveValue('');
    expect(
      within(screen.getByRole('group', { name: 'Kind of line, line 1' })).getByRole('button', {
        name: 'Place',
      }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('writes a time typed without its colon as HH:MM once the field is left', async () => {
    const result = await renderNew();
    await addLine(result);

    await result.user.type(field('Time, line 1', itinerary()), '830');
    await result.user.tab();

    expect(field('Time, line 1', itinerary())).toHaveValue('08:30');
  });

  it('AC16 refuses a time that is not HH:MM, under the time of its line', async () => {
    const result = await renderCityTour();
    fill('Time, line 2', '25:00', itinerary());

    await save(result);

    expect(await summaryLines()).toEqual([
      'Itinerary, line 2: Enter a time as HH:MM, such as 08:30.',
    ]);
    expect(field('Time, line 2', itinerary())).toHaveAccessibleDescription(
      'Enter a time as HH:MM, such as 08:30.',
    );
    await result.user.click(within(summary()).getByRole('link'));
    expect(field('Time, line 2', itinerary())).toHaveFocus();
  });

  it('AC16 asks a place line for its place', async () => {
    const result = await renderCityTour();
    await result.user.selectOptions(screen.getByRole('combobox', { name: 'Place, line 2' }), '');

    await save(result);

    expect(await summaryLines()).toEqual(['Itinerary, line 2: Choose a place.']);
  });

  it('AC16 asks a free text line for its text in one language, on the line itself', async () => {
    const result = await renderNew();
    await fillGeneral(result);
    await addLine(result);
    await result.user.click(screen.getByRole('button', { name: 'Free text' }));

    await save(result);

    expect(await summaryLines()).toEqual([
      'Itinerary, line 1: Enter the text of this line in one language.',
    ]);
    const enter = screen.getByRole('button', { name: 'Enter text, line 1' });
    expect(enter).toHaveAccessibleDescription(
      'The text is entered in each language, in the last card. Enter the text of this line in one language.',
    );
    await result.user.click(within(summary()).getByRole('link'));
    expect(enter).toHaveFocus();
  });

  it('AC16 lets a Draft miss the text of a line, then asks for it once the language is Published', async () => {
    const bodies = captureUpdate();
    const result = await renderCityTour();
    // Vietnamese is a Draft with no text for line 3.
    await save(result);
    await waitFor(() => expect(bodies).toHaveLength(1));
    await screen.findByText(SAVED_AT);

    await result.user.click(tab('vi'));
    await publish(result, 'hue-city-tour-3-diem');
    await result.user.click(tab('en'));
    await save(result);

    expect(await summaryLines()).toEqual(['Vietnamese, Line 3: Enter the text of this line.']);
    expect(bodies).toHaveLength(1);
    await result.user.click(within(summary()).getByRole('link'));
    expect(tab('vi')).toHaveAttribute('aria-selected', 'true');
    expect(field('Line 3', panel())).toHaveFocus();
    expect(field('Line 3', panel())).toHaveAccessibleDescription('Enter the text of this line.');
  });

  it('goes from "Enter text" to the text of the line in the tab in view, and shows the text on the line', async () => {
    const result = await renderCityTour();
    await result.user.click(tab('ko'));

    await result.user.click(screen.getByRole('button', { name: 'Enter text, line 1' }));

    expect(field('Line 1 · 08:00', panel())).toHaveFocus();
    expect(panel()).toHaveAttribute('lang', 'ko');
    await result.user.click(tab('en'));
    fill('Line 1 · 08:00', 'Pick-up in Hoi An', panel());
    expect(lines()[0]).toBe('08:00 “Pick-up in Hoi An”');
  });

  it('keeps the place and the texts of a line when its kind changes and comes back', async () => {
    const bodies = captureUpdate();
    const result = await renderCityTour();
    const kind = within(screen.getByRole('group', { name: 'Kind of line, line 2' }));

    await result.user.click(kind.getByRole('button', { name: 'Free text' }));
    expect(screen.queryByRole('combobox', { name: 'Place, line 2' })).not.toBeInTheDocument();
    await result.user.click(kind.getByRole('button', { name: 'Place' }));

    expect(screen.getByRole('combobox', { name: 'Place, line 2' })).toHaveValue(HAI_VAN_ID);
    await save(result);
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]?.itinerary).toEqual(CITY_TOUR.itinerary);
  });

  it('moves a line, the focus staying on its button, says where it is, and sends the lines in their order', async () => {
    const bodies = captureUpdate();
    const result = await renderCityTour();
    expect(lines()).toEqual(['08:00 “Pick-up at your hotel”', '08:30 Hai Van Pass', '“Lunch”']);

    await result.user.click(
      screen.getByRole('button', { name: 'Move line 1, Pick-up at your hotel, down' }),
    );

    expect(lines()).toEqual(['08:30 Hai Van Pass', '08:00 “Pick-up at your hotel”', '“Lunch”']);
    expect(
      screen.getByRole('button', { name: 'Move line 2, Pick-up at your hotel, down' }),
    ).toHaveFocus();
    expect(screen.getByText('Pick-up at your hotel: line 2 of 3')).toHaveAttribute(
      'role',
      'status',
    );
    expect(screen.getByRole('button', { name: 'Move line 1, Hai Van Pass, up' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await save(result);
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]?.itinerary.map((item) => item.time)).toEqual(['08:30', '08:00', null]);
  });

  it('names a line with no content yet by its number', async () => {
    const result = await renderNew();
    await addLine(result);
    await addLine(result);

    await result.user.click(screen.getByRole('button', { name: 'Move line 2 up' }));

    expect(screen.getByText('Line 1 of 2')).toHaveAttribute('role', 'status');
    expect(screen.getByRole('button', { name: 'Remove line 1' })).toBeInTheDocument();
  });

  it('removes a line at once, with the focus on the line now in its place, then on "Add line"', async () => {
    const result = await renderCityTour();

    await result.user.click(screen.getByRole('button', { name: 'Remove line 3, Lunch' }));
    expect(field('Time, line 2', itinerary())).toHaveFocus();
    await result.user.click(screen.getByRole('button', { name: 'Remove line 2, Hai Van Pass' }));
    await result.user.click(
      screen.getByRole('button', { name: 'Remove line 1, Pick-up at your hotel' }),
    );

    expect(screen.getByRole('button', { name: 'Add line' })).toHaveFocus();
    expect(screen.getByText('No lines yet')).toBeInTheDocument();
  });

  it('holds "Add line" at 20 lines, and says why', async () => {
    answerTour(() =>
      HttpResponse.json({
        ...CITY_TOUR,
        itinerary: Array.from({ length: 20 }, () => CITY_TOUR.itinerary[1]),
      }),
    );
    const result = await renderCityTour();
    const add = screen.getByRole('button', { name: 'Add line' });

    expect(add).toHaveAttribute('aria-disabled', 'true');
    expect(add).toHaveAccessibleDescription('The itinerary has the most lines it can, 20');
    await result.user.click(add);

    expect(itinerary().children).toHaveLength(20);
  });

  it('AC16 says the itinerary has too many lines when the api refuses the list itself', async () => {
    answerUpdate(() => validationFailed({ itinerary: 21 }));
    const result = await renderCityTour();

    await save(result);

    expect(await summaryLines()).toEqual(['Itinerary: At most 20 lines.']);
    await result.user.click(within(summary()).getByRole('link'));
    expect(itinerary()).toHaveFocus();
  });
});

describe('the form of a saved tour', { timeout: FORM_TIMEOUT_MS }, () => {
  it('opens the tour as saved: its city, duration, prices, switch, itinerary and translations', async () => {
    await renderCityTour();

    expect(screen.getByRole('combobox', { name: 'Departure city' })).toHaveValue(HOI_AN_ID);
    expect(field(FIELD.duration, general())).toHaveValue('480');
    expect(field(FIELD.duration, general())).toHaveAccessibleDescription('The web shows ≈ 8 hours');
    expect(field(FIELD.seat4, general())).toHaveValue('700,000');
    expect(visibleSwitch()).toHaveAttribute('aria-checked', 'true');
    expect(lines()).toEqual(['08:00 “Pick-up at your hotel”', '08:30 Hai Van Pass', '“Lunch”']);
    expect(tab('en')).toHaveAccessibleName('English, Published');
    expect(field(FIELD.included, panel())).toHaveValue('Private car and driver\nFuel and tolls');
    expect(field('Line 3', panel())).toHaveValue('Lunch');
  });

  it('AC15 saves a new 7-seat price, then sends the version of the last answer with the next save', async () => {
    // One save of a tour may raise its version by more than 1.
    const bodies = captureUpdate(3);
    const result = await renderCityTour();

    await result.user.clear(field(FIELD.seat7, general()));
    await result.user.type(field(FIELD.seat7, general()), '900000');
    await result.user.tab();
    expect(field(FIELD.seat7, general())).toHaveValue('900,000');
    await save(result);

    await screen.findByText(SAVED_AT);
    expect(bodies[0]).toMatchObject({
      version: CITY_TOUR.version,
      prices: [
        { vehicleType: 'seat-4', vnd: 700000 },
        { vehicleType: 'seat-7', vnd: 900000 },
      ],
      itinerary: CITY_TOUR.itinerary,
    });
    await save(result);
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1]?.version).toBe(CITY_TOUR.version + 3);
  });

  it('AC9 says the old URL moves to the new one once the slug of a published language changes', async () => {
    await renderCityTour();
    const note = 'Change the slug and the old URL moves to the new one by itself.';
    expect(screen.queryByText(note)).not.toBeInTheDocument();

    fill(FIELD.slug, 'hue-city-tour', panel());

    expect(within(panel()).getByText(note)).toBeInTheDocument();
  });

  it('NFR9 says the tour was edited elsewhere on a 409, and reloads it as saved now', async () => {
    answerUpdate(() =>
      HttpResponse.json({ status: 409, code: 'OPTIMISTIC_LOCK_CONFLICT' }, { status: 409 }),
    );
    const result = await renderCityTour();
    await save(result);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This day trip was edited somewhere else. Reload the page, then edit it again.',
    );
    answerTour(() =>
      HttpResponse.json({
        ...CITY_TOUR,
        prices: [{ vehicleType: 'seat-4', vnd: 750000 }],
        version: 12,
      }),
    );
    const bodies = captureUpdate();

    await result.user.click(screen.getByRole('button', { name: 'Reload the day trip' }));

    await waitFor(() => expect(field(FIELD.seat4, general())).toHaveValue('750,000'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await save(result);
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]?.version).toBe(12);
  });

  it('AC18 says the account may not edit day trips when the api answers 403', async () => {
    answerUpdate(() => HttpResponse.json({ code: 'ACCESS_DENIED' }, { status: 403 }));
    const result = await renderCityTour();

    await save(result);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This account may not edit day trips.',
    );
  });

  it('AC18 signs in again when the api answers 401 to the save', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    answerUpdate(() => HttpResponse.json({ code: 'UNAUTHENTICATED' }, { status: 401 }));
    const result = await renderCityTour();

    await save(result);

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('asks to press Save again when the save fails for another reason, the text kept', async () => {
    answerUpdate(() => HttpResponse.error());
    const result = await renderCityTour();
    fill(FIELD.seat7, '900000', general());

    await save(result);

    expect(await screen.findByRole('alert', {}, { timeout: 5000 })).toHaveTextContent(
      'The day trip was not saved. Check the network, then press Save again.',
    );
    expect(field(FIELD.seat7, general())).toHaveValue('900000');
  });

  it('holds Save while it saves, and says so', async () => {
    answerUpdate(async ({ request }) => {
      await delay(100);
      const body = (await request.json()) as UpdateTourInput;
      return HttpResponse.json(savedRoute(CITY_TOUR_ID, body, body.version + 1));
    });
    const result = await renderCityTour();

    await save(result);

    expect(screen.getByRole('button', { name: 'Saving…' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await screen.findByText(SAVED_AT);
  });

  it('shows the cover the tour has, and sends it again unless it is removed', async () => {
    answerTour(() =>
      HttpResponse.json({ ...CITY_TOUR, coverImage: { ...UPLOADED_IMAGE, id: 'cover-1' } }),
    );
    const bodies = captureUpdate();
    const result = await renderCityTour();

    await save(result);
    await waitFor(() => expect(bodies).toHaveLength(1));
    await result.user.click(screen.getByRole('button', { name: 'Remove image' }));
    await save(result);
    await waitFor(() => expect(bodies).toHaveLength(2));

    expect(bodies.map((body) => body.coverImageId)).toEqual(['cover-1', null]);
  });
});

describe('the page of a tour that does not load', () => {
  it('shows the loading state while the tour loads', async () => {
    answerTour(async () => {
      await delay('infinite');
      return HttpResponse.json(CITY_TOUR);
    });
    renderForm(CITY_TOUR_ID);

    expect(await screen.findByLabelText('Loading the day trip')).toHaveAttribute(
      'aria-busy',
      'true',
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Edit day trip' })).toBeInTheDocument();
  });

  it('says the tour does not exist on 404', async () => {
    answerTour(() => HttpResponse.json({ code: 'RESOURCE_NOT_FOUND' }, { status: 404 }));
    renderForm(CITY_TOUR_ID);

    expect(await screen.findByRole('alert')).toHaveTextContent('There is no such day trip.');
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  });

  it('says the tour did not load, and loads it again on "Try again"', async () => {
    // A 400, which the api client does not retry, so the page shows its message at once.
    answerTour(() => HttpResponse.json({ code: 'BAD_REQUEST' }, { status: 400 }));
    const { user } = renderForm(CITY_TOUR_ID);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The day trip did not load. Check the network, then try again.',
    );
    answerTour(() => HttpResponse.json(CITY_TOUR));

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('button', { name: 'Save' })).toBeInTheDocument();
  });

  it('says the places did not load, as no place can be chosen without them', async () => {
    server.use(
      http.get(
        '*/v1/admin/places',
        () => HttpResponse.json({ code: 'BAD_REQUEST' }, { status: 400 }),
        { once: true },
      ),
    );
    const { user } = renderForm('new');

    expect(await screen.findByRole('alert')).toHaveTextContent(/^The places did not load/);
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('button', { name: 'Save' })).toBeInTheDocument();
  });

  it('names a tour with no name in any language', async () => {
    answerTour(() =>
      HttpResponse.json({
        ...CITY_TOUR,
        translations: {
          ...CITY_TOUR.translations,
          en: CITY_TOUR.translations.ko,
          vi: CITY_TOUR.translations.ko,
        },
      }),
    );
    renderForm(CITY_TOUR_ID);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Edit day trip: (No name yet)' }),
    ).toBeInTheDocument();
  });

  it('AC18 opens the No access page when the api answers 403 to the tour', async () => {
    answerTour(() => HttpResponse.json({ code: 'ACCESS_DENIED' }, { status: 403 }));
    renderForm(CITY_TOUR_ID);

    expect(await screen.findByText('No access page')).toBeInTheDocument();
  });

  it('AC18 signs in again when the api answers 401 to the tour', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    answerTour(() => HttpResponse.json({ code: 'UNAUTHENTICATED' }, { status: 401 }));
    renderForm(CITY_TOUR_ID);

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
  });
});
