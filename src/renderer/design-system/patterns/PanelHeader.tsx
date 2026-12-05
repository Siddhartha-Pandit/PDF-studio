import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@renderer/lib';

export interface IPanelHeaderProps extends HTMLAttributes<HTMLDivElement> {
  readonly title: string;
  readonly subtitle?: string;
  readonly actions?: ReactNode;
}

export const PanelHeader = forwardRef<HTMLDivElement, IPanelHeaderProps>(function PanelHeader(
  { className, title, subtitle, actions, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      className={cn(
        'flex items-center justify-between gap-2 border-b border-default px-3 py-2.5',
        className,
      )}
      {...props}
    >
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-sm font-semibold text-primary">{title}</h2>
        {subtitle ? <p className="truncate text-xs text-muted">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-1">{actions}</div> : null}
    </div>
  );
});
