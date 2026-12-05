import type { Meta, StoryObj } from '@storybook/react-vite';
import { Progress } from './Progress';

const meta: Meta<typeof Progress> = {
  title: 'Primitives/Progress',
  component: Progress,
};

export default meta;
type Story = StoryObj<typeof Progress>;

export const States: Story = {
  render: () => (
    <div className="max-w-xs space-y-3">
      <Progress value={25} size="sm" label="Reading progress" />
      <Progress value={68} size="md" label="OCR progress" />
      <Progress size="lg" label="Indeterminate task" />
    </div>
  ),
};
