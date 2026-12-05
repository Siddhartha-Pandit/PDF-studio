import { FileCheck } from 'lucide-react';
import { useState } from 'react';
import {
  Badge,
  Button,
  Panel,
  PropertyRow,
  Select,
  ToolWorkspace,
} from '@renderer/design-system';

export interface IPreflightScreenProps {
  readonly onBack: () => void;
}

export function PreflightScreen({ onBack }: IPreflightScreenProps): JSX.Element {
  const [profile, setProfile] = useState('pdfa-2b');
  const [validated, setValidated] = useState(false);

  return (
    <ToolWorkspace
      title="Preflight"
      subtitle="Verify PDF/A, PDF/X, and PDF/E standards compliance"
      onBack={onBack}
      actions={
        <Button
          size="sm"
          variant="primary"
          leadingIcon={<FileCheck size={14} />}
          onClick={() => setValidated(true)}
        >
          Analyze &amp; Fix
        </Button>
      }
    >
      <Panel className="mx-auto max-w-xl space-y-3 p-4" scrollable={false}>
        <PropertyRow
          label="Validation Profile"
          control={
            <Select value={profile} onValueChange={setProfile}>
              <Select.Trigger aria-label="Preflight profile" size="sm" className="w-48">
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="pdfa-2b">PDF/A-2b (Archival)</Select.Item>
                <Select.Item value="pdfx-4">PDF/X-4 (Print)</Select.Item>
                <Select.Item value="pdfe-1">PDF/E-1 (Engineering)</Select.Item>
              </Select.Content>
            </Select>
          }
        />
        <div className="space-y-2 rounded-control border border-default bg-panel p-3 text-xs">
          <div className="flex items-center justify-between">
            <span>Embedded fonts check</span>
            <Badge variant="subtle">Pass</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span>Output intent &amp; ICC profile</span>
            <Badge variant={validated ? 'accent' : 'neutral'}>
              {validated ? 'Compliant' : 'Pending'}
            </Badge>
          </div>
        </div>
      </Panel>
    </ToolWorkspace>
  );
}
