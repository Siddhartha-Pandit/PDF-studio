import type { Meta, StoryObj } from '@storybook/react-vite';
import { Slider } from './Slider';

const meta: Meta<typeof Slider> = {
  title: 'Primitives/Slider',
  component: Slider,
};

export default meta;
type Story = StoryObj<typeof Slider>;

export const Default: Story = {
  render: () => (
    <div className="max-w-xs space-y-4">
      <Slider defaultValue={[65]} max={100} step={5} thumbLabel="Opacity" />
      <Slider size="sm" defaultValue={[30]} max={100} thumbLabel="Stroke width" />
    </div>
  ),
};
