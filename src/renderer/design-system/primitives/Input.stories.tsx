import type { Meta, StoryObj } from '@storybook/react-vite';
import { Input } from './Input';

const meta: Meta<typeof Input> = {
  title: 'Primitives/Input',
  component: Input,
};

export default meta;
type Story = StoryObj<typeof Input>;

export const States: Story = {
  render: () => (
    <div className="flex max-w-xs flex-col gap-2">
      <Input placeholder="Document title..." />
      <Input variant="panel" size="sm" placeholder="Small panel input" />
      <Input tone="strong" defaultValue="Read-only value" disabled />
    </div>
  ),
};
