import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@renderer/lib';
import { SidebarRail } from './SidebarRail';

export interface ISidebarProps extends HTMLAttributes<HTMLDivElement> {
  readonly rail?: ReactNode;
  readonly collapsed?: boolean;
}

const SidebarRoot = forwardRef<HTMLDivElement, ISidebarProps>(function Sidebar(
  { className, rail, collapsed = false, children, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      className={cn('flex h-full shrink-0 bg-panel text-primary', className)}
      {...props}
    >
      {rail}
      {!collapsed ? (
        <div className="flex h-full w-64 flex-col border-r border-default bg-panel">
          {children}
        </div>
      ) : null}
    </div>
  );
});

export const Sidebar = Object.assign(SidebarRoot, {
  Rail: SidebarRail,
});
