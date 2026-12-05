import { forwardRef, type HTMLAttributes } from 'react';
import { cn } from '@renderer/lib';

export interface IToolbarGroupProps extends HTMLAttributes<HTMLDivElement> {
  readonly label?: string;
}

export const ToolbarGroup = forwardRef<HTMLDivElement, IToolbarGroupProps>(function ToolbarGroup(
  { className, label, children, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      role="group"
      aria-label={label}
      className={cn('inline-flex items-center gap-1', className)}
      {...props}
    >
      {children}
    </div>
  );
});
