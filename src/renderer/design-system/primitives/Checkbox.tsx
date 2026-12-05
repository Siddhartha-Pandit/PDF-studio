import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import { cva, type VariantProps } from 'class-variance-authority';
import { Check, Minus } from 'lucide-react';
import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from 'react';
import { cn } from '@renderer/lib';

export const checkboxVariants = cva(
  [
    'peer inline-flex shrink-0 items-center justify-center rounded-control border border-strong bg-surface',
    'transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-app',
    'disabled:cursor-not-allowed disabled:opacity-50',
    'data-[state=checked]:bg-accent data-[state=checked]:border-accent data-[state=checked]:text-on-accent',
    'data-[state=indeterminate]:bg-accent data-[state=indeterminate]:border-accent data-[state=indeterminate]:text-on-accent',
  ],
  {
    variants: {
      size: {
        sm: 'h-4 w-4',
        md: 'h-5 w-5',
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

export interface ICheckboxProps
  extends ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>,
    VariantProps<typeof checkboxVariants> {}

export const Checkbox = forwardRef<
  ElementRef<typeof CheckboxPrimitive.Root>,
  ICheckboxProps
>(function Checkbox({ className, size, tone, checked, ...props }, ref) {
  const iconSize = size === 'sm' ? 12 : 14;
  return (
    <CheckboxPrimitive.Root
      ref={ref}
      checked={checked}
      className={cn(checkboxVariants({ size, tone }), className)}
      {...props}
    >
      <CheckboxPrimitive.Indicator className="flex items-center justify-center text-current">
        {checked === 'indeterminate' ? (
          <Minus size={iconSize} strokeWidth={2.5} aria-hidden="true" />
        ) : (
          <Check size={iconSize} strokeWidth={2.5} aria-hidden="true" />
        )}
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
});
