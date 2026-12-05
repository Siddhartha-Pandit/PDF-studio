import type { Meta, StoryObj } from '@storybook/react-vite';
import { Bookmark, Highlighter, Search } from 'lucide-react';
import { IconButton } from './IconButton';

const meta: Meta<typeof IconButton> = {
  title: 'Primitives/IconButton',
  component: IconButton,
};

export default meta;
type Story = StoryObj<typeof IconButton>;

export const Variants: Story = {
  render: () => (
    <div className="flex items-center gap-2">
      <IconButton aria-label="Search" variant="ghost">
        <Search size={16} />
      </IconButton>
      <IconButton aria-label="Bookmark" variant="secondary">
        <Bookmark size={16} />
      </IconButton>
      <IconButton aria-label="Highlight" variant="primary">
        <Highlighter size={16} />
      </IconButton>
      <IconButton aria-label="Active tool" variant="ghost" active>
        <Highlighter size={16} />
      </IconButton>
    </div>
  ),
};
