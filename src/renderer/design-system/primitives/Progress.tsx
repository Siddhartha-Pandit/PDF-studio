import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type HTMLAttributes } from 'react';
import { cn } from '@renderer/lib';

export const progressVariants = cva('w-full overflow-hidden rounded-full bg-hover', {
  variants: {
    variant: {
      default: 'bg-hover',
      panel: 'bg-panel border border-default',
    },
    size: {
      sm: 'h-1.5',
      md: 'h-2',
      lg: 'h-3',
    },
    tone: {
      default: '',
      accent: '',
    },
  },
  defaultVariants: {
    variant: 'default',
    size: 'md',
    tone: 'accent',
  },
});

export interface IProgressProps
  extends HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof progressVariants> {
  /** Percentage between 0 and 100. Omit for indeterminate display. */
  readonly value?: number;
  readonly label?: string;
}

export const Progress = forwardRef<HTMLDivElement, IProgressProps>(function Progress(
  { className, variant, size, tone, value, label = 'Progress', ...props },
  ref,
) {
  const clamped =
    typeof value === 'number' ? Math.max(0, Math.min(100, Math.round(value))) : undefined;

  return (
    <div
      ref={ref}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      className={cn(progressVariants({ variant, size, tone }), className)}
      {...props}
    >
      <div
        className={cn(
          'h-full rounded-full transition-all',
          tone === 'default' ? 'bg-accent-subtle' : 'bg-accent',
        )}
        style={{ width: clamped !== undefined ? `${clamped}%` : '40%' }}
      />
    </div>
  );
});
