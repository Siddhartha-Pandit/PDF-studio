import { AlertTriangle } from 'lucide-react';
import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { Button } from '@renderer/design-system/primitives';
import { cn, t } from '@renderer/lib';

export interface IErrorStateProps extends HTMLAttributes<HTMLDivElement> {
  readonly title: string;
  readonly message: string;
  readonly code?: string;
  readonly onRetry?: () => void;
  readonly retryLabel?: string;
  readonly actions?: ReactNode;
}

export const ErrorState = forwardRef<HTMLDivElement, IErrorStateProps>(function ErrorState(
  { className, title, message, code, onRetry, retryLabel, actions, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center rounded-panel border border-strong bg-surface px-6 py-8 text-center',
        className,
      )}
      {...props}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-accent-subtle text-primary">
        <AlertTriangle size={20} aria-hidden="true" />
      </div>
      <h3 className="text-base font-semibold text-primary">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-secondary">{message}</p>
      {code ? <p className="mt-1 font-mono text-xs text-muted">{code}</p> : null}
      {onRetry || actions ? (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {onRetry ? (
            <Button variant="primary" onClick={onRetry}>
              {retryLabel ?? t('common.retry')}
            </Button>
          ) : null}
          {actions}
        </div>
      ) : null}
    </div>
  );
});
