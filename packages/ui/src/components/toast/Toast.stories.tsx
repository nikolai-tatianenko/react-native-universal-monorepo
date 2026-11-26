import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import { fn } from 'storybook/test';
import { Button } from '../button/Button';
import { HStack, VStack } from '../stack/Stack';
import { Toast, Toaster } from './Toast';
import { toast } from './toast-store';

const meta = {
  title: 'Components/Toast',
  component: Toast,
  args: {
    title: 'Changes saved',
    description: 'Your profile is up to date.',
    onDismiss: fn(),
  },
  argTypes: {
    variant: { control: 'inline-radio', options: ['default', 'success', 'danger'] },
  },
  decorators: [(Story) => <VStack className="w-96">{Story()}</VStack>],
} satisfies Meta<typeof Toast>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Variants: Story = {
  render: (args) => (
    <VStack gap={3}>
      <Toast {...args} variant="default" />
      <Toast {...args} variant="success" title="Upload complete" description="3 files added." />
      <Toast {...args} variant="danger" title="Payment failed" description="Check your card." />
    </VStack>
  ),
};

/** `toast()` from anywhere; hover or press a toast to pause its timer. */
export const Live: Story = {
  render: () => (
    <>
      <HStack gap={2} wrap>
        <Button
          variant="outline"
          onPress={() => toast({ title: 'Event created', description: 'Friday at 10:00.' })}
        >
          Show toast
        </Button>
        <Button variant="secondary" onPress={() => toast.success('Saved')}>
          Success
        </Button>
        <Button
          variant="danger"
          onPress={() => toast.danger({ title: 'Could not save', description: 'Try again.' })}
        >
          Danger
        </Button>
      </HStack>
      <Toaster />
    </>
  ),
};
