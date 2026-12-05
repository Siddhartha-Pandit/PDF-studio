import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from './Button';
import { Menu } from './Menu';

const meta: Meta<typeof Menu> = {
  title: 'Primitives/Menu',
  component: Menu,
};

export default meta;
type Story = StoryObj<typeof Menu>;

export const Default: Story = {
  render: () => (
    <Menu>
      <Menu.Trigger asChild>
        <Button variant="secondary">Document Menu</Button>
      </Menu.Trigger>
      <Menu.Content>
        <Menu.Label>Actions</Menu.Label>
        <Menu.Item>
          Open PDF <Menu.Shortcut>Ctrl+O</Menu.Shortcut>
        </Menu.Item>
        <Menu.Item>
          Save <Menu.Shortcut>Ctrl+S</Menu.Shortcut>
        </Menu.Item>
        <Menu.Separator />
        <Menu.Item>Print</Menu.Item>
      </Menu.Content>
    </Menu>
  ),
};
