import { delay, http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { type HourlyPackagesUpdate } from '@/features/hourly-packages/api/hourly-packages';
import { configureApiAuth, resetApiAuth } from '@/lib/api/auth-bridge';
import { HOURLY_PACKAGES, savedHourlyPackages } from '@/testing/api-fixtures';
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

import { HourlyPackagesRoute } from './hourly-packages-route';

// The Hourly car hire page and its form (ADM-TRIP03.3–.15; AC18 and AC19 as the admin sees them), in English (the test
// i18n) unless a test says otherwise. The packages are those of HOURLY_PACKAGES: 4 hours and 50 km, then 8 hours and
// 100 km. The layout at each width, and the web once saved, are the E2E's: jsdom does not paint.

/** A test that fills the form takes a few seconds when the whole suite runs at once. */
const FORM_TIMEOUT_MS = 15_000;
const PATH = '*/v1/admin/hourly-packages';
const SAVED_AT = /^Saved at \d{2}:\d{2} · the web updates in a few seconds$/;

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path="/hourly-car-hire" element={<HourlyPackagesRoute />} />
      <Route path="/access-denied" element={<p>No access page</p>} />
    </Routes>,
    { route: '/hourly-car-hire' },
  );
}

async function renderPackages() {
  const result = renderPage();
  await screen.findByRole('list', { name: 'Packages' });
  return result;
}

function answerGet(resolver: Parameters<typeof http.get>[1]) {
  server.use(http.get(PATH, resolver));
}

function answerPut(resolver: Parameters<typeof http.put>[1]) {
  server.use(http.put(PATH, resolver));
}

/** Answers PUT with the packages it was sent, and keeps each body. */
function captureSaves() {
  const bodies: HourlyPackagesUpdate[] = [];
  answerPut(async ({ request }) => {
    const body = (await request.json()) as HourlyPackagesUpdate;
    bodies.push(body);
    return HttpResponse.json(savedHourlyPackages(body));
  });
  return bodies;
}

function packages(): HTMLElement[] {
  return Array.from(screen.getByRole('list', { name: 'Packages' }).children) as HTMLElement[];
}

function field(name: string) {
  return screen.getByRole<HTMLInputElement>('textbox', { name });
}

/** Sets a text field at once: typing every character takes seconds. */
function fill(name: string, text: string) {
  fireEvent.change(field(name), { target: { value: text } });
}

/** The hours of each package, in order. */
function hours(): string[] {
  return packages().map((_one, index) => field(`Hours, package ${index + 1}`).value);
}

function button(name: string) {
  return screen.getByRole('button', { name });
}

function save({ user }: RenderResultWithStore) {
  return user.click(button('Save'));
}

/** The lines of the error summary, once it shows. */
async function summaryLines(): Promise<string[]> {
  const title = await screen.findByText(/(nothing saved|chưa lưu)\.$/);
  return within(title.closest<HTMLElement>('.alert-summary')!)
    .getAllByRole('listitem')
    .map((item) => item.textContent);
}

afterEach(() => {
  resetApiAuth();
});

