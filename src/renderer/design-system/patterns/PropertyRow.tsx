import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@renderer/lib';

export interface IPropertyRowProps extends HTMLAttributes<HTMLDivElement> {
  readonly label: string;
  readonly description?: string;
  readonly htmlFor?: string;
  readonly control: ReactNode;
}

export const PropertyRow = forwardRef<HTMLDivElement, IPropertyRowProps>(function PropertyRow(
  { className, label, description, htmlFor, control, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      className={cn(
        'flex items-center justify-between gap-3 py-2 text-sm',
        className,
      )}
      {...props}
    >
      <div className="min-w-0 flex-1">
        <label htmlFor={htmlFor} className="block truncate font-medium text-primary">
          {label}
        </label>
        {description ? (
          <p className="truncate text-xs text-muted">{description}</p>
        ) : null}
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  );
});
