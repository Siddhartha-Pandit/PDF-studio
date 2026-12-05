import { EyeOff } from 'lucide-react';
import { useState } from 'react';
import type { IRedactionMark } from '@shared/domain';
import {
  Badge,
  Button,
  ConfirmDialog,
  StepList,
  ToolWorkspace,
  type IStepItem,
} from '@renderer/design-system';

export interface IRedactScreenProps {
  readonly onBack: () => void;
}

export function RedactScreen({ onBack }: IRedactScreenProps): JSX.Element {
  const [marks, setMarks] = useState<readonly IRedactionMark[]>([
    { id: 'r1', pageNumber: 1, text: 'SSN: 123-45-6789', reason: 'PII', status: 'marked' },
    { id: 'r2', pageNumber: 3, text: 'Account #9941-2201', reason: 'Financial', status: 'reviewed' },
  ]);
  const [stage, setStage] = useState<'mark' | 'review' | 'apply'>('mark');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const steps: readonly IStepItem[] = [
    {
      id: 'mark',
      label: '1. Mark for Redaction',
      description: 'Select sensitive text, regions, or regex patterns',
      status: stage === 'mark' ? 'active' : 'done',
    },
    {
      id: 'review',
      label: '2. Review Marks',
      description: `${marks.length} marks pending inspection`,
      status: stage === 'review' ? 'active' : stage === 'apply' ? 'done' : 'pending',
    },
    {
      id: 'apply',
      label: '3. Apply Permanently',
      description: 'Remove underlying text, vectors, and metadata',
      status: stage === 'apply' ? 'done' : 'pending',
    },
  ];

  const handleApply = (): void => {
    setMarks((prev) => prev.map((m) => ({ ...m, status: 'applied' })));
    setStage('apply');
    setConfirmOpen(false);
  };

  return (
    <ToolWorkspace
      title="Redact"
      subtitle="Mark -> Review -> Apply permanent content removal"
      onBack={onBack}
      actions={
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setStage('review')}
            disabled={stage !== 'mark'}
          >
            Review Marks
          </Button>
          <Button
            size="sm"
            variant="primary"
            leadingIcon={<EyeOff size={14} />}
            onClick={() => setConfirmOpen(true)}
            disabled={stage === 'apply'}
          >
            Apply Redactions
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <StepList steps={steps} />
        <div className="space-y-2 lg:col-span-2">
          {marks.map((mark) => (
            <div
              key={mark.id}
              className="flex items-center justify-between rounded-control border border-default bg-surface px-3 py-2.5 text-sm"
            >
              <div>
                <p className="font-mono font-medium text-primary">{mark.text}</p>
                <p className="text-xs text-muted">
                  Page {mark.pageNumber} • {mark.reason}
                </p>
              </div>
              <Badge variant={mark.status === 'applied' ? 'accent' : 'neutral'}>
                {mark.status}
              </Badge>
            </div>
          ))}
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Permanently apply redactions?"
        description="Applied redactions strip underlying PDF text and cannot be undone once saved."
        confirmLabel="Apply Permanently"
        onConfirm={handleApply}
      />
    </ToolWorkspace>
  );
}
