import * as PopoverPrimitive from '@radix-ui/react-popover';
import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from 'react';
import { cn } from '@renderer/lib';

export const popoverContentVariants = cva(
  [
    'z-50 rounded-panel border bg-surface text-primary shadow-elevated outline-none',
    'focus-visible:ring-2 focus-visible:ring-focus',
  ],
  {
    variants: {
      variant: {
        default: 'bg-surface border-default',
        panel: 'bg-panel border-default',
      },
      size: {
        sm: 'w-56 p-2.5 text-sm',
        md: 'w-72 p-4 text-base',
        lg: 'w-96 p-5 text-base',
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

export interface IPopoverContentProps
  extends ComponentPropsWithoutRef<typeof PopoverPrimitive.Content>,
    VariantProps<typeof popoverContentVariants> {}

const PopoverContent = forwardRef<
  ElementRef<typeof PopoverPrimitive.Content>,
  IPopoverContentProps
>(function PopoverContent(
  { className, variant, size, tone, align = 'center', sideOffset = 6, ...props },
  ref,
) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        ref={ref}
        align={align}
        sideOffset={sideOffset}
        className={cn(popoverContentVariants({ variant, size, tone }), className)}
        {...props}
      />
    </PopoverPrimitive.Portal>
  );
});

export const Popover = Object.assign(PopoverPrimitive.Root, {
  Trigger: PopoverPrimitive.Trigger,
  Anchor: PopoverPrimitive.Anchor,
  Content: PopoverContent,
  Close: PopoverPrimitive.Close,
});
