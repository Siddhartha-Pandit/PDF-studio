import { Printer } from 'lucide-react';
import { useState } from 'react';
import {
  Badge,
  Button,
  Panel,
  PropertyRow,
  Switch,
  ToolWorkspace,
} from '@renderer/design-system';

export interface IPrintProductionScreenProps {
  readonly onBack: () => void;
}

export function PrintProductionScreen({ onBack }: IPrintProductionScreenProps): JSX.Element {
  const [cyan, setCyan] = useState(true);
  const [magenta, setMagenta] = useState(true);
  const [yellow, setYellow] = useState(true);
  const [black, setBlack] = useState(true);
  const [showBleed, setShowBleed] = useState(true);

  return (
    <ToolWorkspace
      title="Print Production"
      subtitle="CMYK ink separations, overprint preview, and Trim/Bleed boxes"
      onBack={onBack}
      actions={
        <Button size="sm" variant="primary" leadingIcon={<Printer size={14} />}>
          Export Press PDF
        </Button>
      }
    >
      <div className="mx-auto grid max-w-3xl grid-cols-1 gap-4 md:grid-cols-2">
        <Panel className="p-4" scrollable={false}>
          <Panel.Header title="Ink Plates (CMYK)" />
          <PropertyRow
            label="Process Cyan"
            control={<Switch size="sm" checked={cyan} aria-label="Cyan" onCheckedChange={setCyan} />}
          />
          <PropertyRow
            label="Process Magenta"
            control={
              <Switch size="sm" checked={magenta} aria-label="Magenta" onCheckedChange={setMagenta} />
            }
          />
          <PropertyRow
            label="Process Yellow"
            control={
              <Switch size="sm" checked={yellow} aria-label="Yellow" onCheckedChange={setYellow} />
            }
          />
          <PropertyRow
            label="Process Black"
            control={<Switch size="sm" checked={black} aria-label="Black" onCheckedChange={setBlack} />}
          />
        </Panel>

        <Panel className="p-4" scrollable={false}>
          <Panel.Header title="Page Boxes & Marks" />
          <PropertyRow
            label="Show Trim & Bleed Boxes"
            control={
              <Switch
                size="sm"
                checked={showBleed}
                aria-label="Show Trim & Bleed Boxes"
                onCheckedChange={setShowBleed}
              />
            }
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="neutral">Trim: 8.5 × 11 in</Badge>
            <Badge variant="neutral">Bleed: 0.125 in</Badge>
            <Badge variant="subtle">Total Ink: 240%</Badge>
          </div>
        </Panel>
      </div>
    </ToolWorkspace>
  );
}
