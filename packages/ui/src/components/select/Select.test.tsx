import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Select, type SelectOption } from './Select';

const fruits: SelectOption[] = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana', disabled: true },
  { value: 'cherry', label: 'Cherry' },
  { value: 'date', label: 'Date' },
];

const setup = (props: Partial<Parameters<typeof Select>[0]> = {}) => {
  const onValueChange = vi.fn();
  render(<Select aria-label="Fruit" options={fruits} onValueChange={onValueChange} {...props} />);
  return { onValueChange, trigger: screen.getByRole('combobox', { name: 'Fruit' }) };
};

describe('Select', () => {
  it('is a collapsed combobox showing the placeholder', () => {
    const { trigger } = setup({ placeholder: 'Pick a fruit' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveTextContent('Pick a fruit');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('opens a listbox on press and selects an option', () => {
    const { trigger, onValueChange } = setup();
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const listbox = screen.getByRole('listbox', { name: 'Fruit' });
    expect(trigger).toHaveAttribute('aria-controls', listbox.id);
    expect(screen.getAllByRole('option')).toHaveLength(4);
    expect(screen.getByRole('option', { name: 'Banana' })).toHaveAttribute('aria-disabled', 'true');

    fireEvent.click(screen.getByRole('option', { name: 'Cherry' }));
    expect(onValueChange).toHaveBeenCalledWith('cherry');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveTextContent('Cherry');
    expect(trigger).toHaveFocus();
  });

  it('supports the keyboard: open, arrows skip disabled, Home/End, typeahead, Space selects', () => {
    const { trigger, onValueChange } = setup();
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    expect(screen.getByRole('option', { name: 'Apple' })).toHaveFocus();

    const listbox = screen.getByRole('listbox');
    fireEvent.keyDown(listbox, { key: 'ArrowDown' });
    expect(screen.getByRole('option', { name: 'Cherry' })).toHaveFocus();
    fireEvent.keyDown(listbox, { key: 'End' });
    expect(screen.getByRole('option', { name: 'Date' })).toHaveFocus();
    fireEvent.keyDown(listbox, { key: 'ArrowDown' });
    expect(screen.getByRole('option', { name: 'Apple' })).toHaveFocus();
    fireEvent.keyDown(listbox, { key: 'ArrowUp' });
    expect(screen.getByRole('option', { name: 'Date' })).toHaveFocus();
    fireEvent.keyDown(listbox, { key: 'Home' });
    expect(screen.getByRole('option', { name: 'Apple' })).toHaveFocus();
    fireEvent.keyDown(listbox, { key: 'c' });
    expect(screen.getByRole('option', { name: 'Cherry' })).toHaveFocus();

    fireEvent.keyDown(listbox, { key: ' ' });
    expect(onValueChange).toHaveBeenCalledWith('cherry');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('opens with Space on the selected option and marks it selected', () => {
    const { trigger } = setup({ defaultValue: 'date' });
    expect(trigger).toHaveTextContent('Date');
    fireEvent.keyDown(trigger, { key: ' ' });
    const selected = screen.getByRole('option', { name: 'Date' });
    expect(selected).toHaveAttribute('aria-selected', 'true');
    expect(selected).toHaveFocus();
    expect(screen.getByRole('option', { name: 'Apple' })).toHaveAttribute('aria-selected', 'false');
  });

  it('closes without selecting on Escape, Tab and backdrop press', () => {
    const { trigger, onValueChange } = setup();
    fireEvent.click(trigger);
    fireEvent.keyUp(document, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();

    fireEvent.click(trigger);
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Tab' });
    expect(screen.queryByRole('listbox')).toBeNull();

    fireEvent.click(trigger);
    fireEvent.click(screen.getByTestId('select-backdrop'));
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(trigger).toHaveFocus();
  });

  it('ignores disabled options and a disabled trigger', () => {
    const { trigger, onValueChange } = setup();
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('option', { name: 'Banana' }));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it('stays closed when disabled and exposes invalid state', () => {
    const { trigger } = setup({ disabled: true, invalid: true });
    expect(trigger).toHaveAttribute('aria-invalid', 'true');
    expect(trigger).toHaveClass('border-danger', 'opacity-50');
    fireEvent.click(trigger);
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});
