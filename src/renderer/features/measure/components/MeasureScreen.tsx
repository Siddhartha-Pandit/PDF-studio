import { Ruler } from 'lucide-react';
import { useState } from 'react';
import {
  Badge,
  Button,
  Input,
  Panel,
  PropertyRow,
  Select,
  ToolWorkspace,
} from '@renderer/design-system';

export interface IMeasureScreenProps {
  readonly onBack: () => void;
}

export function MeasureScreen({ onBack }: IMeasureScreenProps): JSX.Element {
  const [measureMode, setMeasureMode] = useState('distance');
  const [scaleRatio, setScaleRatio] = useState('1 in = 10 ft');

  return (
    <ToolWorkspace
      title="Measure Tool"
      subtitle="Calibrated distance, perimeter, and area measurements"
      onBack={onBack}
      actions={
        <Button size="sm" variant="primary" leadingIcon={<Ruler size={14} />}>
          Calibrate Scale
        </Button>
      }
    >
      <div className="mx-auto max-w-xl space-y-4">
        <Panel className="p-4" scrollable={false}>
          <PropertyRow
            label="Measurement Mode"
            control={
              <Select value={measureMode} onValueChange={setMeasureMode}>
                <Select.Trigger aria-label="Measurement mode" size="sm" className="w-40">
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  <Select.Item value="distance">Distance</Select.Item>
                  <Select.Item value="perimeter">Perimeter</Select.Item>
                  <Select.Item value="area">Area</Select.Item>
                </Select.Content>
              </Select>
            }
          />
          <PropertyRow
            label="Drawing Scale"
            control={
              <Input
                size="sm"
                aria-label="Drawing scale"
                className="w-40"
                value={scaleRatio}
                onChange={(e) => setScaleRatio(e.target.value)}
              />
            }
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="accent">Last Distance: 24.6 ft</Badge>
            <Badge variant="neutral">Area: 412.0 sq ft</Badge>
          </div>
        </Panel>
      </div>
    </ToolWorkspace>
  );
}
