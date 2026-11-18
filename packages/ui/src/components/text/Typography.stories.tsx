import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import { Heading } from '../heading/Heading';
import { VStack } from '../stack/Stack';
import { Text } from './Text';

const meta = {
  title: 'Foundations/Typography',
  component: Text,
  args: { children: 'The quick brown fox jumps over the lazy dog.' },
  argTypes: {
    variant: { control: 'select', options: ['body', 'lead', 'large', 'small', 'muted', 'code'] },
  },
} satisfies Meta<typeof Text>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Body: Story = {};

export const Scale: Story = {
  parameters: { layout: 'padded' },
  render: () => (
    <VStack gap={3}>
      <Heading level={1}>Heading 1</Heading>
      <Heading level={2}>Heading 2</Heading>
      <Heading level={3}>Heading 3</Heading>
      <Heading level={4}>Heading 4</Heading>
      <Text variant="lead">Lead paragraph for introductions.</Text>
      <Text>Body text for long-form reading.</Text>
      <Text variant="large">Large emphasis</Text>
      <Text variant="small">Small label</Text>
      <Text variant="muted">Muted helper text</Text>
      <Text variant="code">pnpm nx run ui:test</Text>
    </VStack>
  ),
};
