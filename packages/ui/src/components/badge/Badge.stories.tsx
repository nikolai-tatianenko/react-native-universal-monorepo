import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import { HStack } from '../stack/Stack';
import { Badge } from './Badge';

const meta = {
  title: 'Components/Badge',
  component: Badge,
  args: { children: 'Badge' },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Variants: Story = {
  render: () => (
    <HStack gap={2} wrap>
      {(['primary', 'secondary', 'outline', 'success', 'warning', 'danger', 'info'] as const).map(
        (v) => (
          <Badge key={v} variant={v}>
            {v}
          </Badge>
        ),
      )}
    </HStack>
  ),
};
