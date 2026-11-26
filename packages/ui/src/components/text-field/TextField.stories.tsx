import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import { fn } from 'storybook/test';
import { VStack } from '../stack/Stack';
import { TextField } from './TextField';

const meta = {
  title: 'Components/Text Field',
  component: TextField,
  args: {
    label: 'Email',
    placeholder: 'you@example.com',
    helperText: 'We only use it to sign you in.',
    onChangeText: fn(),
  },
  decorators: [(Story) => <VStack className="w-80">{Story()}</VStack>],
} satisfies Meta<typeof TextField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Required: Story = { args: { required: true } };
export const WithError: Story = {
  args: { defaultValue: 'not-an-email', error: 'Enter a valid email address.' },
};
export const Disabled: Story = { args: { disabled: true, defaultValue: 'locked@example.com' } };
