import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@renderer/lib';

export interface IStatusBarProps extends HTMLAttributes<HTMLElement> {
  readonly left?: ReactNode;
  readonly center?: ReactNode;
  readonly right?: ReactNode;
}

export const StatusBar = forwardRef<HTMLElement, IStatusBarProps>(function StatusBar(
  { className, left, center, right, children, ...props },
  ref,
) {
  return (
    <footer
      ref={ref}
      className={cn(
        'flex h-8 shrink-0 items-center justify-between gap-3 border-t border-default bg-panel px-3 text-xs text-secondary',
        className,
      )}
      {...props}
    >
      {children ?? (
        <>
          <div className="flex items-center gap-2">{left}</div>
          <div className="flex items-center gap-2">{center}</div>
          <div className="flex items-center gap-2">{right}</div>
        </>
      )}
    </footer>
  );
});