describe('the Hourly car hire page', () => {
  it('has its title, its description and the card of the packages', async () => {
    await renderPackages();

    expect(screen.getByRole('heading', { level: 1, name: 'Hourly car hire' })).toBeInTheDocument();
    expect(screen.getByText(/^The packages and prices of the hourly car hire/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Packages' })).toBeInTheDocument();
    expect(screen.getByText(/^The order here is the order on the web/)).toBeInTheDocument();
  });

  it('AC19 shows each saved package with its hours, its km, its prices and its name on the web', async () => {
    await renderPackages();

    const [first, second] = packages();
    expect(packages()).toHaveLength(2);
    expect(within(first!).getByRole('heading', { level: 3 })).toHaveTextContent('Package 1');
    expect(within(first!).getByText('On the web: 4 hours · up to 50 km')).toBeInTheDocument();
    expect(field('Hours, package 1')).toHaveValue('4');
    expect(field('Km limit, package 1')).toHaveValue('50');
    const seat7 = within(first!).getByRole('group', { name: '7-seat car' });
    expect(
      within(seat7)
        .getAllByRole<HTMLInputElement>('textbox')
        .map((input) => input.value),
    ).toEqual(['1,000,000', '200,000', '10,000']);
    expect(
      within(second!)
        .getAllByRole<HTMLInputElement>('textbox')
        .map((input) => input.value),
    ).toEqual(['8', '100', '1,300,000', '', '', '', '', '']);
  });

  it('speaks the language of the admin', async () => {
    await testI18n.changeLanguage('vi');
    const result = renderPage();
    await screen.findByRole('list', { name: 'Các gói' });

    expect(screen.getByRole('heading', { level: 1, name: 'Thuê theo giờ' })).toBeInTheDocument();
    expect(screen.getByText('Web hiện: 4 giờ · tối đa 50 km')).toBeInTheDocument();
    expect(field('Giá trọn gói, Xe 4 chỗ, gói 1')).toHaveValue('800.000');
    expect(button('Chuyển gói 4 giờ, 50 km xuống')).toBeInTheDocument();
    expect(button('Bỏ gói 4 giờ, 50 km')).toBeInTheDocument();
    fill('Giá trọn gói, Xe 4 chỗ, gói 1', '');
    await result.user.click(button('Lưu'));

    expect(await summaryLines()).toEqual([
      'Gói 1, Xe 4 chỗ, Giá mỗi giờ vượt: Nhập giá trọn gói trước, hay xóa giá vượt.',
      'Gói 1, Xe 4 chỗ, Giá mỗi km vượt: Nhập giá trọn gói trước, hay xóa giá vượt.',
    ]);
  });

  it('shows two blocks of a skeleton while the packages load', () => {
    answerGet(async () => {
      await delay('infinite');
      return HttpResponse.json(HOURLY_PACKAGES);
    });
    renderPage();

    const loading = screen.getByLabelText('Loading the packages');
    expect(loading).toHaveAttribute('aria-busy', 'true');
    expect(loading.children).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  });

  it('says that the packages did not load, and loads them from "Try again"', async () => {
    let failing = true;
    answerGet(() => (failing ? HttpResponse.error() : HttpResponse.json(HOURLY_PACKAGES)));
    const { user } = renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The packages did not load. Check the network, then try again.',
    );
    failing = false;
    await user.click(button('Try again'));

    expect(await screen.findByRole('list', { name: 'Packages' })).toBeInTheDocument();
  });

  it('AC18 goes to the No access page when the api answers 403', async () => {
    answerGet(() => HttpResponse.json({ code: 'ACCESS_DENIED' }, { status: 403 }));
    renderPage();

    expect(await screen.findByText('No access page')).toBeInTheDocument();
  });

  it('AC18 sends to sign in when the api answers 401', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    answerGet(() => HttpResponse.json({ code: 'UNAUTHENTICATED' }, { status: 401 }));
    renderPage();

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('the list of packages', { timeout: FORM_TIMEOUT_MS }, () => {
  it('AC19 adds an empty package at the end, with the focus on its hours', async () => {
    const { user } = await renderPackages();

    await user.click(button('Add package'));

    expect(hours()).toEqual(['4', '8', '']);
    expect(field('Hours, package 3')).toHaveFocus();
    expect(within(packages()[2]!).queryByText(/^On the web/)).not.toBeInTheDocument();
    // With no name yet, its buttons name it by its number.
    expect(button('Remove package 3')).toBeInTheDocument();
  });

  it('previews the name of a package on the web as its hours and km are typed', async () => {
    await renderPackages();

    fill('Hours, package 1', '1');
    fill('Km limit, package 1', '1000');
    expect(screen.getByText('On the web: 1 hour · up to 1,000 km')).toBeInTheDocument();

    fill('Hours, package 1', '25');
    expect(within(packages()[0]!).queryByText(/^On the web/)).not.toBeInTheDocument();
  });

  it('AC19 moves a package with Up and Down, keeps the focus on the button and says where it went', async () => {
    const { user } = await renderPackages();
    await user.click(button('Add package'));

    await user.click(button('Move package 4 hours, 50 km down'));

    expect(hours()).toEqual(['8', '4', '']);
    expect(button('Move package 4 hours, 50 km down')).toHaveFocus();
    expect(screen.getByText('Package 4 hours, 50 km: position 2 of 3')).toHaveAttribute(
      'role',
      'status',
    );

    await user.click(button('Move package 4 hours, 50 km up'));

    expect(hours()).toEqual(['4', '8', '']);
    expect(button('Move package 4 hours, 50 km up')).toHaveFocus();
  });

  it('turns Up off on the first package and Down off on the last one', async () => {
    const { user } = await renderPackages();
    const up = button('Move package 4 hours, 50 km up');
    const down = button('Move package 8 hours, 100 km down');

    expect(up).toHaveAttribute('aria-disabled', 'true');
    expect(down).toHaveAttribute('aria-disabled', 'true');
    await user.click(up);
    await user.click(down);

    expect(hours()).toEqual(['4', '8']);
  });

  it('AC19 removes a package at once, with the focus on the next one', async () => {
    const { user } = await renderPackages();

    await user.click(button('Remove package 4 hours, 50 km'));

    expect(hours()).toEqual(['8']);
    expect(field('Hours, package 1')).toHaveFocus();
  });

  it('shows that there is no package once the last one is removed, with the focus on "Add package"', async () => {
    const { user } = await renderPackages();
    await user.click(button('Remove package 4 hours, 50 km'));

    await user.click(button('Remove package 8 hours, 100 km'));

    expect(screen.getByRole('heading', { level: 2, name: 'No packages yet' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Packages' })).not.toBeInTheDocument();
    expect(button('Add package')).toHaveFocus();
    await user.click(button('Add package'));
    expect(field('Hours, package 1')).toHaveFocus();
  });

  it('locks "Add package" at 30 packages, and says why', async () => {
    const [one] = HOURLY_PACKAGES.packages;
    answerGet(() =>
      HttpResponse.json({
        ...HOURLY_PACKAGES,
        packages: Array.from({ length: 29 }, (_, index) => ({ ...one, id: String(index) })),
      }),
    );
    const { user } = await renderPackages();
    const add = button('Add package');
    expect(add).not.toHaveAttribute('aria-disabled');
    expect(screen.queryByText('30 packages is the most')).not.toBeInTheDocument();

    await user.click(add);
    await user.click(add);

    expect(packages()).toHaveLength(30);
    expect(add).toHaveAttribute('aria-disabled', 'true');
    expect(add).toHaveAccessibleDescription('30 packages is the most');
  });

  it('writes a price in digit groups once its field is left, and leaves text that is no price', async () => {
    const { user } = await renderPackages();
    const price = field('Package price, 7-seat car, package 2');

    await user.type(price, '1500000');
    await user.tab();
    expect(price).toHaveValue('1,500,000');

    await user.clear(price);
    await user.type(price, 'abc');
    await user.tab();
    expect(price).toHaveValue('abc');
  });
});

describe('Save', { timeout: FORM_TIMEOUT_MS }, () => {
  it('AC19 saves the whole list in its order with the version read, says when, and saves again with the new version', async () => {
    const bodies = captureSaves();
    const result = await renderPackages();
    const { user } = result;
    await user.click(button('Remove package 8 hours, 100 km'));
    await user.click(button('Add package'));
    fill('Hours, package 2', '10');
    fill('Km limit, package 2', '150');
    fill('Package price, 4-seat car, package 2', '1500000');
    fill('Package price, 7-seat car, package 2', '1.900.000');
    fill('Price per extra km, 7-seat car, package 2', '12,000');
    await user.click(button('Move package 10 hours, 150 km up'));

    await save(result);

    expect(await screen.findByText(SAVED_AT)).toBeInTheDocument();
    const none = { extraHourVnd: null, extraKmVnd: null };
    expect(bodies).toEqual([
      {
        packages: [
          {
            hours: 10,
            kmLimit: 150,
            prices: [
              { vehicleType: 'seat-4', vnd: 1500000, ...none },
              { vehicleType: 'seat-7', vnd: 1900000, ...none, extraKmVnd: 12000 },
            ],
          },
          { hours: 4, kmLimit: 50, prices: HOURLY_PACKAGES.packages[0]?.prices },
        ],
        version: 3,
      },
    ]);
    expect(field('Package price, 4-seat car, package 1')).toHaveValue('1,500,000');

    await save(result);
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1]?.version).toBe(4);
  });

  it('AC19 saves an empty list, so every package leaves the web', async () => {
    const bodies = captureSaves();
    const result = await renderPackages();
    await result.user.click(button('Remove package 4 hours, 50 km'));
    await result.user.click(button('Remove package 8 hours, 100 km'));

    await save(result);

    expect(await screen.findByText(SAVED_AT)).toBeInTheDocument();
    expect(bodies).toEqual([{ packages: [], version: 3 }]);
  });

  it('is locked while it saves, and keeps its focus', async () => {
    const gate: { open?: () => void } = {};
    const opened = new Promise<void>((resolve) => {
      gate.open = resolve;
    });
    let saves = 0;
    answerPut(async ({ request }) => {
      saves += 1;
      await opened;
      return HttpResponse.json(savedHourlyPackages((await request.json()) as HourlyPackagesUpdate));
    });
    const result = await renderPackages();
    await save(result);

    const saving = await screen.findByRole('button', { name: 'Saving…' });
    expect(saving).toHaveAttribute('aria-disabled', 'true');
    expect(saving).toHaveFocus();
    await result.user.click(saving);
    gate.open?.();

    expect(await screen.findByRole('button', { name: 'Save' })).not.toHaveAttribute(
      'aria-disabled',
    );
    expect(saves).toBe(1);
  });

  it('AC19 saves nothing with a wrong field: the summary takes the focus, and each field says its own error', async () => {
    const bodies = captureSaves();
    const result = await renderPackages();
    fill('Hours, package 1', '25');
    fill('Km limit, package 1', '');
    fill('Price per extra hour, 7-seat car, package 1', '999');
    fill('Package price, 4-seat car, package 2', '');

    await save(result);

    expect(await summaryLines()).toEqual([
      'Package 1, Hours: Enter the hours, from 1 to 24.',
      'Package 1, Km limit: Enter the km limit, from 1 to 1,000.',
      'Package 1, 7-seat car, Price per extra hour: Enter a price from 1,000 to 100,000,000 ₫.',
      'Package 2, 4-seat car, Package price: Enter at least one package price.',
    ]);
    expect(screen.getByRole('alert')).toHaveFocus();
    expect(screen.getByText('4 errors, nothing saved.')).toBeInTheDocument();
    const wrong = field('Price per extra hour, 7-seat car, package 1');
    expect(wrong).toBeInvalid();
    expect(wrong).toHaveAccessibleDescription('Enter a price from 1,000 to 100,000,000 ₫.');
    expect(field('Package price, 7-seat car, package 1')).toBeValid();
    expect(bodies).toEqual([]);

    await result.user.click(
      screen.getByRole('link', { name: /^Package 1, 7-seat car, Price per extra hour/ }),
    );
    expect(wrong).toHaveFocus();
  });

  it('drops an error once its field is right, and saves then', async () => {
    const bodies = captureSaves();
    const result = await renderPackages();
    fill('Hours, package 1', '');
    await save(result);
    await summaryLines();

    fill('Hours, package 1', '5');

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await save(result);
    await waitFor(() => expect(bodies).toHaveLength(1));
  });

  it('shows a 400 of the api on the fields it names', async () => {
    answerPut(() =>
      HttpResponse.json(
        {
          code: 'VALIDATION_FAILED',
          errors: [
            { field: 'packages[1].prices[0].vnd', message: 'x', rejectedValue: 1300000 },
            { field: 'packages', message: 'x', rejectedValue: 31 },
          ],
        },
        { status: 400 },
      ),
    );
    const result = await renderPackages();

    await save(result);

    expect(await summaryLines()).toEqual([
      'Package 2, 4-seat car, Package price: Enter a price from 1,000 to 100,000,000 ₫.',
      'Some data is not valid. Reload the page, then try again.',
    ]);
    expect(field('Package price, 4-seat car, package 2')).toBeInvalid();
  });

  it('says that the network failed, and keeps what was typed', async () => {
    answerPut(() => HttpResponse.error());
    const result = await renderPackages();
    fill('Hours, package 1', '5');

    await save(result);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The packages were not saved. Check the network, then press Save again.',
    );
    expect(hours()).toEqual(['5', '8']);
  });

  it('AC18 says that the account may not change the packages when the api answers 403', async () => {
    answerPut(() => HttpResponse.json({ code: 'ACCESS_DENIED' }, { status: 403 }));
    const result = await renderPackages();

    await save(result);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This account may not change the hourly packages.',
    );
  });

  it('AC18 sends to sign in when the api answers 401, with no message of its own', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth({ onUnauthorized });
    answerPut(() => HttpResponse.json({ code: 'UNAUTHENTICATED' }, { status: 401 }));
    const result = await renderPackages();

    await save(result);

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says that the packages were saved elsewhere on a 409, and "Reload the packages" takes them', async () => {
    const elsewhere = {
      ...HOURLY_PACKAGES,
      packages: HOURLY_PACKAGES.packages.slice(1),
      version: 9,
    };
    answerPut(() => HttpResponse.json({ code: 'OPTIMISTIC_LOCK_CONFLICT' }, { status: 409 }));
    const result = await renderPackages();
    fill('Hours, package 1', '5');
    await save(result);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The packages were changed somewhere else. Reload the page, then make your changes again.',
    );
    expect(hours()).toEqual(['5', '8']);

    answerGet(() => HttpResponse.error());
    await result.user.click(button('Reload the packages'));
    // Nothing is lost while the packages cannot be read.
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    expect(hours()).toEqual(['5', '8']);

    answerGet(() => HttpResponse.json(elsewhere));
    const bodies = captureSaves();
    await result.user.click(button('Reload the packages'));
    await waitFor(() => expect(hours()).toEqual(['8']));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await save(result);
    await waitFor(() => expect(bodies[0]?.version).toBe(9));
  });
});
