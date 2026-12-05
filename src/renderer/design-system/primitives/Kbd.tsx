import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type HTMLAttributes } from 'react';
import { cn } from '@renderer/lib';

export const kbdVariants = cva(
  'inline-flex items-center justify-center rounded-control border border-default bg-surface font-mono text-secondary select-none',
  {
    variants: {
      variant: {
        default: 'bg-surface border-default',
        panel: 'bg-panel border-strong',
      },
      size: {
        sm: 'min-w-[20px] px-1 py-0.5 text-xs',
        md: 'min-w-[24px] px-1.5 py-0.5 text-sm',
      },
      tone: {
        default: '',
        muted: 'text-muted',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'sm',
      tone: 'default',
    },
  },
);

export interface IKbdProps
  extends HTMLAttributes<HTMLElement>,
    VariantProps<typeof kbdVariants> {}

export const Kbd = forwardRef<HTMLElement, IKbdProps>(function Kbd(
  { className, variant, size, tone, ...props },
  ref,
) {
  return (
    <kbd
      ref={ref}
      className={cn(kbdVariants({ variant, size, tone }), className)}
      {...props}
    />
  );
});
