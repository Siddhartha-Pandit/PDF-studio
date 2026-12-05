import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from './Button';
import { Popover } from './Popover';

const meta: Meta<typeof Popover> = {
  title: 'Primitives/Popover',
  component: Popover,
};

export default meta;
type Story = StoryObj<typeof Popover>;

export const Default: Story = {
  render: () => (
    <Popover>
      <Popover.Trigger asChild>
        <Button variant="secondary">Open Popover</Button>
      </Popover.Trigger>
      <Popover.Content>
        <p className="text-sm font-semibold text-primary">Page Properties</p>
        <p className="mt-1 text-xs text-muted">612 × 792 pt (US Letter)</p>
      </Popover.Content>
    </Popover>
  ),
};
