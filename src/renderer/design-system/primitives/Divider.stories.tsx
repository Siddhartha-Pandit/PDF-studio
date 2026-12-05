import type { Meta, StoryObj } from '@storybook/react-vite';
import { Divider } from './Divider';

const meta: Meta<typeof Divider> = {
  title: 'Primitives/Divider',
  component: Divider,
};

export default meta;
type Story = StoryObj<typeof Divider>;

export const Orientations: Story = {
  render: () => (
    <div className="space-y-4">
      <Divider />
      <Divider tone="strong" />
      <div className="flex h-8 items-center gap-3 text-sm text-secondary">
        <span>Page 1</span>
        <Divider orientation="vertical" />
        <span>100%</span>
      </div>
    </div>
  ),
};
