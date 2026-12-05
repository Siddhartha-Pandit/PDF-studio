import type { Meta, StoryObj } from '@storybook/react-vite';
import { Select } from './Select';

const meta: Meta<typeof Select> = {
  title: 'Primitives/Select',
  component: Select,
};

export default meta;
type Story = StoryObj<typeof Select>;

export const Default: Story = {
  render: () => (
    <div className="max-w-xs">
      <Select defaultValue="fit-width">
        <Select.Trigger aria-label="Zoom mode">
          <Select.Value />
        </Select.Trigger>
        <Select.Content>
          <Select.Item value="fit-width">Fit Width</Select.Item>
          <Select.Item value="fit-page">Fit Page</Select.Item>
          <Select.Item value="100">100%</Select.Item>
        </Select.Content>
      </Select>
    </div>
  ),
};
