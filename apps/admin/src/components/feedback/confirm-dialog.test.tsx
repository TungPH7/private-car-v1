import { useState } from 'react';

import { describe, expect, it, vi } from 'vitest';

import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { act, renderWithProviders, screen } from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

// The confirmation of a step that cannot be undone, such as "Xóa địa điểm" (ADM-ROUT04.17): a modal native <dialog>
// that keeps the focus inside, closes on Esc and gives the focus back to the button that opened it.
function Harness({
  onConfirm = vi.fn(),
  pending = false,
}: {
  onConfirm?: () => void;
  pending?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button">Before</button>
      <button type="button" onClick={() => setOpen(true)}>
        Delete place
      </button>
      <ConfirmDialog
        open={open}
        title='Delete "Hai Van Pass"?'
        description="This cannot be undone."
        confirmLabel="Delete"
        pending={pending}
        onConfirm={onConfirm}
        onCancel={() => setOpen(false)}
      />
      <button type="button">After</button>
    </>
  );
}

function dialogElement(): HTMLDialogElement {
  const dialog = document.querySelector('dialog');
  if (!dialog) throw new Error('ConfirmDialog renders no <dialog>');
  return dialog;
}

async function renderOpen(props: Parameters<typeof Harness>[0] = {}) {
  const rendered = renderWithProviders(<Harness {...props} />);
  const opener = screen.getByRole('button', { name: 'Delete place' });
  await rendered.user.click(opener);
  return { ...rendered, opener };
}

describe('ConfirmDialog', () => {
  it('is closed until asked', () => {
    renderWithProviders(<Harness />);

    expect(dialogElement().open).toBe(false);
  });

  it('opens as a modal alert dialog named by its title and described by its text', async () => {
    await renderOpen();

    const dialog = screen.getByRole('alertdialog', { name: 'Delete "Hai Van Pass"?' });
    expect(dialog).toBe(dialogElement());
    expect(dialogElement().open).toBe(true);
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleDescription('This cannot be undone.');
    expect(dialog).toHaveClass('dialog');
  });

  it('puts the focus in the dialog, on Cancel, when it opens (ADM-ROUT04.17)', async () => {
    await renderOpen();

    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    expect(dialogElement()).toContainElement(document.activeElement as HTMLElement);
  });

  it('keeps Tab inside the dialog, from the last button back to the first', async () => {
    const { user } = await renderOpen();

    await user.tab();
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveFocus();

    await user.tab();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  it('keeps Shift+Tab inside the dialog, from the first button back to the last', async () => {
    const { user } = await renderOpen();

    await user.tab({ shift: true });

    expect(screen.getByRole('button', { name: 'Delete' })).toHaveFocus();
  });

  it('closes on Esc and gives the focus back to the button that opened it', async () => {
    const { user, opener } = await renderOpen();

    await user.keyboard('{Escape}');

    expect(dialogElement().open).toBe(false);
    expect(opener).toHaveFocus();
  });

  it('closes on Cancel and gives the focus back to the button that opened it', async () => {
    const { user, opener } = await renderOpen();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(dialogElement().open).toBe(false);
    expect(opener).toHaveFocus();
  });

  it("closes on the browser's own close request (cancel), as on Esc", async () => {
    const { opener } = await renderOpen();
    const request = new Event('cancel', { cancelable: true });

    act(() => {
      dialogElement().dispatchEvent(request);
    });

    expect(request.defaultPrevented).toBe(true);
    expect(dialogElement().open).toBe(false);
    expect(opener).toHaveFocus();
  });

  it('follows the browser when it closes the dialog by itself', async () => {
    await renderOpen();

    act(() => {
      dialogElement().close();
    });

    expect(dialogElement().open).toBe(false);
    expect(screen.getByRole('button', { name: 'Delete place' })).toHaveFocus();
  });

  it('confirms with the danger button', async () => {
    const onConfirm = vi.fn();
    const { user } = await renderOpen({ onConfirm });

    const confirm = screen.getByRole('button', { name: 'Delete' });
    expect(confirm).toHaveClass('btn', 'btn--danger');
    await user.click(confirm);

    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('does not confirm twice while the step is pending, and keeps the button focusable', async () => {
    const onConfirm = vi.fn();
    const { user } = await renderOpen({ onConfirm, pending: true });

    const confirm = screen.getByRole('button', { name: 'Delete' });
    await user.click(confirm);

    expect(confirm).toHaveAttribute('aria-disabled', 'true');
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('writes Cancel in the language of the admin', async () => {
    await act(async () => {
      await testI18n.changeLanguage('vi');
    });

    await renderOpen();

    expect(screen.getByRole('button', { name: 'Hủy' })).toHaveFocus();
  });
});
