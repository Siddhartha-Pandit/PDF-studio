import type { Meta, StoryObj } from '@storybook/react-vite';
import { ScrollArea } from './ScrollArea';

const meta: Meta<typeof ScrollArea> = {
  title: 'Primitives/ScrollArea',
  component: ScrollArea,
};

export default meta;
type Story = StoryObj<typeof ScrollArea>;

export const Default: Story = {
  render: () => (
    <ScrollArea variant="surface" className="h-40 w-64 p-3">
      <div className="space-y-2 text-sm text-primary">
        {Array.from({ length: 16 }, (_, idx) => (
          <div key={idx} className="rounded-control border border-default px-2.5 py-1.5">
            Page {idx + 1}
          </div>
        ))}
      </div>
    </ScrollArea>
  ),
};
