import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { ANNOTATION_COLORS, type AnnotationColorId } from '../tokens';
import { ColorSwatch } from './ColorSwatch';

const meta: Meta<typeof ColorSwatch> = {
  title: 'Primitives/ColorSwatch',
  component: ColorSwatch,
};

export default meta;
type Story = StoryObj<typeof ColorSwatch>;

function SwatchPicker(): JSX.Element {
  const [selected, setSelected] = useState<AnnotationColorId>('yellow');
  return (
    <div className="flex items-center gap-2.5">
      {ANNOTATION_COLORS.map((swatch) => (
        <ColorSwatch
          key={swatch.id}
          color={swatch.hex}
          label={swatch.id}
          selected={selected === swatch.id}
          onClick={() => setSelected(swatch.id)}
        />
      ))}
    </div>
  );
}

export const AnnotationPalette: Story = {
  render: () => <SwatchPicker />,
};
