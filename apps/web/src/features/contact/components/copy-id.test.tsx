import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CopyId, type CopyIdLabels } from '~/features/contact/components/copy-id';
import { trackLead } from '~/lib/analytics/lead';
import { act, fireEvent, renderWithProviders, screen } from '~/testing/render';

// The WeChat ID and its button "Copy ID" (AC10, AC17 of PCAR-152; USR-INFO02.5, USR-BOOK01.7): the ID goes to the
// clipboard, the page says so, to a screen reader too, and a copy is a contact, so it sends generate_lead.

vi.mock('~/lib/analytics/lead', () => ({ trackLead: vi.fn() }));

const LABELS: CopyIdLabels = {
  copy: 'Copy ID',
  copied: 'Copied',
  copiedStatus: 'ID copied',
  copyFailed: 'Copy failed. Press and hold the ID to copy it.',
};

const writeText = vi.fn<(text: string) => Promise<void>>();

/** Renders the ID, in a browser with the clipboard of the test: user-event brings one of its own. */
function renderCopyId(clipboard: Partial<Clipboard> | undefined = { writeText }) {
  renderWithProviders(
    <CopyId id="lanterndrivers.test" labels={LABELS} location="contact_channels" />,
  );
  vi.stubGlobal('navigator', { clipboard });
}

const wait = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

/** Presses the button and lets the clipboard answer. */
async function press() {
  await act(async () => {
    fireEvent.click(screen.getByRole('button'));
    await Promise.resolve();
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  writeText.mockReset().mockResolvedValue(undefined);
  vi.mocked(trackLead).mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('<CopyId />', () => {
  it('AC10 copies the ID, and says so for two seconds, to a screen reader too', async () => {
    renderCopyId();
    expect(screen.getByText('lanterndrivers.test')).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();

    await press();

    expect(writeText).toHaveBeenCalledExactlyOnceWith('lanterndrivers.test');
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('ID copied');

    wait(2000);

    expect(screen.getByRole('button', { name: 'Copy ID' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('AC10 counts the two seconds from the last press', async () => {
    renderCopyId();
    await press();
    wait(1500);
    await press();
    wait(1500);

    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument();
  });

  it.each([
    ['refuses', { writeText: () => Promise.reject(new Error('denied')) }],
    ['has no clipboard to write on', {}],
  ])('AC10 tells how to copy by hand when the browser %s', async (_case, clipboard) => {
    renderCopyId(clipboard);

    await press();

    expect(screen.getByRole('status')).toHaveTextContent(LABELS.copyFailed);
    expect(screen.getByRole('button', { name: 'Copy ID' })).toBeInTheDocument();
  });

  it('AC17 sends generate_lead of WeChat with the place of the button, and not the ID', async () => {
    renderCopyId();

    await press();

    expect(trackLead).toHaveBeenCalledExactlyOnceWith('wechat', 'contact_channels');
  });

  it('AC17 sends nothing with no place, as in the app chooser, whose section has sent its own', async () => {
    renderWithProviders(<CopyId id="lanterndrivers.test" labels={LABELS} />);
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    await press();

    expect(writeText).toHaveBeenCalledExactlyOnceWith('lanterndrivers.test');
    expect(trackLead).not.toHaveBeenCalled();
  });
});
