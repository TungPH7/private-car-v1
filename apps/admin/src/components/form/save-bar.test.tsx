import { type ComponentProps } from 'react';

import { describe, expect, it, vi } from 'vitest';

import { SaveBar } from '@/components/form/save-bar';
import { formatClockTime } from '@/lib/i18n/format-time';
import { act, renderWithProviders, screen } from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

// The save bar at the foot of a form (ADM-INFO02.9 of PCAR-152): the state of the form, "Discard changes" while
// something changed, and "Save".
const SAVED_AT = '2026-12-26T03:42:00Z';

function renderBar(props: Partial<ComponentProps<typeof SaveBar>> = {}) {
  const onSubmit = vi.fn();
  const onDiscard = vi.fn();
  const bar = (changed: Partial<ComponentProps<typeof SaveBar>>) => (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <SaveBar unsaved={false} savedAt={null} onDiscard={onDiscard} {...props} {...changed} />
    </form>
  );
  const rendered = renderWithProviders(bar({}));
  return {
    ...rendered,
    onSubmit,
    onDiscard,
    update: (changed: Partial<ComponentProps<typeof SaveBar>>) => rendered.rerender(bar(changed)),
  };
}

describe('SaveBar', () => {
  it('says nothing before the first save and with no change', () => {
    renderBar();

    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.queryByRole('button', { name: 'Discard changes' })).not.toBeInTheDocument();
  });

  it('says when the form was saved', () => {
    renderBar({ savedAt: SAVED_AT });

    expect(screen.getByRole('status')).toHaveTextContent(
      `Saved at ${formatClockTime(SAVED_AT, 'en')}`,
    );
  });

  it('says that something is not saved, instead of the last save', () => {
    renderBar({ savedAt: SAVED_AT, unsaved: true });

    expect(screen.getByRole('status')).toHaveTextContent(/^Unsaved changes$/);
  });

  it('names every language that changed', () => {
    renderBar({ unsaved: true, unsavedLanguages: ['EN', 'VI'] });

    expect(screen.getByRole('status')).toHaveTextContent(/^Unsaved changes in EN, VI$/);
  });

  it('submits its form with Save', async () => {
    const { user, onSubmit } = renderBar({ unsaved: true });

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it('discards the changes, and keeps the focus on the bar when the button goes', async () => {
    const { user, onDiscard, update } = renderBar({ unsaved: true });

    await user.click(screen.getByRole('button', { name: 'Discard changes' }));
    update({ unsaved: false });

    expect(onDiscard).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: 'Discard changes' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
  });

  it('holds both buttons while it saves, without taking the focus from them', async () => {
    const { user, onSubmit, onDiscard } = renderBar({ unsaved: true, saving: true });
    const save = screen.getByRole('button', { name: 'Saving…' });
    const discard = screen.getByRole('button', { name: 'Discard changes' });

    await user.click(discard);
    await user.click(save);

    expect(save).toHaveAttribute('aria-disabled', 'true');
    expect(discard).toHaveAttribute('aria-disabled', 'true');
    expect(save).toHaveFocus();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onDiscard).not.toHaveBeenCalled();
  });

  it('holds Save alone while something else must end first, such as the upload of an image', async () => {
    const { user, onSubmit, onDiscard } = renderBar({ unsaved: true, held: true });

    await user.click(screen.getByRole('button', { name: 'Save' }));
    await user.click(screen.getByRole('button', { name: 'Discard changes' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(onDiscard).toHaveBeenCalledOnce();
  });

  it('tells why the save failed', () => {
    renderBar({ unsaved: true, error: 'Not saved. Check the network, then press Save again.' });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Not saved. Check the network, then press Save again.',
    );
  });

  it('shows the button of an error beside it, and only while there is an error', () => {
    const errorAction = <button type="button">Reload</button>;
    const { update } = renderBar({ unsaved: true, errorAction });
    expect(screen.queryByRole('button', { name: 'Reload' })).not.toBeInTheDocument();

    update({ error: 'The list changed somewhere else.' });

    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
  });

  it('writes its words in the language of the admin', async () => {
    await act(async () => {
      await testI18n.changeLanguage('vi');
    });
    renderBar({ unsaved: true, unsavedLanguages: ['EN', 'VI'] });

    expect(screen.getByRole('status')).toHaveTextContent('Có thay đổi chưa lưu ở EN, VI');
    expect(screen.getByRole('button', { name: 'Hủy thay đổi' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeInTheDocument();
  });
});
