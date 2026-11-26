import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import { fn } from 'storybook/test';
import { Label } from '../label/Label';
import { VStack } from '../stack/Stack';
import { Select, type SelectOption } from './Select';

const fruits: SelectOption[] = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'cherry', label: 'Cherry', disabled: true },
  { value: 'mango', label: 'Mango' },
];

const meta = {
  title: 'Components/Select',
  component: Select,
  args: {
    options: fruits,
    placeholder: 'Pick a fruit',
    'aria-label': 'Fruit',
    onValueChange: fn(),
  },
  decorators: [(Story) => <VStack className="w-72">{Story()}</VStack>],
} satisfies Meta<typeof Select>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithValue: Story = { args: { defaultValue: 'mango' } };
export const Invalid: Story = { args: { invalid: true } };
export const Disabled: Story = { args: { disabled: true, defaultValue: 'apple' } };

export const WithLabel: Story = {
  args: { 'aria-label': undefined, 'aria-labelledby': 'fruit-label' },
  render: (args) => (
    <VStack gap={2}>
      <Label nativeID="fruit-label">Favourite fruit</Label>
      <Select {...args} />
    </VStack>
  ),
};
