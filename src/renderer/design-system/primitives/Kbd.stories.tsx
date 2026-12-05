import type { Meta, StoryObj } from '@storybook/react-vite';
import { Kbd } from './Kbd';

const meta: Meta<typeof Kbd> = {
  title: 'Primitives/Kbd',
  component: Kbd,
};

export default meta;
type Story = StoryObj<typeof Kbd>;

export const Default: Story = {
  render: () => (
    <div className="flex items-center gap-2">
      <Kbd>Ctrl+E</Kbd>
      <Kbd>Ctrl+K</Kbd>
      <Kbd variant="panel" size="md">
        Esc
      </Kbd>
    </div>
  ),
};
