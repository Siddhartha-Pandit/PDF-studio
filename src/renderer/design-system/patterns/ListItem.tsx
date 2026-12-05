import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@renderer/lib';

export interface IListItemProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly title: string;
  readonly subtitle?: string;
  readonly leading?: ReactNode;
  readonly trailing?: ReactNode;
  readonly selected?: boolean;
}

export const ListItem = forwardRef<HTMLButtonElement, IListItemProps>(function ListItem(
  { className, title, subtitle, leading, trailing, selected = false, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-selected={selected}
      className={cn(
        'flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-left transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
        'disabled:pointer-events-none disabled:opacity-50',
        selected ? 'bg-accent-subtle text-primary' : 'bg-transparent text-primary hover:bg-hover',
        className,
      )}
      {...props}
    >
      {leading ? <span className="shrink-0 text-secondary">{leading}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-primary">{title}</span>
        {subtitle ? (
          <span className="block truncate text-xs text-muted">{subtitle}</span>
        ) : null}
      </span>
      {trailing ? <span className="shrink-0">{trailing}</span> : null}
    </button>
  );
});
