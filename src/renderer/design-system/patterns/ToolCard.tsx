import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Badge, Kbd } from '@renderer/design-system/primitives';
import { cn } from '@renderer/lib';

export interface IToolCardProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly title: string;
  readonly description?: string;
  readonly icon: ReactNode;
  readonly badge?: string;
  readonly shortcut?: string;
}

export const ToolCard = forwardRef<HTMLButtonElement, IToolCardProps>(function ToolCard(
  { className, title, description, icon, badge, shortcut, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'group flex flex-col items-start gap-2.5 rounded-panel border border-default bg-surface p-4 text-left transition-colors',
        'hover:border-strong hover:bg-hover',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
        'disabled:pointer-events-none disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-control bg-panel text-primary">
          {icon}
        </span>
        <div className="flex items-center gap-1.5">
          {badge ? <Badge variant="neutral">{badge}</Badge> : null}
          {shortcut ? <Kbd>{shortcut}</Kbd> : null}
        </div>
      </div>
      <div className="w-full">
        <h3 className="text-sm font-semibold text-primary">{title}</h3>
        {description ? (
          <p className="mt-0.5 line-clamp-2 text-xs text-muted">{description}</p>
        ) : null}
      </div>
    </button>
  );
});
