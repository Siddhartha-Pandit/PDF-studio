import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { forwardRef, type HTMLAttributes } from 'react';
import { cn, t } from '@renderer/lib';

export const spinnerVariants = cva('animate-spin shrink-0', {
  variants: {
    size: {
      sm: 'h-4 w-4',
      md: 'h-5 w-5',
      lg: 'h-7 w-7',
    },
    tone: {
      default: 'text-secondary',
      accent: 'text-accent',
      onAccent: 'text-on-accent',
    },
  },
  defaultVariants: {
    size: 'md',
    tone: 'default',
  },
});

export interface ISpinnerProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof spinnerVariants> {
  readonly label?: string;
}

export const Spinner = forwardRef<HTMLSpanElement, ISpinnerProps>(function Spinner(
  { className, size, tone, label, ...props },
  ref,
) {
  return (
    <span
      ref={ref}
      role="status"
      aria-label={label ?? t('common.loading')}
      className={cn('inline-flex items-center justify-center', className)}
      {...props}
    >
      <Loader2 className={cn(spinnerVariants({ size, tone }))} aria-hidden="true" />
    </span>
  );
});
