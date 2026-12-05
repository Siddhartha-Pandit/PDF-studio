import type { Meta, StoryObj } from '@storybook/react-vite';
import { Tabs } from './Tabs';

const meta: Meta<typeof Tabs> = {
  title: 'Primitives/Tabs',
  component: Tabs,
};

export default meta;
type Story = StoryObj<typeof Tabs>;

export const Default: Story = {
  render: () => (
    <Tabs defaultValue="thumbs">
      <Tabs.List>
        <Tabs.Trigger value="thumbs">Thumbnails</Tabs.Trigger>
        <Tabs.Trigger value="outline">Outline</Tabs.Trigger>
        <Tabs.Trigger value="annotations">Annotations</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="thumbs" className="text-sm text-secondary">
        Page thumbnails list
      </Tabs.Content>
      <Tabs.Content value="outline" className="text-sm text-secondary">
        Document bookmarks tree
      </Tabs.Content>
      <Tabs.Content value="annotations" className="text-sm text-secondary">
        Highlights and notes
      </Tabs.Content>
    </Tabs>
  ),
};
