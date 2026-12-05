import { forwardRef, type HTMLAttributes } from 'react';
import { cn } from '@renderer/lib';
import { ToolbarGroup } from './ToolbarGroup';

export interface IToolbarProps extends HTMLAttributes<HTMLDivElement> {
  readonly orientation?: 'horizontal' | 'vertical';
  readonly label?: string;
}

const ToolbarRoot = forwardRef<HTMLDivElement, IToolbarProps>(function Toolbar(
  { className, orientation = 'horizontal', label = 'Toolbar', children, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      role="toolbar"
      aria-label={label}
      aria-orientation={orientation}
      className={cn(
        'flex items-center gap-2 border-default bg-panel px-2.5 py-1.5 text-primary',
        orientation === 'horizontal' ? 'w-full flex-row border-b' : 'h-full flex-col border-r',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
});

export const Toolbar = Object.assign(ToolbarRoot, {
  Group: ToolbarGroup,
});
