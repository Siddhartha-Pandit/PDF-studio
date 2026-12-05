import * as SwitchPrimitive from '@radix-ui/react-switch';
import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from 'react';
import { cn } from '@renderer/lib';

export const switchVariants = cva(
  [
    'peer inline-flex shrink-0 cursor-pointer items-center rounded-full border border-default transition-colors',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-app',
    'disabled:cursor-not-allowed disabled:opacity-50',
    'data-[state=checked]:bg-accent data-[state=checked]:border-accent',
    'data-[state=unchecked]:bg-hover',
  ],
  {
    variants: {
      size: {
        sm: 'h-5 w-9 p-0.5',
        md: 'h-6 w-11 p-0.5',
      },
      tone: {
        default: '',
        accent: 'border-accent',
      },
    },
    defaultVariants: {
      size: 'md',
      tone: 'default',
    },
  },
);

const thumbVariants = cva(
  'pointer-events-none block rounded-full bg-surface shadow-elevated transition-transform',
  {
    variants: {
      size: {
        sm: 'h-3.5 w-3.5 data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0',
        md: 'h-4.5 w-4.5 h-[18px] w-[18px] data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0',
      },
    },
    defaultVariants: {
      size: 'md',
    },
  },
);

export interface ISwitchProps
  extends ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>,
    VariantProps<typeof switchVariants> {}

export const Switch = forwardRef<
  ElementRef<typeof SwitchPrimitive.Root>,
  ISwitchProps
>(function Switch({ className, size, tone, ...props }, ref) {
  return (
    <SwitchPrimitive.Root
      ref={ref}
      className={cn(switchVariants({ size, tone }), className)}
      {...props}
    >
      <SwitchPrimitive.Thumb className={cn(thumbVariants({ size }))} />
    </SwitchPrimitive.Root>
  );
});
