import type { Meta, StoryObj } from '@storybook/react-vite';
import { Checkbox } from './Checkbox';

const meta: Meta<typeof Checkbox> = {
  title: 'Primitives/Checkbox',
  component: Checkbox,
};

export default meta;
type Story = StoryObj<typeof Checkbox>;

export const States: Story = {
  render: () => (
    <div className="flex items-center gap-4">
      <label className="inline-flex items-center gap-2 text-sm text-primary">
        <Checkbox aria-label="Unchecked" />
        Unchecked
      </label>
      <label className="inline-flex items-center gap-2 text-sm text-primary">
        <Checkbox defaultChecked aria-label="Checked" />
        Checked
      </label>
      <label className="inline-flex items-center gap-2 text-sm text-primary">
        <Checkbox checked="indeterminate" aria-label="Indeterminate" />
        Mixed
      </label>
    </div>
  ),
};
