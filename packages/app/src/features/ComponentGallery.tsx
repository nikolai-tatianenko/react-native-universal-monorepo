import { useState } from 'react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  HStack,
  Input,
  Label,
  Separator,
  Switch,
  Text,
  VStack,
} from '@universal-ds/ui';

/** A tour of the component library, identical on every platform. */
export function ComponentGallery() {
  const [email, setEmail] = useState('');
  const [notifications, setNotifications] = useState(true);
  const invalid = email.length > 0 && !email.includes('@');

  return (
    <VStack gap={6}>
      <VStack gap={3}>
        <Text variant="small">Buttons</Text>
        <HStack gap={2} wrap>
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button loading>Saving</Button>
        </HStack>
      </VStack>

      <VStack gap={3}>
        <Text variant="small">Badges and avatars</Text>
        <HStack gap={2} wrap>
          <Badge>New</Badge>
          <Badge variant="success">Passing</Badge>
          <Badge variant="warning">Review</Badge>
          <Badge variant="danger">Blocked</Badge>
          <Badge variant="info">Info</Badge>
          <Badge variant="outline">Draft</Badge>
        </HStack>
        <HStack gap={2}>
          <Avatar name="Ada Lovelace" size="sm" />
          <Avatar name="Grace Hopper" />
          <Avatar name="Alan Turing" size="lg" />
        </HStack>
      </VStack>

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
          <CardDescription>Forms use the same tokens on every platform.</CardDescription>
        </CardHeader>
        <CardContent>
          <VStack gap={4}>
            <VStack gap={2}>
              <Label nativeID="gallery-email" required>
                Email
              </Label>
              <Input
                aria-labelledby="gallery-email"
                placeholder="you@company.com"
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
                invalid={invalid}
              />
              {invalid ? (
                <Text variant="muted" className="text-danger">
                  Enter a valid email address.
                </Text>
              ) : null}
            </VStack>
            <Separator />
            <HStack justify="between">
              <VStack gap={1} className="flex-1">
                <Label nativeID="gallery-notifications">Notifications</Label>
                <Text variant="muted">Product updates and release notes.</Text>
              </VStack>
              <Switch
                aria-labelledby="gallery-notifications"
                checked={notifications}
                onCheckedChange={setNotifications}
              />
            </HStack>
          </VStack>
        </CardContent>
        <CardFooter>
          <Button variant="outline">Cancel</Button>
          <Button className="flex-1" disabled={invalid || email.length === 0}>
            Save
          </Button>
        </CardFooter>
      </Card>
    </VStack>
  );
}
