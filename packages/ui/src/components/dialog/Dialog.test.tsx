import { act, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '../button/Button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './Dialog';

function Example({ onOpenChange }: { onOpenChange?: (open: boolean) => void }) {
  return (
    <Dialog onOpenChange={onOpenChange}>
      <DialogTrigger>Delete project</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete this project?</DialogTitle>
          <DialogDescription>This cannot be undone.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose>Cancel</DialogClose>
          <DialogClose variant="danger">Delete</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

describe('Dialog', () => {
  it('opens a modal dialog named and described by its title and description', async () => {
    const user = userEvent.setup();
    render(<Example />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete project' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleName('Delete this project?');
    expect(dialog).toHaveAccessibleDescription('This cannot be undone.');
    expect(screen.getByRole('heading', { name: 'Delete this project?' })).toBeInTheDocument();
  });

  it('moves focus into the dialog and traps Tab inside it', async () => {
    const user = userEvent.setup();
    render(<Example />);
    await user.click(screen.getByRole('button', { name: 'Delete project' }));
    const dialog = await screen.findByRole('dialog');
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    const remove = screen.getByRole('button', { name: 'Delete' });
    expect(cancel).toHaveFocus();

    await user.tab();
    expect(remove).toHaveFocus();
    await user.tab();
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    expect(cancel).toHaveFocus();
  });

  it('closes on Escape and returns focus to the trigger', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<Example onOpenChange={onOpenChange} />);
    const trigger = screen.getByRole('button', { name: 'Delete project' });
    await user.click(trigger);
    await screen.findByRole('dialog');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(trigger).toHaveFocus();
  });

  it('closes from a DialogClose button', async () => {
    const user = userEvent.setup();
    render(<Example />);
    await user.click(screen.getByRole('button', { name: 'Delete project' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes when the backdrop is tapped, unless disabled', () => {
    function Controlled({ dismissOnBackdrop }: { dismissOnBackdrop: boolean }) {
      const [open, setOpen] = useState(true);
      return (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent dismissOnBackdrop={dismissOnBackdrop}>
            <DialogTitle>Backdrop</DialogTitle>
          </DialogContent>
        </Dialog>
      );
    }
    const { unmount } = render(<Controlled dismissOnBackdrop={false} />);
    const press = () => {
      const overlay = screen.getByTestId('dialog-overlay');
      act(() => {
        fireEvent.mouseDown(overlay, { button: 0, buttons: 1 });
        fireEvent.mouseUp(overlay, { button: 0 });
      });
    };
    press();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    unmount();

    render(<Controlled dismissOnBackdrop />);
    press();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('omits aria-describedby when there is no description', () => {
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>Only a title</DialogTitle>
          <Button>OK</Button>
        </DialogContent>
      </Dialog>,
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAccessibleName('Only a title');
    expect(dialog).not.toHaveAttribute('aria-describedby');
  });

  it('uses theme tokens for the surface', () => {
    render(
      <Dialog defaultOpen>
        <DialogContent testID="panel">
          <DialogTitle>Styled</DialogTitle>
        </DialogContent>
      </Dialog>,
    );
    expect(screen.getByTestId('panel')).toHaveClass('bg-card', 'border-border', 'rounded-xl');
    expect(screen.getByText('Styled')).toHaveClass('text-card-foreground');
  });

  it('requires a <Dialog> parent', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<DialogTitle>Orphan</DialogTitle>)).toThrow(/inside <Dialog>/);
    consoleError.mockRestore();
  });
});
