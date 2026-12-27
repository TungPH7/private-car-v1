import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { trackLead } from '~/lib/analytics/lead';
import {
  closeChooser,
  openChooser,
  setPageMessage,
  setSheetLoader,
  useChooserRequest,
  usePageMessage,
} from '~/lib/chat/chooser';

// The state of the app chooser that every page shares (USR-BOOK01 of PCAR-152): one button asks for it, its script loads,
// then it opens (AC12), at WeChat for a button of WeChat (AC15). Opening is no contact, the section of WeChat is one
// (AC17). With no script for the chooser, the guest still gets to the Contact page (NFR16).

vi.mock('~/lib/analytics/lead', () => ({ trackLead: vi.fn() }));

const assign = vi.fn<(href: string) => void>();
const loadSheet = vi.fn<() => Promise<unknown>>();
let opener: HTMLButtonElement;

beforeEach(() => {
  vi.mocked(trackLead).mockClear();
  assign.mockClear();
  loadSheet.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal('location', { assign });
  setSheetLoader(loadSheet);
  opener = document.body.appendChild(document.createElement('button'));
});

afterEach(() => {
  act(() => {
    closeChooser();
    setPageMessage(undefined);
  });
  opener.remove();
  vi.unstubAllGlobals();
});

const request = (wechat = false) => ({ location: 'header', opener, wechat }) as const;

describe('openChooser', () => {
  it('AC12 opens the chooser once its script is there', async () => {
    let loaded: () => void = () => undefined;
    loadSheet.mockReturnValue(new Promise<void>((resolve) => (loaded = resolve)));
    const { result } = renderHook(() => useChooserRequest());

    const opening = openChooser(request(), '/en/contact');
    expect(result.current).toBeNull();

    await act(async () => {
      loaded();
      await opening;
    });
    expect(result.current).toEqual(request());
    expect(assign).not.toHaveBeenCalled();
  });

  it('AC17 sends nothing when it opens', async () => {
    await act(() => openChooser(request(), '/en/contact'));

    expect(trackLead).not.toHaveBeenCalled();
  });

  it('AC17 sends the lead of WeChat with the place of the button that opens its section', async () => {
    await act(() => openChooser(request(true), '/en/contact'));

    expect(trackLead).toHaveBeenCalledExactlyOnceWith('wechat', 'header');
  });

  it('NFR16 goes to the Contact page when the script does not load, and sends nothing', async () => {
    loadSheet.mockRejectedValue(new Error('blocked'));
    const { result } = renderHook(() => useChooserRequest());

    await act(() => openChooser(request(true), '/ko/contact'));

    expect(assign).toHaveBeenCalledExactlyOnceWith('/ko/contact');
    expect(result.current).toBeNull();
    expect(trackLead).not.toHaveBeenCalled();
  });
});

describe('closeChooser', () => {
  it('AC13 closes the chooser and gives the focus back to the button that opened it', async () => {
    const { result } = renderHook(() => useChooserRequest());
    await act(() => openChooser(request(), '/en/contact'));

    act(() => closeChooser());

    expect(result.current).toBeNull();
    expect(opener).toHaveFocus();
  });

  it('AC13 leaves the focus where the guest has just put it, on another control of the page', async () => {
    await act(() => openChooser(request(), '/en/contact'));

    act(() => closeChooser({ returnFocus: false }));

    expect(opener).not.toHaveFocus();
  });
});

describe('usePageMessage', () => {
  it('AC14 gives the message of the page to the chooser, until the page leaves', () => {
    const { result } = renderHook(() => usePageMessage());
    expect(result.current).toBeUndefined();

    act(() => setPageMessage('Xin chào'));
    expect(result.current).toBe('Xin chào');

    act(() => setPageMessage(undefined));
    expect(result.current).toBeUndefined();
  });
});
