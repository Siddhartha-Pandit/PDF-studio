import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '@renderer/lib';

export const inputVariants = cva(
  [
    'w-full rounded-control text-primary placeholder:text-muted transition-colors',
    'border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
    'disabled:cursor-not-allowed disabled:opacity-50',
  ],
  {
    variants: {
      variant: {
        default: 'bg-surface border-default focus-visible:border-strong',
        panel: 'bg-panel border-default focus-visible:border-strong',
      },
      size: {
        sm: 'h-7 px-2.5 text-sm',
        md: 'h-8 px-3 text-base',
        lg: 'h-10 px-3.5 text-base',
      },
      tone: {
        default: '',
        accent: 'border-accent',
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

export interface IInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'>,
    VariantProps<typeof inputVariants> {}

export const Input = forwardRef<HTMLInputElement, IInputProps>(function Input(
  { className, variant, size, tone, type = 'text', ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      type={type}
      className={cn(inputVariants({ variant, size, tone }), className)}
      {...props}
    />
  );
});
