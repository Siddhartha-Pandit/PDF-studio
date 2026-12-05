import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button } from './Button';
import { Toast } from './Toast';

const meta: Meta<typeof Toast> = {
  title: 'Primitives/Toast',
  component: Toast,
};

export default meta;
type Story = StoryObj<typeof Toast>;

function ToastDemo(): JSX.Element {
  const [open, setOpen] = useState(true);
  return (
    <div>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Show Toast
      </Button>
      <Toast open={open} onOpenChange={setOpen}>
        <div className="flex flex-col gap-0.5">
          <Toast.Title>Document saved</Toast.Title>
          <Toast.Description>Annotations written atomically.</Toast.Description>
        </div>
        <Toast.Close />
      </Toast>
    </div>
  );
}

export const Default: Story = {
  render: () => <ToastDemo />,
};
