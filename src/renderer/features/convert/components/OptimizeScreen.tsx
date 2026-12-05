import { Minimize2 } from 'lucide-react';
import { useState } from 'react';
import {
  Badge,
  Button,
  Panel,
  Progress,
  PropertyRow,
  Select,
  Switch,
  ToolWorkspace,
} from '@renderer/design-system';

export interface IOptimizeScreenProps {
  readonly onBack: () => void;
}

export function OptimizeScreen({ onBack }: IOptimizeScreenProps): JSX.Element {
  const [preset, setPreset] = useState('balanced');
  const [stripMeta, setStripMeta] = useState(true);
  const [optimized, setOptimized] = useState(false);

  return (
    <ToolWorkspace
      title="Optimize & Compress"
      subtitle="Shrink PDF size via image downsampling and stream compression"
      onBack={onBack}
      actions={
        <Button
          size="sm"
          variant="primary"
          leadingIcon={<Minimize2 size={14} />}
          onClick={() => setOptimized(true)}
        >
          Compress PDF
        </Button>
      }
    >
      <Panel className="mx-auto max-w-xl space-y-3 p-4" scrollable={false}>
        <PropertyRow
          label="Compression Preset"
          control={
            <Select value={preset} onValueChange={setPreset}>
              <Select.Trigger aria-label="Compression Preset" size="sm" className="w-44">
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="screen">Smallest (72 DPI)</Select.Item>
                <Select.Item value="balanced">Balanced (150 DPI)</Select.Item>
                <Select.Item value="print">Print Quality (300 DPI)</Select.Item>
              </Select.Content>
            </Select>
          }
        />
        <PropertyRow
          label="Strip Unused Metadata"
          control={
            <Switch
              size="sm"
              checked={stripMeta}
              aria-label="Strip Unused Metadata"
              onCheckedChange={setStripMeta}
            />
          }
        />
        <div className="space-y-1.5 rounded-control border border-default bg-panel p-3 text-xs">
          <div className="flex items-center justify-between">
            <span>Estimated size reduction</span>
            <Badge variant={optimized ? 'accent' : 'neutral'}>2.4 MB -&gt; 680 KB (-72%)</Badge>
          </div>
          <Progress value={optimized ? 100 : 72} size="sm" label="Estimated savings" />
        </div>
      </Panel>
    </ToolWorkspace>
  );
}
