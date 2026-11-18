import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import { Badge } from '../badge/Badge';
import { Button } from '../button/Button';
import { Input } from '../input/Input';
import { Label } from '../label/Label';
import { HStack, VStack } from '../stack/Stack';
import { Switch } from '../switch/Switch';
import { Text } from '../text/Text';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from './Card';

const meta = {
  title: 'Components/Card',
  component: Card,
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Card className="w-80">
      <CardHeader>
        <HStack justify="between">
          <CardTitle>Pro plan</CardTitle>
          <Badge variant="success">Active</Badge>
        </HStack>
        <CardDescription>Everything in Free, plus sync across devices.</CardDescription>
      </CardHeader>
      <CardContent>
        <Text variant="large">$12 / month</Text>
      </CardContent>
      <CardFooter>
        <Button fullWidth>Upgrade</Button>
      </CardFooter>
    </Card>
  ),
};

export const SignInForm: Story = {
  render: () => (
    <Card className="w-96">
      <CardHeader>
        <CardTitle>Sign in</CardTitle>
        <CardDescription>Use your work email to continue.</CardDescription>
      </CardHeader>
      <CardContent>
        <VStack gap={4}>
          <VStack gap={2}>
            <Label nativeID="email-label" required>
              Email
            </Label>
            <Input
              aria-labelledby="email-label"
              placeholder="you@company.com"
              keyboardType="email-address"
              autoComplete="email"
            />
          </VStack>
          <HStack justify="between">
            <Label nativeID="remember-label">Remember me</Label>
            <Switch aria-labelledby="remember-label" defaultChecked />
          </HStack>
        </VStack>
      </CardContent>
      <CardFooter>
        <Button variant="outline">Cancel</Button>
        <Button className="flex-1">Continue</Button>
      </CardFooter>
    </Card>
  ),
};
