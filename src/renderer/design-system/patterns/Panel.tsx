import { forwardRef, type HTMLAttributes } from 'react';
import { cn } from '@renderer/lib';
import { ScrollArea } from '@renderer/design-system/primitives';
import { PanelHeader } from './PanelHeader';

export interface IPanelProps extends HTMLAttributes<HTMLElement> {
  readonly position?: 'left' | 'right' | 'standalone';
  readonly scrollable?: boolean;
}

const PanelRoot = forwardRef<HTMLElement, IPanelProps>(function Panel(
  { className, position = 'standalone', scrollable = true, children, ...props },
  ref,
) {
  const borderClass =
    position === 'left'
      ? 'border-r border-default'
      : position === 'right'
        ? 'border-l border-default'
        : 'rounded-panel border border-default';

  return (
    <aside
      ref={ref}
      className={cn('flex h-full flex-col bg-panel text-primary', borderClass, className)}
      {...props}
    >
      {scrollable ? <ScrollArea className="flex-1">{children}</ScrollArea> : children}
    </aside>
  );
});

export const Panel = Object.assign(PanelRoot, {
  Header: PanelHeader,
});
