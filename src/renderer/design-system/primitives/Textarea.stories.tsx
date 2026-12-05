import type { Meta, StoryObj } from '@storybook/react-vite';
import { Textarea } from './Textarea';

const meta: Meta<typeof Textarea> = {
  title: 'Primitives/Textarea',
  component: Textarea,
};

export default meta;
type Story = StoryObj<typeof Textarea>;

export const Variants: Story = {
  render: () => (
    <div className="flex max-w-sm flex-col gap-2">
      <Textarea placeholder="Add annotation note..." />
      <Textarea variant="panel" size="sm" placeholder="Compact note..." />
      <Textarea tone="strong" defaultValue="Locked comment" disabled />
    </div>
  ),
};
