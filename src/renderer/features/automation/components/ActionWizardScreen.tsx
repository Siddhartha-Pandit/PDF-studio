import { Play, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { IDocumentTab, IToolRegistry } from '@shared/domain';
import {
  Badge,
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
  readonly activeTab?: IDocumentTab | null;
  readonly isRealPdf?: boolean;
  readonly onOpenOutputFile?: (filePath: string) => Promise<void>;
  readonly onBack: () => void;
}

interface ILocalActionStep extends IStepItem {
  readonly toolId: string;
}

const DEFAULT_ACTION_STEPS: readonly ILocalActionStep[] = [
  {
    id: 'w1',
    toolId: 'pro.preflight',
    label: 'Preflight (PDF/A-2b)',
    description: 'Validate and auto-fix PDF/A-2b archival compliance',
    status: 'pending',
  },
  {
    id: 'w2',
    toolId: 'protect.sanitize',
    label: 'Sanitize Document',
    description: 'Remove metadata, JavaScript, embedded files, and hidden layers',
    status: 'pending',
  },
  {
    id: 'w3',
    toolId: 'convert.optimize',
    label: 'Optimize & Compress',
    description: 'Strip unused objects and optimize PDF streams',
    status: 'pending',
  },
];

export function ActionWizardScreen({
  registry,
  activeTab,
  isRealPdf = false,
  onOpenOutputFile,
  onBack,
}: IActionWizardScreenProps): JSX.Element {
  const availableTools = registry.getAll();
  const [selectedToolId, setSelectedToolId] = useState(
    availableTools.find((t) => t.id === 'pro.preflight')?.id ?? availableTools[0]?.id ?? 'pro.preflight',
  );
  const [steps, setSteps] = useState<readonly ILocalActionStep[]>(DEFAULT_ACTION_STEPS);
  const [running, setRunning] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const addStep = (): void => {
    const tool = registry.getById(selectedToolId);
    if (!tool) return;
    setSteps((prev) => [
      ...prev,
      {
        id: `w-${Date.now()}`,
        toolId: tool.id,
        label: tool.label,
        description: tool.description,
        status: 'pending',
      },
    ]);
  };

  const removeLastStep = (): void => {
    setSteps((prev) => prev.slice(0, -1));
  };

  const handleRun = async (): Promise<void> => {
    if (steps.length === 0) return;

    if (
      !isRealPdf ||
      !activeTab?.filePath ||
      !window.pdfStudio?.pro ||
      !window.pdfStudio?.editing
    ) {
      setSteps((prev) => prev.map((s) => ({ ...s, status: 'done' })));
      setStatusMessage('Sample mode: executed preview sequence. Open a real PDF via Ctrl+O to run on disk.');
      return;
    }

    const stem = activeTab.title.replace(/\.pdf$/i, '');
    const picked = await window.pdfStudio.editing.pickSavePdf(`${stem}-action.pdf`);
    if (!picked.ok || !picked.value) return;

    setRunning(true);
    setStatusMessage(null);
    setSteps((prev) => prev.map((s, idx) => ({ ...s, status: idx === 0 ? 'active' : 'pending' })));

    const res = await window.pdfStudio.pro.runAutomation({
      documentId: activeTab.id,
      filePath: activeTab.filePath,
      stepIds: steps.map((s) => s.toolId),
      outputPath: picked.value,
    });
    setRunning(false);

    if (!res.ok) {
      setStatusMessage(res.error.message);
      return;
    }

    setSteps((prev) =>
      prev.map((step, idx) => {
        const result = res.value.executedSteps[idx];
        return {
          ...step,
          description: result?.message ?? step.description,
          status: result?.ok ? 'done' : 'error',
        };
      }),
    );

    const passedCount = res.value.executedSteps.filter((s) => s.ok).length;
    setStatusMessage(
      `Completed ${passedCount}/${res.value.executedSteps.length} step(s) -> ${res.value.outputPath}`,
    );
    if (onOpenOutputFile) {
      await onOpenOutputFile(res.value.outputPath);
    }
  };

  return (
    <ToolWorkspace
      title="Action Wizard"
      subtitle="Compose and execute repeatable batch workflows from registered tools"
      onBack={onBack}
      actions={
        <Button
          size="sm"
          variant="primary"
          leadingIcon={<Play size={14} />}
          disabled={running || steps.length === 0}
          onClick={() => void handleRun()}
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
            <Button
              size="sm"
              variant="ghost"
              disabled={steps.length === 0}
              leadingIcon={<Trash2 size={13} />}
              onClick={removeLastStep}
            >
              Remove Last
            </Button>
          </div>
          <StepList steps={steps} className="mt-4" />
          {statusMessage ? (
            <div className="mt-3">
              <Badge variant="accent">{statusMessage}</Badge>
            </div>
          ) : null}
        </Panel>
      </div>

      <ProgressDialog
        open={running}
        title="Executing Action Wizard"
        message={`Running ${steps.length} workflow step(s)...`}
        progress={60}
        onCancel={() => setRunning(false)}
      />
    </ToolWorkspace>
  );
}
