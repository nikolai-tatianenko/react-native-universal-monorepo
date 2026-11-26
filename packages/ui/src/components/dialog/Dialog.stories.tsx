import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import { Input } from '../input/Input';
import { Label } from '../label/Label';
import { VStack } from '../stack/Stack';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './Dialog';

const meta = {
  title: 'Components/Dialog',
  component: Dialog,
  // The modal renders in a portal; give the story room so the Canvas board frame shows it.
  decorators: [
    (Story) => <VStack className="min-h-96 items-center justify-center">{Story()}</VStack>,
  ],
} satisfies Meta<typeof Dialog>;

export default meta;
type Story = StoryObj<typeof meta>;

function EditProfile() {
  return (
    <>
      <DialogTrigger variant="outline">Edit profile</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>Changes are visible to your team.</DialogDescription>
        </DialogHeader>
        <VStack gap={2}>
          <Label nativeID="dialog-name-label">Name</Label>
          <Input aria-labelledby="dialog-name-label" defaultValue="Ada Lovelace" />
        </VStack>
        <DialogFooter>
          <DialogClose>Cancel</DialogClose>
          <DialogClose variant="primary">Save</DialogClose>
        </DialogFooter>
      </DialogContent>
    </>
  );
}

export const Default: Story = {
  render: () => (
    <Dialog>
      <EditProfile />
    </Dialog>
  ),
};

export const Open: Story = {
  render: () => (
    <Dialog defaultOpen>
      <EditProfile />
    </Dialog>
  ),
};

export const Destructive: Story = {
  render: () => (
    <Dialog defaultOpen>
      <DialogTrigger variant="danger">Delete project</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete this project?</DialogTitle>
          <DialogDescription>
            All of its files are removed for everyone. This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose>Cancel</DialogClose>
          <DialogClose variant="danger">Delete</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
};
