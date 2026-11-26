import { fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Text } from '../text/Text';
import { Tabs, TabsContent, TabsList, TabsTrigger, type TabsProps } from './Tabs';

function Example(props: Partial<TabsProps> & { disableBilling?: boolean }) {
  const { disableBilling, ...rest } = props;
  return (
    <Tabs defaultValue="account" {...rest}>
      <TabsList aria-label="Settings">
        <TabsTrigger value="account">Account</TabsTrigger>
        <TabsTrigger value="billing" disabled={disableBilling}>
          Billing
        </TabsTrigger>
        <TabsTrigger value="team">Team</TabsTrigger>
      </TabsList>
      <TabsContent value="account">
        <Text>Account settings</Text>
      </TabsContent>
      <TabsContent value="billing">
        <Text>Billing settings</Text>
      </TabsContent>
      <TabsContent value="team">
        <Text>Team settings</Text>
      </TabsContent>
    </Tabs>
  );
}

describe('Tabs', () => {
  it('exposes tablist / tab / tabpanel roles wired by id', () => {
    render(<Example />);
    expect(screen.getByRole('tablist', { name: 'Settings' })).toHaveAttribute(
      'aria-orientation',
      'horizontal',
    );
    const account = screen.getByRole('tab', { name: 'Account' });
    expect(account).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Billing' })).toHaveAttribute('aria-selected', 'false');

    const panel = screen.getByRole('tabpanel');
    expect(panel).toHaveAccessibleName('Account');
    expect(account).toHaveAttribute('aria-controls', panel.id);
    expect(panel).toHaveTextContent('Account settings');
  });

  it('selects a tab on press', () => {
    const onValueChange = vi.fn();
    render(<Example onValueChange={onValueChange} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Team' }));
    expect(onValueChange).toHaveBeenCalledWith('team');
    expect(screen.getByRole('tab', { name: 'Team' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Team settings');
  });

  it('is a single Tab stop (roving tabindex)', async () => {
    const user = userEvent.setup();
    render(<Example />);
    await user.tab();
    expect(screen.getByRole('tab', { name: 'Account' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('tabpanel')).toHaveFocus();
  });

  it('moves focus and selection with arrow keys, Home and End, wrapping around', async () => {
    const user = userEvent.setup();
    render(<Example />);
    const tab = (name: string) => screen.getByRole('tab', { name });
    await user.tab();

    await user.keyboard('{ArrowRight}');
    expect(tab('Billing')).toHaveFocus();
    expect(tab('Billing')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Billing settings');

    await user.keyboard('{End}');
    expect(tab('Team')).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(tab('Account')).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(tab('Team')).toHaveFocus();
    await user.keyboard('{Home}');
    expect(tab('Account')).toHaveFocus();
    expect(tab('Account')).toHaveAttribute('aria-selected', 'true');
  });

  it('skips disabled tabs', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Example disableBilling onValueChange={onValueChange} />);
    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Team' })).toHaveFocus();
    fireEvent.click(screen.getByRole('tab', { name: 'Billing' }));
    expect(onValueChange).not.toHaveBeenCalledWith('billing');
  });

  it('uses Up/Down when vertical', async () => {
    const user = userEvent.setup();
    render(<Example orientation="vertical" />);
    expect(screen.getByRole('tablist')).toHaveAttribute('aria-orientation', 'vertical');
    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Account' })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('tab', { name: 'Billing' })).toHaveFocus();
  });

  it('respects the controlled value', () => {
    const onValueChange = vi.fn();
    render(<Example value="account" onValueChange={onValueChange} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Team' }));
    expect(onValueChange).toHaveBeenCalledWith('team');
    expect(screen.getByRole('tab', { name: 'Account' })).toHaveAttribute('aria-selected', 'true');
  });

  it('styles the selected tab with theme tokens', () => {
    render(<Example />);
    expect(screen.getByRole('tablist')).toHaveClass('bg-muted');
    expect(screen.getByRole('tab', { name: 'Account' })).toHaveClass('bg-background');
    expect(screen.getByText('Account')).toHaveClass('text-foreground');
    expect(screen.getByText('Team')).toHaveClass('text-muted-foreground');
  });
});
