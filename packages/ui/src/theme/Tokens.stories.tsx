import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import { tokens, type SemanticColor } from '@universal-ds/tokens';
import { Box } from '../index';
import { Heading } from '../components/heading/Heading';
import { HStack, VStack } from '../components/stack/Stack';
import { Text } from '../components/text/Text';
import { useResolvedColorScheme } from './color-scheme';

/** Live view of the semantic color tokens for the active theme. */
function SemanticColors() {
  const scheme = useResolvedColorScheme();
  const colors = Object.keys(tokens.color.light) as SemanticColor[];
  return (
    <VStack gap={4}>
      <Heading level={3}>Semantic colors</Heading>
      <HStack gap={4} wrap align="start">
        {colors.map((name) => (
          <VStack key={name} gap={1} className="w-36">
            <Box
              className="h-14 rounded-lg border border-border"
              style={{ backgroundColor: `var(--uds-${name})` }}
            />
            <Text variant="small">{name}</Text>
            <Text variant="muted">{tokens.color[scheme][name]}</Text>
          </VStack>
        ))}
      </HStack>
    </VStack>
  );
}

function Radii() {
  return (
    <VStack gap={4}>
      <Heading level={3}>Radius</Heading>
      <HStack gap={4} wrap>
        {Object.entries(tokens.radius).map(([name, px]) => (
          <VStack key={name} gap={1} align="center">
            <Box className="h-16 w-16 border border-border bg-muted" style={{ borderRadius: px }} />
            <Text variant="muted">
              {name} · {px}px
            </Text>
          </VStack>
        ))}
      </HStack>
    </VStack>
  );
}

const meta = {
  title: 'Foundations/Tokens',
  parameters: { layout: 'padded' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Colors: Story = { render: () => <SemanticColors /> };
export const Radius: Story = { render: () => <Radii /> };
