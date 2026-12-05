import { Accessibility } from 'lucide-react';
import { useState } from 'react';
import { Badge, Button, Panel, StepList, ToolWorkspace } from '@renderer/design-system';

export interface IAccessibilityScreenProps {
  readonly onBack: () => void;
}

export function AccessibilityScreen({ onBack }: IAccessibilityScreenProps): JSX.Element {
  const [checked, setChecked] = useState(false);

  return (
    <ToolWorkspace
      title="Accessibility Checker"
      subtitle="Audit PDF/UA compliance, document tags, alt text, and reading order"
      onBack={onBack}
      actions={
        <Button
          size="sm"
          variant="primary"
          leadingIcon={<Accessibility size={14} />}
          onClick={() => setChecked(true)}
        >
          Run Full Check
        </Button>
      }
    >
      <div className="mx-auto max-w-2xl space-y-4">
        <Panel className="p-4" scrollable={false}>
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-semibold text-primary">PDF/UA Audit Summary</span>
            <Badge variant={checked ? 'accent' : 'neutral'}>
              {checked ? '1 issue to fix' : 'Ready to audit'}
            </Badge>
          </div>
          <StepList
            steps={[
              { id: 'a1', label: 'Tagged PDF Structure', status: 'done' },
              { id: 'a2', label: 'Primary Document Language (en-US)', status: 'done' },
              {
                id: 'a3',
                label: 'Figure Alternate Text',
                description: 'Page 2 figure missing alt description',
                status: 'error',
              },
              { id: 'a4', label: 'Logical Reading Order', status: 'done' },
            ]}
          />
        </Panel>
      </div>
    </ToolWorkspace>
  );
}
