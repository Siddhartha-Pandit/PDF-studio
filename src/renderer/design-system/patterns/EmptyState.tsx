import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@renderer/lib';

export interface IEmptyStateProps extends HTMLAttributes<HTMLDivElement> {
  readonly icon?: ReactNode;
  readonly title: string;
  readonly description?: string;
  readonly action?: ReactNode;
}

export const EmptyState = forwardRef<HTMLDivElement, IEmptyStateProps>(function EmptyState(
  { className, icon, title, description, action, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      className={cn(
        'flex flex-col items-center justify-center rounded-panel border border-default bg-surface px-6 py-10 text-center',
        className,
      )}
      {...props}
    >
      {icon ? (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-panel text-secondary">
          {icon}
        </div>
      ) : null}
      <h3 className="text-base font-semibold text-primary">{title}</h3>
      {description ? (
        <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
});
