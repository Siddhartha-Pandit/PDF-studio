import { AlertCircle, Check, Circle } from 'lucide-react';
import { forwardRef, type HTMLAttributes } from 'react';
import { Spinner } from '@renderer/design-system/primitives';
import { cn } from '@renderer/lib';

export type StepStatus = 'pending' | 'active' | 'done' | 'error';

export interface IStepItem {
  readonly id: string;
  readonly label: string;
  readonly description?: string;
  readonly status: StepStatus;
}

export interface IStepListProps extends HTMLAttributes<HTMLOListElement> {
  readonly steps: readonly IStepItem[];
}

export const StepList = forwardRef<HTMLOListElement, IStepListProps>(function StepList(
  { className, steps, ...props },
  ref,
) {
  return (
    <ol ref={ref} className={cn('flex flex-col gap-2', className)} {...props}>
      {steps.map((step, index) => (
        <li
          key={step.id}
          className={cn(
            'flex items-start gap-2.5 rounded-control border px-3 py-2 text-sm',
            step.status === 'active'
              ? 'border-accent bg-accent-subtle'
              : 'border-default bg-surface',
          )}
        >
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
            {renderStepIcon(step.status, index)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-medium text-primary">{step.label}</p>
            {step.description ? (
              <p className="text-xs text-muted">{step.description}</p>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
});

function renderStepIcon(status: StepStatus, index: number): JSX.Element {
  switch (status) {
    case 'done':
      return <Check size={15} className="text-primary" aria-label={`Step ${index + 1} done`} />;
    case 'active':
      return <Spinner size="sm" tone="accent" label={`Step ${index + 1} in progress`} />;
    case 'error':
      return (
        <AlertCircle size={15} className="text-primary" aria-label={`Step ${index + 1} error`} />
      );
    case 'pending':
      return <Circle size={14} className="text-muted" aria-label={`Step ${index + 1} pending`} />;
  }
}
