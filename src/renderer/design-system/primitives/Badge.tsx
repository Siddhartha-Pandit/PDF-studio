import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type HTMLAttributes } from 'react';
import { cn } from '@renderer/lib';

export const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-control font-semibold whitespace-nowrap select-none',
  {
    variants: {
      variant: {
        neutral: 'bg-panel text-secondary border border-default',
        accent: 'bg-accent text-on-accent',
        subtle: 'bg-accent-subtle text-primary border border-accent',
        outline: 'bg-transparent text-primary border border-strong',
      },
      size: {
        sm: 'px-1.5 py-0.5 text-xs',
        md: 'px-2 py-0.5 text-sm',
      },
      tone: {
        default: '',
        accent: 'border-accent',
      },
    },
    defaultVariants: {
      variant: 'neutral',
      size: 'sm',
      tone: 'default',
    },
  },
);

export interface IBadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export const Badge = forwardRef<HTMLSpanElement, IBadgeProps>(function Badge(
  { className, variant, size, tone, ...props },
  ref,
) {
  return (
    <span
      ref={ref}
      className={cn(badgeVariants({ variant, size, tone }), className)}
      {...props}
    />
  );
});
