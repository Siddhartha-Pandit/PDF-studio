import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from './Badge';

const meta: Meta<typeof Badge> = {
  title: 'Primitives/Badge',
  component: Badge,
};

export default meta;
type Story = StoryObj<typeof Badge>;

export const Variants: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="neutral">Read Mode</Badge>
      <Badge variant="accent">Editing</Badge>
      <Badge variant="subtle">Tagged</Badge>
      <Badge variant="outline">PDF/A-2b</Badge>
    </div>
  ),
};
