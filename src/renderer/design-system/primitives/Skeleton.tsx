import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type HTMLAttributes } from 'react';
import { cn } from '@renderer/lib';

export const skeletonVariants = cva('animate-pulse', {
  variants: {
    variant: {
      rect: 'rounded-control',
      panel: 'rounded-panel',
      circle: 'rounded-full',
      text: 'rounded-control h-4 w-full',
    },
    size: {
      sm: 'h-4',
      md: 'h-8',
      lg: 'h-24',
    },
    tone: {
      default: 'bg-hover',
      panel: 'bg-panel',
    },
  },
  defaultVariants: {
    variant: 'rect',
    size: 'md',
    tone: 'default',
  },
});

export interface ISkeletonProps
  extends HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof skeletonVariants> {}

export const Skeleton = forwardRef<HTMLDivElement, ISkeletonProps>(function Skeleton(
  { className, variant, size, tone, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={cn(skeletonVariants({ variant, size, tone }), className)}
      {...props}
    />
  );
});
