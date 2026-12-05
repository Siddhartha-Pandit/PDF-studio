import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu';
import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type ComponentPropsWithoutRef, type ElementRef, type HTMLAttributes } from 'react';
import { cn } from '@renderer/lib';

export const menuContentVariants = cva(
  'z-50 min-w-[180px] overflow-hidden rounded-panel border bg-surface p-1 text-primary shadow-elevated',
  {
    variants: {
      variant: {
        default: 'bg-surface border-default',
        panel: 'bg-panel border-default',
      },
      size: {
        sm: 'min-w-[150px] text-sm',
        md: 'min-w-[190px] text-sm',
      },
      tone: {
        default: '',
        strong: 'border-strong',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
      tone: 'default',
    },
  },
);

export interface IMenuContentProps
  extends ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Content>,
    VariantProps<typeof menuContentVariants> {}

const MenuContent = forwardRef<
  ElementRef<typeof DropdownMenuPrimitive.Content>,
  IMenuContentProps
>(function MenuContent({ className, variant, size, tone, sideOffset = 4, ...props }, ref) {
  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.Content
        ref={ref}
        sideOffset={sideOffset}
        className={cn(menuContentVariants({ variant, size, tone }), className)}
        {...props}
      />
    </DropdownMenuPrimitive.Portal>
  );
});

const MenuItem = forwardRef<
  ElementRef<typeof DropdownMenuPrimitive.Item>,
  ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Item>
>(function MenuItem({ className, ...props }, ref) {
  return (
    <DropdownMenuPrimitive.Item
      ref={ref}
      className={cn(
        'relative flex cursor-pointer select-none items-center gap-2 rounded-control px-2.5 py-1.5 text-sm text-primary outline-none transition-colors',
        'focus:bg-hover data-[highlighted]:bg-hover',
        'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        className,
      )}
      {...props}
    />
  );
});

const MenuLabel = forwardRef<
  ElementRef<typeof DropdownMenuPrimitive.Label>,
  ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Label>
>(function MenuLabel({ className, ...props }, ref) {
  return (
    <DropdownMenuPrimitive.Label
      ref={ref}
      className={cn('px-2.5 py-1 text-xs font-semibold text-muted', className)}
      {...props}
    />
  );
});

const MenuSeparator = forwardRef<
  ElementRef<typeof DropdownMenuPrimitive.Separator>,
  ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Separator>
>(function MenuSeparator({ className, ...props }, ref) {
  return (
    <DropdownMenuPrimitive.Separator
      ref={ref}
      className={cn('my-1 h-px border-t border-default', className)}
      {...props}
    />
  );
});

const MenuShortcut = forwardRef<HTMLSpanElement, HTMLAttributes<HTMLSpanElement>>(
  function MenuShortcut({ className, ...props }, ref) {
    return (
      <span
        ref={ref}
        className={cn('ml-auto text-xs tracking-wide text-muted', className)}
        {...props}
      />
    );
  },
);

export const Menu = Object.assign(DropdownMenuPrimitive.Root, {
  Trigger: DropdownMenuPrimitive.Trigger,
  Content: MenuContent,
  Item: MenuItem,
  Label: MenuLabel,
  Separator: MenuSeparator,
  Shortcut: MenuShortcut,
  Group: DropdownMenuPrimitive.Group,
});
