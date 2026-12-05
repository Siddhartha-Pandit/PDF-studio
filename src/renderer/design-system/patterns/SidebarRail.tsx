import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { IconButton, Tooltip } from '@renderer/design-system/primitives';
import { cn } from '@renderer/lib';

export interface ISidebarRailItem {
  readonly id: string;
  readonly label: string;
  readonly icon: ReactNode;
  readonly disabled?: boolean;
}

export interface ISidebarRailProps extends HTMLAttributes<HTMLDivElement> {
  readonly items: readonly ISidebarRailItem[];
  readonly activeId?: string;
  readonly onSelectItem?: (id: string) => void;
  readonly footer?: ReactNode;
}

export const SidebarRail = forwardRef<HTMLDivElement, ISidebarRailProps>(function SidebarRail(
  { className, items, activeId, onSelectItem, footer, ...props },
  ref,
) {
  return (
    <nav
      ref={ref}
      aria-label="Sidebar navigation"
      className={cn(
        'flex h-full w-11 shrink-0 flex-col items-center justify-between border-r border-default bg-panel py-2',
        className,
      )}
      {...props}
    >
      <div className="flex flex-col items-center gap-1.5">
        {items.map((item) => (
          <Tooltip key={item.id} content={item.label} side="right">
            <IconButton
              aria-label={item.label}
              active={activeId === item.id}
              disabled={item.disabled}
              onClick={() => onSelectItem?.(item.id)}
            >
              {item.icon}
            </IconButton>
          </Tooltip>
        ))}
      </div>
      {footer ? <div className="flex flex-col items-center gap-1.5">{footer}</div> : null}
    </nav>
  );
});
