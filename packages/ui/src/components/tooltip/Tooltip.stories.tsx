import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import { fn } from 'storybook/test';
import { View } from '../../lib/primitives';
import { Button } from '../button/Button';
import { Tooltip } from './Tooltip';

const meta = {
  title: 'Components/Tooltip',
  component: Tooltip,
  args: {
    content: 'Copy the link to your clipboard',
    onOpenChange: fn(),
    children: <Button variant="outline">Copy link</Button>,
  },
  argTypes: { side: { control: 'inline-radio', options: ['top', 'bottom'] } },
  // Room for the bubble on the Canvas board, where the story frame is tight.
  decorators: [(Story) => <View className="px-4 py-12">{Story()}</View>],
} satisfies Meta<typeof Tooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Hover or tab to the button. */
export const Default: Story = {};
export const Open: Story = { args: { defaultOpen: true } };
export const Bottom: Story = { args: { defaultOpen: true, side: 'bottom' } };
