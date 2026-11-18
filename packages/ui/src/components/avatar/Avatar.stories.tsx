import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import { HStack } from '../stack/Stack';
import { Avatar } from './Avatar';

const meta = {
  title: 'Components/Avatar',
  component: Avatar,
  args: { name: 'Ada Lovelace' },
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Initials: Story = {};

export const Sizes: Story = {
  render: (args) => (
    <HStack gap={3}>
      <Avatar {...args} size="sm" />
      <Avatar {...args} size="md" />
      <Avatar {...args} size="lg" />
    </HStack>
  ),
};

export const BrokenImageFallsBack: Story = {
  args: { src: 'https://invalid.example/avatar.png', name: 'Grace Hopper' },
};
