import { useState } from 'react';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  HStack,
  Select,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Text,
  TextField,
  Tooltip,
  VStack,
  toast,
  type SelectOption,
} from '@universal-ds/ui';

const regions: SelectOption[] = [
  { value: 'eu', label: 'Europe' },
  { value: 'us', label: 'United States' },
  { value: 'apac', label: 'Asia Pacific', disabled: true },
];

const panels = [
  { value: 'overview', label: 'Overview', body: 'Usage this month and recent activity.' },
  { value: 'members', label: 'Members', body: 'People who can open this workspace.' },
  { value: 'settings', label: 'Settings', body: 'Name, region and danger zone.' },
];

/**
 * The overlay and form components (Tabs, Select, Checkbox, Text Field, Tooltip, Dialog, Toast),
 * so every target, native included, exercises them. Toasts need a <Toaster> in the host screen.
 */
export function InteractiveGallery() {
  const [name, setName] = useState('');
  const [region, setRegion] = useState<string | undefined>(undefined);
  const [terms, setTerms] = useState(false);

  return (
    <VStack gap={6}>
      <VStack gap={3}>
        <Text variant="small">Tabs</Text>
        <Tabs defaultValue="overview" testID="gallery-tabs">
          <TabsList aria-label="Workspace">
            {panels.map((p) => (
              <TabsTrigger key={p.value} value={p.value} testID={`tab-${p.value}`}>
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
      </VStack>

      <Card>
        <CardHeader>
          <CardTitle>Workspace</CardTitle>
          <CardDescription>Text field, select and checkbox.</CardDescription>
        </CardHeader>
        <CardContent>
          <VStack gap={4}>
            <TextField
              label="Workspace name"
              placeholder="Acme"
              helperText="Shown to everyone you invite."
              value={name}
              onChangeText={setName}
              testID="gallery-workspace-name"
            />
            <Select
              aria-label="Region"
              placeholder="Pick a region"
              options={regions}
              value={region}
              onValueChange={setRegion}
              testID="gallery-region"
            />
            <Checkbox
              label="Accept the terms"
              checked={terms}
              onCheckedChange={setTerms}
              testID="gallery-terms"
            />
          </VStack>
        </CardContent>
      </Card>

      <VStack gap={3}>
        <Text variant="small">Overlays</Text>
        <HStack gap={2} wrap>
          <Tooltip content="Copy the link to your clipboard">
            <Button variant="outline" testID="gallery-tooltip-trigger">
              Copy link
            </Button>
          </Tooltip>
          <Dialog>
            <DialogTrigger variant="outline" testID="gallery-dialog-trigger">
              Edit profile
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Edit profile</DialogTitle>
                <DialogDescription>Changes are visible to your team.</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose testID="gallery-dialog-cancel">Cancel</DialogClose>
                <DialogClose variant="primary">Save</DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Button
            variant="secondary"
            testID="gallery-toast-trigger"
            onPress={() => toast.success({ title: 'Saved', description: 'Your changes are live.' })}
          >
            Show toast
          </Button>
        </HStack>
      </VStack>
    </VStack>
  );
}
