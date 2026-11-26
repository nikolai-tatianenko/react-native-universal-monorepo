import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import { fn } from 'storybook/test';
import { Text } from '../text/Text';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './Tabs';

const meta = {
  title: 'Components/Tabs',
  component: Tabs,
  args: { defaultValue: 'overview', onValueChange: fn(), className: 'w-96' },
  argTypes: { orientation: { control: 'inline-radio', options: ['horizontal', 'vertical'] } },
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

const panels = [
  { value: 'overview', label: 'Overview', body: 'Usage this month and recent activity.' },
  { value: 'members', label: 'Members', body: 'People who can open this workspace.' },
  { value: 'settings', label: 'Settings', body: 'Name, region and danger zone.' },
];

export const Default: Story = {
  render: (args) => (
    <Tabs {...args}>
      <TabsList aria-label="Workspace">
        {panels.map((p) => (
          <TabsTrigger key={p.value} value={p.value}>
            {p.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {panels.map((p) => (
        <TabsContent key={p.value} value={p.value}>
          <Text>{p.body}</Text>
        </TabsContent>
      ))}
    </Tabs>
  ),
};

export const Vertical: Story = {
  ...Default,
  args: { orientation: 'vertical', className: 'w-96 flex-row gap-4' },
};

export const WithDisabledTab: Story = {
  render: (args) => (
    <Tabs {...args}>
      <TabsList aria-label="Workspace">
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="members" disabled>
          Members
        </TabsTrigger>
        <TabsTrigger value="settings">Settings</TabsTrigger>
      </TabsList>
      <TabsContent value="overview">
        <Text>Members are managed by your admin.</Text>
      </TabsContent>
      <TabsContent value="settings">
        <Text>Name, region and danger zone.</Text>
      </TabsContent>
    </Tabs>
  ),
};
