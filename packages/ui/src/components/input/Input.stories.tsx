import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import { Label } from '../label/Label';
import { VStack } from '../stack/Stack';
import { Text } from '../text/Text';
import { Input } from './Input';

const meta = {
  title: 'Components/Input',
  component: Input,
  args: { placeholder: 'Type something…', 'aria-label': 'Example input' },
  decorators: [(Story) => <VStack className="w-80">{Story()}</VStack>],
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Disabled: Story = { args: { disabled: true, value: 'Read only' } };

export const WithLabelAndError: Story = {
  render: () => (
    <VStack gap={2}>
      <Label nativeID="username-label" required>
        Username
      </Label>
      <Input aria-labelledby="username-label" invalid defaultValue="no spaces allowed" />
      <Text variant="muted" className="text-danger">
        Usernames cannot contain spaces.
      </Text>
    </VStack>
  ),
};
