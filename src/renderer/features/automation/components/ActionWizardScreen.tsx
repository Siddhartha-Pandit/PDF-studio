import { Play, Plus } from 'lucide-react';
import { useState } from 'react';
import type { IToolRegistry } from '@shared/domain';
import {
  Button,
  Panel,
  ProgressDialog,
  Select,
  StepList,
  ToolWorkspace,
  type IStepItem,
} from '@renderer/design-system';

export interface IActionWizardScreenProps {
  readonly registry: IToolRegistry;
  readonly onBack: () => void;
}

export function ActionWizardScreen({
  registry,
  onBack,
}: IActionWizardScreenProps): JSX.Element {
  const availableTools = registry.getAll();
  const [selectedToolId, setSelectedToolId] = useState(
    availableTools[0]?.id ?? 'convert.ocr',
  );
  const [steps, setSteps] = useState<readonly IStepItem[]>([
    { id: 'w1', label: 'OCR Scan', description: 'Make scanned pages searchable', status: 'done' },
    {
      id: 'w2',
      label: 'Preflight',
      description: 'Validate PDF/A-2b archival profile',
      status: 'active',
    },
    {
      id: 'w3',
      label: 'Optimize & Compress',
      description: 'Downsample images to 150 DPI',
      status: 'pending',
    },
  ]);
  const [running, setRunning] = useState(false);

  const addStep = (): void => {
    const tool = registry.getById(selectedToolId);
    if (!tool) return;
    setSteps((prev) => [
      ...prev,
      {
        id: `w-${Date.now()}`,
        label: tool.label,
        description: tool.description,
        status: 'pending',
      },
    ]);
  };

  return (
    <ToolWorkspace
      title="Action Wizard"
      subtitle="Compose repeatable batch workflows from registered tools"
      onBack={onBack}
      actions={
        <Button
          size="sm"
          variant="primary"
          leadingIcon={<Play size={14} />}
          onClick={() => setRunning(true)}
        >
          Run Action
        </Button>
      }
    >
      <div className="mx-auto max-w-2xl space-y-4">
        <Panel className="p-4" scrollable={false}>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={selectedToolId} onValueChange={setSelectedToolId}>
              <Select.Trigger aria-label="Tool to add" size="sm" className="w-64">
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                {availableTools.map((tool) => (
                  <Select.Item key={tool.id} value={tool.id}>
                    {tool.label}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select>
            <Button
              size="sm"
              variant="secondary"
              leadingIcon={<Plus size={14} />}
              onClick={addStep}
            >
              Add Step
            </Button>
          </div>
          <StepList steps={steps} className="mt-4" />
        </Panel>
      </div>

      <ProgressDialog
        open={running}
        title="Executing Action Wizard"
        message="Running step 2 of 3..."
        progress={66}
        onCancel={() => setRunning(false)}
      />
    </ToolWorkspace>
  );
}
